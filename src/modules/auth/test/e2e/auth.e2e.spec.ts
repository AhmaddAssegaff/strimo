import {
  ExecutionContext,
  INestApplication,
  VersioningType,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '~app/app.module';
import request from 'supertest';
import { GoogleAuthGuard } from '../../guard/oauth-google.guard';
import {
  OauthGoogleResult,
  RefreshTokenResult,
  UserOauthGoogle,
} from '../../interface/auth.interface';
import { PrismaService } from '~app/infra/prisma/prisma.service';

describe('Auth', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const mockGoogleUser: UserOauthGoogle = {
    googleId: 'googleId',
    picture: 'pictureUrl',
    email: 'ahmadasgf89@gmail.com',
    name: 'Test User',
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideGuard(GoogleAuthGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context
            .switchToHttp()
            .getRequest<Request & { user: UserOauthGoogle }>();
          req.user = mockGoogleUser;
          return true;
        },
      })
      .compile();

    app = module.createNestApplication();
    prisma = module.get(PrismaService);

    app.setGlobalPrefix('api');
    app.enableVersioning({
      type: VersioningType.URI,
      defaultVersion: '1',
    });

    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  describe('GET /api/v1/auth/oauth/google', () => {
    it('redirects to Google OAuth consent screen', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/auth/oauth/google')
        .expect(200);

      // expect(res.headers.location).toContain('accounts.google.com');
    });
  });

  describe('GET /api/v1/auth/oauth/google/callback', () => {
    it('should create a new user if not exist and return a tokens', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/auth/oauth/google/callback')
        .expect(200);

      const body = res.body as OauthGoogleResult;

      expect(body.tokens).toBeDefined();
      expect(body.tokens.accessToken).toBeDefined();
      expect(body.tokens.refreshToken).toBeDefined();
    });

    it('should not create a new user if user exist and return a tokens', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/auth/oauth/google/callback')
        .expect(200);

      const res = await request(app.getHttpServer())
        .get('/api/v1/auth/oauth/google/callback')
        .expect(200);

      const body = res.body as OauthGoogleResult;

      expect(body.tokens).toBeDefined();
      expect(body.tokens.accessToken).toBeDefined();
      expect(body.tokens.refreshToken).toBeDefined();

      const users = await prisma.user.findMany({
        where: {
          email: mockGoogleUser.email,
        },
        include: {
          accounts: true,
        },
      });

      expect(users).toHaveLength(1);
      expect(users[0].email).toBe(mockGoogleUser.email);
      expect(users[0].accounts).toHaveLength(1);
    });
  });

  describe('POST /api/v1/auth/refresh-token', () => {
    it('should return new access token', async () => {
      const callbackRes = await request(app.getHttpServer())
        .get('/api/v1/auth/oauth/google/callback')
        .expect(200);

      const callbackBody = callbackRes.body as OauthGoogleResult;
      const refreshToken = callbackBody.tokens.refreshToken;

      expect(refreshToken).toBeTruthy();

      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/refresh-token')
        .set('Authorization', `Bearer ${refreshToken}`)
        .expect(200);

      const body = res.body as RefreshTokenResult;

      expect(body.token).toBeDefined();
      expect(body.token.accessToken).toBeDefined();
    });
  });
});
