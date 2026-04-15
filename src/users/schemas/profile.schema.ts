import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type ProfileDocument = HydratedDocument<Profile>;

@Schema({ timestamps: true })
export class Profile {
  @Prop({ type: Types.ObjectId, ref: 'User', unique: true, required: true })
  userId!: Types.ObjectId;

  @Prop({ required: true })
  name!: string;

  @Prop({ type: Number, required: false, min: 18, default: null })
  age?: number | null;

  @Prop({ type: String, required: false, default: null })
  gender?: string | null;

  @Prop({ required: true, default: 'Unknown' })
  city!: string;

  @Prop({ type: String, required: false, default: null })
  dateOfBirth?: string | null;

  @Prop({
    type: String,
    required: false,
    enum: ['male', 'female', 'both'],
    default: null,
  })
  lookingFor?: string | null;

  @Prop({ type: [String], default: [] })
  interestedIn!: string[];

  @Prop({ type: String, required: false, default: null })
  faceVerificationImage?: string | null;

  @Prop({ default: '' })
  bio!: string;

  @Prop({ type: [String], default: [] })
  photos!: string[];
}

export const ProfileSchema = SchemaFactory.createForClass(Profile);
