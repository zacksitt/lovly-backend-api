import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  Conversation,
  ConversationDocument,
} from '../chat/schemas/conversation.schema';
import { Like, LikeDocument } from '../likes/schemas/like.schema';
import { Match, MatchDocument } from '../matches/schemas/match.schema';
import { MatchesService } from '../matches/matches.service';
import { PushNotificationsService } from '../notifications/push-notifications.service';
import { Profile, ProfileDocument } from '../users/schemas/profile.schema';

@Injectable()
export class DiscoveryService {
  constructor(
    @InjectModel(Profile.name)
    private readonly profileModel: Model<ProfileDocument>,
    @InjectModel(Like.name) private readonly likeModel: Model<LikeDocument>,
    @InjectModel(Match.name) private readonly matchModel: Model<MatchDocument>,
    @InjectModel(Conversation.name)
    private readonly conversationModel: Model<ConversationDocument>,
    private readonly matchesService: MatchesService,
    private readonly pushNotifications: PushNotificationsService,
  ) {}

  async discover(userId: string, limit = 20) {
    console.log('discover', userId, limit);
    const ownId = new Types.ObjectId(userId);
    const acted = await this.likeModel
      .find({ fromUserId: ownId })
      .select('toUserId');
    const actedIds = acted.map((a) => a.toUserId);

    const matches = await this.matchModel
      .find({ $or: [{ userAId: ownId }, { userBId: ownId }] })
      .select('userAId userBId');
    const matchIds = matches.flatMap((m) => [m.userAId, m.userBId]);

    const exclude = [ownId, ...actedIds, ...matchIds];

    const profiles = await this.profileModel
      .find({ userId: { $nin: exclude } })
      .limit(limit)
      .select('-__v')
      .sort({ updatedAt: -1 });
    console.log('profiles', profiles);
    return profiles;
  }

  async react(fromUserId: string, toUserId: string, action: 'like' | 'skip') {
    if (fromUserId === toUserId)
      throw new BadRequestException('Cannot react to yourself');

    const from = new Types.ObjectId(fromUserId);
    const to = new Types.ObjectId(toUserId);

    await this.likeModel.findOneAndUpdate(
      { fromUserId: from, toUserId: to },
      { action, fromUserId: from, toUserId: to },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );

    if (action === 'skip') return { success: true };

    const reverseLike = await this.likeModel.findOne({
      fromUserId: to,
      toUserId: from,
      action: 'like',
    });

    const likerProfile = await this.profileModel.findOne({ userId: from }).lean();
    const likerName = likerProfile?.name?.trim() || 'Someone';

    if (!reverseLike) {
      void this.pushNotifications.notifyUser(
        toUserId,
        'New like',
        `${likerName} liked you`,
        { type: 'like' },
      );
      return { matched: false };
    }

    const match = await this.matchesService.createIfNotExists(
      fromUserId,
      toUserId,
    );
    await this.conversationModel.findOneAndUpdate(
      { matchId: match._id },
      {
        matchId: match._id,
        participantIds: [
          new Types.ObjectId(fromUserId),
          new Types.ObjectId(toUserId),
        ],
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );

    const otherProfile = await this.profileModel.findOne({ userId: to }).lean();
    const otherName = otherProfile?.name?.trim() || 'Someone';

    void this.pushNotifications.notifyUser(
      toUserId,
      "It's a match!",
      `You and ${likerName} liked each other`,
      { type: 'match', matchId: match._id.toString() },
    );
    void this.pushNotifications.notifyUser(
      fromUserId,
      "It's a match!",
      `You and ${otherName} liked each other`,
      { type: 'match', matchId: match._id.toString() },
    );

    return { matched: true, matchId: match._id.toString() };
  }
}
