/* eslint-disable @typescript-eslint/unbound-method */
import { createMock, DeepMocked } from '@golevelup/ts-vitest';
import { Test } from '@nestjs/testing';
import { Job } from 'bullmq';
import { PinoLogger } from 'nestjs-pino';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SEND_EMAIL_PROCESSING_QUEUE_NAME } from '~app/core/queue/queue.constant';
import { SmtpService } from '~app/infra/smtp/smtp.service';
import { SendEmailJob } from '../send-email.constant';
import { SendEmailWorker } from '../send-email.service';

describe('SendEmailWorker', () => {
  let worker: SendEmailWorker;
  let smtp: DeepMocked<SmtpService>;
  let pino: DeepMocked<PinoLogger>;

  const job = {
    id: 'job-1',
    data: {
      email: 'user@example.com',
    },
  } as unknown as Job<SendEmailJob>;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [SendEmailWorker],
    })
      .useMocker((token) => {
        if (typeof token === 'function') {
          return createMock(token);
        }
      })
      .compile();

    smtp = moduleRef.get(SmtpService);
    pino = moduleRef.get(PinoLogger);
    worker = moduleRef.get(SendEmailWorker);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('process', () => {
    it('should call smtp.sendLoginNotif with job email', async () => {
      await worker.process(job);

      expect(smtp.sendLoginNotif).toHaveBeenCalledTimes(1);
      expect(smtp.sendLoginNotif).toHaveBeenCalledWith({
        mailTo: job.data.email,
      });
    });

    it('should propagate error when smtp.sendLoginNotif rejects', async () => {
      const error = new Error('SMTP connection failed');
      smtp.sendLoginNotif.mockRejectedValueOnce(error);

      await expect(worker.process(job)).rejects.toThrow(
        'SMTP connection failed',
      );
    });
  });

  describe('worker events', () => {
    it('should log completed event', () => {
      worker.onCompleted(job);

      expect(pino.info).toHaveBeenCalledWith(
        { jobId: job.id, email: job.data.email },
        'Email job completed',
      );
    });

    it('should log active event', () => {
      worker.onActive(job);

      expect(pino.info).toHaveBeenCalledWith(
        { jobId: job.id, email: job.data.email },
        'Email job started',
      );
    });

    it('should log failed event', () => {
      const err = new Error('Delivery failed');

      worker.onFailed(job, err);

      expect(pino.error).toHaveBeenCalledWith(
        {
          jobId: job.id,
          email: job.data.email,
          err,
        },
        'Email job failed',
      );
    });

    it('should log failed event when job is undefined', () => {
      const err = new Error('Worker crashed');

      worker.onFailed(undefined, err);

      expect(pino.error).toHaveBeenCalledWith(
        {
          jobId: undefined,
          email: undefined,
          err,
        },
        'Email job failed',
      );
    });

    it('should log stalled event', () => {
      const jobId = 'job-99';

      worker.onStalled(jobId);

      expect(pino.warn).toHaveBeenCalledWith({ jobId }, 'Email job stalled');
    });

    it('should log ready event', () => {
      worker.onReady();

      expect(pino.info).toHaveBeenCalledWith(
        { queue: SEND_EMAIL_PROCESSING_QUEUE_NAME },
        'Email worker ready',
      );
    });
  });
});
