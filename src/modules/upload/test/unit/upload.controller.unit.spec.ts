/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { UploadController } from '../../upload.controller';
import { UploadService } from '../../upload.service';
import { beforeEach, describe, expect, it } from 'vitest';
import { createMock, DeepMocked } from '@golevelup/ts-vitest';
import { AuthenticatedUser } from '~app/modules/auth/interface/auth.interface';
import { InitiateUploadDto, RecordChunkDto } from '../../dto/upload.dto';
import {
  AbortUploadResult,
  CompleteUploadResult,
  FindPresignedUrlForChunkResult,
  GetUploadStatusResult,
  InitiateUploadResult,
  RecordChunkSuccessResult,
} from '../../interface/upload.interface';
import { Job } from 'bullmq';
import { TranscodeJob } from '~app/core/worker/video-worker/video-worker.constants';

describe('UploadController', () => {
  let controller: UploadController;
  let uploadService: DeepMocked<UploadService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UploadController],
    })
      .useMocker((token) => {
        if (typeof token === 'function') {
          return createMock(token);
        }
      })
      .compile();

    controller = module.get<UploadController>(UploadController);
    uploadService = module.get(UploadService);
  });

  const videoId: string = 'videoId';
  const user: AuthenticatedUser = {
    channelId: 'channelId',
    email: 'email@gmail.com',
    sub: 'userId',
  };
  const initiateUploadDto: InitiateUploadDto = {
    filename: 'filename',
    mimeType: 'mimeType',
    sizeBytes: 100,
  };
  const recordChunkDto: RecordChunkDto = {
    etag: 'etag',
    sha256Base64: 'sha256Base64',
  };
  const uploadId: string = 'uploadId';
  const chunkNumber: number = 1;

  describe('initiate', () => {
    const initiateUploadResult: InitiateUploadResult = {
      multipartUploadId: 'multipartUploadId',
      totalChunks: 10,
      chunkSize: 123,
      uploadId: 'uploadId',
      videoId: 'videoId',
    };

    it('should call uploadService.initiateUpload', async () => {
      uploadService.initiateUpload.mockResolvedValue(initiateUploadResult);

      const res = await controller.initiate(videoId, user, initiateUploadDto);

      expect(uploadService.initiateUpload).toHaveBeenCalledTimes(1);
      expect(uploadService.initiateUpload).toHaveBeenCalledWith(
        videoId,
        user.sub,
        user.channelId,
        initiateUploadDto,
      );
      expect(res).toEqual(initiateUploadResult);
    });
  });

  describe('getPresignedUrl', () => {
    const findPresignedUrlForChunkResult: FindPresignedUrlForChunkResult = {
      uploadId: 'uploadId',
      chunkNumber: 1,
      url: 'url',
    };

    it('should call uploadService.findPresignedUrlForChunk', async () => {
      uploadService.findPresignedUrlForChunk.mockResolvedValue(
        findPresignedUrlForChunkResult,
      );

      const res = await controller.getPresignedUrl(user, uploadId, chunkNumber);

      expect(uploadService.findPresignedUrlForChunk).toHaveBeenCalledTimes(1);
      expect(uploadService.findPresignedUrlForChunk).toHaveBeenCalledWith(
        user.sub,
        uploadId,
        chunkNumber,
      );
      expect(res).toEqual(findPresignedUrlForChunkResult);
    });
  });

  describe('recordChunk', () => {
    const recordChunkSuccessResult: RecordChunkSuccessResult = {
      chunk: {
        chunkNumber: 1,
        uploadId: 'uploadId',
        etag: 'etag',
        sizeBytes: 100,
        byteOffset: 50,
      },
      success: true,
    };

    it('should call uploadService.recordChunkSuccess', async () => {
      uploadService.recordChunkSuccess.mockResolvedValue(
        recordChunkSuccessResult,
      );
      const res = await controller.recordChunk(
        user,
        uploadId,
        chunkNumber,
        recordChunkDto,
      );

      expect(uploadService.recordChunkSuccess).toHaveBeenCalledTimes(1);
      expect(uploadService.recordChunkSuccess).toHaveBeenCalledWith(
        user.sub,
        uploadId,
        chunkNumber,
        recordChunkDto,
      );
      expect(res).toEqual(recordChunkSuccessResult);
    });
  });

  describe('getStatus', () => {
    const getUploadStatusResult: GetUploadStatusResult = {
      uploadId: 'uploadId',
      sizeBytes: 100,
      filename: 'filename',
      status: 'PENDING',
      totalChunks: 10,
      videoId: 'videoId',
      missingChunkNumbers: [1, 2, 3],
      uploadedChunkNumbers: [4],
      uploadedChunksCount: 1,
    };
    it('should call uploadService.getUploadStatus', async () => {
      uploadService.getUploadStatus.mockResolvedValue(getUploadStatusResult);

      const res = await controller.getStatus(user, uploadId);

      expect(uploadService.getUploadStatus).toHaveBeenCalledTimes(1);
      expect(uploadService.getUploadStatus).toHaveBeenCalledWith(
        user.sub,
        uploadId,
      );
      expect(res).toEqual(getUploadStatusResult);
    });
  });

  describe('complete', () => {
    const completeUploadResult: CompleteUploadResult = {
      status: 'PENDING',
      uploadId: 'uploadId',
      videoId: 'videoId',
      message: 'message',
      queue: {} as Job<TranscodeJob>,
    };

    it('should call uploadService.completeUpload', async () => {
      uploadService.completeUpload.mockResolvedValue(completeUploadResult);

      const res = await controller.complete(user, uploadId);

      expect(uploadService.completeUpload).toHaveBeenCalledTimes(1);
      expect(uploadService.completeUpload).toHaveBeenCalledWith(
        user.sub,
        user.channelId,
        uploadId,
      );
      expect(res).toEqual(completeUploadResult);
    });
  });

  describe('abort', () => {
    const abortUploadResult: AbortUploadResult = {
      uploadId: 'uploadId',
      message: 'message',
      status: 'PENDING',
    };

    it('should call uploadService.abortUpload', async () => {
      uploadService.abortUpload.mockResolvedValue(abortUploadResult);
      const res = await controller.abort(user, uploadId);

      expect(uploadService.abortUpload).toHaveBeenCalledTimes(1);
      expect(uploadService.abortUpload).toHaveBeenCalledWith(
        user.sub,
        user.channelId,
        uploadId,
      );
      expect(res).toEqual(abortUploadResult);
    });
  });
});
