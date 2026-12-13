import { Module } from '@nestjs/common';
import { NotificationService } from './notification.service';
import { NotificationRepository } from './notification.repository';
import { NotificationController } from './notification.controller';
import { SmtpService } from '~app/infra/smtp/smtp.service';

@Module({
  controllers: [NotificationController],
  providers: [NotificationService, SmtpService, NotificationRepository],
  exports: [NotificationService, SmtpService, NotificationRepository],
})
export class NotificationModule {}
