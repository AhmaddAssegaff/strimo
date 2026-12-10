/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it } from 'vitest';
import { createMock, DeepMocked } from '@golevelup/ts-vitest';
import { NotificationService } from '../../notification.service';
import { NotificationRepository } from '../../notification.repository';
import { SmtpService } from '~app/infra/smtp/smtp.service';
import { AuthenticatedUser } from '~app/modules/auth/interface/auth.interface';
import { NotificationResult } from '../../interface/notification.interface';
import { GetNotificationDto } from '../../dto/get-notifications.dto';

describe('NotificationService', () => {
  let service: NotificationService;
  let repo: DeepMocked<NotificationRepository>;
  let smtp: DeepMocked<SmtpService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [NotificationService],
    })
      .useMocker((token) => {
        if (typeof token === 'function') {
          return createMock(token);
        }
      })
      .compile();

    service = module.get<NotificationService>(NotificationService);
    repo = module.get(NotificationRepository);
    smtp = module.get(SmtpService);
  });

  const notificationId = 'c6d30831-d6a2-4f86-8032-2a9d8bfcb147';
  const user: AuthenticatedUser = {
    email: 'email@gmail.com',
    sub: '13fe11be-5cd3-4f0d-8ce4-4b532b9f3ad6',
    channelId: 'channelId',
  };
  const notificationResult: NotificationResult = {
    id: 'b0b388ac-3fd8-40ab-85b2-a6d677cf4d77',
    userId: user.sub,
    title: 'Congratulations! Your Channel Is Ready',
    message: 'Thank you for creating a channel on Strimo',
    createdAt: new Date(),
    deletedAt: null,
  };
  const dto: GetNotificationDto = {
    limit: 10,
    page: 1,
  };
  const notificationsResult: NotificationResult[] = [notificationResult];

  describe('createNotificationCreatedChannel', () => {
    it('should call repo.insertWelcomeNotification with userId', async () => {
      repo.insertWelcomeNotification.mockResolvedValue(notificationResult);

      await service.createNotificationCreatedChannel(user);

      expect(repo.insertWelcomeNotification).toHaveBeenCalledTimes(1);
      expect(repo.insertWelcomeNotification).toHaveBeenCalledWith(user.sub);
    });

    it('should call smtp.sendChannelWelcome with userId', async () => {
      repo.insertWelcomeNotification.mockResolvedValue(notificationResult);

      await service.createNotificationCreatedChannel(user);

      expect(smtp.sendChannelWelcome).toHaveBeenCalledTimes(1);
      expect(smtp.sendChannelWelcome).toHaveBeenCalledWith(user.sub);
    });

    it('should return created notification', async () => {
      repo.insertWelcomeNotification.mockResolvedValue(notificationResult);

      const result = await service.createNotificationCreatedChannel(user);

      expect(result).toEqual(notificationResult);
    });
  });

  describe('findNotifications', () => {
    it('should call repo.selectManyNotification with userId and dto', async () => {
      repo.selectManyNotification.mockResolvedValue(notificationsResult);

      await service.findNotifications(dto, user);

      expect(repo.selectManyNotification).toHaveBeenCalledTimes(1);
      expect(repo.selectManyNotification).toHaveBeenCalledWith(user.sub, dto);
    });

    it('should throw NotFoundException when notifications array is empty', async () => {
      repo.selectManyNotification.mockResolvedValue([]);

      await expect(service.findNotifications(dto, user)).rejects.toThrow(
        new NotFoundException('notifications not found'),
      );
    });

    it('should return notifications', async () => {
      repo.selectManyNotification.mockResolvedValue(notificationsResult);

      const result = await service.findNotifications(dto, user);

      expect(result).toEqual(notificationsResult);
    });
  });

  describe('findNotificationById', () => {
    it('should call repo.seletNotificationById with id', async () => {
      repo.seletNotificationById.mockResolvedValue(notificationResult);

      await service.findNotificationById(notificationId);

      expect(repo.seletNotificationById).toHaveBeenCalledTimes(1);
      expect(repo.seletNotificationById).toHaveBeenCalledWith(notificationId);
    });

    it('should throw NotFoundException when notification does not exist', async () => {
      repo.seletNotificationById.mockResolvedValue(null);

      await expect(
        service.findNotificationById(notificationId),
      ).rejects.toThrow(
        new NotFoundException(
          `notification with id: ${notificationId} not found`,
        ),
      );
    });

    it('should return notification', async () => {
      repo.seletNotificationById.mockResolvedValue(notificationResult);

      const result = await service.findNotificationById(notificationId);

      expect(result).toEqual(notificationResult);
    });
  });
});
