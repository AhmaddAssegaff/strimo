/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { VideoController } from '../../video.controller';
import { VideoService } from '../../video.service';
import { beforeEach, describe, expect, it } from 'vitest';
import { createMock, DeepMocked } from '@golevelup/ts-vitest';
import { AuthenticatedUser } from '~app/modules/auth/interface/auth.interface';
import { CreateVideoDto } from '../../dto/create-video.dto';
import { VideoResult } from '../../interface/video.interface';
import { GetVideosDto } from '../../dto/get-videos.dto';
import { UpdateVideoDto } from '../../dto/update-video.dto';

describe('VideoController', () => {
  let controller: VideoController;
  let videoService: DeepMocked<VideoService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [VideoController],
    })
      .useMocker((token) => {
        if (typeof token === 'function') {
          return createMock(token);
        }
      })
      .compile();

    controller = module.get<VideoController>(VideoController);
    videoService = module.get(VideoService);
  });

  const result: VideoResult = {
    id: 'videoId',
    channelId: 'channelId',
    description: 'desc',
    title: 'title',
    status: 'DRAFT',
    visibility: 'PUBLIC',
    dashKey: 'path to dashKey',
    hlsKey: 'path to hlsKey',
    thumbnail: 'thumbnail key',
    duration: 0,
    publishedAt: new Date(''),
    createdAt: new Date(''),
    updatedAt: new Date(''),
    deletedAt: null,
  };
  const results = [result];

  const user: AuthenticatedUser = {
    channelId: 'channelId',
    email: 'email@gmail.com',
    sub: 'userId',
  };
  const videoId = 'userId';
  const createVideoDto: CreateVideoDto = {
    description: 'desc',
    title: 'title',
  };
  const getVideosDto: GetVideosDto = {
    status: 'DRAFT',
    limit: 10,
    page: 1,
    search: 'search',
    visibility: 'PRIVATE',
  };
  const updateVideoDto: UpdateVideoDto = {
    description: 'new desc',
    title: 'new title',
    visibility: 'PUBLIC',
  };

  describe('postVideo', () => {
    it('should call videoService.createVideo', async () => {
      videoService.createVideo.mockResolvedValue(result);

      const res = await controller.postVideo(user, createVideoDto);

      expect(videoService.createVideo).toHaveBeenCalledTimes(1);
      expect(videoService.createVideo).toHaveBeenCalledWith(
        user.channelId,
        createVideoDto,
      );
      expect(res).toEqual(result);
    });
  });

  describe('getUserVideos', () => {
    it('should call videoService.findUserVideos', async () => {
      videoService.findUserVideos.mockResolvedValue(results);

      const res = await controller.getUserVideos(user, getVideosDto);

      expect(videoService.findUserVideos).toHaveBeenCalledTimes(1);
      expect(videoService.findUserVideos).toHaveBeenCalledWith(
        user.channelId,
        getVideosDto,
      );
      expect(res).toEqual(results);
    });
  });

  describe('putVideo', () => {
    it('should call videoService.updateUserVideos', async () => {
      videoService.updateUserVideo.mockResolvedValue(result);

      const res = await controller.putVideo(user, videoId, updateVideoDto);

      expect(videoService.updateUserVideo).toHaveBeenCalledTimes(1);
      expect(videoService.updateUserVideo).toHaveBeenCalledWith(
        videoId,
        user.channelId,
        updateVideoDto,
      );
      expect(res).toEqual(result);
    });
  });
});
