import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '~app/app.module';
import { StreamService } from '../../stream.service';
import { PrismaService } from '~app/infra/prisma/prisma.service';
import { VIDEO_STATUS, VIDEO_VISIBILITY } from '@prisma/client';
import createTestVideo from '~test/factories/video/video.factory';

describe('StreamService', () => {
  let app: INestApplication;
  let streamService: StreamService;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();

    streamService = moduleRef.get(StreamService);
    prisma = moduleRef.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('authorizedStream', () => {
    it('returns video policy for a ready public video', async () => {
      const { video } = await createTestVideo(prisma, {
        status: VIDEO_STATUS.READY,
        visibility: VIDEO_VISIBILITY.PUBLIC,
      });

      const result = await streamService.authorizedStream(video.id);

      expect(result).not.toBeNull();
      expect(result?.status).toBe(VIDEO_STATUS.READY);
      expect(result?.visibility).toBe(VIDEO_VISIBILITY.PUBLIC);
    });

    it('throws ForbiddenException for a draft video', async () => {
      const { video } = await createTestVideo(prisma, {
        status: VIDEO_STATUS.DRAFT,
        visibility: VIDEO_VISIBILITY.PUBLIC,
      });

      await expect(streamService.authorizedStream(video.id)).rejects.toThrow();
    });

    it('throws ForbiddenException for a private video', async () => {
      const { video } = await createTestVideo(prisma, {
        status: VIDEO_STATUS.READY,
        visibility: VIDEO_VISIBILITY.PRIVATE,
      });

      await expect(streamService.authorizedStream(video.id)).rejects.toThrow();
    });

    it('throws ForbiddenException for a non-existent video', async () => {
      await expect(
        streamService.authorizedStream('00000000-0000-0000-0000-000000000000'),
      ).rejects.toThrow();
    });
  });
});
