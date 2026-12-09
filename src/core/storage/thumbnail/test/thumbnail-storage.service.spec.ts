/* eslint-disable @typescript-eslint/unbound-method */
import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { ThumbailService } from '../thumbnail-storage.service';
import { ObjectStorageService } from '~app/infra/object-storage/object-storage.service';
import { createMock, DeepMocked } from '@golevelup/ts-vitest';
import { THUMBNAIL_VIDEO_BUCKET_NAME } from '~app/infra/object-storage/object-storage.constants';

describe('ThumbailService', () => {
  let thumbailService: ThumbailService;
  let objectStorage: DeepMocked<ObjectStorageService>;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [ThumbailService],
    })
      .useMocker((token) => {
        if (typeof token === 'function') {
          return createMock(token);
        }
      })
      .compile();

    thumbailService = module.get(ThumbailService);
    objectStorage = module.get(ObjectStorageService);
  });

  describe('uploadGeneratedThumbnail', () => {
    it('should upload generated video thumnail', async () => {
      const localFilePath: string = './path-to-thumbnail';

      await thumbailService.uploadGeneratedThumbnail(localFilePath);
      expect(objectStorage.uploadGeneratedThumbnail).toHaveBeenCalledTimes(1);
      expect(objectStorage.uploadGeneratedThumbnail).toHaveBeenCalledWith({
        bucketName: THUMBNAIL_VIDEO_BUCKET_NAME,
        localFilePath: localFilePath,
        objectName: 'default',
      });
    });
  });
});
