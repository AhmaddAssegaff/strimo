import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestChannel } from '~test/factories/channel/channel.factory';
import {
  createE2eContext,
  createInvalidFile,
  createTestPngFile,
  E2eContext,
} from '~test/helper/e2e.helper';
import { UpdateChannelDto } from '../../dto/update-channel.dto';

describe('Channel', () => {
  let ctx: E2eContext;

  beforeAll(async () => {
    ctx = await createE2eContext();
  });

  afterAll(async () => {
    await ctx?.app?.close();
  });

  describe('GET /api/v1/channel/me', () => {
    it('should return user channel when authenticated', async () => {
      const accessToken = await ctx.getAccessToken();

      const res = await request(ctx.app.getHttpServer())
        .get('/api/v1/channel/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(res.body).toBeDefined();
    });

    it('should return 401 when unauthenticated', async () => {
      await request(ctx.app.getHttpServer())
        .get('/api/v1/channel/me')
        .expect(401);
    });
  });

  describe('GET /api/v1/channel/:channelId', () => {
    it('should return channel when id exists', async () => {
      const { channel } = await createTestChannel(ctx.prisma);

      await request(ctx.app.getHttpServer())
        .get(`/api/v1/channel/${channel.id}`)
        .expect(200);
    });

    it('should return 400 when id is not a valid UUID', async () => {
      await request(ctx.app.getHttpServer())
        .get('/api/v1/channel/not-a-valid-uuid')
        .expect(400);
    });

    it('should return 404 when id does not exist', async () => {
      const nonExistentUuid = '2f9eebf5-3d98-42fe-abdf-4335716bcc2b';

      await request(ctx.app.getHttpServer())
        .get(`/api/v1/channel/${nonExistentUuid}`)
        .expect(404);
    });
  });

  describe('PUT /api/v1/channel', () => {
    it('should update user channel when authenticated', async () => {
      const accessToken = await ctx.getAccessToken();
      const dto: UpdateChannelDto = {
        description: 'new description',
        title: 'new title',
      };

      await request(ctx.app.getHttpServer())
        .put('/api/v1/channel')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(dto)
        .expect(200);
    });

    it('should return 401 un when unauthenticated', async () => {
      const dto: UpdateChannelDto = {
        description: 'new description',
        title: 'new title',
      };

      await request(ctx.app.getHttpServer())
        .put('/api/v1/channel')
        .send(dto)
        .expect(401);
    });

    it('should return 400 when request body fails DTO validation', async () => {
      const accessToken = await ctx.getAccessToken();

      await request(ctx.app.getHttpServer())
        .put('/api/v1/channel')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({})
        .expect(400);
    });
  });

  describe('PATCH /api/v1/channel/banner', () => {
    it('should return updated banner channel when authenticated', async () => {
      const accessToken = await ctx.getAccessToken();
      const pngFile = createTestPngFile('banner.png');

      await request(ctx.app.getHttpServer())
        .patch('/api/v1/channel/banner')
        .set('Authorization', `Bearer ${accessToken}`)
        .attach('banner', pngFile.buffer, {
          filename: pngFile.filename,
          contentType: pngFile.contentType,
        })
        .expect(200);
    });

    it('should return 400 bad request when buffer banner is not valid', async () => {
      const accessToken = await ctx.getAccessToken();
      const pngFile = createInvalidFile('banner.png');

      await request(ctx.app.getHttpServer())
        .patch('/api/v1/channel/banner')
        .set('Authorization', `Bearer ${accessToken}`)
        .attach('banner', pngFile.buffer, {
          filename: pngFile.filename,
          contentType: pngFile.contentType,
        })
        .expect(400);
    });

    it('should return 401 unauthorized when unauthenticated', async () => {
      const pngFile = createTestPngFile('banner.png');

      await request(ctx.app.getHttpServer())
        .patch('/api/v1/channel/banner')
        .attach('banner', pngFile.buffer, {
          filename: pngFile.filename,
          contentType: pngFile.contentType,
        })
        .expect(401);
    });
  });

  describe('PATCH /api/v1/channel/avatar', () => {
    it('should return updated avatar channel when authenticated', async () => {
      const accessToken = await ctx.getAccessToken();
      const pngFile = createTestPngFile('avatar.png');

      await request(ctx.app.getHttpServer())
        .patch('/api/v1/channel/avatar')
        .set('Authorization', `Bearer ${accessToken}`)
        .attach('avatar', pngFile.buffer, {
          filename: pngFile.filename,
          contentType: pngFile.contentType,
        })
        .expect(200);
    });

    it('should return 400 bad request when buffer avatar is not valid', async () => {
      const accessToken = await ctx.getAccessToken();
      const pngFile = createInvalidFile('avatar.png');

      await request(ctx.app.getHttpServer())
        .patch('/api/v1/channel/avatar')
        .set('Authorization', `Bearer ${accessToken}`)
        .attach('avatar', pngFile.buffer, {
          filename: pngFile.filename,
          contentType: pngFile.contentType,
        })
        .expect(400);
    });

    it('should return 401 unauthorized when unauthenticated', async () => {
      const pngFile = createTestPngFile('avatar.png');

      await request(ctx.app.getHttpServer())
        .patch('/api/v1/channel/avatar')
        .attach('banner', pngFile.buffer, {
          filename: pngFile.filename,
          contentType: pngFile.contentType,
        })
        .expect(401);
    });
  });
});
