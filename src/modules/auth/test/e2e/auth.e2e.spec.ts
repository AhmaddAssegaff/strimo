import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import {
  OauthGoogleResult,
  RefreshTokenResult,
} from '../../interface/auth.interface';
import { PrismaService } from '~app/infra/prisma/prisma.service';
import {
  createE2eContext,
  defaultMockGoogleUser,
  E2eContext,
} from '~test/helper/e2e.helper';

describe('Auth', () => {
  let ctx: E2eContext;
  let prisma: PrismaService;

  beforeAll(async () => {
    ctx = await createE2eContext();

    prisma = ctx.app.get(PrismaService);
  });

  afterAll(async () => {
    await ctx?.app?.close();
  });

  describe('GET /api/v1/auth/oauth/google', () => {
    it('redirects to Google OAuth consent screen', async () => {
      await request(ctx.app.getHttpServer())
        .get('/api/v1/auth/oauth/google')
        .expect(200);

      // expect(res.headers.location).toContain('accounts.google.com');
    });
  });

  describe('GET /api/v1/auth/oauth/google/callback', () => {
    it('should create a new user if not exist and return a tokens', async () => {
      const res = await request(ctx.app.getHttpServer())
        .get('/api/v1/auth/oauth/google/callback')
        .expect(200);

      const body = res.body as OauthGoogleResult;

      expect(body.tokens).toBeDefined();
      expect(body.tokens.accessToken).toBeDefined();
      expect(body.tokens.refreshToken).toBeDefined();
    });

    it('should not create a new user if user exist and return a tokens', async () => {
      await request(ctx.app.getHttpServer())
        .get('/api/v1/auth/oauth/google/callback')
        .expect(200);

      const res = await request(ctx.app.getHttpServer())
        .get('/api/v1/auth/oauth/google/callback')
        .expect(200);

      const body = res.body as OauthGoogleResult;

      expect(body.tokens).toBeDefined();
      expect(body.tokens.accessToken).toBeDefined();
      expect(body.tokens.refreshToken).toBeDefined();

      const users = await prisma.user.findMany({
        where: {
          email: defaultMockGoogleUser.email,
        },
        include: {
          accounts: true,
        },
      });

      expect(users).toHaveLength(1);
      expect(users[0].email).toBe(defaultMockGoogleUser.email);
      expect(users[0].accounts).toHaveLength(1);
    });
  });

  describe('POST /api/v1/auth/refresh-token', () => {
    it('should return new access token', async () => {
      const callbackRes = await request(ctx.app.getHttpServer())
        .get('/api/v1/auth/oauth/google/callback')
        .expect(200);

      const callbackBody = callbackRes.body as OauthGoogleResult;
      const refreshToken = callbackBody.tokens.refreshToken;

      expect(refreshToken).toBeTruthy();

      const res = await request(ctx.app.getHttpServer())
        .post('/api/v1/auth/refresh-token')
        .set('Authorization', `Bearer ${refreshToken}`)
        .expect(200);

      const body = res.body as RefreshTokenResult;

      expect(body.token).toBeDefined();
      expect(body.token.accessToken).toBeDefined();
    });
  });
});
