import { MailerService } from '@nestjs-modules/mailer';
import { Injectable } from '@nestjs/common';
import { LoginNotifPayload } from './interface/smtp.interface';

@Injectable()
export class SmtpService {
  constructor(private readonly mailerService: MailerService) {}

  async sendVerifyOtp(emailTo: string, otpCode: string) {
    await this.mailerService.sendMail({
      to: emailTo,
      subject: 'Verify Your Account',
      html: `
      <div style="font-family: sans-serif; padding: 20px;">
        <h2>Verify Your Account</h2>
        <p>Here is your verification code. Please enter this code in the application:</p>
        <h1 style="background: #f4f4f4; padding: 10px; display: inline-block; letter-spacing: 5px; color: #333;">
          ${otpCode}
        </h1>
        <p>This code is valid for 15 minutes.</p>
      </div>
    `,
    });
  }

  async sendChannelWelcome(mailTo: string) {
    await this.mailerService.sendMail({
      to: mailTo,
      subject: 'Your Channel Has Been Created',
      html: `
      <div style="font-family: sans-serif; padding: 20px; color: #333;">
        <h2>Congratulations! Your Channel Is Ready</h2>
        <p>
          Thank you for creating a channel on <strong>Strimo</strong>.
        </p>
        <p>
          Your channel <strong>Strimo</strong> has been successfully
          created and is now ready to use.
        </p>
        <p>
          We’re excited to have you as part of the Strimo community.
          Start sharing your content and building your audience today!
        </p>
        <br />
        <p>
          Best regards,<br />
          <strong>The Strimo Team</strong>
        </p>
      </div>
    `,
    });
  }

  async sendLoginNotif(payload: LoginNotifPayload) {
    const {
      mailTo,
      userName,
      provider = 'Google OAuth',
      loginTime = new Date().toUTCString(),
    } = payload;

    await this.mailerService.sendMail({
      to: mailTo,
      subject: 'Security Alert: New Login to Your Account',
      html: `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>New Login Detected</title>
      </head>
      <body style="margin: 0; padding: 0; background-color: #f4f4f5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #18181b;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #f4f4f5; padding: 40px 16px;">
          <tr>
            <td align="center">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width: 560px; background-color: #ffffff; border: 1px solid #e4e4e7;">
                
                <tr>
                  <td style="height: 4px; background-color: #18181b; font-size: 0; line-height: 0;">&nbsp;</td>
                </tr>

                <tr>
                  <td style="padding: 32px 32px 20px 32px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td>
                          <span style="display: inline-block; padding: 4px 10px; background-color: #fef2f2; color: #dc2626; border: 1px solid #fecaca; font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase;">
                            Security Notice
                          </span>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding-top: 16px;">
                          <h1 style="margin: 0; font-size: 22px; font-weight: 700; letter-spacing: -0.02em; color: #09090b;">
                            New Login Detected
                          </h1>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <tr>
                  <td style="padding: 0 32px 24px 32px; font-size: 15px; line-height: 1.6; color: #3f3f46;">
                    <p style="margin: 0 0 12px 0;">
                      Hi${userName ? ` <strong>${userName}</strong>` : ''},
                    </p>
                    <p style="margin: 0;">
                      Your account (<strong>${mailTo}</strong>) was just accessed. If this was you, you can safely ignore this message.
                    </p>
                  </td>
                </tr>

                <tr>
                  <td style="padding: 0 32px 28px 32px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #fafafa; border: 1px solid #e4e4e7;">
                      <tr>
                        <td style="padding: 16px 20px; border-bottom: 1px solid #e4e4e7;">
                          <span style="display: block; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: #71717a;">
                            Time (UTC)
                          </span>
                          <span style="display: block; margin-top: 4px; font-size: 14px; font-weight: 500; color: #18181b;">
                            ${loginTime}
                          </span>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding: 16px 20px;">
                          <span style="display: block; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: #71717a;">
                            Sign-In Method
                          </span>
                          <span style="display: block; margin-top: 4px; font-size: 14px; font-weight: 500; color: #18181b;">
                            ${provider}
                          </span>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <tr>
                  <td style="padding: 0 32px 32px 32px;">
                    <p style="margin: 0; font-size: 14px; line-height: 1.6; color: #52525b;">
                      If you don't recognize this activity, please secure your account immediately.
                    </p>
                  </td>
                </tr>

                <tr>
                  <td style="padding: 20px 32px; background-color: #fafafa; border-top: 1px solid #e4e4e7; text-align: center;">
                    <p style="margin: 0; font-size: 12px; line-height: 1.5; color: #71717a;">
                      This is an automated security alert. Please do not reply directly to this email.
                    </p>
                  </td>
                </tr>

              </table>
            </td>
          </tr>
        </table>
      </body>
      </html>
    `,
    });
  }
}
