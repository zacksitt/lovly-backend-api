import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument } from '../users/schemas/user.schema';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

type ExpoPushMessage = {
  to: string;
  sound?: 'default';
  title: string;
  body: string;
  data?: Record<string, string>;
};

@Injectable()
export class PushNotificationsService {
  private readonly logger = new Logger(PushNotificationsService.name);

  constructor(@InjectModel(User.name) private readonly userModel: Model<UserDocument>) {}

  /** Fire-and-forget push to all Expo tokens registered for the user. */
  async notifyUser(
    userId: string,
    title: string,
    body: string,
    data?: Record<string, string>,
  ): Promise<void> {
    try {
      const user = await this.userModel.findById(userId).select('expoPushTokens').lean();
      const tokens = user?.expoPushTokens?.filter(Boolean) ?? [];
      if (!tokens.length) {
        this.logger.debug(
          `Skipping Expo push: no tokens for user ${userId} (recipient needs dev build + EXPO_PUBLIC_EAS_PROJECT_ID + notification permission).`,
        );
        return;
      }

      const messages: ExpoPushMessage[] = tokens.map((to) => ({
        to,
        sound: 'default',
        title,
        body,
        data: data ?? {},
      }));

      const res = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Accept-Encoding': 'gzip, deflate',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(messages),
      });

      if (!res.ok) {
        const text = await res.text();
        this.logger.warn(`Expo push HTTP ${res.status}: ${text.slice(0, 200)}`);
        return;
      }

      const json = (await res.json()) as { data?: { status?: string; message?: string }[] };
      const errors = json.data?.filter((d) => d.status === 'error') ?? [];
      if (errors.length) {
        this.logger.warn(`Expo push errors: ${JSON.stringify(errors).slice(0, 300)}`);
      }
    } catch (e) {
      this.logger.warn(`notifyUser failed: ${e}`);
    }
  }
}
