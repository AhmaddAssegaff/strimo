/* eslint-disable @typescript-eslint/unbound-method */
import type { CompletedPart } from '@aws-sdk/client-s3';
import { createMock, DeepMocked } from '@golevelup/ts-vitest';
import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  TEMP_BUCKET_NAME,
  VIDEO_BUCKET_NAME,
} from '~app/infra/object-storage/object-storage.constants';
import { ObjectStorageService } from '~app/infra/object-storage/object-storage.service';
import { VideoStorageService } from '../video-storage.service';

const MB = 1024 * 1024;
const GB = 1024 * MB;

describe('VideoStorageService', () => {
  let videoStorageService: VideoStorageService;
  let objectStorage: DeepMocked<ObjectStorageService>;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [VideoStorageService],
    })
      .useMocker((token) => {
        if (typeof token === 'function') {
          return createMock(token);
        }
      })
      .compile();

    videoStorageService = module.get(VideoStorageService);
    objectStorage = module.get(ObjectStorageService);
  });

  describe('calculateChunkSize', () => {
    it('should return 8 MB when size is less than or equal to 100 MB', () => {
      expect(videoStorageService.calculateChunkSize(0)).toBe(8 * MB);
      expect(videoStorageService.calculateChunkSize(100 * MB)).toBe(8 * MB);
    });

    it('should return 64 MB when size is greater than 100 MB and up to 1 GB', () => {
      expect(videoStorageService.calculateChunkSize(100 * MB + 1)).toBe(
        64 * MB,
      );
      expect(videoStorageService.calculateChunkSize(1 * GB)).toBe(64 * MB);
    });

    it('should return 128 MB when size is greater than 1 GB and up to 10 GB', () => {
      expect(videoStorageService.calculateChunkSize(1 * GB + 1)).toBe(128 * MB);
      expect(videoStorageService.calculateChunkSize(10 * GB)).toBe(128 * MB);
    });

    it('should return 256 MB when size is greater than 10 GB and up to 100 GB', () => {
      expect(videoStorageService.calculateChunkSize(10 * GB + 1)).toBe(
        256 * MB,
      );
      expect(videoStorageService.calculateChunkSize(100 * GB)).toBe(256 * MB);
    });

    it('should return 512 MB when size is greater than 100 GB', () => {
      expect(videoStorageService.calculateChunkSize(100 * GB + 1)).toBe(
        512 * MB,
      );
    });
  });

  describe('initiateUpload', () => {
    it('should initiate multipart upload in temp bucket and return upload metadata', async () => {
      const uploadId = 'upload-123';
      const mimeType = 'video/mp4';
      const multipartUploadId = 'multipartUploadId';

      objectStorage.initiateMultipartUpload.mockResolvedValue(
        multipartUploadId,
      );

      const result = await videoStorageService.initiateUpload(
        uploadId,
        mimeType,
      );

      expect(objectStorage.initiateMultipartUpload).toHaveBeenCalledTimes(1);
      expect(objectStorage.initiateMultipartUpload).toHaveBeenCalledWith(
        TEMP_BUCKET_NAME,
        uploadId,
        mimeType,
      );
      expect(result).toEqual({
        bucket: TEMP_BUCKET_NAME,
        objectKey: uploadId,
        multipartUploadId,
      });
    });
  });

  describe('getChunkPresignedUrl', () => {
    it('should return presigned url for a single upload part', async () => {
      const objectKey = 'upload-123';
      const multipartUploadId = 'multipartUploadId';
      const partNumber = 2;
      const presignUrlPart = 'presignUrlPart';

      objectStorage.getPresignedUploadPartUrl.mockResolvedValue(presignUrlPart);

      const result = await videoStorageService.getChunkPresignedUrl(
        objectKey,
        multipartUploadId,
        partNumber,
      );

      expect(objectStorage.getPresignedUploadPartUrl).toHaveBeenCalledTimes(1);
      expect(objectStorage.getPresignedUploadPartUrl).toHaveBeenCalledWith(
        TEMP_BUCKET_NAME,
        objectKey,
        multipartUploadId,
        partNumber,
      );
      expect(result).toEqual({
        bucket: TEMP_BUCKET_NAME,
        objectKey,
        multipartUploadId,
        partNumber,
        url: presignUrlPart,
      });
    });
  });

  describe('getChunkPresignedUrls', () => {
    it('should return presigned urls for multiple upload parts', async () => {
      const objectKey = 'upload-123';
      const multipartUploadId = 'multipartUploadId';
      const totalParts = 3;
      const parts = [
        { partNumber: 1, url: 'urlPart1' },
        { partNumber: 2, url: 'urlPart2' },
        { partNumber: 3, url: 'urlPart3' },
      ];

      objectStorage.getPresignedUploadPartUrls.mockResolvedValue(parts);

      const result = await videoStorageService.getChunkPresignedUrls(
        objectKey,
        multipartUploadId,
        totalParts,
      );

      expect(objectStorage.getPresignedUploadPartUrls).toHaveBeenCalledTimes(1);
      expect(objectStorage.getPresignedUploadPartUrls).toHaveBeenCalledWith(
        TEMP_BUCKET_NAME,
        objectKey,
        multipartUploadId,
        totalParts,
      );
      expect(result).toEqual({
        bucket: TEMP_BUCKET_NAME,
        objectKey,
        multipartUploadId,
        parts,
      });
    });
  });

  describe('completeUpload', () => {
    it('should complete multipart upload with provided parts', async () => {
      const objectKey = 'upload-123';
      const multipartUploadId = 'multipartUploadId';
      const parts: CompletedPart[] = [
        { PartNumber: 1, ETag: '"etag-1"' },
        { PartNumber: 2, ETag: '"etag-2"' },
      ];

      await videoStorageService.completeUpload(
        objectKey,
        multipartUploadId,
        parts,
      );

      expect(objectStorage.completeMultipartUpload).toHaveBeenCalledTimes(1);
      expect(objectStorage.completeMultipartUpload).toHaveBeenCalledWith(
        TEMP_BUCKET_NAME,
        objectKey,
        multipartUploadId,
        parts,
      );
    });
  });

  describe('abortUpload', () => {
    it('should abort multipart upload in temp bucket', async () => {
      const objectKey = 'upload-123';
      const multipartUploadId = 'mpu-xyz';

      await videoStorageService.abortUpload(objectKey, multipartUploadId);

      expect(objectStorage.abortMultipartUpload).toHaveBeenCalledTimes(1);
      expect(objectStorage.abortMultipartUpload).toHaveBeenCalledWith(
        TEMP_BUCKET_NAME,
        objectKey,
        multipartUploadId,
      );
    });
  });

  describe('getPresignedUrl', () => {
    it('should return file url from temp bucket', async () => {
      const objectKey = 'upload-123';
      const expectedUrl = 'expectedUrl';

      objectStorage.getFileUrl.mockResolvedValue(expectedUrl);

      const result = await videoStorageService.getPresignedUrl(objectKey);

      expect(objectStorage.getFileUrl).toHaveBeenCalledTimes(1);
      expect(objectStorage.getFileUrl).toHaveBeenCalledWith(
        TEMP_BUCKET_NAME,
        objectKey,
      );
      expect(result).toBe(expectedUrl);
    });
  });

  describe('uploadPackedFile', () => {
    it('should upload packed video file to video bucket', async () => {
      const params = {
        objectKey: 'objectKey',
        filePath: 'filePath',
        contentType: 'contentType',
      };
      const uploadResult = { uploaded: true };

      objectStorage.uploadVideoPacked.mockResolvedValue(uploadResult as never);

      const result = await videoStorageService.uploadPackedFile(params);

      expect(objectStorage.uploadVideoPacked).toHaveBeenCalledTimes(1);
      expect(objectStorage.uploadVideoPacked).toHaveBeenCalledWith({
        bucketName: VIDEO_BUCKET_NAME,
        objectKey: params.objectKey,
        filePath: params.filePath,
        contentType: params.contentType,
      });
      expect(result).toBe(uploadResult);
    });
  });
});
