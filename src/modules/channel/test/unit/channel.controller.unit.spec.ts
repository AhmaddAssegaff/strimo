/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { ChannelController } from '../../channel.controller';
import { ChannelService } from '../../channel.service';
import { beforeEach, describe, expect, it } from 'vitest';
import { createMock, DeepMocked } from '@golevelup/ts-vitest';
import { AuthenticatedUser } from '~app/modules/auth/interface/auth.interface';
import { ChannelResult } from '../../interface/channel.interface';
import { UpdateChannelDto } from '../../dto/update-channel.dto';

describe('ChannelController', () => {
  let controller: ChannelController;
  let channelService: DeepMocked<ChannelService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ChannelController],
    })
      .useMocker((token) => {
        if (typeof token === 'function') {
          return createMock(token);
        }
      })
      .compile();

    channelService = module.get(ChannelService);
    controller = module.get<ChannelController>(ChannelController);
  });

  const channelId = 'channelId';
  const file: Express.Multer.File = {};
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
  const user: AuthenticatedUser = {
    channelId: 'channelId',
    email: 'email@gmail.com',
    sub: 'userId',
  };
  const updateChannelDto: UpdateChannelDto = {
    description: 'new desc',
    title: 'new Title',
  };

  describe('getUserChannel', () => {
    it('should only call channelService.findChannelById with authenticated user', async () => {
      channelService.findChannelById.mockResolvedValue(result);
      const res = await controller.getUserChannel(user);

      expect(channelService.findChannelById).toHaveBeenCalledTimes(1);
      expect(channelService.findChannelById).toHaveBeenCalledWith(
        user.channelId,
      );
      expect(res).toEqual(result);
    });
  });

  describe('getChannel', () => {
    it('should only call channelService.findChannelById', async () => {
      channelService.findChannelById.mockResolvedValue(result);
      const res = await controller.getChannel(channelId);

      expect(channelService.findChannelById).toHaveBeenCalledTimes(1);
      expect(channelService.findChannelById).toHaveBeenCalledWith(channelId);
      expect(res).toEqual(result);
    });
  });

  describe('putChannel', () => {
    it('should only call channelService.updateChannel ', async () => {
      channelService.updateChannel.mockResolvedValue(result);
      const res = await controller.putChannel(user, updateChannelDto);

      expect(channelService.updateChannel).toHaveBeenCalledTimes(1);
      expect(channelService.updateChannel).toHaveBeenCalledWith(
        user,
        updateChannelDto,
      );
      expect(res).toEqual(result);
    });
  });

  describe('patchChannelBanner', () => {
    it('should only call channelService.updateChannelBanner', async () => {
      channelService.updateChannelBanner.mockResolvedValue(result);
      const res = await controller.patchChannelBanner(user, file);

      expect(channelService.updateChannelBanner).toHaveBeenCalledTimes(1);
      expect(channelService.updateChannelBanner).toHaveBeenCalledWith(
        user,
        file,
      );
      expect(res).toEqual(result);
    });
  });

  describe('patchChannelAvatar', () => {
    it('should only call channelService.updateChannelAvatar', async () => {
      channelService.updateChannelAvatar.mockResolvedValue(result);
      const res = await controller.patchChannelAvatar(user, file);

      expect(channelService.updateChannelAvatar).toHaveBeenCalledTimes(1);
      expect(channelService.updateChannelAvatar).toHaveBeenCalledWith(
        user,
        file,
      );
      expect(res).toEqual(result);
    });
  });
});
