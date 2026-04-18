import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class MailerSendService {
  private readonly logger = new Logger(MailerSendService.name);

  constructor(private readonly config: ConfigService) {}

  async sendEmail(to: string, subject: string, text: string, html: string): Promise<void> {
    const token = this.config.get<string>('MAILER_API_TOKEN')?.trim();
    const from = this.config.get<string>('MAILER_FROM_EMAIL')?.trim();
    if (!token || !from) {
      this.logger.warn(
        'MAILER_API_TOKEN or MAILER_FROM_EMAIL missing; skipping email send',
      );
      throw new Error('Email is not configured (MAILER_API_TOKEN / MAILER_FROM_EMAIL)');
    }

    const res = await fetch('https://api.mailersend.com/v1/email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        from: { email: from },
        to: [{ email: to }],
        subject,
        text,
        html,
      }),
    });

    if (!res.ok) {
      const body = await res.text();
      throw new Error(`MailerSend failed (${res.status}): ${body}`);
    }
  }
}
