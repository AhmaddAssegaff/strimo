import { Test } from '@nestjs/testing';
import { PinoLogger } from 'nestjs-pino';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CACHE_REDIS_CLIENT } from '~app/infra/redis/redis.constants';
import { RedisService } from '../redis.service';

describe('RedisService', () => {
  let redisService: RedisService;
  let pino: { info: ReturnType<typeof vi.fn> };
  let redisClient: {
    quit: ReturnType<typeof vi.fn>;
    ping: ReturnType<typeof vi.fn>;
    get: ReturnType<typeof vi.fn>;
    set: ReturnType<typeof vi.fn>;
    del: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    redisClient = {
      quit: vi.fn().mockResolvedValue('OK'),
      ping: vi.fn().mockResolvedValue('PONG'),
      get: vi.fn(),
      set: vi.fn().mockResolvedValue('OK'),
      del: vi.fn().mockResolvedValue(1),
    };

    pino = {
      info: vi.fn(),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        RedisService,
        {
          provide: CACHE_REDIS_CLIENT,
          useValue: redisClient,
        },
        {
          provide: PinoLogger,
          useValue: pino,
        },
      ],
    }).compile();

    redisService = moduleRef.get(RedisService);
    pino = moduleRef.get(PinoLogger);
  });

  describe('onApplicationShutdown', () => {
    it('should log info and quit redis when signal is SIGTERM', async () => {
      await redisService.onApplicationShutdown('SIGTERM');

      expect(pino.info).toHaveBeenCalledWith('Application shutting down');
      expect(redisClient.quit).toHaveBeenCalledTimes(1);
    });

    it('should quit redis without info log for other signals', async () => {
      await redisService.onApplicationShutdown('SIGINT');

      expect(pino.info).not.toHaveBeenCalled();
      expect(redisClient.quit).toHaveBeenCalledTimes(1);
    });
  });

  describe('ping', () => {
    it('should return PONG from redis', async () => {
      const result = await redisService.ping();

      expect(redisClient.ping).toHaveBeenCalledTimes(1);
      expect(result).toBe('PONG');
    });
  });

  describe('get', () => {
    it('should return parsed JSON value when key exists', async () => {
      const payload = { id: 1, name: 'Strimo' };
      redisClient.get.mockResolvedValueOnce(JSON.stringify(payload));

      const result = await redisService.get<{ id: number; name: string }>(
        'user:1',
      );

      expect(redisClient.get).toHaveBeenCalledWith('user:1');
      expect(result).toEqual({ id: 1, name: 'Strimo' });
    });

    it('should return null when key does not exist', async () => {
      redisClient.get.mockResolvedValue(null);

      const result = await redisService.get('missing-key');

      expect(result).toBeNull();
    });

    it('should return null when stored value is invalid JSON', async () => {
      redisClient.get.mockResolvedValue('{invalid-json');

      const result = await redisService.get('corrupt-key');

      expect(result).toBeNull();
    });

    it('should return null when redis.get throws an error', async () => {
      redisClient.get.mockRejectedValue(new Error('Connection lost'));

      const result = await redisService.get('error-key');

      expect(result).toBeNull();
    });
  });

  describe('set', () => {
    it('should set serialized value without TTL when ttlSeconds is omitted', async () => {
      await redisService.set('k1', { ok: true });

      expect(redisClient.set).toHaveBeenCalledWith(
        'k1',
        JSON.stringify({ ok: true }),
      );
    });

    it('should set serialized value with EX and TTL when ttlSeconds is provided', async () => {
      await redisService.set('k2', 'hello', 60);

      expect(redisClient.set).toHaveBeenCalledWith(
        'k2',
        JSON.stringify('hello'),
        'EX',
        60,
      );
    });
  });

  describe('del', () => {
    it('should delete key and return deleted count', async () => {
      redisClient.del.mockResolvedValue(1);

      const result = await redisService.del('k1');

      expect(redisClient.del).toHaveBeenCalledWith('k1');
      expect(result).toBe(1);
    });
  });

  describe('lazyLoadCache', () => {
    it('should return cached value and not call load when cache hit', async () => {
      redisClient.get.mockResolvedValue(JSON.stringify('cached-data'));
      const load = vi.fn().mockResolvedValue('fresh-data');

      const result = await redisService.lazyLoadCache({
        cacheKey: 'stream:1',
        load,
        opts: { ttlSeconds: 120 },
      });

      expect(result).toBe('cached-data');
      expect(load).not.toHaveBeenCalled();
      expect(redisClient.set).not.toHaveBeenCalled();
    });

    it('should call load and populate cache when cache miss', async () => {
      redisClient.get.mockResolvedValue(null);
      const load = vi.fn().mockResolvedValue({ title: 'Live Room' });

      const result = await redisService.lazyLoadCache({
        cacheKey: 'room:1',
        load,
        opts: { ttlSeconds: 300 },
      });

      await Promise.resolve();
      await Promise.resolve();

      expect(result).toEqual({ title: 'Live Room' });
      expect(load).toHaveBeenCalledTimes(1);
      expect(redisClient.set).toHaveBeenCalledWith(
        'room:1',
        JSON.stringify({ title: 'Live Room' }),
        'EX',
        300,
      );
    });
  });
});
