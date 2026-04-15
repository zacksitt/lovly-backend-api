import { Controller, Get, Header } from '@nestjs/common';

@Controller()
export class LegalController {
  @Get('privacy-policy')
  @Header('Content-Type', 'text/html; charset=utf-8')
  privacyPolicy() {
    const updatedAt = new Date().toISOString().slice(0, 10);
    return `
      <html>
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <title>Privacy Policy</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; max-width: 860px; margin: 0 auto; padding: 24px; line-height: 1.6; color: #111827; }
            h1, h2 { line-height: 1.25; }
            h1 { margin-bottom: 8px; }
            .muted { color: #6b7280; margin-top: 0; }
          </style>
        </head>
        <body>
          <h1>Privacy Policy</h1>
          <p class="muted">Last updated: ${updatedAt}</p>

          <h2>1. Information We Collect</h2>
          <p>We collect account information you provide (such as email, profile details, photos, and messages), device and app usage information, and authentication data when you sign in with third-party providers.</p>

          <h2>2. How We Use Information</h2>
          <p>We use your information to provide and improve the service, enable matching and messaging features, support account security, and comply with legal obligations.</p>

          <h2>3. Sharing</h2>
          <p>We do not sell personal information. We may share data with service providers that help us run the app and with authorities where required by law.</p>

          <h2>4. Data Retention</h2>
          <p>We keep data only as long as needed for app functionality, legal compliance, and legitimate business purposes.</p>

          <h2>5. Your Choices</h2>
          <p>You can update profile information, request deletion of your account data, and manage permissions from your device settings.</p>

          <h2>6. Contact</h2>
          <p>If you have privacy questions or deletion requests, contact support through the channels listed in the app or company website.</p>
        </body>
      </html>
    `;
  }
}
