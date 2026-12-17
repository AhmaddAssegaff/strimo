import { afterAll, beforeAll, describe, it } from 'vitest';
import { createE2eContext, E2eContext } from '~test/helper/e2e.helper';
import request from 'supertest';
import { CreateVideoDto } from '../../dto/create-video.dto';
import { GetVideosDto } from '../../dto/get-videos.dto';
import { UpdateVideoDto } from '../../dto/update-video.dto';
import createTestVideo from '~test/factories/video/video.factory';
import { VideoResult } from '../../interface/video.interface';

describe('Video', () => {
  let ctx: E2eContext;

  beforeAll(async () => {
    ctx = await createE2eContext();
  });

  afterAll(async () => {
    await ctx?.app?.close();
  });

  describe('POST /api/v1/video', () => {
    it('Should return a new video when user is authenticated', async () => {
      const accessToken = await ctx.getAccessToken();
      const dto: CreateVideoDto = {
        title: 'title',
        description: 'description',
      };

      await request(ctx.app.getHttpServer())
        .post('/api/v1/video')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(dto)
        .expect(201);
    });

    it('Should return unauthorized when user is not authenticated', async () => {
      await request(ctx.app.getHttpServer()).post('/api/v1/video').expect(401);
    });

    it('Should return bad request when user send not vali dto', async () => {
      const accessToken = await ctx.getAccessToken();
      const notValidDto = {
        titlesss: 'title',
        descriptionsss: 'description',
      };

      await request(ctx.app.getHttpServer())
        .post('/api/v1/video')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(notValidDto)
        .expect(400);
    });
  });

  describe('GET /api/v1/video/me', () => {
    it('Should return user video when user is authenticated', async () => {
      const accessToken = await ctx.getAccessToken();
      const getVideosDto: GetVideosDto = {
        page: 1,
        limit: 10,
        status: 'DRAFT',
        visibility: 'PUBLIC',
      };

      await request(ctx.app.getHttpServer())
        .get('/api/v1/video/me')
        .query(getVideosDto)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);
    });

    it('Should return bad request when user is send not valid dto', async () => {
      const accessToken = await ctx.getAccessToken();
      const getVideosDto = {
        pages: 1,
        limitt: 10,
        statusss: 'DRAFT',
        visibilityyy: 'PUBLIC',
      };

      await request(ctx.app.getHttpServer())
        .get('/api/v1/video/me')
        .query(getVideosDto)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(400);
    });

    it('Should return unauthorized when user is not authenticated', async () => {
      const getVideosDto: GetVideosDto = {
        page: 1,
        limit: 10,
        status: 'DRAFT',
        visibility: 'PUBLIC',
      };

      await request(ctx.app.getHttpServer())
        .get('/api/v1/video/me')
        .query(getVideosDto)
        .expect(401);
    });
  });

  describe('PUT /api/v1/video/:videoId', () => {
    it('Should return updated video when user is authenticated', async () => {
      const accessToken = await ctx.getAccessToken();
      const dto: CreateVideoDto = {
        title: 'title',
        description: 'description',
      };
      const createVideoRes = await request(ctx.app.getHttpServer())
        .post('/api/v1/video')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(dto)
        .expect(201);
      const created = createVideoRes.body as VideoResult;

      const updateVideoDto: UpdateVideoDto = {
        title: 'new title',
        description: 'new description',
        visibility: 'PUBLIC',
      };
      await request(ctx.app.getHttpServer())
        .put(`/api/v1/video/${created.id}`)
        .send(updateVideoDto)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);
    });

    it('Should return notfound video when video id is not exsist', async () => {
      const accessToken = await ctx.getAccessToken();
      const updateVideoDto: UpdateVideoDto = {
        title: 'new title',
        description: 'new description',
        visibility: 'PUBLIC',
      };

      await request(ctx.app.getHttpServer())
        .put('/api/v1/video/ce236be3-2a3b-43dc-b9dc-8cfa8a631abd')
        .send(updateVideoDto)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(404);
    });

    it('Should bad request when user send not valid dto', async () => {
      const accessToken = await ctx.getAccessToken();
      const { video } = await createTestVideo(ctx.prisma);

      await request(ctx.app.getHttpServer())
        .put(`/api/v1/video/${video.id}`)
        .send({ visibility: 'INVALID_VISIBILITY' })
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(400);
    });

    it('Should unauthorized when user is not authenticated', async () => {
      const { video } = await createTestVideo(ctx.prisma);

      await request(ctx.app.getHttpServer())
        .put(`/api/v1/video/${video.id}`)
        .send({
          title: 'new title',
          description: 'new description',
          visibility: 'PUBLIC',
        })
        .expect(401);
    });
  });
});
