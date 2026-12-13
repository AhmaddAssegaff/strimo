import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { OauthGoogleResult } from '~app/modules/auth/interface/auth.interface';
import { createE2eContext, E2eContext } from '~test/helper/e2e.helper';

describe('Notification', () => {
  let ctx: E2eContext;

  beforeAll(async () => {
    ctx = await createE2eContext();
  });

  afterAll(async () => {
    await ctx?.app?.close();
  });

  describe('GET /api/v1/notification/', () => {
    it('should return an empty array when no notifications exist', async () => {
      const resLogin = await request(ctx.app.getHttpServer())
        .get('/api/v1/auth/oauth/google/callback')
        .expect(200);
      const body = resLogin.body as OauthGoogleResult;

      const res = await request(ctx.app.getHttpServer())
        .get('/api/v1/notification/')
        .query({ page: '1', limit: '10' })
        .set('Authorization', `Bearer ${body.tokens.accessToken}`)
        .expect(200);

      expect(res.body).toEqual([]);
    });

    it('should return notifications for the authenticated user with query params', async () => {
      const resLogin = await request(ctx.app.getHttpServer())
        .get('/api/v1/auth/oauth/google/callback')
        .expect(200);
      const body = resLogin.body as OauthGoogleResult;

      await request(ctx.app.getHttpServer())
        .get('/api/v1/notification/')
        .query({ page: '1', limit: '10' })
        .set('Authorization', `Bearer ${body.tokens.accessToken}`)
        .expect(200);
    });

    it('should return 401 unauthorized when user not req with bearer token', async () => {
      await request(ctx.app.getHttpServer())
        .get('/api/v1/notification/')
        .query({ page: '1', limit: '10' })
        .expect(401);
    });
  });

  describe('GET /api/v1/notification/:notificationId', () => {
    // it('should return a notification when given a valid UUID', async () => {
    //   const existNotifId = 'e243d6c6-de42-4a43-aab4-33b028b28db3';
    //
    //   await request(app.getHttpServer())
    //     .get(`/api/v1/notification/${existNotifId}`)
    //     .expect(200);
    // });

    it('should return 400 bad request when notificationId is not a valid UUID', async () => {
      const resLogin = await request(ctx.app.getHttpServer())
        .get('/api/v1/auth/oauth/google/callback')
        .expect(200);
      const body = resLogin.body as OauthGoogleResult;

      await request(ctx.app.getHttpServer())
        .get('/api/v1/notification/not-a-valid-uuid')
        .set('Authorization', `Bearer ${body.tokens.accessToken}`)
        .expect(400);
    });

    it('should return 404 not found when notification is not found', async () => {
      const resLogin = await request(ctx.app.getHttpServer())
        .get('/api/v1/auth/oauth/google/callback')
        .expect(200);
      const body = resLogin.body as OauthGoogleResult;

      const validIdButNotExist = 'd14a29e9-9835-4dad-a89e-b1e0f46a2b4b';

      await request(ctx.app.getHttpServer())
        .get(`/api/v1/notification/${validIdButNotExist}`)
        .set('Authorization', `Bearer ${body.tokens.accessToken}`)
        .expect(404);
    });

    it('should return 401 unauthorized when user not req with bearer token', async () => {
      const validIdButNotExist = 'd14a29e9-9835-4dad-a89e-b1e0f46a2b4b';

      await request(ctx.app.getHttpServer())
        .get(`/api/v1/notification/${validIdButNotExist}`)
        .expect(401);
    });
  });
});
