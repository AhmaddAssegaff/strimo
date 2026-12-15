/* eslint-disable @typescript-eslint/unbound-method */
import { createMock, DeepMocked } from '@golevelup/ts-vitest';
import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { ProfilePictureProcessorService } from '~app/core/processors/profile-pricture/profile-picture.processor.service';
import {
  DEFAULT_PROFILE_PIC_OBJECT_KEY,
  PROFILE_PICTURE_BUCKET_NAME,
} from '~app/infra/object-storage/object-storage.constants';
import { ObjectStorageService } from '~app/infra/object-storage/object-storage.service';
import { ProfilePictureStorageService } from '../profile-picture-storage.service';

describe('ProfilePictureStorageService', () => {
  let profilePictureStorageService: ProfilePictureStorageService;
  let objectStorage: DeepMocked<ObjectStorageService>;
  let profilePictureProcessor: DeepMocked<ProfilePictureProcessorService>;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [ProfilePictureStorageService],
    })
      .useMocker((token) => {
        if (typeof token === 'function') {
          return createMock(token);
        }
      })
      .compile();

    profilePictureStorageService = module.get(ProfilePictureStorageService);
    objectStorage = module.get(ObjectStorageService);
    profilePictureProcessor = module.get(ProfilePictureProcessorService);
  });

  describe('processAndUpload', () => {
    const userId = 'user-123';
    const file = {
      fieldname: 'profilePicture',
      originalname: 'profile.png',
      mimetype: 'image/png',
      size: 7,
      buffer: Buffer.from('raw-png'),
    } as Express.Multer.File;

    it('should adjust aspect ratio, convert to webp, upload, and return objectName and presignedUrl', async () => {
      const resizedBuffer = Buffer.from('resized-png-data');
      const webpBuffer = Buffer.from('converted-webp-data');
      const expectedUrl = 'https://cdn.example.com/profiles/user-123';

      profilePictureProcessor.adjustAspectRatio.mockResolvedValue(
        resizedBuffer,
      );
      profilePictureProcessor.convertToWebp.mockResolvedValue(webpBuffer);
      objectStorage.getFileUrl.mockResolvedValue(expectedUrl);

      const result = await profilePictureStorageService.processAndUpload(
        userId,
        file,
      );

      expect(profilePictureProcessor.adjustAspectRatio).toHaveBeenCalledTimes(
        1,
      );
      expect(profilePictureProcessor.adjustAspectRatio).toHaveBeenCalledWith(
        file.buffer,
      );

      expect(profilePictureProcessor.convertToWebp).toHaveBeenCalledTimes(1);
      expect(profilePictureProcessor.convertToWebp).toHaveBeenCalledWith(
        resizedBuffer,
      );

      expect(objectStorage.uploadFile).toHaveBeenCalledTimes(1);
      expect(objectStorage.uploadFile).toHaveBeenCalledWith(
        PROFILE_PICTURE_BUCKET_NAME,
        userId,
        {
          ...file,
          buffer: webpBuffer,
          size: webpBuffer.length,
          mimetype: 'image/webp',
          originalname: 'profile.webp',
        },
      );

      expect(objectStorage.getFileUrl).toHaveBeenCalledTimes(1);
      expect(objectStorage.getFileUrl).toHaveBeenCalledWith(
        PROFILE_PICTURE_BUCKET_NAME,
        userId,
      );

      expect(result).toEqual({
        objectName: userId,
        presignedUrl: expectedUrl,
      });
    });

    it('should propagate error and skip upload when aspect ratio adjustment fails', async () => {
      profilePictureProcessor.adjustAspectRatio.mockRejectedValue(
        new Error('Resize failed'),
      );

      await expect(
        profilePictureStorageService.processAndUpload(userId, file),
      ).rejects.toThrow('Resize failed');

      expect(profilePictureProcessor.convertToWebp).not.toHaveBeenCalled();
      expect(objectStorage.uploadFile).not.toHaveBeenCalled();
      expect(objectStorage.getFileUrl).not.toHaveBeenCalled();
    });

    it('should propagate error and skip upload when webp conversion fails', async () => {
      profilePictureProcessor.adjustAspectRatio.mockResolvedValue(
        Buffer.from('resized-png-data'),
      );
      profilePictureProcessor.convertToWebp.mockRejectedValue(
        new Error('WebP conversion failed'),
      );

      await expect(
        profilePictureStorageService.processAndUpload(userId, file),
      ).rejects.toThrow('WebP conversion failed');

      expect(objectStorage.uploadFile).not.toHaveBeenCalled();
      expect(objectStorage.getFileUrl).not.toHaveBeenCalled();
    });
  });

  describe('getProfilePictureUrl', () => {
    it('should return presigned or public url from object storage', async () => {
      const objectName = 'user-123';
      const expectedUrl = 'https://cdn.example.com/user/user-123';

      objectStorage.getFileUrl.mockResolvedValue(expectedUrl);

      const res =
        await profilePictureStorageService.getProfilePictureUrl(objectName);

      expect(objectStorage.getFileUrl).toHaveBeenCalledTimes(1);
      expect(objectStorage.getFileUrl).toHaveBeenCalledWith(
        PROFILE_PICTURE_BUCKET_NAME,
        objectName,
      );
      expect(res).toEqual(expectedUrl);
    });
  });

  describe('deleteProfilePicture', () => {
    it('should delete profile picture from object storage when objectName is not null', async () => {
      const objectName = 'user-123';

      await profilePictureStorageService.deleteProfilePicture(objectName);

      expect(objectStorage.deleteFile).toHaveBeenCalledTimes(1);
      expect(objectStorage.deleteFile).toHaveBeenCalledWith(
        PROFILE_PICTURE_BUCKET_NAME,
        objectName,
      );
    });

    it('should do nothing when objectName is empty', async () => {
      await profilePictureStorageService.deleteProfilePicture('');

      expect(objectStorage.deleteFile).not.toHaveBeenCalled();
    });
  });

  describe('getDefaultKey', () => {
    it('should return default profile-pricture object key', () => {
      const result = profilePictureStorageService.getDefaultKey();

      expect(result).toBe(DEFAULT_PROFILE_PIC_OBJECT_KEY);
    });
  });
});
