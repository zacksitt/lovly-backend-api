import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type UserDocument = HydratedDocument<User>;

@Schema({ timestamps: true })
export class User {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email!: string;

  @Prop({ required: true })
  passwordHash!: string;

  /** Explicit `false` blocks login until email OTP is verified. Legacy docs without this field are treated as verified. */
  @Prop({ type: Boolean })
  emailVerified?: boolean;

  @Prop({ type: String, default: null })
  emailOtpHash!: string | null;

  @Prop({ type: Date, default: null })
  emailOtpExpiresAt!: Date | null;

  /** Expo push tokens (`ExponentPushToken[...]`). One device can only be linked to one account at a time (enforced in UsersService). */
  @Prop({ type: [String], default: [] })
  expoPushTokens!: string[];
}

export const UserSchema = SchemaFactory.createForClass(User);
