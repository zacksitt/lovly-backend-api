import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type ConversationDocument = HydratedDocument<Conversation>;

@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class Conversation {
  @Prop({ type: Types.ObjectId, ref: 'Match', unique: true, required: true })
  matchId!: Types.ObjectId;

  @Prop({ type: [Types.ObjectId], ref: 'User', required: true })
  participantIds!: Types.ObjectId[];

  @Prop({ default: Date.now })
  lastMessageAt!: Date;
}

export const ConversationSchema = SchemaFactory.createForClass(Conversation);
