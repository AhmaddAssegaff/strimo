/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMock, DeepMocked } from '@golevelup/ts-vitest';
import { ChannelService } from '../../channel.service';
import { ChannelRepository } from '../../channel.repository';
import { ChannelResult } from '../../interface/channel.interface';
import { UpdateChannelDto } from '../../dto/update-channel.dto';
import { AuthenticatedUser } from '~app/modules/auth/interface/auth.interface';
import { BannerStorageService } from '~app/core/storage/banner/banner-storage.service';
import { AvatarStorageService } from '~app/core/storage/avatar/avatar-storage.service';

describe('ChannelService', () => {
  let service: ChannelService;
  let channelRepo: DeepMocked<ChannelRepository>;
  let avatarStorageService: DeepMocked<AvatarStorageService>;
  let bannerStorageService: DeepMocked<BannerStorageService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ChannelService],
    })
      .useMocker((token) => {
        if (typeof token === 'function') {
          return createMock(token);
        }
      })
      .compile();

    service = module.get<ChannelService>(ChannelService);
    channelRepo = module.get(ChannelRepository);
    avatarStorageService = module.get(AvatarStorageService);
    bannerStorageService = module.get(BannerStorageService);
  });

  const channelId = 'channelId';
  const userId = 'userId';
  const result: ChannelResult = {
    id: 'channelId',
    userId: 'userId',
    title: 'title',
    avatar: 'presignedUrl',
    banner: 'presignedUrl',
    description: 'desc',
    isVerified: true,
    subscriberCount: 100,
    videoCount: 10,
    createdAt: new Date('2026-11-27T13:07:00'),
    updatedAt: new Date('2026-11-27T13:07:00'),
    deletedAt: null,
  };
  const updateChannelDto: UpdateChannelDto = {
    description: 'new description',
    title: 'new title',
  };
  const user: AuthenticatedUser = {
    channelId: channelId,
    sub: userId,
    email: 'email@gmail.com',
  };
  const channel = result;
  const file: Express.Multer.File = {};

  describe('findChannelById', () => {
    it('should call channelRepo.selectChannelById with channelId', async () => {
      channelRepo.selectChannelById.mockResolvedValue(result);

      await service.findChannelById(channelId);

      expect(channelRepo.selectChannelById).toHaveBeenCalledTimes(1);
      expect(channelRepo.selectChannelById).toHaveBeenCalledWith(channelId);
    });

    it('should throw NotFoundException when channel does not exist', async () => {
      channelRepo.selectChannelById.mockResolvedValue(null);

      await expect(service.findChannelById(channelId)).rejects.toThrow(
        new NotFoundException('Channel not found'),
      );
    });

    it('should return channel with presigned URLs', async () => {
      channelRepo.selectChannelById.mockResolvedValue(result);

      const attachSpy = vi
        .spyOn(service, 'attachPresignedUrls')
        .mockResolvedValue(result);

      const res = await service.findChannelById(channelId);

      expect(attachSpy).toHaveBeenCalledTimes(1);
      expect(attachSpy).toHaveBeenCalledWith(channel);
      expect(res).toEqual(result);
    });
  });

  describe('updateChannel', () => {
    it('should call channelRepo.updateChannel with channelId userId and updateChannelDto', async () => {
      channelRepo.updateChannel.mockResolvedValue(result);

      await service.updateChannel(user, updateChannelDto);

      expect(channelRepo.updateChannel).toHaveBeenCalledTimes(1);
      expect(channelRepo.updateChannel).toHaveBeenCalledWith(
        user.channelId,
        user.sub,
        updateChannelDto,
      );
    });

    it('should return updated channel with presigned URLs', async () => {
      channelRepo.updateChannel.mockResolvedValue(result);

      const attachSpy = vi
        .spyOn(service, 'attachPresignedUrls')
        .mockResolvedValue(result);

      const res = await service.updateChannel(user, updateChannelDto);

      expect(attachSpy).toHaveBeenCalledTimes(1);
      expect(attachSpy).toHaveBeenCalledWith(channel);
      expect(res).toEqual(result);
    });
  });

  describe('updateChannelBanner', () => {
    it('should call channelRepo.selectChannelByIdAndUserId with channelId and userId', async () => {
      channelRepo.selectChannelByIdAndUserId.mockResolvedValue(channel);
      bannerStorageService.deleteBanner.mockResolvedValue(undefined);
      bannerStorageService.processAndUpload.mockResolvedValue(undefined);

      await service.updateChannelBanner(user, file);

      expect(channelRepo.selectChannelByIdAndUserId).toHaveBeenCalledTimes(1);
      expect(channelRepo.selectChannelByIdAndUserId).toHaveBeenCalledWith(
        user.channelId,
        user.sub,
      );
    });

    it('should throw NotFoundException when channel does not exist', async () => {
      channelRepo.selectChannelByIdAndUserId.mockResolvedValue(null);

      await expect(service.updateChannelBanner(user, file)).rejects.toThrow(
        new NotFoundException('Channel not found'),
      );

      expect(bannerStorageService.deleteBanner).not.toHaveBeenCalled();
      expect(bannerStorageService.processAndUpload).not.toHaveBeenCalled();
    });

    it('should delete old banner', async () => {
      channelRepo.selectChannelByIdAndUserId.mockResolvedValue(channel);
      bannerStorageService.deleteBanner.mockResolvedValue(undefined);
      bannerStorageService.processAndUpload.mockResolvedValue(undefined);

      await service.updateChannelBanner(user, file);

      expect(bannerStorageService.deleteBanner).toHaveBeenCalledTimes(1);
      expect(bannerStorageService.deleteBanner).toHaveBeenCalledWith(
        user.channelId,
      );
    });

    it('should process and upload new banner', async () => {
      channelRepo.selectChannelByIdAndUserId.mockResolvedValue(channel);
      bannerStorageService.deleteBanner.mockResolvedValue(undefined);
      bannerStorageService.processAndUpload.mockResolvedValue(undefined);

      await service.updateChannelBanner(user, file);

      expect(bannerStorageService.processAndUpload).toHaveBeenCalledTimes(1);
      expect(bannerStorageService.processAndUpload).toHaveBeenCalledWith(
        user.channelId,
        file,
      );
    });

    it('should return updated banner channel with presigned URLs', async () => {
      channelRepo.selectChannelByIdAndUserId.mockResolvedValue(channel);
      bannerStorageService.deleteBanner.mockResolvedValue(undefined);
      bannerStorageService.processAndUpload.mockResolvedValue(undefined);

      const attachSpy = vi
        .spyOn(service, 'attachPresignedUrls')
        .mockResolvedValue(result);

      const res = await service.updateChannelBanner(user, file);

      expect(attachSpy).toHaveBeenCalledTimes(1);
      expect(attachSpy).toHaveBeenCalledWith(channel);
      expect(res).toEqual(result);
    });
  });

  describe('updateChannelAvatar', () => {
    it('should call channelRepo.selectChannelByIdAndUserId with channelId and userId', async () => {
      channelRepo.selectChannelByIdAndUserId.mockResolvedValue(channel);
      avatarStorageService.deleteAvatar.mockResolvedValue(undefined);
      avatarStorageService.processAndUpload.mockResolvedValue(undefined);

      await service.updateChannelAvatar(user, file);

      expect(channelRepo.selectChannelByIdAndUserId).toHaveBeenCalledTimes(1);
      expect(channelRepo.selectChannelByIdAndUserId).toHaveBeenCalledWith(
        user.channelId,
        user.sub,
      );
    });

    it('should throw NotFoundException when channel does not exist', async () => {
      channelRepo.selectChannelByIdAndUserId.mockResolvedValue(null);

      await expect(service.updateChannelBanner(user, file)).rejects.toThrow(
        new NotFoundException('Channel not found'),
      );

      expect(avatarStorageService.deleteAvatar).not.toHaveBeenCalled();
      expect(avatarStorageService.processAndUpload).not.toHaveBeenCalled();
    });

    it('should delete old avatar', async () => {
      channelRepo.selectChannelByIdAndUserId.mockResolvedValue(channel);
      avatarStorageService.deleteAvatar.mockResolvedValue(undefined);
      avatarStorageService.processAndUpload.mockResolvedValue(undefined);

      await service.updateChannelAvatar(user, file);

      expect(avatarStorageService.deleteAvatar).toHaveBeenCalledTimes(1);
      expect(avatarStorageService.deleteAvatar).toHaveBeenCalledWith(
        user.channelId,
      );
    });

    it('should process and upload new avatar', async () => {
      channelRepo.selectChannelByIdAndUserId.mockResolvedValue(channel);
      avatarStorageService.deleteAvatar.mockResolvedValue(undefined);
      avatarStorageService.processAndUpload.mockResolvedValue(undefined);

      await service.updateChannelAvatar(user, file);

      expect(avatarStorageService.processAndUpload).toHaveBeenCalledTimes(1);
      expect(avatarStorageService.processAndUpload).toHaveBeenCalledWith(
        user.channelId,
        file,
      );
    });

    it('should return updated avatar channel with presigned URLs', async () => {
      channelRepo.selectChannelByIdAndUserId.mockResolvedValue(channel);
      avatarStorageService.deleteAvatar.mockResolvedValue(undefined);
      avatarStorageService.processAndUpload.mockResolvedValue(undefined);

      const attachSpy = vi
        .spyOn(service, 'attachPresignedUrls')
        .mockResolvedValue(result);

      const res = await service.updateChannelAvatar(user, file);

      expect(attachSpy).toHaveBeenCalledTimes(1);
      expect(attachSpy).toHaveBeenCalledWith(channel);
      expect(res).toEqual(result);
    });
  });
});
