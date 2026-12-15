import { afterAll, beforeAll, describe, it } from 'vitest';
import request from 'supertest';
import { UpdateUserProfileDto } from '../../dto/update-user.dto';
import {
  createE2eContext,
  createInvalidFile,
  createTestPngFile,
  E2eContext,
} from '~test/helper/e2e.helper';

describe('User', () => {
  let ctx: E2eContext;

  beforeAll(async () => {
    ctx = await createE2eContext();
  });

  afterAll(async () => {
    await ctx?.app?.close();
  });

  describe('GET /api/v1/user/profile', () => {
    it('Should return user profile when user is authenticated', async () => {
      const accessToken = await ctx.getAccessToken();

      await request(ctx.app.getHttpServer())
        .get('/api/v1/user/profile')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);
    });

    it('Should return unauthorized when user is not authenticated', async () => {
      await request(ctx.app.getHttpServer())
        .get('/api/v1/user/profile')
        .expect(401);
    });
  });

  describe('PATCH /api/v1/user/profile', () => {
    it('Should update user profile when user is authenticated', async () => {
      const accessToken = await ctx.getAccessToken();
      const dto: UpdateUserProfileDto = {
        username: 'new Username',
      };

      await request(ctx.app.getHttpServer())
        .patch('/api/v1/user/profile')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(dto)
        .expect(200);
    });

    it('Should return bad request when user is not give a body req', async () => {
      const accessToken = await ctx.getAccessToken();

      await request(ctx.app.getHttpServer())
        .patch('/api/v1/user/profile')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(400);
    });

    it('Should return unauthorized when user is not authenticated', async () => {
      await request(ctx.app.getHttpServer())
        .patch('/api/v1/user/profile')
        .expect(401);
    });
  });

  describe('PATCH /api/v1/user/profile/profile-picture', () => {
    it('Should return updated user profile when user is authenticated', async () => {
      const accessToken = await ctx.getAccessToken();
      const file = createTestPngFile('profile-picture.png');

      await request(ctx.app.getHttpServer())
        .patch('/api/v1/user/profile/profile-picture')
        .set('Authorization', `Bearer ${accessToken}`)
        .attach('profile-picture', file.buffer, {
          filename: file.filename,
          contentType: file.contentType,
        })
        .expect(200);
    });

    it('Should return bad request when file is missing or invalid', async () => {
      const accessToken = await ctx.getAccessToken();
      const file = createInvalidFile('profile-picture.png');

      await request(ctx.app.getHttpServer())
        .patch('/api/v1/user/profile/profile-picture')
        .set('Authorization', `Bearer ${accessToken}`)
        .attach('profile-picture', file.buffer, {
          filename: file.filename,
          contentType: file.contentType,
        })
        .expect(400);
    });

    it('Should return unauthorized when user is not authenticated', async () => {
      await request(ctx.app.getHttpServer())
        .patch('/api/v1/user/profile/profile-picture')
        .expect(401);
    });
  });
});
