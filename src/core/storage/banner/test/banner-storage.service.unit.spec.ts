/* eslint-disable @typescript-eslint/unbound-method */
import { createMock, DeepMocked } from '@golevelup/ts-vitest';
import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  BANNER_BUCKET_NAME,
  DEFAULT_BANNER_OBJECT_KEY,
} from '~app/infra/object-storage/object-storage.constants';
import { ObjectStorageService } from '~app/infra/object-storage/object-storage.service';
import { BannerStorageService } from '../banner-storage.service';
import { BannerProcessorService } from '~app/core/processors/banner/banner-processor.service';

describe('BannerStorageService', () => {
  let bannerStorageService: BannerStorageService;
  let objectStorage: DeepMocked<ObjectStorageService>;
  let bannerProcessor: DeepMocked<BannerProcessorService>;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [BannerStorageService],
    })
      .useMocker((token) => {
        if (typeof token === 'function') {
          return createMock(token);
        }
      })
      .compile();

    bannerStorageService = module.get(BannerStorageService);
    objectStorage = module.get(ObjectStorageService);
    bannerProcessor = module.get(BannerProcessorService);
  });

  describe('processAndUpload', () => {
    const channelId = 'channel-123';
    const file = {
      fieldname: 'banner',
      originalname: 'banner.png',
      mimetype: 'image/png',
      size: 5,
      buffer: Buffer.from('raw-png'),
    } as Express.Multer.File;

    it('should process banner and upload webp file to object storage', async () => {
      const processedBuffer = Buffer.from('processed-webp-data');
      bannerProcessor.process.mockResolvedValue(processedBuffer);

      await bannerStorageService.processAndUpload(channelId, file);

      expect(bannerProcessor.process).toHaveBeenCalledTimes(1);
      expect(bannerProcessor.process).toHaveBeenCalledWith(file.buffer);
      expect(objectStorage.uploadFile).toHaveBeenCalledTimes(1);
      expect(objectStorage.uploadFile).toHaveBeenCalledWith(
        BANNER_BUCKET_NAME,
        channelId,
        {
          ...file,
          originalname: 'banner.webp',
          buffer: processedBuffer,
          size: processedBuffer.length,
          mimetype: 'image/webp',
        },
      );
    });

    it('should propagate error when banner processing fails', async () => {
      bannerProcessor.process.mockRejectedValue(new Error('Invalid image'));

      await expect(
        bannerStorageService.processAndUpload(channelId, file),
      ).rejects.toThrow('Invalid image');
      expect(objectStorage.uploadFile).not.toHaveBeenCalled();
    });
  });

  describe('getBannerUrl', () => {
    it('should return presigned or public url from object storage', async () => {
      const objectName = 'channel-123';
      const expectedUrl = 'https://cdn.example.com/avatars/channel-123';
      objectStorage.getFileUrl.mockResolvedValue(expectedUrl);

      const result = await bannerStorageService.getBannerUrl(objectName);

      expect(objectStorage.getFileUrl).toHaveBeenCalledTimes(1);
      expect(objectStorage.getFileUrl).toHaveBeenCalledWith(
        BANNER_BUCKET_NAME,
        objectName,
      );
      expect(result).toBe(expectedUrl);
    });
  });

  describe('deleteBanner', () => {
    it('should delete banner from object storage when objectName is not null', async () => {
      const objectName = 'channel-123';

      await bannerStorageService.deleteBanner(objectName);

      expect(objectStorage.deleteFile).toHaveBeenCalledTimes(1);
      expect(objectStorage.deleteFile).toHaveBeenCalledWith(
        BANNER_BUCKET_NAME,
        objectName,
      );
    });

    it('should do nothing when objectName is empty', async () => {
      await bannerStorageService.deleteBanner('');

      expect(objectStorage.deleteFile).not.toHaveBeenCalled();
    });
  });

  describe('getDefaultKey', () => {
    it('should return default Banner object key', () => {
      const result = bannerStorageService.getDefaultKey();

      expect(result).toBe(DEFAULT_BANNER_OBJECT_KEY);
    });
  });
});
