/* eslint-disable @typescript-eslint/unbound-method */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */

import { MailerService } from '@nestjs-modules/mailer';
import { createMock, DeepMocked } from '@golevelup/ts-vitest';
import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { SmtpService } from '../smtp.service';
import { LoginNotifPayload } from '../interface/smtp.interface';

describe('SmtpService', () => {
  let smtpService: SmtpService;
  let mailerService: DeepMocked<MailerService>;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [SmtpService],
    })
      .useMocker((token) => {
        if (typeof token === 'function') {
          return createMock(token);
        }
      })
      .compile();

    smtpService = moduleRef.get(SmtpService);
    mailerService = moduleRef.get(MailerService);
  });

  describe('sendVerifyOtp', () => {
    it('should call mailerService.sendMail with OTP email payload', async () => {
      const emailTo = 'user@example.com';
      const otpCode = '123456';

      await smtpService.sendVerifyOtp(emailTo, otpCode);

      expect(mailerService.sendMail).toHaveBeenCalledTimes(1);
      expect(mailerService.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: emailTo,
          subject: 'Verify Your Account',
          html: expect.stringContaining(otpCode),
        }),
      );
    });
  });

  describe('sendChannelWelcome', () => {
    it('should call mailerService.sendMail with welcome email payload', async () => {
      const mailTo = 'creator@example.com';

      await smtpService.sendChannelWelcome(mailTo);

      expect(mailerService.sendMail).toHaveBeenCalledTimes(1);
      expect(mailerService.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: mailTo,
          subject: 'Your Channel Has Been Created',
          html: expect.stringContaining('Strimo'),
        }),
      );
    });
  });

  describe('sendLoginNotif', () => {
    const payload: LoginNotifPayload = {
      mailTo: 'Email@gmail.com',
    };

    it('should call mailerService.sendMail with LoginNotifPayload', async () => {
      await smtpService.sendLoginNotif(payload);

      expect(mailerService.sendMail).toHaveBeenCalledTimes(1);
      expect(mailerService.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: payload.mailTo,
          subject: 'Security Alert: New Login to Your Account',
          html: expect.stringContaining('New Login Detected'),
        }),
      );
    });
  });
});
