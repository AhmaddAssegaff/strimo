import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { CHUNK_STATUS, UPLOAD_STATUS, VIDEO_STATUS } from '@prisma/client';
import { getQueueToken } from '@nestjs/bullmq';
import { AppModule } from '~app/app.module';
import { UploadService } from '../../upload.service';
import { PrismaService } from '~app/infra/prisma/prisma.service';
import { createTestAuthenticatedUser } from '~test/factories/shared.factory';
import createTestVideo from '~test/factories/video/video.factory';
import { VIDEO_PROCESSING_QUEUE_NAME } from '~app/core/queue/queue.constant';
import {
  CompleteUploadResult,
  GetUploadStatusResult,
  InitiateUploadResult,
  RecordChunkSuccessResult,
} from '../../interface/upload.interface';
import { createTestUpload } from '~test/factories/upload/upload.factory';
import { VideoStorageService } from '~app/core/storage/video/video-storage.service';
import type { INestApplication } from '@nestjs/common';
import type { Queue } from 'bullmq';
import type { TranscodeJob } from '~app/core/worker/video-worker/video-worker.constants';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

describe('UploadService', () => {
  let app: INestApplication;
  let uploadService: UploadService;
  let prisma: PrismaService;
  let queue: Queue<TranscodeJob>;
  let videoStorage: VideoStorageService;

  const MB = 1024 * 1024;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();

    uploadService = moduleRef.get(UploadService);
    prisma = moduleRef.get(PrismaService);
    queue = moduleRef.get<Queue<TranscodeJob>>(
      getQueueToken(VIDEO_PROCESSING_QUEUE_NAME),
    );
    videoStorage = moduleRef.get(VideoStorageService);
  });

  afterAll(async () => {
    await queue.obliterate({ force: true });
    await app.close();
  });

  describe('initiateUpload', () => {
    it('initiates multipart upload and marks video as PROCESSING', async () => {
      const userAuth = await createTestAuthenticatedUser(prisma);
      const { video } = await createTestVideo(prisma, {
        channelId: userAuth.channelId,
        status: VIDEO_STATUS.DRAFT,
      });

      const result = await uploadService.initiateUpload(
        video.id,
        userAuth.sub,
        userAuth.channelId,
        {
          filename: 'sample.mp4',
          mimeType: 'video/mp4',
          sizeBytes: 16 * MB,
        },
      );

      expect(result.uploadId).toBeDefined();
      expect(result.multipartUploadId).toBeDefined();
      expect(result.chunkSize).toBe(8 * MB);
      expect(result.totalChunks).toBe(2);

      const updatedVideo = await prisma.video.findUnique({
        where: { id: video.id },
      });
      expect(updatedVideo?.status).toBe(VIDEO_STATUS.PROCESSING);
    });

    it('throws NotFoundException when video does not exist', async () => {
      const userAuth = await createTestAuthenticatedUser(prisma);

      await expect(
        uploadService.initiateUpload(
          'f8264e53-e269-47d0-a9cb-e771eed1e72c',
          userAuth.sub,
          userAuth.channelId,
          {
            filename: 'sample.mp4',
            mimeType: 'video/mp4',
            sizeBytes: 16 * MB,
          },
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws ConflictException when video is not in DRAFT status', async () => {
      const userAuth = await createTestAuthenticatedUser(prisma);
      const { video } = await createTestVideo(prisma, {
        channelId: userAuth.channelId,
        status: VIDEO_STATUS.PROCESSING,
      });

      await expect(
        uploadService.initiateUpload(
          video.id,
          userAuth.sub,
          userAuth.channelId,
          {
            filename: 'sample.mp4',
            mimeType: 'video/mp4',
            sizeBytes: 16 * MB,
          },
        ),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('findPresignedUrlForChunk', () => {
    it('gets presigned url, records chunk, and updates upload status', async () => {
      const userAuth = await createTestAuthenticatedUser(prisma);
      const { video } = await createTestVideo(prisma, {
        channelId: userAuth.channelId,
        status: VIDEO_STATUS.DRAFT,
      });

      const init = await uploadService.initiateUpload(
        video.id,
        userAuth.sub,
        userAuth.channelId,
        {
          filename: 'sample.mp4',
          mimeType: 'video/mp4',
          sizeBytes: 16 * MB,
        },
      );

      const presigned = await uploadService.findPresignedUrlForChunk(
        userAuth.sub,
        init.uploadId,
        1,
      );
      expect(presigned.url).toBeTruthy();

      const recorded = await uploadService.recordChunkSuccess(
        userAuth.sub,
        init.uploadId,
        1,
        {
          etag: '"dummy-etag-1"',
          sha256Base64: 'dGVzdC1zaGEyNTY=',
        },
      );
      expect(recorded.success).toBe(true);

      const status: GetUploadStatusResult = await uploadService.getUploadStatus(
        userAuth.sub,
        init.uploadId,
      );
      expect(status.status).toBe('UPLOADING');
    });

    it('throws NotFoundException when upload session does not exist or belongs to another user', async () => {
      const userAuth = await createTestAuthenticatedUser(prisma);

      await expect(
        uploadService.getUploadStatus(
          userAuth.sub,
          'f8264e53-e269-47d0-a9cb-e771eed1e72c',
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws BadRequestException when upload status is already UPLOADED', async () => {
      const userAuth = await createTestAuthenticatedUser(prisma);
      const { upload } = await createTestUpload(prisma, {
        userId: userAuth.sub,
        channelId: userAuth.channelId,
        status: UPLOAD_STATUS.UPLOADED,
        uploadedChunkNumbers: [1, 2],
      });

      await expect(
        uploadService.getUploadStatus(userAuth.sub, upload.id),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException when upload status is FAILED', async () => {
      const userAuth = await createTestAuthenticatedUser(prisma);
      const { upload } = await createTestUpload(prisma, {
        userId: userAuth.sub,
        channelId: userAuth.channelId,
        status: UPLOAD_STATUS.FAILED,
      });

      await expect(
        uploadService.getUploadStatus(userAuth.sub, upload.id),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('recordChunkSuccess', () => {
    const dto = {
      etag: '"test-etag-1"',
      sha256Base64: 'dGVzdC1zaGEyNTY=',
    };

    it('records chunk success, updates chunk and upload status to UPLOADING', async () => {
      const userAuth = await createTestAuthenticatedUser(prisma);
      const { upload } = await createTestUpload(prisma, {
        userId: userAuth.sub,
        channelId: userAuth.channelId,
        status: UPLOAD_STATUS.PENDING,
        uploadedChunkNumbers: [],
      });

      const result: RecordChunkSuccessResult =
        await uploadService.recordChunkSuccess(userAuth.sub, upload.id, 1, dto);

      expect(result).toEqual({
        success: true,
        chunk: {
          uploadId: upload.id,
          chunkNumber: 1,
          etag: dto.etag,
          byteOffset: 0,
          sizeBytes: upload.chunkSize,
        },
      });

      const updatedChunk = await prisma.uploadChunk.findUnique({
        where: {
          uploadId_chunkNumber: {
            uploadId: upload.id,
            chunkNumber: 1,
          },
        },
      });
      expect(updatedChunk?.status).toBe(CHUNK_STATUS.UPLOADED);
      expect(updatedChunk?.etag).toBe(dto.etag);
      expect(updatedChunk?.sha256).toBe(dto.sha256Base64);

      const updatedUpload = await prisma.upload.findUnique({
        where: { id: upload.id },
      });
      expect(updatedUpload?.status).toBe(UPLOAD_STATUS.UPLOADING);
    });

    it('throws NotFoundException when upload session does not exist or belongs to another user', async () => {
      const userAuth = await createTestAuthenticatedUser(prisma);

      await expect(
        uploadService.getUploadStatus(
          userAuth.sub,
          'f8264e53-e269-47d0-a9cb-e771eed1e72c',
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws BadRequestException when upload status is already UPLOADED', async () => {
      const userAuth = await createTestAuthenticatedUser(prisma);
      const { upload } = await createTestUpload(prisma, {
        userId: userAuth.sub,
        channelId: userAuth.channelId,
        status: UPLOAD_STATUS.UPLOADED,
        uploadedChunkNumbers: [1, 2],
      });

      await expect(
        uploadService.getUploadStatus(userAuth.sub, upload.id),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException when upload status is FAILED', async () => {
      const userAuth = await createTestAuthenticatedUser(prisma);
      const { upload } = await createTestUpload(prisma, {
        userId: userAuth.sub,
        channelId: userAuth.channelId,
        status: UPLOAD_STATUS.FAILED,
      });

      await expect(
        uploadService.getUploadStatus(userAuth.sub, upload.id),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('getUploadStatus', () => {
    it('returns uploaded and missing chunk numbers accurately', async () => {
      const userAuth = await createTestAuthenticatedUser(prisma);
      const { upload } = await createTestUpload(prisma, {
        userId: userAuth.sub,
        channelId: userAuth.channelId,
        sizeBytes: 24 * MB,
        chunkSize: 8 * MB,
        totalChunks: 3,
        uploadedChunkNumbers: [1, 3],
      });

      const result: GetUploadStatusResult = await uploadService.getUploadStatus(
        userAuth.sub,
        upload.id,
      );

      expect(result).toEqual({
        uploadId: upload.id,
        videoId: upload.videoId,
        status: UPLOAD_STATUS.UPLOADING,
        filename: upload.filename,
        sizeBytes: 24 * MB,
        totalChunks: 3,
        uploadedChunksCount: 2,
        uploadedChunkNumbers: [1, 3],
        missingChunkNumbers: [2],
      });
    });

    it('returns all chunks as missing when none are uploaded yet', async () => {
      const userAuth = await createTestAuthenticatedUser(prisma);
      const { upload } = await createTestUpload(prisma, {
        userId: userAuth.sub,
        channelId: userAuth.channelId,
        sizeBytes: 16 * MB,
        chunkSize: 8 * MB,
        totalChunks: 2,
        uploadedChunkNumbers: [],
      });

      const result = await uploadService.getUploadStatus(
        userAuth.sub,
        upload.id,
      );

      expect(result.uploadedChunksCount).toBe(0);
      expect(result.uploadedChunkNumbers).toEqual([]);
      expect(result.missingChunkNumbers).toEqual([1, 2]);
    });

    it('throws NotFoundException when upload session does not exist or belongs to another user', async () => {
      const userAuth = await createTestAuthenticatedUser(prisma);

      await expect(
        uploadService.getUploadStatus(
          userAuth.sub,
          'f8264e53-e269-47d0-a9cb-e771eed1e72c',
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws BadRequestException when upload status is already UPLOADED', async () => {
      const userAuth = await createTestAuthenticatedUser(prisma);
      const { upload } = await createTestUpload(prisma, {
        userId: userAuth.sub,
        channelId: userAuth.channelId,
        status: UPLOAD_STATUS.UPLOADED,
        uploadedChunkNumbers: [1, 2],
      });

      await expect(
        uploadService.getUploadStatus(userAuth.sub, upload.id),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException when upload status is FAILED', async () => {
      const userAuth = await createTestAuthenticatedUser(prisma);
      const { upload } = await createTestUpload(prisma, {
        userId: userAuth.sub,
        channelId: userAuth.channelId,
        status: UPLOAD_STATUS.FAILED,
      });

      await expect(
        uploadService.getUploadStatus(userAuth.sub, upload.id),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('completeUpload', () => {
    it('completes multipart upload, updates status to UPLOADED, and enqueues transcode job', async () => {
      const completeSpy = vi
        .spyOn(videoStorage, 'completeUpload')
        .mockResolvedValue(undefined);
      const presignSpy = vi
        .spyOn(videoStorage, 'getPresignedUrl')
        .mockResolvedValue('https://example.test/presigned-video.mp4');

      const userAuth = await createTestAuthenticatedUser(prisma);
      const { upload } = await createTestUpload(prisma, {
        userId: userAuth.sub,
        channelId: userAuth.channelId,
        sizeBytes: 6 * MB,
        chunkSize: 8 * MB,
        totalChunks: 1,
        uploadedChunkNumbers: [1],
      });

      await prisma.uploadChunk.updateMany({
        where: { uploadId: upload.id },
        data: { etag: '"etag-1"' },
      });

      const result: CompleteUploadResult = await uploadService.completeUpload(
        userAuth.sub,
        userAuth.channelId,
        upload.id,
      );

      expect(result.uploadId).toBe(upload.id);
      expect(result.videoId).toBe(upload.videoId);
      expect(result.status).toBe(UPLOAD_STATUS.UPLOADED);
      expect(result.message).toBe('Upload completed successfully');
      expect(result.queue.id).toBeDefined();

      expect(completeSpy).toHaveBeenCalledWith(
        upload.tempObjectKey,
        upload.multipartUploadId,
        [{ PartNumber: 1, ETag: '"etag-1"' }],
      );
      expect(presignSpy).toHaveBeenCalledWith(upload.tempObjectKey);

      const updatedUpload = await prisma.upload.findUnique({
        where: { id: upload.id },
      });
      expect(updatedUpload?.status).toBe(UPLOAD_STATUS.UPLOADED);
      expect(updatedUpload?.completedAt).not.toBeNull();

      const job = await queue.getJob(result.queue.id!);
      expect(job).toBeDefined();
      expect(job?.data).toMatchObject({
        uploadId: upload.id,
        videoId: upload.videoId,
        channelId: userAuth.channelId,
        preSignUrl: 'https://example.test/presigned-video.mp4',
      });

      expect(job?.data).toMatchObject({
        uploadId: upload.id,
        videoId: upload.videoId,
        channelId: userAuth.channelId,
        preSignUrl: 'https://example.test/presigned-video.mp4',
      });

      completeSpy.mockRestore();
      presignSpy.mockRestore();
      completeSpy.mockRestore();
      presignSpy.mockRestore();
    });

    it('throws NotFoundException when upload session does not exist or belongs to another user', async () => {
      const userAuth = await createTestAuthenticatedUser(prisma);

      await expect(
        uploadService.getUploadStatus(
          userAuth.sub,
          'f8264e53-e269-47d0-a9cb-e771eed1e72c',
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws BadRequestException when upload status is already UPLOADED', async () => {
      const userAuth = await createTestAuthenticatedUser(prisma);
      const { upload } = await createTestUpload(prisma, {
        userId: userAuth.sub,
        channelId: userAuth.channelId,
        status: UPLOAD_STATUS.UPLOADED,
        uploadedChunkNumbers: [1, 2],
      });

      await expect(
        uploadService.getUploadStatus(userAuth.sub, upload.id),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException when upload status is FAILED', async () => {
      const userAuth = await createTestAuthenticatedUser(prisma);
      const { upload } = await createTestUpload(prisma, {
        userId: userAuth.sub,
        channelId: userAuth.channelId,
        status: UPLOAD_STATUS.FAILED,
      });

      await expect(
        uploadService.getUploadStatus(userAuth.sub, upload.id),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('abortUpload', () => {
    it('aborts upload and sets status to FAILED', async () => {
      const userAuth = await createTestAuthenticatedUser(prisma);
      const { video } = await createTestVideo(prisma, {
        channelId: userAuth.channelId,
        status: VIDEO_STATUS.DRAFT,
      });

      const init: InitiateUploadResult = await uploadService.initiateUpload(
        video.id,
        userAuth.sub,
        userAuth.channelId,
        {
          filename: 'sample.mp4',
          mimeType: 'video/mp4',
          sizeBytes: 16 * MB,
        },
      );

      const aborted = await uploadService.abortUpload(
        userAuth.sub,
        userAuth.channelId,
        init.uploadId,
      );

      expect(aborted.status).toBe(UPLOAD_STATUS.FAILED);
    });

    it('throws NotFoundException when upload session does not exist or belongs to another user', async () => {
      const userAuth = await createTestAuthenticatedUser(prisma);

      await expect(
        uploadService.getUploadStatus(
          userAuth.sub,
          'f8264e53-e269-47d0-a9cb-e771eed1e72c',
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws BadRequestException when upload status is already UPLOADED', async () => {
      const userAuth = await createTestAuthenticatedUser(prisma);
      const { upload } = await createTestUpload(prisma, {
        userId: userAuth.sub,
        channelId: userAuth.channelId,
        status: UPLOAD_STATUS.UPLOADED,
        uploadedChunkNumbers: [1, 2],
      });

      await expect(
        uploadService.getUploadStatus(userAuth.sub, upload.id),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException when upload status is FAILED', async () => {
      const userAuth = await createTestAuthenticatedUser(prisma);
      const { upload } = await createTestUpload(prisma, {
        userId: userAuth.sub,
        channelId: userAuth.channelId,
        status: UPLOAD_STATUS.FAILED,
      });

      await expect(
        uploadService.getUploadStatus(userAuth.sub, upload.id),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
