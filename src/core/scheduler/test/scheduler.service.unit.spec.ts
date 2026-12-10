/* eslint-disable @typescript-eslint/unbound-method */
import { createMock, DeepMocked } from '@golevelup/ts-vitest';
import { Test } from '@nestjs/testing';
import { PinoLogger } from 'nestjs-pino';
import type { Stats } from 'node:fs';
import { readdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TempStorageService } from '~app/core/storage/temp/temp-storage.service';
import { SchedulerService } from '../scheduler.service';

vi.mock('node:fs/promises', () => ({
  readdir: vi.fn(),
  stat: vi.fn(),
  rm: vi.fn(),
}));

const TEMP_DIR = path.resolve('.temp');
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

describe('SchedulerService', () => {
  let schedulerService: SchedulerService;
  let pino: DeepMocked<PinoLogger>;
  let tempStorage: DeepMocked<TempStorageService>;

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-09T12:00:00.000Z'));

    const module = await Test.createTestingModule({
      providers: [SchedulerService],
    })
      .useMocker((token) => {
        if (typeof token === 'function') {
          return createMock() as unknown;
        }
      })
      .compile();

    schedulerService = module.get(SchedulerService);
    pino = module.get(PinoLogger);
    tempStorage = module.get(TempStorageService);

    pino.info = vi.fn();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  describe('cleanupLocalTempFiles', () => {
    it('should remove directories older than or equal to max age and skip files or newer directories', async () => {
      const now = Date.now();

      const mockEntries = [
        { name: 'old-job', isDirectory: () => true },
        { name: 'fresh-job', isDirectory: () => true },
        { name: 'notes.txt', isDirectory: () => false },
      ] as unknown as Awaited<ReturnType<typeof readdir>>;

      vi.mocked(readdir).mockResolvedValue(mockEntries);

      vi.mocked(stat).mockImplementation((targetPath) => {
        const oldStats = { mtimeMs: now - MAX_AGE_MS } as unknown as Stats;
        const freshStats = {
          mtimeMs: now - MAX_AGE_MS + 1000,
        } as unknown as Stats;

        if (targetPath === path.join(TEMP_DIR, 'old-job')) {
          return Promise.resolve(oldStats);
        }
        return Promise.resolve(freshStats);
      });

      await schedulerService.cleanupLocalTempFiles();

      expect(pino.info).toHaveBeenCalledWith(
        'Running Corn job cleanup local temp files',
      );
      expect(rm).toHaveBeenCalledTimes(1);
      expect(rm).toHaveBeenCalledWith(path.join(TEMP_DIR, 'old-job'), {
        recursive: true,
        force: true,
      });
    });

    it('should propagate error when reading temp directory fails', async () => {
      vi.mocked(readdir).mockRejectedValue(new Error('ENOENT'));

      await expect(schedulerService.cleanupLocalTempFiles()).rejects.toThrow(
        'ENOENT',
      );
    });
  });

  describe('cleanUpBucketTempFiles', () => {
    it('should log and delegate cleanup to tempStorage service', async () => {
      await schedulerService.cleanUpBucketTempFiles();

      expect(pino.info).toHaveBeenCalledWith(
        'Running Corn job cleanup bucket temp files',
      );
      expect(tempStorage.cleanUpBucketTemp).toHaveBeenCalledTimes(1);
    });
  });

  describe('cleanupTempFiles', () => {
    it('should run local and bucket temp cleanup in parallel', async () => {
      const localSpy = vi
        .spyOn(schedulerService, 'cleanupLocalTempFiles')
        .mockResolvedValue(undefined);
      const bucketSpy = vi
        .spyOn(schedulerService, 'cleanUpBucketTempFiles')
        .mockResolvedValue(undefined);

      await schedulerService.cleanupTempFiles();

      expect(localSpy).toHaveBeenCalledTimes(1);
      expect(bucketSpy).toHaveBeenCalledTimes(1);
    });
  });
});
