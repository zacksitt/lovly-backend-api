import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Match, MatchDocument } from './schemas/match.schema';

@Injectable()
export class MatchesService {
  constructor(@InjectModel(Match.name) private readonly matchModel: Model<MatchDocument>) {}

  normalizePair(a: string, b: string): [Types.ObjectId, Types.ObjectId] {
    return a < b ? [new Types.ObjectId(a), new Types.ObjectId(b)] : [new Types.ObjectId(b), new Types.ObjectId(a)];
  }

  async findByUsers(userId: string, otherId: string) {
    const [userAId, userBId] = this.normalizePair(userId, otherId);
    return this.matchModel.findOne({ userAId, userBId });
  }

  async createIfNotExists(userId: string, otherId: string) {
    const [userAId, userBId] = this.normalizePair(userId, otherId);
    return this.matchModel.findOneAndUpdate(
      { userAId, userBId },
      { userAId, userBId },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
  }

  async listForUser(userId: string) {
    const id = new Types.ObjectId(userId);
    return this.matchModel
      .find({ $or: [{ userAId: id }, { userBId: id }] })
      .sort({ matchedAt: -1 });
  }
}
