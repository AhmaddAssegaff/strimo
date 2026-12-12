/* eslint-disable @typescript-eslint/unbound-method */
import { createMock, DeepMocked } from '@golevelup/ts-vitest';
import { Test } from '@nestjs/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TEMP_BUCKET_NAME } from '~app/infra/object-storage/object-storage.constants';
import { ObjectStorageService } from '~app/infra/object-storage/object-storage.service';
import { TempStorageService } from '../temp-storage.service';

const MAX_AGE_TEMP_FILE = 24 * 60 * 60 * 1000;

describe('TempStorageService', () => {
  let tempStorageService: TempStorageService;
  let objectStorage: DeepMocked<ObjectStorageService>;

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-09T12:00:00.000Z'));

    const module = await Test.createTestingModule({
      providers: [TempStorageService],
    })
      .useMocker((token) => {
        if (typeof token === 'function') {
          return createMock(token);
        }
      })
      .compile();

    tempStorageService = module.get(TempStorageService);
    objectStorage = module.get(ObjectStorageService);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  describe('cleanUpBucketTemp', () => {
    it('should delete only objects with age greater than or equal to max age', async () => {
      const now = Date.now();

      objectStorage.listObject.mockResolvedValue({
        Contents: [
          {
            Key: 'expired-exact.tmp',
            LastModified: new Date(now - MAX_AGE_TEMP_FILE),
          },
          {
            Key: 'expired-older.tmp',
            LastModified: new Date(now - MAX_AGE_TEMP_FILE - 5000),
          },
          {
            Key: 'fresh-object.tmp',
            LastModified: new Date(now - MAX_AGE_TEMP_FILE + 1000),
          },
          {
            Key: undefined,
            LastModified: new Date(now - MAX_AGE_TEMP_FILE - 1000),
          },
          {
            Key: 'missing-date.tmp',
            LastModified: undefined,
          },
        ],
      } as never);

      await tempStorageService.cleanUpBucketTemp();

      expect(objectStorage.listObject).toHaveBeenCalledTimes(1);
      expect(objectStorage.listObject).toHaveBeenCalledWith({
        bucketName: TEMP_BUCKET_NAME,
      });

      expect(objectStorage.deleteObjects).toHaveBeenCalledTimes(1);
      expect(objectStorage.deleteObjects).toHaveBeenCalledWith({
        bucketName: TEMP_BUCKET_NAME,
        objectList: [
          { Key: 'expired-exact.tmp' },
          { Key: 'expired-older.tmp' },
        ],
      });
    });

    it('should not call deleteObjects when no objects have reached max age', async () => {
      const now = Date.now();

      objectStorage.listObject.mockResolvedValue({
        Contents: [
          {
            Key: 'recent-1.tmp',
            LastModified: new Date(now - 60 * 60 * 1000),
          },
          {
            Key: 'recent-2.tmp',
            LastModified: new Date(now - MAX_AGE_TEMP_FILE + 1),
          },
        ],
      } as never);

      await tempStorageService.cleanUpBucketTemp();

      expect(objectStorage.listObject).toHaveBeenCalledTimes(1);
      expect(objectStorage.listObject).toHaveBeenCalledWith({
        bucketName: TEMP_BUCKET_NAME,
      });
      expect(objectStorage.deleteObjects).not.toHaveBeenCalled();
    });
  });
});
