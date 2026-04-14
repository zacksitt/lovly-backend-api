import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type MatchDocument = HydratedDocument<Match>;

@Schema({ timestamps: { createdAt: 'matchedAt', updatedAt: false } })
export class Match {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userAId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userBId!: Types.ObjectId;

  matchedAt!: Date;
}

export const MatchSchema = SchemaFactory.createForClass(Match);
MatchSchema.index({ userAId: 1, userBId: 1 }, { unique: true });
