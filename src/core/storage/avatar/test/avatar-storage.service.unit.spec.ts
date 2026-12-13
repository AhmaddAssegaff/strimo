/* eslint-disable @typescript-eslint/unbound-method */
import { createMock, DeepMocked } from '@golevelup/ts-vitest';
import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AvatarProcessorService } from '~app/core/processors/avatar/avatar-processor.service';
import {
  AVATAR_BUCKET_NAME,
  DEFAULT_AVATAR_OBJECT_KEY,
} from '~app/infra/object-storage/object-storage.constants';
import { ObjectStorageService } from '~app/infra/object-storage/object-storage.service';
import { AvatarStorageService } from '../avatar-storage.service';

describe('AvatarStorageService', () => {
  let avatarStorageService: AvatarStorageService;
  let objectStorage: DeepMocked<ObjectStorageService>;
  let avatarProcessor: DeepMocked<AvatarProcessorService>;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [AvatarStorageService],
    })
      .useMocker((token) => {
        if (typeof token === 'function') {
          return createMock(token);
        }
      })
      .compile();

    avatarStorageService = module.get(AvatarStorageService);
    objectStorage = module.get(ObjectStorageService);
    avatarProcessor = module.get(AvatarProcessorService);
  });

  describe('processAndUpload', () => {
    const channelId = 'channel-123';
    const file = {
      fieldname: 'avatar',
      originalname: 'avatar.png',
      mimetype: 'image/png',
      size: 5,
      buffer: Buffer.from('raw-png'),
    } as Express.Multer.File;

    it('should process avatar and upload webp file to object storage', async () => {
      const processedBuffer = Buffer.from('processed-webp-data');
      avatarProcessor.process.mockResolvedValue(processedBuffer);

      await avatarStorageService.processAndUpload(channelId, file);

      expect(avatarProcessor.process).toHaveBeenCalledTimes(1);
      expect(avatarProcessor.process).toHaveBeenCalledWith(file.buffer);
      expect(objectStorage.uploadFile).toHaveBeenCalledTimes(1);
      expect(objectStorage.uploadFile).toHaveBeenCalledWith(
        AVATAR_BUCKET_NAME,
        channelId,
        {
          ...file,
          buffer: processedBuffer,
          size: processedBuffer.length,
          mimetype: 'image/webp',
        },
      );
    });

    it('should propagate error when avatar processing fails', async () => {
      avatarProcessor.process.mockRejectedValue(new Error('Invalid image'));

      await expect(
        avatarStorageService.processAndUpload(channelId, file),
      ).rejects.toThrow('Invalid image');
      expect(objectStorage.uploadFile).not.toHaveBeenCalled();
    });
  });

  describe('getAvatarUrl', () => {
    it('should return presigned or public url from object storage', async () => {
      const objectName = 'channel-123';
      const expectedUrl = 'https://cdn.example.com/avatars/channel-123';
      objectStorage.getFileUrl.mockResolvedValue(expectedUrl);

      const result = await avatarStorageService.getAvatarUrl(objectName);

      expect(objectStorage.getFileUrl).toHaveBeenCalledTimes(1);
      expect(objectStorage.getFileUrl).toHaveBeenCalledWith(
        AVATAR_BUCKET_NAME,
        objectName,
      );
      expect(result).toBe(expectedUrl);
    });
  });

  describe('deleteAvatar', () => {
    it('should delete avatar from object storage when objectName is provided', async () => {
      const objectName = 'channel-123';

      await avatarStorageService.deleteAvatar(objectName);

      expect(objectStorage.deleteFile).toHaveBeenCalledTimes(1);
      expect(objectStorage.deleteFile).toHaveBeenCalledWith(
        AVATAR_BUCKET_NAME,
        objectName,
      );
    });

    it('should do nothing when objectName is empty', async () => {
      await avatarStorageService.deleteAvatar('');

      expect(objectStorage.deleteFile).not.toHaveBeenCalled();
    });
  });

  describe('getDefaultKey', () => {
    it('should return default avatar object key', () => {
      const result = avatarStorageService.getDefaultKey();

      expect(result).toBe(DEFAULT_AVATAR_OBJECT_KEY);
    });
  });
});
