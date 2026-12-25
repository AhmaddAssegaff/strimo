import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Test } from '@nestjs/testing';
import { AppModule } from '~app/app.module';
import { PrismaService } from '~app/infra/prisma/prisma.service';
import { VIDEO_STATUS, VIDEO_VISIBILITY } from '@prisma/client';
import createTestVideo from '~test/factories/video/video.factory';

describe('Stream (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    const { VersioningType } = await import('@nestjs/common');
    app.enableVersioning({
      type: VersioningType.URI,
      defaultVersion: '1',
    });
    await app.init();

    prisma = moduleRef.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns X-Accel-Redirect for a ready public video', async () => {
    const { video } = await createTestVideo(prisma, {
      status: VIDEO_STATUS.READY,
      visibility: VIDEO_VISIBILITY.PUBLIC,
    });

    const res = await request(app.getHttpServer())
      .get(`/api/v1/stream/${video.id}/index.m3u8`)
      .expect(200);

    expect(res.headers['x-accel-redirect']).toBe(
      `/videos/${video.id}/index.m3u8`,
    );
  });

  it('returns 403 for a draft video', async () => {
    const { video } = await createTestVideo(prisma, {
      status: VIDEO_STATUS.DRAFT,
      visibility: VIDEO_VISIBILITY.PUBLIC,
    });

    await request(app.getHttpServer())
      .get(`/api/v1/stream/${video.id}/index.m3u8`)
      .expect(403);
  });

  it('returns 403 for a private video', async () => {
    const { video } = await createTestVideo(prisma, {
      status: VIDEO_STATUS.READY,
      visibility: VIDEO_VISIBILITY.PRIVATE,
    });

    await request(app.getHttpServer())
      .get(`/api/v1/stream/${video.id}/index.m3u8`)
      .expect(403);
  });

  it('returns 403 for a non-existent video', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/stream/00000000-0000-0000-0000-000000000000/index.m3u8')
      .expect(403);
  });

  it('returns 400 for invalid videoId', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/stream/not-a-uuid/index.m3u8')
      .expect(400);
  });
});
