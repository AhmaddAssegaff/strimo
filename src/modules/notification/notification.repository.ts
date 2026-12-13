import { Injectable } from '@nestjs/common';
import { PrismaService } from '~app/infra/prisma/prisma.service';
import { GetNotificationDto } from './dto/get-notifications.dto';

@Injectable()
export class NotificationRepository {
  constructor(private readonly prisma: PrismaService) {}

  async insertWelcomeNotification(userId: string) {
    const title = 'Congratulations! Your Channel Is Ready';
    const message = 'Thank you for creating a channel on Strimo';

    return await this.prisma.notification.create({
      data: {
        userId: userId,
        message: message,
        title: title,
      },
    });
  }

  async selectManyNotification(
    userId: string,
    getNotificationDto: GetNotificationDto,
  ) {
    const { limit, page } = getNotificationDto;
    const skip = (page - 1) * limit;

    return await this.prisma.notification.findMany({
      where: {
        userId: userId,
      },
      skip,
      take: limit,
    });
  }

  async seletNotificationById(notificationId: string) {
    return await this.prisma.notification.findUnique({
      where: {
        id: notificationId,
      },
    });
  }
}
