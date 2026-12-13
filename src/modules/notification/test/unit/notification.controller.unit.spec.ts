/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { createMock, DeepMocked } from '@golevelup/ts-vitest';
import { NotificationController } from '../../notification.controller';
import { NotificationService } from '../../notification.service';
import { GetNotificationDto } from '../../dto/get-notifications.dto';
import { AuthenticatedUser } from '~app/modules/auth/interface/auth.interface';

describe('NotificationController', () => {
  let controller: NotificationController;
  let service: DeepMocked<NotificationService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [NotificationController],
    })
      .useMocker((token) => {
        if (typeof token === 'function') {
          return createMock(token);
        }
      })
      .compile();

    controller = module.get<NotificationController>(NotificationController);

    service = module.get(NotificationService);
  });

  describe('getAllNotifications', () => {
    it('should only call notificationService.findNotifications', async () => {
      const dto: GetNotificationDto = {
        limit: 10,
        page: 1,
      };

      const user: AuthenticatedUser = {
        email: 'email@gmail.com',
        sub: '413f31b4-efa9-45e9-beb1-ab0cae22bd28',
        channelId: 'channelId',
      };

      await controller.getAllNotifications(dto, user);

      expect(service.findNotifications).toHaveBeenCalledTimes(1);
      expect(service.findNotifications).toHaveBeenCalledWith(dto, user);
    });
  });

  describe('getNotificationById', () => {
    it('should only call notificationService.findNotificationById', async () => {
      const id = '8b2b54a1-efe3-41e4-b69b-aec968eacf16';

      await controller.getNotificationById(id);

      expect(service.findNotificationById).toHaveBeenCalledTimes(1);
      expect(service.findNotificationById).toHaveBeenCalledWith(id);
    });
  });
});
