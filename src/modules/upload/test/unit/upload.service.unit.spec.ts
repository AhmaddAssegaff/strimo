/* eslint-disable @typescript-eslint/unbound-method */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */

import { Test, TestingModule } from '@nestjs/testing';
import { UploadService } from '../../upload.service';
import { beforeEach, describe, expect, it } from 'vitest';
import { createMock, DeepMocked } from '@golevelup/ts-vitest';
import { UploadRepository } from '../../upload.repository';
import { VideoRepository } from '~app/modules/video/video.repository';
import { VideoStorageService } from '~app/core/storage/video/video-storage.service';
import { Job, Queue } from 'bullmq';
import {
  TranscodeJob,
  VIDEO_PROCESSING_JOB_NAME,
} from '~app/core/worker/video-worker/video-worker.constants';
import { getQueueToken } from '@nestjs/bullmq';
import { VIDEO_PROCESSING_QUEUE_NAME } from '~app/core/queue/queue.constant';
import { InitiateUploadDto, RecordChunkDto } from '../../dto/upload.dto';
import { CHUNK_STATUS, UPLOAD_STATUS, VIDEO_STATUS } from '@prisma/client';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

describe('UploadService', () => {
  let service: UploadService;
  let uploadRepo: DeepMocked<UploadRepository>;
  let videoRepo: DeepMocked<VideoRepository>;
  let videoStorage: DeepMocked<VideoStorageService>;
  let videoProcessingQueue: DeepMocked<Queue<TranscodeJob>>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UploadService,
        {
          provide: getQueueToken(VIDEO_PROCESSING_QUEUE_NAME),
          useValue: createMock<Queue<TranscodeJob>>(),
        },
      ],
    })
      .useMocker((token) => {
        if (typeof token === 'function') {
          return createMock(token);
        }
      })
      .compile();

    service = module.get<UploadService>(UploadService);
    uploadRepo = module.get(UploadRepository);
    videoRepo = module.get(VideoRepository);
    videoStorage = module.get(VideoStorageService);
    videoProcessingQueue = module.get(
      getQueueToken(VIDEO_PROCESSING_QUEUE_NAME),
    );
  });

  const videoId = 'videoId';
  const userId = 'userId';
  const channelId = 'channelId';
  const uploadId = 'uploadId';

  const initiateUploadDto: InitiateUploadDto = {
    filename: 'video.mp4',
    mimeType: 'video/mp4',
    sizeBytes: 25,
  };

  const chunkSize = 10;
  const totalChunks = 3;

  const video = {
    id: videoId,
    status: VIDEO_STATUS.DRAFT,
  } as NonNullable<Awaited<ReturnType<VideoRepository['selectUserVideoById']>>>;

  const storageInit = {
    bucket: 'test-bucket',
    objectKey: 'temp/video.mp4',
    multipartUploadId: 'multipartUploadId',
  };

  const upload = {
    id: uploadId,
    videoId,
    status: UPLOAD_STATUS.UPLOADING,
    filename: 'video.mp4',
    sizeBytes: BigInt(25),
    tempObjectKey: 'temp/video.mp4',
    multipartUploadId: 'multipartUploadId',
    totalChunks,
    chunks: [
      { chunkNumber: 1, etag: '"etag-1"', status: CHUNK_STATUS.UPLOADED },
      { chunkNumber: 2, etag: '"etag-2"', status: CHUNK_STATUS.UPLOADED },
      { chunkNumber: 3, etag: '"etag-3"', status: CHUNK_STATUS.PENDING },
    ],
  } as NonNullable<Awaited<ReturnType<UploadRepository['findUploadById']>>>;

  describe('initiateUpload', () => {
    it('should initiate upload successfully', async () => {
      videoRepo.selectUserVideoById.mockResolvedValue(video);
      videoStorage.calculateChunkSize.mockReturnValue(chunkSize);
      videoStorage.initiateUpload.mockResolvedValue(storageInit);
      uploadRepo.createUploadMultipart.mockResolvedValue(upload);

      const res = await service.initiateUpload(
        videoId,
        userId,
        channelId,
        initiateUploadDto,
      );

      expect(videoRepo.selectUserVideoById).toHaveBeenCalledWith(
        videoId,
        channelId,
      );
      expect(videoRepo.updateStatusVideoById).toHaveBeenCalledWith({
        videoId,
        channelId,
        status: VIDEO_STATUS.PROCESSING,
      });
      expect(res).toEqual({
        uploadId: upload.id,
        videoId: upload.videoId,
        multipartUploadId: upload.multipartUploadId,
        chunkSize,
        totalChunks,
      });
    });

    it('should throw NotFoundException when video does not exist', async () => {
      videoRepo.selectUserVideoById.mockResolvedValue(null);

      await expect(
        service.initiateUpload(videoId, userId, channelId, initiateUploadDto),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException when video status is not DRAFT', async () => {
      videoRepo.selectUserVideoById.mockResolvedValue({
        ...video,
        status: VIDEO_STATUS.PROCESSING,
      });

      await expect(
        service.initiateUpload(videoId, userId, channelId, initiateUploadDto),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('findPresignedUrlForChunk', () => {
    it('should return presigned url for chunk', async () => {
      uploadRepo.findUploadById.mockResolvedValue(upload);
      videoStorage.getChunkPresignedUrl.mockResolvedValue({
        partNumber: 1,
        url: 'presignedUrl',
        bucket: 'bucket',
        multipartUploadId: 'multipartUploadId',
        objectKey: 'objectKey',
      });

      const res = await service.findPresignedUrlForChunk(userId, uploadId, 1);

      expect(videoStorage.getChunkPresignedUrl).toHaveBeenCalledWith(
        upload.tempObjectKey,
        upload.multipartUploadId,
        1,
      );
      expect(res).toEqual({
        uploadId,
        chunkNumber: 1,
        url: 'presignedUrl',
      });
    });

    it('should throw NotFoundException when upload session not found', async () => {
      uploadRepo.findUploadById.mockResolvedValue(null);

      await expect(
        service.findPresignedUrlForChunk(userId, uploadId, 1),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when upload is already completed or failed', async () => {
      uploadRepo.findUploadById.mockResolvedValue({
        ...upload,
        status: UPLOAD_STATUS.UPLOADED,
      });

      await expect(
        service.findPresignedUrlForChunk(userId, uploadId, 1),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('recordChunkSuccess', () => {
    it('should record chunk success', async () => {
      const dto: RecordChunkDto = {
        etag: '"etag-1"',
        sha256Base64: 'hash123',
      };

      uploadRepo.findUploadById.mockResolvedValue(upload);
      uploadRepo.recordChunkSuccessAndSetUploading.mockResolvedValue({
        uploadId,
        id: BigInt(1),
        status: CHUNK_STATUS.UPLOADED,
        sizeBytes: 10,
        chunkNumber: 1,
        byteOffset: BigInt(0),
        etag: '"etag-1"',
        sha256: 'hash123',
        uploadedAt: new Date(),
      });

      const res = await service.recordChunkSuccess(userId, uploadId, 1, dto);

      expect(res).toEqual({
        success: true,
        chunk: {
          uploadId,
          chunkNumber: 1,
          etag: '"etag-1"',
          byteOffset: 0,
          sizeBytes: 10,
        },
      });
    });
  });

  describe('getUploadStatus', () => {
    it('should return uploaded and missing chunk numbers', async () => {
      uploadRepo.findUploadById.mockResolvedValue(upload);

      const res = await service.getUploadStatus(userId, uploadId);

      expect(res).toEqual({
        uploadId,
        videoId,
        status: UPLOAD_STATUS.UPLOADING,
        filename: 'video.mp4',
        sizeBytes: 25,
        totalChunks: 3,
        uploadedChunksCount: 2,
        uploadedChunkNumbers: [1, 2],
        missingChunkNumbers: [3],
      });
    });
  });

  describe('completeUpload', () => {
    const createChunk = (chunkNumber: number, etag: string) => ({
      id: BigInt(chunkNumber),
      uploadId: 'upload-1',
      chunkNumber,
      status: CHUNK_STATUS.UPLOADED,
      sizeBytes: 5 * 1024 * 1024,
      byteOffset: BigInt((chunkNumber - 1) * 5 * 1024 * 1024),
      etag,
      sha256: null,
      uploadedAt: new Date('2026-12-06T00:00:00.000Z'),
    });

    const mockUpload = {
      id: 'upload-1',
      videoId: 'video-1',
      userId: 'user-1',
      status: UPLOAD_STATUS.UPLOADING,
      filename: 'sample-video.mp4',
      sizeBytes: BigInt(15 * 1024 * 1024),
      mimeType: 'video/mp4',
      chunkSize: 5 * 1024 * 1024,
      uploadType: 'MULTIPART' as never,
      tempObjectKey: 'temp/video-1',
      multipartUploadId: 'mp-upload-1',
      totalChunks: 3,
      completedAt: null,
      createdAt: new Date('2026-12-06T00:00:00.000Z'),
      updatedAt: new Date('2026-12-06T00:00:00.000Z'),
      chunks: [
        createChunk(1, '"etag-1"'),
        createChunk(2, '"etag-2"'),
        createChunk(3, '"etag-3"'),
      ],
    };

    it('should complete upload and enqueue transcode job', async () => {
      uploadRepo.findUploadById.mockResolvedValue(mockUpload);
      videoStorage.getPresignedUrl.mockResolvedValue('preSignUrl');
      const mockJob = createMock<Job<TranscodeJob>>({
        id: 'job-1',
      });
      videoProcessingQueue.add.mockResolvedValue(mockJob);

      const res = await service.completeUpload(userId, channelId, uploadId);

      expect(videoStorage.completeUpload).toHaveBeenCalledWith(
        mockUpload.tempObjectKey,
        mockUpload.multipartUploadId,
        [
          { PartNumber: 1, ETag: '"etag-1"' },
          { PartNumber: 2, ETag: '"etag-2"' },
          { PartNumber: 3, ETag: '"etag-3"' },
        ],
      );
      expect(uploadRepo.updateUploadStatus).toHaveBeenCalledWith(
        uploadId,
        UPLOAD_STATUS.UPLOADED,
        { completedAt: expect.any(Date) },
      );
      expect(videoProcessingQueue.add).toHaveBeenCalledWith(
        VIDEO_PROCESSING_JOB_NAME,
        {
          uploadId: mockUpload.id,
          videoId: mockUpload.videoId,
          preSignUrl: 'preSignUrl',
          channelId,
        },
      );
      expect(res).toEqual({
        uploadId,
        videoId: mockUpload.videoId,
        status: UPLOAD_STATUS.UPLOADED,
        queue: mockJob,
        message: 'Upload completed successfully',
      });
    });

    it('should throw BadRequestException when chunks are incomplete', async () => {
      uploadRepo.findUploadById.mockResolvedValue({
        ...mockUpload,
        chunks: [mockUpload.chunks[0]],
      });

      await expect(
        service.completeUpload(userId, channelId, uploadId),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('abortUpload', () => {
    it('should abort upload in storage and repository', async () => {
      uploadRepo.findUploadById.mockResolvedValue(upload);

      const res = await service.abortUpload(userId, channelId, uploadId);

      expect(videoStorage.abortUpload).toHaveBeenCalledWith(
        upload.tempObjectKey,
        upload.multipartUploadId,
      );
      expect(uploadRepo.abortUploadTransaction).toHaveBeenCalledWith({
        uploadId,
        videoId,
        channelId,
      });
      expect(res).toEqual({
        uploadId,
        status: UPLOAD_STATUS.FAILED,
        message:
          'Upload session aborted and temporary data cleaned up successfully',
      });
    });
  });
});
