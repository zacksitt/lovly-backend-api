import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { Profile, ProfileDocument } from './schemas/profile.schema';
import { User, UserDocument } from './schemas/user.schema';

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Profile.name)
    private readonly profileModel: Model<ProfileDocument>,
  ) {}

  async getMe(userId: string) {
    if (!Types.ObjectId.isValid(userId)) {
      return { user: null, profile: null };
    }
    const userDoc = await this.userModel
      .findById(userId)
      .select('_id email emailVerified')
      .lean();
    const profile = await this.profileModel
      .findOne({ userId: new Types.ObjectId(userId) })
      .lean();

    const user = userDoc
      ? {
          id: String(userDoc._id),
          email: userDoc.email,
          emailVerified:
            (userDoc as { emailVerified?: boolean }).emailVerified !== false,
        }
      : null;

    return { user, profile };
  }

  async updateMe(userId: string, dto: UpdateProfileDto) {
    const profile = await this.profileModel.findOneAndUpdate(
      { userId: new Types.ObjectId(userId) },
      { ...dto, userId: new Types.ObjectId(userId) },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    return profile;
  }

  /**
   * Associate this Expo push token with the current user only.
   * Removes the token from any other user first so one device does not receive notifications for multiple accounts.
   */
  async registerExpoPushToken(userId: string, expoPushToken: string) {
    const t = expoPushToken.trim();
    if (!t) return;
    await this.userModel.updateMany(
      { expoPushTokens: t },
      { $pull: { expoPushTokens: t } },
    );
    await this.userModel.findByIdAndUpdate(userId, {
      $addToSet: { expoPushTokens: t },
    });
  }
}
