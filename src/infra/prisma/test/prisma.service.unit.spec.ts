/* eslint-disable @typescript-eslint/unbound-method */
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CONSTANTS } from '~app/config';
import { PrismaService } from '../prisma.service';

describe('PrismaService', () => {
  let prismaService: PrismaService;
  let configService: { getOrThrow: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    vi.clearAllMocks();

    configService = {
      getOrThrow: vi.fn().mockReturnValue(CONSTANTS.DB.DATABASE_URL),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        PrismaService,
        {
          provide: ConfigService,
          useValue: configService,
        },
      ],
    }).compile();

    prismaService = moduleRef.get(PrismaService);

    vi.spyOn(prismaService, '$connect').mockResolvedValue(undefined);
    vi.spyOn(prismaService, '$disconnect').mockResolvedValue(undefined);
    vi.spyOn(prismaService, '$queryRaw').mockResolvedValue([{ '?column?': 1 }]);
  });

  it('should read DATABASE_URL from ConfigService on construction', () => {
    expect(configService.getOrThrow).toHaveBeenCalledWith(
      CONSTANTS.DB.DATABASE_URL,
    );
    expect(prismaService).toBeDefined();
  });

  describe('onModuleInit', () => {
    it('should call $connect', async () => {
      await prismaService.onModuleInit();

      expect(prismaService.$connect).toHaveBeenCalledTimes(1);
    });
  });

  describe('onModuleDestroy', () => {
    it('should call $disconnect', async () => {
      await prismaService.onModuleDestroy();

      expect(prismaService.$disconnect).toHaveBeenCalledTimes(1);
    });
  });

  describe('ping', () => {
    it('should execute SELECT 1 via $queryRaw', async () => {
      await prismaService.ping();

      expect(prismaService.$queryRaw).toHaveBeenCalledTimes(1);
    });

    it('should propagate error when $queryRaw fails', async () => {
      vi.spyOn(prismaService, '$queryRaw').mockRejectedValueOnce(
        new Error('DB down'),
      );

      await expect(prismaService.ping()).rejects.toThrow('DB down');
    });
  });
});
