import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Like, LikeDocument } from '../likes/schemas/like.schema';
import { Match, MatchDocument } from '../matches/schemas/match.schema';
import { PushNotificationsService } from '../notifications/push-notifications.service';
import { Profile, ProfileDocument } from '../users/schemas/profile.schema';
import { SendMessageDto } from './dto/send-message.dto';
import {
  Conversation,
  ConversationDocument,
} from './schemas/conversation.schema';
import { Message, MessageDocument } from './schemas/message.schema';

@Injectable()
export class ChatService {
  constructor(
    @InjectModel(Conversation.name)
    private readonly conversationModel: Model<ConversationDocument>,
    @InjectModel(Message.name)
    private readonly messageModel: Model<MessageDocument>,
    @InjectModel(Profile.name)
    private readonly profileModel: Model<ProfileDocument>,
    @InjectModel(Match.name)
    private readonly matchModel: Model<MatchDocument>,
    @InjectModel(Like.name)
    private readonly likeModel: Model<LikeDocument>,
    private readonly pushNotifications: PushNotificationsService,
  ) {}

  /** Used by WebSocket gateway to subscribe clients to all their chat rooms. */
  async listConversationIdsForUser(userId: string): Promise<string[]> {
    const rows = await this.conversationModel
      .find({ participantIds: new Types.ObjectId(userId) })
      .select('_id')
      .lean()
      .exec();
    return rows.map((r) => r._id.toString());
  }

  async listChats(userId: string) {
    const conversations = await this.conversationModel
      .find({ participantIds: new Types.ObjectId(userId) })
      .sort({ lastMessageAt: -1 })
      .lean()
      .exec();

    const lastPreviewByConvId = new Map<string, string>();
    if (conversations.length > 0) {
      const convIds = conversations.map((c) => c._id);
      const lastByConv = await this.messageModel
        .aggregate<{ _id: Types.ObjectId; text: string }>([
          { $match: { conversationId: { $in: convIds } } },
          { $sort: { createdAt: -1 } },
          {
            $group: {
              _id: '$conversationId',
              text: { $first: '$text' },
            },
          },
        ])
        .exec();
      for (const row of lastByConv) {
        lastPreviewByConvId.set(row._id.toString(), row.text);
      }
    }

    const otherIds: Types.ObjectId[] = [];
    for (const c of conversations) {
      const other = c.participantIds.find((id) => id.toString() !== userId);
      if (other) otherIds.push(other);
    }

    const profiles = await this.profileModel
      .find({ userId: { $in: otherIds } })
      .select('name photos userId')
      .lean()
      .exec();

    const profileByUserId = new Map(
      profiles.map((p) => [p.userId.toString(), p] as const),
    );

    return conversations.map((c) => {
      const otherId = c.participantIds.find((id) => id.toString() !== userId);
      const prof = otherId
        ? profileByUserId.get(otherId.toString())
        : undefined;
      const otherParticipant = prof
        ? {
            userId: prof.userId.toString(),
            name: prof.name,
            photos: prof.photos ?? [],
          }
        : null;

      const lastAt = c.lastMessageAt;
      return {
        _id: c._id.toString(),
        matchId: c.matchId.toString(),
        participantIds: c.participantIds.map((id) => id.toString()),
        lastMessageAt:
          lastAt instanceof Date
            ? lastAt.toISOString()
            : new Date(lastAt).toISOString(),
        lastMessagePreview: lastPreviewByConvId.get(c._id.toString()) ?? null,
        otherParticipant,
      };
    });
  }

  async listMessages(userId: string, conversationId: string) {
    const conversation = await this.conversationModel.findById(conversationId);
    if (!conversation) throw new NotFoundException('Conversation not found');

    const isParticipant = conversation.participantIds.some(
      (id) => id.toString() === userId,
    );
    if (!isParticipant) throw new ForbiddenException('Not allowed');

    return this.messageModel
      .find({ conversationId: conversation._id })
      .sort({ createdAt: 1 })
      .limit(100);
  }

