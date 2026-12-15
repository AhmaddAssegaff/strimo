import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { SEND_EMAIL_PROCESSING_QUEUE_NAME } from '../queue.constant';

@Module({
  imports: [
    BullModule.registerQueue({
      name: SEND_EMAIL_PROCESSING_QUEUE_NAME,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'fixed',
          delay: 3000,
        },
      },
    }),
  ],
  exports: [BullModule],
})
export class SendEmailProcessingQueueModule {}
