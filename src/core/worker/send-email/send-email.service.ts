import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { Job } from 'bullmq';
import { PinoLogger } from 'nestjs-pino';
import { SmtpService } from '~app/infra/smtp/smtp.service';
import { SEND_EMAIL_PROCESSING_QUEUE_NAME } from '~core/queue/queue.constant';
import { SendEmailJob } from './send-email.constant';

@Injectable()
@Processor(SEND_EMAIL_PROCESSING_QUEUE_NAME)
export class SendEmailWorker extends WorkerHost {
  constructor(
    private readonly smtp: SmtpService,
    private readonly pino: PinoLogger,
  ) {
    super();
    this.pino.setContext(SendEmailWorker.name);
  }

  async process(job: Job<SendEmailJob>, _token?: string): Promise<void> {
    await this.smtp.sendLoginNotif({
      mailTo: job.data.email,
    });
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job<SendEmailJob>): void {
    this.pino.info(
      { jobId: job.id, email: job.data.email },
      'Email job completed',
    );
  }

  @OnWorkerEvent('active')
  onActive(job: Job<SendEmailJob>): void {
    this.pino.info(
      { jobId: job.id, email: job.data.email },
      'Email job started',
    );
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job<SendEmailJob> | undefined, err: Error): void {
    this.pino.error(
      {
        jobId: job?.id,
        email: job?.data?.email,
        err,
      },
      'Email job failed',
    );
  }

  @OnWorkerEvent('stalled')
  onStalled(jobId: string): void {
    this.pino.warn({ jobId }, 'Email job stalled');
  }

  @OnWorkerEvent('ready')
  onReady(): void {
    this.pino.info(
      { queue: SEND_EMAIL_PROCESSING_QUEUE_NAME },
      'Email worker ready',
    );
  }
}
