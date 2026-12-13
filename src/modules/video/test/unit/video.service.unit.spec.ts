/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { VideoService } from '../../video.service';
import { beforeEach, describe, expect, it } from 'vitest';
import { RedisService } from '~app/infra/redis/redis.service';
import { createMock, DeepMocked } from '@golevelup/ts-vitest';
import { VideoRepository } from '../../video.repository';
import { CreateVideoDto } from '../../dto/create-video.dto';
import { VideoResult } from '../../interface/video.interface';
import { GetVideosDto } from '../../dto/get-videos.dto';
import { UpdateVideoDto } from '../../dto/update-video.dto';
import { CACHE_KEY } from '~app/infra/redis/redis.constants';
import { NotFoundException } from '@nestjs/common';

describe('VideoService', () => {
  let service: VideoService;
  let redis: DeepMocked<RedisService>;
  let videoRepo: DeepMocked<VideoRepository>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [VideoService],
    })
      .useMocker((token) => {
        if (typeof token === 'function') {
          return createMock(token);
        }
      })
      .compile();

    service = module.get<VideoService>(VideoService);
    redis = module.get(RedisService);
    videoRepo = module.get(VideoRepository);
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

  const channelId: string = 'channelId';
  const videoId: string = 'videoId';
  const createVideoDto: CreateVideoDto = {
    description: 'description',
    title: 'title',
  };
  const getVideosDto: GetVideosDto = {
    limit: 10,
    page: 1,
    status: 'DRAFT',
    search: 'search',
    visibility: 'PUBLIC',
  };
  const updateVideoDto: UpdateVideoDto = {
    description: 'new description',
    title: 'new title',
    visibility: 'PUBLIC',
  };

  describe('createVideo', () => {
    it('should call videoRepo.insertVideo', async () => {
      videoRepo.insertVideo.mockResolvedValue(result);

      const res = await service.createVideo(channelId, createVideoDto);

      expect(videoRepo.insertVideo).toHaveBeenCalledTimes(1);
      expect(videoRepo.insertVideo).toHaveBeenCalledWith(
        createVideoDto,
        channelId,
      );
      expect(res).toEqual(result);
    });
  });

  describe('findUserVideos', () => {
    it('should call videoRepo.selectUserVideosByChannelId', async () => {
      videoRepo.selectUserVideosByChannelId.mockResolvedValue(results);

      const res = await service.findUserVideos(channelId, getVideosDto);

      expect(videoRepo.selectUserVideosByChannelId).toHaveBeenCalledTimes(1);
      expect(videoRepo.selectUserVideosByChannelId).toHaveBeenCalledWith(
        channelId,
        getVideosDto,
      );
      expect(res).toEqual(results);
    });
  });

  describe('updateUserVideos', () => {
    it('should call videoRepo.updateVideo', async () => {
      videoRepo.updateVideo.mockResolvedValue(result);

      const res = await service.updateUserVideo(
        videoId,
        channelId,
        updateVideoDto,
      );

      expect(videoRepo.updateVideo).toHaveBeenCalledTimes(1);
      expect(videoRepo.updateVideo).toHaveBeenCalledWith(
        videoId,
        channelId,
        updateVideoDto,
      );
      expect(res).toEqual(result);
    });

    it('should throw NotFoundException when video does not exist', async () => {
      videoRepo.updateVideo.mockResolvedValue(null);

      await expect(
        service.updateUserVideo(videoId, channelId, updateVideoDto),
      ).rejects.toThrow(new NotFoundException('video not found'));

      expect(redis.del).not.toHaveBeenCalled();
    });

    it('should call redis.del when video is exist', async () => {
      videoRepo.updateVideo.mockResolvedValue(result);

      await service.updateUserVideo(videoId, channelId, updateVideoDto);

      expect(redis.del).toHaveBeenCalledTimes(1);
      expect(redis.del).toHaveBeenCalledWith(
        CACHE_KEY.video.session(videoId).key,
      );
    });
  });
});
