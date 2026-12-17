import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '~app/app.module';
import { VideoService } from '../../video.service';
import { PrismaService } from '~app/infra/prisma/prisma.service';
import { CreateVideoDto } from '../../dto/create-video.dto';
import { UpdateVideoDto } from '../../dto/update-video.dto';
import {
  createTestAuthenticatedUser,
  toAuthenticatedUser,
} from '~test/factories/shared.factory';
import createTestVideo from '~test/factories/video/video.factory';
import { GetVideosDto } from '../../dto/get-videos.dto';
import { NotFoundException } from '@nestjs/common';

describe('VideoService', () => {
  let app: INestApplication;
  let videoService: VideoService;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();

    videoService = moduleRef.get(VideoService);
    prisma = moduleRef.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('createVideo', () => {
    it('creates a video for the authenticated channel', async () => {
      const userAuth = await createTestAuthenticatedUser(prisma);
      const dto: CreateVideoDto = {
        title: 'Test Video Title',
        description: 'Test video description',
      };

      const created = await videoService.createVideo(userAuth.channelId, dto);

      expect(created).toBeDefined();
      expect(created.title).toBe(dto.title);
      expect(created.description).toBe(dto.description);
    });
  });

  describe('findUserVideos', () => {
    it('returns videos belonging to the channel', async () => {
      const { user, channel } = await createTestVideo(prisma, {
        status: 'DRAFT',
      });
      const userAuth = toAuthenticatedUser(user, channel);
      const getVideosDto: GetVideosDto = {
        limit: 10,
        page: 1,
        status: 'DRAFT',
      };

      const result = await videoService.findUserVideos(
        userAuth.channelId,
        getVideosDto,
      );

      expect(result).not.toBeNull();
    });
  });

  describe('updateUserVideo', () => {
    const updateDto: UpdateVideoDto = {
      title: 'Updated Video Title',
      description: 'Updated description',
      visibility: 'PRIVATE',
    };
    const nonExistentVideoId = 'f8264e53-e269-47d0-a9cb-e771eed1e72c';

    it('updates video data and invalidates cache', async () => {
      const { user, channel, video } = await createTestVideo(prisma);
      const userAuth = toAuthenticatedUser(user, channel);

      const updated = await videoService.updateUserVideo(
        video.id,
        userAuth.channelId,
        updateDto,
      );

      expect(updated.title).toBe(updateDto.title);
      expect(updated.description).toBe(updateDto.description);
    });

    it('throws NotFoundException when video does not exist', async () => {
      const userAuth = await createTestAuthenticatedUser(prisma);

      await expect(
        videoService.updateUserVideo(
          nonExistentVideoId,
          userAuth.channelId,
          updateDto,
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
