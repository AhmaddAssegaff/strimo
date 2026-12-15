/* eslint-disable @typescript-eslint/unbound-method */
import { createMock, DeepMocked } from '@golevelup/ts-vitest';
import { Test } from '@nestjs/testing';
import { VIDEO_STATUS } from '@prisma/client';
import type { Job } from 'bullmq';
import { PinoLogger } from 'nestjs-pino';
import { mkdir, readdir } from 'node:fs/promises';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FfmpegService } from '~app/core/ffmpeg/ffmpeg.service';
import { FfprobeService } from '~app/core/ffprobe/ffprobe.service';
import { ShakaPackagerService } from '~app/core/shaka-packager/shaka-packager.service';
import { ThumbailService } from '~app/core/storage/thumbnail/thumbnail-storage.service';
import { VideoStorageService } from '~app/core/storage/video/video-storage.service';
import {
  THUMBNAIL_VIDEO_BUCKET_NAME,
  VIDEO_BUCKET_NAME,
} from '~app/infra/object-storage/object-storage.constants';
import { VideoRepository } from '~app/modules/video/video.repository';
import type { TranscodeJob } from '../video-worker.constants';
import { VideoTranscodingWorker } from '../video-worker.service';
import { VIDEO_PROCESSING_QUEUE_NAME } from '~app/core/queue/queue.constant';

vi.mock('node:fs/promises');

