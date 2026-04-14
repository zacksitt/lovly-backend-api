import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type ProfileDocument = HydratedDocument<Profile>;

@Schema({ timestamps: true })
export class Profile {
  @Prop({ type: Types.ObjectId, ref: 'User', unique: true, required: true })
  userId!: Types.ObjectId;

  @Prop({ required: true })
  name!: string;

  @Prop({ required: true, min: 18 })
  age!: number;

  @Prop({ required: true })
  gender!: string;

  @Prop({ type: [String], default: [] })
  interestedIn!: string[];

  @Prop({ default: '' })
  bio!: string;

  @Prop({ type: [String], default: [] })
  photos!: string[];
}

export const ProfileSchema = SchemaFactory.createForClass(Profile);
