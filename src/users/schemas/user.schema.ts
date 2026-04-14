import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type UserDocument = HydratedDocument<User>;

@Schema({ timestamps: true })
export class User {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email!: string;

  @Prop({ required: true })
  passwordHash!: string;

  /** Expo push tokens (`ExponentPushToken[...]`). One device can only be linked to one account at a time (enforced in UsersService). */
  @Prop({ type: [String], default: [] })
  expoPushTokens!: string[];
}

export const UserSchema = SchemaFactory.createForClass(User);