describe('VideoTranscodingWorker', () => {
  let worker: VideoTranscodingWorker;
  let ffmpeg: DeepMocked<FfmpegService>;
  let ffprobe: DeepMocked<FfprobeService>;
  let shakaPackager: DeepMocked<ShakaPackagerService>;
  let videoStorage: DeepMocked<VideoStorageService>;
  let pino: DeepMocked<PinoLogger>;
  let videoRepo: DeepMocked<VideoRepository>;
  let thumbnailStorage: DeepMocked<ThumbailService>;

  const createMockTranscoder = () => ({
    video: {
      toMax1080: vi.fn().mockResolvedValue(undefined),
      toMax720: vi.fn().mockResolvedValue(undefined),
      toMax480: vi.fn().mockResolvedValue(undefined),
      toMax360: vi.fn().mockResolvedValue(undefined),
      toMax144: vi.fn().mockResolvedValue(undefined),
    },
    extractAudio: vi.fn().mockResolvedValue(undefined),
    generateThumbnail: vi.fn().mockResolvedValue(undefined),
  });

  const createMockPackager = () => ({
    toMax1080: vi.fn().mockResolvedValue(undefined),
    toMax720: vi.fn().mockResolvedValue(undefined),
    toMax480: vi.fn().mockResolvedValue(undefined),
    toMax360: vi.fn().mockResolvedValue(undefined),
    toMax144: vi.fn().mockResolvedValue(undefined),
  });

  const job = {
    id: 'job-1',
    data: {
      videoId: 'video-123',
      channelId: 'channel-456',
      preSignUrl: 'https://s3.example.com/raw-video.mp4',
    },
  } as unknown as Job<TranscodeJob>;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [VideoTranscodingWorker],
    })
      .useMocker((token) => {
        if (typeof token === 'function') {
          return createMock(token);
        }
      })
      .compile();

    worker = module.get(VideoTranscodingWorker);
    ffmpeg = module.get(FfmpegService);
    ffprobe = module.get(FfprobeService);
    shakaPackager = module.get(ShakaPackagerService);
    videoStorage = module.get(VideoStorageService);
    pino = module.get(PinoLogger);
    videoRepo = module.get(VideoRepository);
    thumbnailStorage = module.get(ThumbailService);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('process', () => {
    const workDir = path.join(process.cwd(), '.temp', 'video-123');
    const transcodedVideoDir = path.join(workDir, 'transcoded');
    const packedDir = path.join(workDir, 'packed');

    it('should transcode at max 1080p when short side is at least 1080, upload packed files and thumbnail, and mark video ready', async () => {
      const transcoder = createMockTranscoder();
      const packager = createMockPackager();

      ffprobe.getVideoMetadata.mockResolvedValue({
        video: { width: 1920, height: 1080 },
      } as never);
      ffmpeg.transcodeVideo.mockResolvedValue(transcoder);
      shakaPackager.pack.mockResolvedValue(packager);

      vi.mocked(readdir).mockResolvedValue([
        { name: 'master.m3u8', isFile: () => true },
        { name: 'manifest.mpd', isFile: () => true },
        { name: 'subdir', isFile: () => false },
      ] as unknown as Awaited<ReturnType<typeof readdir>>);

      await worker.process(job);

      expect(ffprobe.getVideoMetadata).toHaveBeenCalledWith(
        'https://s3.example.com/raw-video.mp4',
      );
      expect(mkdir).toHaveBeenCalledWith(transcodedVideoDir, {
        recursive: true,
      });
      expect(mkdir).toHaveBeenCalledWith(packedDir, { recursive: true });

      expect(ffmpeg.transcodeVideo).toHaveBeenCalledWith({
        preSignUrl: 'https://s3.example.com/raw-video.mp4',
        videoOutputDir: transcodedVideoDir,
      });
      expect(shakaPackager.pack).toHaveBeenCalledWith({
        inputDirectory: transcodedVideoDir,
        outputDirectory: packedDir,
      });

      expect(transcoder.video.toMax1080).toHaveBeenCalledTimes(1);
      expect(transcoder.extractAudio).toHaveBeenCalledTimes(1);
      expect(transcoder.generateThumbnail).toHaveBeenCalledTimes(1);
      expect(packager.toMax1080).toHaveBeenCalledTimes(1);

      expect(thumbnailStorage.uploadGeneratedThumbnail).toHaveBeenCalledWith(
        path.join(transcodedVideoDir, 'thumbnail', 'thumbnail.webp'),
      );

      expect(videoStorage.uploadPackedFile).toHaveBeenCalledTimes(2);
      expect(videoStorage.uploadPackedFile).toHaveBeenCalledWith({
        objectKey: 'video-123/master.m3u8',
        filePath: path.join(packedDir, 'master.m3u8'),
        contentType: 'application/vnd.apple.mpegurl',
      });
      expect(videoStorage.uploadPackedFile).toHaveBeenCalledWith({
        objectKey: 'video-123/manifest.mpd',
        filePath: path.join(packedDir, 'manifest.mpd'),
        contentType: 'application/dash+xml',
      });

      expect(videoRepo.updateProcessedVideoById).toHaveBeenCalledWith({
        videoId: 'video-123',
        status: VIDEO_STATUS.READY,
        channelId: 'channel-456',
        dashKey: `${VIDEO_BUCKET_NAME}/video-123/manifest.mpd`,
        hlsKey: `${VIDEO_BUCKET_NAME}/video-123/master.m3u8`,
        thumbnailKey: `${THUMBNAIL_VIDEO_BUCKET_NAME}/video-123/thumnail.webp`,
      });
    });

    it('should select max 720p when short side is between 720 and 1079', async () => {
      const transcoder = createMockTranscoder();
      const packager = createMockPackager();

      ffprobe.getVideoMetadata.mockResolvedValue({
        video: { width: 1280, height: 720 },
      } as never);
      ffmpeg.transcodeVideo.mockResolvedValue(transcoder);
      shakaPackager.pack.mockResolvedValue(packager);
      vi.mocked(readdir).mockResolvedValue([]);

      await worker.process(job);

      expect(transcoder.video.toMax720).toHaveBeenCalledTimes(1);
      expect(packager.toMax720).toHaveBeenCalledTimes(1);
    });

    it('should select max 480p when short side is between 480 and 719', async () => {
      const transcoder = createMockTranscoder();
      const packager = createMockPackager();

      ffprobe.getVideoMetadata.mockResolvedValue({
        video: { width: 854, height: 480 },
      } as never);
      ffmpeg.transcodeVideo.mockResolvedValue(transcoder);
      shakaPackager.pack.mockResolvedValue(packager);
      vi.mocked(readdir).mockResolvedValue([]);

      await worker.process(job);

      expect(transcoder.video.toMax480).toHaveBeenCalledTimes(1);
      expect(packager.toMax480).toHaveBeenCalledTimes(1);
    });

    it('should select max 360p when short side is between 360 and 479', async () => {
      const transcoder = createMockTranscoder();
      const packager = createMockPackager();

      ffprobe.getVideoMetadata.mockResolvedValue({
        video: { width: 640, height: 360 },
      } as never);
      ffmpeg.transcodeVideo.mockResolvedValue(transcoder);
      shakaPackager.pack.mockResolvedValue(packager);
      vi.mocked(readdir).mockResolvedValue([]);

      await worker.process(job);

      expect(transcoder.video.toMax360).toHaveBeenCalledTimes(1);
      expect(packager.toMax360).toHaveBeenCalledTimes(1);
    });

    it('should select max 144p when short side is less than 360', async () => {
      const transcoder = createMockTranscoder();
      const packager = createMockPackager();

      ffprobe.getVideoMetadata.mockResolvedValue({
        video: { width: 256, height: 144 },
      } as never);
      ffmpeg.transcodeVideo.mockResolvedValue(transcoder);
      shakaPackager.pack.mockResolvedValue(packager);
      vi.mocked(readdir).mockResolvedValue([]);

      await worker.process(job);

      expect(transcoder.video.toMax144).toHaveBeenCalledTimes(1);
      expect(packager.toMax144).toHaveBeenCalledTimes(1);
    });
  });

  describe('worker events', () => {
    it('should log completed event', () => {
      worker.onCompleted(job);
      expect(pino.info).toHaveBeenCalledWith(
        {
          jobId: job.id,
          videoId: job.data.videoId,
          uploadId: job.data.uploadId,
          channelId: job.data.channelId,
        },
        'Video transcoding job completed',
      );
    });

    it('should log active event', () => {
      worker.onActive(job);
      expect(pino.info).toHaveBeenCalledWith(
        {
          jobId: job.id,
          videoId: job.data.videoId,
          uploadId: job.data.uploadId,
          channelId: job.data.channelId,
        },
        'Video transcoding job started',
      );
    });

    it('should log failed event', () => {
      const err = new Error('Transcoding failed');
      worker.onFailed(job, err);
      expect(pino.error).toHaveBeenCalledWith(
        {
          jobId: job.id,
          videoId: job.data.videoId,
          uploadId: job.data.uploadId,
          channelId: job.data.channelId,
          err,
        },
        'Video transcoding job failed',
      );
    });

    it('should log stalled event', () => {
      const jobId = 'job-99';
      worker.onStalled(jobId);
      expect(pino.warn).toHaveBeenCalledWith(
        { jobId, queue: VIDEO_PROCESSING_QUEUE_NAME },
        'Video transcoding job stalled',
      );
    });

    it('should log ready event', () => {
      worker.onReady();
      expect(pino.info).toHaveBeenCalledWith(
        { queue: VIDEO_PROCESSING_QUEUE_NAME },
        'Video worker ready',
      );
    });
  });
});
