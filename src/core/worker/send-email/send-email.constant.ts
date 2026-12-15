export const SEND_EMAIL_QUEUE_NAME = 'email-processing';

export interface SendEmailJob {
  email: string;
}
