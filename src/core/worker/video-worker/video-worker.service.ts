import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { FfmpegService } from '~app/core/ffmpeg/ffmpeg.service';
import { FfprobeService } from '~app/core/ffprobe/ffprobe.service';
import { VIDEO_PROCESSING_QUEUE_NAME } from '~app/core/queue/queue.constant';
import { TranscodeJob } from './video-worker.constants';
import { ShakaPackagerService } from '~app/core/shaka-packager/shaka-packager.service';
import * as path from 'node:path';
import { mkdir, readdir } from 'node:fs/promises';
import { PinoLogger } from 'nestjs-pino';
import { lookup } from 'mime-types';
import { VideoRepository } from '~app/modules/video/video.repository';
import { VIDEO_STATUS } from '@prisma/client';
import {
  THUMBNAIL_VIDEO_BUCKET_NAME,
  VIDEO_BUCKET_NAME,
} from '~app/infra/object-storage/object-storage.constants';
import { VideoStorageService } from '~app/core/storage/video/video-storage.service';
import { ThumbailService } from '~app/core/storage/thumbnail/thumbnail-storage.service';

@Processor(VIDEO_PROCESSING_QUEUE_NAME)
export class VideoTranscodingWorker extends WorkerHost {
  constructor(
    private readonly ffmpeg: FfmpegService,
    private readonly ffprobe: FfprobeService,
    private readonly shakaPackager: ShakaPackagerService,
    private readonly videoStorage: VideoStorageService,
    private readonly pino: PinoLogger,
    private readonly videoRepo: VideoRepository,
    private readonly thumbnailStorage: ThumbailService,
  ) {
    super();
    this.pino.setContext(VideoTranscodingWorker.name);
  }

  private getContentType(filePath: string): string {
    return lookup(filePath) || 'application/octet-stream';
  }

  private async getPackedFiles(packedDir: string): Promise<string[]> {
    const entries = await readdir(packedDir, { withFileTypes: true });
    return entries
      .filter((entry) => entry.isFile())
      .map((entry) => path.join(packedDir, entry.name));
  }

  private async uploadPackedDirectory(
    packedDir: string,
    videoId: string,
  ): Promise<void> {
    const files = await this.getPackedFiles(packedDir);

    await Promise.all(
      files.map(async (filePath) => {
        const relativePath = path.relative(packedDir, filePath);

        const objectKey = path
          .join(videoId, relativePath)
          .replaceAll(path.sep, '/');

        const contentType = this.getContentType(filePath);

        await this.videoStorage.uploadPackedFile({
          objectKey,
          filePath,
          contentType,
        });

        this.pino.info(
          `[VIDEO_WORKER] Uploaded packed file | videoId=${videoId} | key=${objectKey}`,
        );
      }),
    );
  }

  async process(job: Job<TranscodeJob>): Promise<void> {
    const metadata = await this.ffprobe.getVideoMetadata(job.data.preSignUrl);

    const workDir = path.join(process.cwd(), '.temp', job.data.videoId);

    const transcodedVideoDir = path.join(workDir, 'transcoded');
    const packedDir = path.join(workDir, 'packed');

    await mkdir(transcodedVideoDir, { recursive: true });
    await mkdir(packedDir, { recursive: true });

    const transcoder = await this.ffmpeg.transcodeVideo({
      preSignUrl: job.data.preSignUrl,
      videoOutputDir: transcodedVideoDir,
    });

    const packager = await this.shakaPackager.pack({
      inputDirectory: transcodedVideoDir,
      outputDirectory: packedDir,
    });

    const shortSide = Math.min(metadata.video.width, metadata.video.height);

    if (shortSide >= 1080) {
      await Promise.all([
        transcoder.video.toMax1080(),
        transcoder.extractAudio(),
        transcoder.generateThumbnail(),
      ]);
      await packager.toMax1080();
    } else if (shortSide >= 720) {
      await Promise.all([
        transcoder.video.toMax720(),
        transcoder.extractAudio(),
        transcoder.generateThumbnail(),
      ]);
      await packager.toMax720();
    } else if (shortSide >= 480) {
      await Promise.all([
        transcoder.video.toMax480(),
        transcoder.extractAudio(),
        transcoder.generateThumbnail(),
      ]);
      await packager.toMax480();
    } else if (shortSide >= 360) {
      await Promise.all([
        transcoder.video.toMax360(),
        transcoder.extractAudio(),
        transcoder.generateThumbnail(),
      ]);
      await packager.toMax360();
    } else {
      await Promise.all([
        transcoder.video.toMax144(),
        transcoder.extractAudio(),
        transcoder.generateThumbnail(),
      ]);
      await packager.toMax144();
    }

    const generatedThumbnailFilePath = path.join(
      transcodedVideoDir,
      'thumbnail',
      'thumbnail.webp',
    );

    const dashKey = `${VIDEO_BUCKET_NAME}/${job.data.videoId}/manifest.mpd`;
    const hlsKey = `${VIDEO_BUCKET_NAME}/${job.data.videoId}/master.m3u8`;
    const thumbnailKey = `${THUMBNAIL_VIDEO_BUCKET_NAME}/${job.data.videoId}/thumnail.webp`;

    await Promise.all([
      this.thumbnailStorage.uploadGeneratedThumbnail(
        generatedThumbnailFilePath,
      ),
      this.uploadPackedDirectory(packedDir, job.data.videoId),
    ]);

    await this.videoRepo.updateProcessedVideoById({
      videoId: job.data.videoId,
      status: VIDEO_STATUS.READY,
      channelId: job.data.channelId,
      dashKey: dashKey,
      hlsKey: hlsKey,
      thumbnailKey: thumbnailKey,
    });
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job<TranscodeJob>): void {
    this.pino.info(
      {
        jobId: job.id,
        videoId: job.data.videoId,
        uploadId: job.data.uploadId,
        channelId: job.data.channelId,
      },
      'Video transcoding job completed',
    );
  }

  @OnWorkerEvent('active')
  onActive(job: Job<TranscodeJob>): void {
    this.pino.info(
      {
        jobId: job.id,
        videoId: job.data.videoId,
        uploadId: job.data.uploadId,
        channelId: job.data.channelId,
      },
      'Video transcoding job started',
    );
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job<TranscodeJob> | undefined, err: Error): void {
    this.pino.error(
      {
        jobId: job?.id,
        videoId: job?.data?.videoId,
        uploadId: job?.data?.uploadId,
        channelId: job?.data?.channelId,
        err,
      },
      'Video transcoding job failed',
    );
  }

  @OnWorkerEvent('stalled')
  onStalled(jobId: string): void {
    this.pino.warn(
      { jobId, queue: VIDEO_PROCESSING_QUEUE_NAME },
      'Video transcoding job stalled',
    );
  }

  @OnWorkerEvent('ready')
  onReady(): void {
    this.pino.info(
      { queue: VIDEO_PROCESSING_QUEUE_NAME },
      'Video worker ready',
    );
  }
}
