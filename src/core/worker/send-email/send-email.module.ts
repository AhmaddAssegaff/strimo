import { Module } from '@nestjs/common';
import { SendEmailProcessingQueueModule } from '~app/core/queue/send-email/send-email-processing.module';
import { SmtpModule } from '~app/infra/smtp/smtp.module';
import { SendEmailWorker } from './send-email.service';

@Module({
  imports: [SmtpModule, SendEmailProcessingQueueModule],
  providers: [SendEmailWorker],
})
export class SendEmailWorkerModule {}
