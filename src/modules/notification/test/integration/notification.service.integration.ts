import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppModule } from '~app/app.module';
import { SmtpService } from '~app/infra/smtp/smtp.service';
import { PrismaService } from '~app/infra/prisma/prisma.service';
import { NotificationService } from '../../notification.service';
import { AuthenticatedUser } from '~app/modules/auth/interface/auth.interface';
import createTestNotification from '~test/factories/notification/notification.factory';
import { GetNotificationDto } from '../../dto/get-notifications.dto';

describe('Notification INTEGRATION TEST', () => {
  let app: INestApplication;
  let notifService: NotificationService;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(SmtpService)
      .useValue({
        sendChannelWelcome: vi.fn().mockResolvedValue(undefined),
      })
      .compile();

    app = moduleRef.createNestApplication();
    await app.init();

    notifService = moduleRef.get(NotificationService);
    prisma = moduleRef.get(PrismaService);
  });

  afterAll(async () => {
    await app?.close();
  });

  describe('createNotificationCreatedChannel', () => {
    it('Should create a notification', async () => {
      const { user: userCreated, channel } =
        await createTestNotification(prisma);

      const user: AuthenticatedUser = {
        email: userCreated.email,
        channelId: channel.id,
        sub: userCreated.id,
      };

      const res = await notifService.createNotificationCreatedChannel(user);

      expect(res).not.toBeNull();
    });
  });

  describe('findNotifications', () => {
    it('Should find user notifications', async () => {
      const { user: userCreated, channel } =
        await createTestNotification(prisma);

      const getNotificationDto: GetNotificationDto = {
        limit: 10,
        page: 1,
      };
      const user: AuthenticatedUser = {
        email: userCreated.email,
        channelId: channel.id,
        sub: userCreated.id,
      };

      const res = await notifService.findNotifications(
        getNotificationDto,
        user,
      );

      expect(res).not.toBeNull();
    });
  });

  describe('findNotificationById', () => {
    it('Should find user notification', async () => {
      const { notification } = await createTestNotification(prisma);
      const res = await notifService.findNotificationById(notification.id);

      expect(res).not.toBeNull();
    });
  });
});
