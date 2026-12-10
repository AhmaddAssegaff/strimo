/* eslint-disable @typescript-eslint/unbound-method */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */

import { describe, it, expect, beforeEach } from 'vitest';
import { createMock, DeepMocked } from '@golevelup/ts-vitest';
import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';

import { StreamService } from '../../stream.service';
import { RedisService } from '~app/infra/redis/redis.service';
import { CACHE_KEY } from '~app/infra/redis/redis.constants';
import { StreamRepository } from '../../stream.repository';
import { VideoResult } from '../../interface/stream.interface';

describe('StreamService', () => {
  let service: StreamService;
  let redis: DeepMocked<RedisService>;
  let streamRepo: DeepMocked<StreamRepository>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [StreamService],
    })
      .useMocker((token) => {
        if (typeof token === 'function') {
          return createMock(token);
        }
      })
      .compile();

    service = module.get(StreamService);
    redis = module.get(RedisService);
    streamRepo = module.get(StreamRepository);
  });

  const videoId = 'videoId';
  const cache = CACHE_KEY.video.session(videoId);
  const video: VideoResult = {
    status: 'READY',
    visibility: 'PUBLIC',
  };

  describe('authorizedStream', () => {
    it('should call redis.lazyLoadCache with correct arguments', async () => {
      await service.authorizedStream(videoId);

      expect(redis.lazyLoadCache).toHaveBeenCalledTimes(1);
      expect(redis.lazyLoadCache).toHaveBeenCalledWith({
        cacheKey: cache.key,
        load: expect.any(Function),
        opts: {
          ttlSeconds: cache.ttlSeconds,
        },
      });
    });

    it('should load video policy from repository on cache miss', async () => {
      streamRepo.selectVideoPolicy.mockResolvedValue(video);

      redis.lazyLoadCache.mockImplementation(async ({ load }) => {
        return load();
      });

      const result = await service.authorizedStream(videoId);

      expect(result).toEqual(video);

      expect(redis.lazyLoadCache).toHaveBeenCalledTimes(1);

      expect(streamRepo.selectVideoPolicy).toHaveBeenCalledTimes(1);
      expect(streamRepo.selectVideoPolicy).toHaveBeenCalledWith(videoId);
    });

    it('should throw ForbiddenException when video session not found', async () => {
      redis.lazyLoadCache.mockResolvedValue(null);

      await expect(service.authorizedStream(videoId)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });
});
