import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import createTestVideo from '~test/factories/video/video.factory';
import { createE2eContext, E2eContext } from '~test/helper/e2e.helper';

describe('Upload (e2e)', () => {
  let ctx: E2eContext;
  let authToken: string;
  let videoId: string;

  beforeAll(async () => {
    ctx = await createE2eContext();
    authToken = await ctx.getAccessToken();

    const dbUser = await ctx.prisma.user.findUnique({
      where: { email: ctx.currentUser?.email },
      include: { channel: true },
    });

    const channelId = dbUser?.channel?.id;
    if (!channelId) {
      throw new Error(`Channel not found for ${ctx.currentUser?.email}`);
    }

    const created = await createTestVideo(ctx.prisma, { channelId });
    videoId = created.video.id;
  });

  afterAll(async () => {
    await ctx?.close();
  });

  describe('POST /api/v1/uploads/initiate/:videoId', () => {
    it('Should initiate an upload session when authenticated', async () => {
      const res = await request(ctx.app.getHttpServer())
        .post(`/api/v1/uploads/initiate/${videoId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          filename: 'sample.mp4',
          mimeType: 'video/mp4',
          sizeBytes: 28776080,
        })
        .expect(201);

      expect((res.body as { uploadId: string }).uploadId).toBeTruthy();
    });

    it('Should reject unauthenticated initiate (401)', async () => {
      await request(ctx.app.getHttpServer())
        .post(`/api/v1/uploads/initiate/${videoId}`)
        .expect(401);
    });

    it('rejects bad request body', async () => {
      await request(ctx.app.getHttpServer())
        .post(`/api/v1/uploads/initiate/${videoId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ filename: '' })
        .expect(400);
    });
  });

  describe('GET /api/v1/uploads/presigned-url/:uploadId', () => {
    it('Should reject unauthenticated presigned-url request (401)', async () => {
      await request(ctx.app.getHttpServer())
        .get('/api/v1/uploads/presigned-url/some-id')
        .query({ chunkNumber: 1 })
        .expect(401);
    });

    it('Should reject bad request on presigned-url (missing chunkNumber) (400)', async () => {
      const accessToken = await ctx.getAccessToken();
      await request(ctx.app.getHttpServer())
        .get('/api/v1/uploads/presigned-url/some-id')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(400);
    });
  });

  describe('PATCH /api/v1/uploads/chunks/:uploadId', () => {
    it('Should reject unauthenticated record chunk request (401)', async () => {
      await request(ctx.app.getHttpServer())
        .patch('/api/v1/uploads/chunks/some-id')
        .query({ chunkNumber: 1 })
        .send({ etag: 'etag', sha256Base64: 'hash' })
        .expect(401);
    });

    it('Should reject bad request body on record chunk (400)', async () => {
      const accessToken = await ctx.getAccessToken();
      await request(ctx.app.getHttpServer())
        .patch('/api/v1/uploads/chunks/some-id')
        .query({ chunkNumber: 1 })
        .set('Authorization', `Bearer ${accessToken}`)
        .send({})
        .expect(400);
    });
  });

  describe('GET /api/v1/uploads/status/:uploadId', () => {
    it('Should reject unauthenticated status request (401)', async () => {
      await request(ctx.app.getHttpServer())
        .get('/api/v1/uploads/status/some-id')
        .expect(401);
    });
  });

  describe('POST /api/v1/uploads/complete/:uploadId', () => {
    it('Should reject unauthenticated complete request (401)', async () => {
      await request(ctx.app.getHttpServer())
        .post('/api/v1/uploads/complete/some-id')
        .expect(401);
    });
  });

  describe('DELETE /api/v1/uploads/abort/:uploadId', () => {
    it('Should reject unauthenticated abort request (401)', async () => {
      await request(ctx.app.getHttpServer())
        .delete('/api/v1/uploads/abort/some-id')
        .expect(401);
    });
  });
});