  async sendMessage(
    userId: string,
    conversationId: string,
    dto: SendMessageDto,
  ) {
    const conversation = await this.conversationModel.findById(conversationId);
    if (!conversation) throw new NotFoundException('Conversation not found');

    const isParticipant = conversation.participantIds.some(
      (id) => id.toString() === userId,
    );
    if (!isParticipant) throw new ForbiddenException('Not allowed');

    const message = await this.messageModel.create({
      conversationId: conversation._id,
      senderId: new Types.ObjectId(userId),
      text: dto.text,
    });

    conversation.lastMessageAt = new Date();
    await conversation.save();

    const otherId = conversation.participantIds
      .find((id) => id.toString() !== userId)
      ?.toString();
    if (otherId) {
      const senderProfile = await this.profileModel
        .findOne({ userId: new Types.ObjectId(userId) })
        .lean();
      const senderName = senderProfile?.name?.trim() || 'Someone';
      const body =
        dto.text.length > 3500 ? `${dto.text.slice(0, 3497)}...` : dto.text;
      void this.pushNotifications.notifyUser(otherId, senderName, body, {
        type: 'message',
        conversationId,
      });
    }

    return message;
  }

  /** True if the conversation exists and the user is a participant. */
  async verifyParticipant(
    userId: string,
    conversationId: string,
  ): Promise<boolean> {
    const conversation = await this.conversationModel.findById(conversationId);
    if (!conversation) return false;
    return conversation.participantIds.some((id) => id.toString() === userId);
  }

  toWireMessage(m: MessageDocument) {
    return {
      _id: m._id.toString(),
      conversationId: m.conversationId.toString(),
      senderId: m.senderId.toString(),
      text: m.text,
      createdAt: m.createdAt.toISOString(),
    };
  }

  /** Full profile of the other participant (matched chat only). */
  async getPeerProfileByConversation(userId: string, conversationId: string) {
    const conversation = await this.conversationModel.findById(conversationId);
    if (!conversation) throw new NotFoundException('Conversation not found');

    const uid = new Types.ObjectId(userId);
    const isParticipant = conversation.participantIds.some((id) =>
      id.equals(uid),
    );
    if (!isParticipant) throw new ForbiddenException('Not allowed');

    const other = conversation.participantIds.find((id) => !id.equals(uid));
    if (!other) throw new NotFoundException('Peer not found');

    const profile = await this.profileModel.findOne({ userId: other }).lean();
    if (!profile) throw new NotFoundException('Profile not found');

    return {
      _id: profile._id.toString(),
      userId: profile.userId.toString(),
      name: profile.name,
      age: profile.age,
      gender: profile.gender,
      interestedIn: profile.interestedIn ?? [],
      faceVerificationImage: profile.faceVerificationImage ?? null,
      bio: profile.bio ?? '',
      photos: profile.photos ?? [],
    };
  }

  /** Removes match, chat, likes between the two users so they can appear in discover again. */
  async unmatchByMatchId(userId: string, matchId: string) {
    const match = await this.matchModel.findById(matchId);
    if (!match) throw new NotFoundException('Match not found');

    const uid = new Types.ObjectId(userId);
    if (!match.userAId.equals(uid) && !match.userBId.equals(uid)) {
      throw new ForbiddenException('Not allowed');
    }

    const otherId = match.userAId.equals(uid) ? match.userBId : match.userAId;

    const conversation = await this.conversationModel.findOne({
      matchId: match._id,
    });
    if (conversation) {
      await this.messageModel.deleteMany({
        conversationId: conversation._id,
      });
      await this.conversationModel.deleteOne({ _id: conversation._id });
    }

    await this.likeModel.deleteMany({
      $or: [
        { fromUserId: uid, toUserId: otherId },
        { fromUserId: otherId, toUserId: uid },
      ],
    });

    await this.matchModel.deleteOne({ _id: match._id });
    return { ok: true };
  }
}
