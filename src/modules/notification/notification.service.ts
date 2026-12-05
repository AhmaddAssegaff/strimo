import { Injectable, NotFoundException } from '@nestjs/common';
import { GetNotificationDto } from './dto/get-notifications.dto';
import { SmtpService } from '~app/infra/smtp/smtp.service';
import { AuthenticatedUser } from '../auth/interface/auth.interface';
import { NotificationResult } from './interface/notification.interface';
import { NotificationRepository } from './notification.repository';

@Injectable()
export class NotificationService {
  constructor(
    private readonly repo: NotificationRepository,
    private readonly smtp: SmtpService,
  ) {}

  async createNotificationCreatedChannel(
    user: AuthenticatedUser,
  ): Promise<NotificationResult> {
    const notification = await this.repo.insertWelcomeNotification(user.sub);
    await this.smtp.sendChannelWelcome(user.sub);

    return notification;
  }

  async findNotifications(
    getNotificationDto: GetNotificationDto,
    user: AuthenticatedUser,
  ): Promise<NotificationResult[]> {
    const notifications = await this.repo.selectManyNotification(
      user.sub,
      getNotificationDto,
    );

    if (!notifications.length) {
      throw new NotFoundException('notifications not found');
    }

    return notifications;
  }

  async findNotificationById(id: string): Promise<NotificationResult> {
    const notifications = await this.repo.seletNotificationById(id);

    if (!notifications) {
      throw new NotFoundException(`notification with id: ${id} not found`);
    }

    return notifications;
  }
}
