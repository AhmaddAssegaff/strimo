import { Module } from '@nestjs/common';
import { VideoTranscodingWorkerModule } from './video-worker/video-worker.module';
import { SendEmailWorkerModule } from './send-email/send-email.module';

@Module({
  imports: [VideoTranscodingWorkerModule, SendEmailWorkerModule],
})
export class WorkerModule {}
