import { Module } from '@nestjs/common';
import { MailerModule } from '@nestjs-modules/mailer';
import { CONSTANTS } from '~config/index';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { SmtpService } from './smtp.service';

@Module({
  imports: [
    MailerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const isDev =
          config.get<string>(CONSTANTS.APP.APP_NODE_ENV) === 'development';
        const isTest =
          config.get<string>(CONSTANTS.APP.APP_NODE_ENV) === 'test';

        if (isDev || isTest) {
          return {
            transport: {
              jsonTransport: true,
            },
            defaults: {
              from: config.get<string>(CONSTANTS.SMTP.SMTP_FROM),
            },
          };
        }

        return {
          transport: {
            pool: true,
            host: config.getOrThrow<string>(CONSTANTS.SMTP.SMTP_HOST),
            port: config.getOrThrow<number>(CONSTANTS.SMTP.SMTP_PORT),
            auth: {
              user: config.getOrThrow<string>(CONSTANTS.SMTP.SMTP_USER),
              pass: config.getOrThrow<string>(CONSTANTS.SMTP.SMTP_PASS),
            },
            secure: false,
            tls: {
              rejectUnauthorized: true,
            },
          },

          defaults: {
            from: config.getOrThrow<string>(CONSTANTS.SMTP.SMTP_FROM),
          },
        };
      },
    }),
  ],
  providers: [SmtpService],
  exports: [SmtpService],
})
export class SmtpModule {}
