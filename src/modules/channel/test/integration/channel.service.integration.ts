import { INestApplication } from '@nestjs/common';
import { PrismaService } from '~app/infra/prisma/prisma.service';
import { ChannelService } from '../../channel.service';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Test } from '@nestjs/testing';
import { AppModule } from '~app/app.module';
import {
  createTestChannel,
  createTestImage,
} from '~test/factories/channel/channel.factory';
import { UpdateChannelDto } from '../../dto/update-channel.dto';
import { AuthenticatedUser } from '~app/modules/auth/interface/auth.interface';
import {
  DEFAULT_AVATAR_LOCAL_PATH,
  DEFAULT_BANNER_LOCAL_PATH,
} from '~app/infra/object-storage/object-storage.constants';

describe('channel INTEGRATION TEST', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let channelService: ChannelService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();

    prisma = moduleRef.get(PrismaService);
    channelService = moduleRef.get(ChannelService);
  });

  afterAll(async () => {
    await app?.close();
  });

  describe('findChannelById', () => {
    it('should return channel with presigned banner and avatar URLs', async () => {
      const { channel } = await createTestChannel(prisma);

      const res = await channelService.findChannelById(channel.id);
      const [avatarResponse, bannerResponse] = await Promise.all([
        fetch(res.avatar),
        fetch(res.banner),
      ]);

      expect(res.id).toBe(channel.id);
      expect(avatarResponse.status).toBe(200);
      expect(bannerResponse.status).toBe(200);
      expect(res).not.toBeNull();
      expect(res.banner).toContain('X-Amz-Signature');
      expect(res.avatar).toContain('X-Amz-Signature');
    });
  });

  describe('updateChannel', () => {
    it('should update channel and return channel with presigned banner and avatar URLs', async () => {
      const { channel, user: userCreated } = await createTestChannel(prisma);
      const user: AuthenticatedUser = {
        channelId: channel.id,
        sub: userCreated.id,
        email: userCreated.email,
      };
      const updateChannelDto: UpdateChannelDto = {
        title: 'updated title',
        description: 'updated description',
      };

      const res = await channelService.updateChannel(user, updateChannelDto);
      const [avatarResponse, bannerResponse] = await Promise.all([
        fetch(res.avatar),
        fetch(res.banner),
      ]);

      expect(res.id).toBe(channel.id);
      expect(avatarResponse.status).toBe(200);
      expect(bannerResponse.status).toBe(200);
      expect(res).not.toBeNull();
      expect(res.banner).toContain('X-Amz-Signature');
      expect(res.avatar).toContain('X-Amz-Signature');
    });
  });

  describe('updateChannelBanner', () => {
    it('should update channel banner and return channel with valid presigned URLs', async () => {
      const { channel, user: userCreated } = await createTestChannel(prisma);
      const user: AuthenticatedUser = {
        channelId: channel.id,
        sub: userCreated.id,
        email: userCreated.email,
      };
      const file = createTestImage(DEFAULT_BANNER_LOCAL_PATH);

      const res = await channelService.updateChannelBanner(user, file);
      const [avatarResponse, bannerResponse] = await Promise.all([
        fetch(res.avatar),
        fetch(res.banner),
      ]);

      expect(res.id).toBe(channel.id);
      expect(res.banner).toContain('X-Amz-Signature');
      expect(res.avatar).toContain('X-Amz-Signature');
      expect(avatarResponse.status).toBe(200);
      expect(bannerResponse.status).toBe(200);
    });
  });

  describe('updateChannelAvatar', () => {
    it('should update channel avatar and return channel with valid presigned URLs', async () => {
      const { channel, user: userCreated } = await createTestChannel(prisma);
      const user: AuthenticatedUser = {
        channelId: channel.id,
        sub: userCreated.id,
        email: userCreated.email,
      };

      const file = createTestImage(DEFAULT_AVATAR_LOCAL_PATH);
      const res = await channelService.updateChannelAvatar(user, file);
      const [avatarResponse, bannerResponse] = await Promise.all([
        fetch(res.avatar),
        fetch(res.banner),
      ]);

      expect(res.id).toBe(channel.id);
      expect(res.banner).toContain('X-Amz-Signature');
      expect(res.avatar).toContain('X-Amz-Signature');
      expect(avatarResponse.status).toBe(200);
      expect(bannerResponse.status).toBe(200);
    });
  });
});
