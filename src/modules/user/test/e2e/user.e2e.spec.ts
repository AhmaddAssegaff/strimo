import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '~app/app.module';
import { GoogleAuthGuard } from '~app/modules/auth/guard/oauth-google.guard';
import {
  OauthGoogleResult,
  UserOauthGoogle,
} from '~app/modules/auth/interface/auth.interface';
import request from 'supertest';
import { UpdateUserProfileDto } from '../../dto/update-user.dto';

describe('User', () => {
  let app: INestApplication<App>;
  const mockGoogleUser: UserOauthGoogle = {
    googleId: 'googleId',
    picture: 'pictureUrl',
    email: 'ahmadasgf89@gmail.com',
    name: 'Test User',
  };

  const validPngBuffer = Buffer.from(
    '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
    'hex',
  );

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

    app.setGlobalPrefix('api');
    app.enableVersioning({
      type: VersioningType.URI,
      defaultVersion: '1',
    });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
      }),
    );

    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /api/v1/user/profile', () => {
    it('Should return user profile when user is authenticated', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/auth/oauth/google/callback')
        .expect(200);

      const body = res.body as OauthGoogleResult;

      expect(body.tokens).toBeDefined();

      await request(app.getHttpServer())
        .get('/api/v1/user/profile')
        .set('Authorization', `Bearer ${body.tokens.accessToken}`)
        .expect(200);
    });

    it('Should return unauthorized when user is not authenticated', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/user/profile')
        .expect(401);
    });
  });

  describe('PATCH /api/v1/user/profile', () => {
    it('Should update user profile when user is authenticated', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/auth/oauth/google/callback')
        .expect(200);

      const body = res.body as OauthGoogleResult;
      const dto: UpdateUserProfileDto = {
        username: 'new Username',
      };

      expect(body.tokens).toBeDefined();
      await request(app.getHttpServer())
        .patch('/api/v1/user/profile')
        .set('Authorization', `Bearer ${body.tokens.accessToken}`)
        .send(dto)
        .expect(200);
    });

    it('Should return bad request when user is not give a body req', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/auth/oauth/google/callback')
        .expect(200);

      const body = res.body as OauthGoogleResult;

      expect(body.tokens).toBeDefined();
      await request(app.getHttpServer())
        .patch('/api/v1/user/profile')
        .set('Authorization', `Bearer ${body.tokens.accessToken}`)
        .expect(400);
    });

    it('Should return unauthorized when user is not authenticated', async () => {
      await request(app.getHttpServer())
        .patch('/api/v1/user/profile')
        .expect(401);
    });
  });

  describe('PATCH /api/v1/user/profile/profile-picture', () => {
    it('Should return updated user profile when user is authenticated', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/auth/oauth/google/callback')
        .expect(200);

      const body = res.body as OauthGoogleResult;

      expect(body.tokens).toBeDefined();

      await request(app.getHttpServer())
        .patch('/api/v1/user/profile/profile-picture')
        .set('Authorization', `Bearer ${body.tokens.accessToken}`)
        .attach('profile-picture', validPngBuffer, {
          filename: 'avatar.png',
          contentType: 'image/png',
        })
        .expect(200);
    });

    it('Should return bad request when file is missing or invalid', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/auth/oauth/google/callback')
        .expect(200);

      const body = res.body as OauthGoogleResult;

      expect(body.tokens).toBeDefined();

      await request(app.getHttpServer())
        .patch('/api/v1/user/profile/profile-picture')
        .set('Authorization', `Bearer ${body.tokens.accessToken}`)
        .expect(400);

      await request(app.getHttpServer())
        .patch('/api/v1/user/profile/profile-picture')
        .set('Authorization', `Bearer ${body.tokens.accessToken}`)
        .attach('profile-picture', Buffer.from('not-an-image'), {
          filename: 'notes.txt',
          contentType: 'text/plain',
        })
        .expect(400);
    });

    it('Should return unauthorized when user is not authenticated', async () => {
      await request(app.getHttpServer())
        .patch('/api/v1/user/profile/profile-picture')
        .expect(401);
    });
  });
});
