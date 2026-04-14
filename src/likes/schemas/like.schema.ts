import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type LikeDocument = HydratedDocument<Like>;

@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class Like {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  fromUserId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  toUserId!: Types.ObjectId;

  @Prop({ enum: ['like', 'skip'], required: true })
  action!: 'like' | 'skip';
}

export const LikeSchema = SchemaFactory.createForClass(Like);
LikeSchema.index({ fromUserId: 1, toUserId: 1 }, { unique: true });
