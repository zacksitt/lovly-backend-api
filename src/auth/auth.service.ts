import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcrypt';
import { Model, Types } from 'mongoose';
import { Profile, ProfileDocument } from '../users/schemas/profile.schema';
import { User, UserDocument } from '../users/schemas/user.schema';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Profile.name)
    private readonly profileModel: Model<ProfileDocument>,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const email = dto.email.toLowerCase();
    const exists = await this.userModel.exists({ email });
    if (exists) throw new BadRequestException('Email already in use');

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.userModel.create({ email, passwordHash });

    const photos = (dto.photos ?? []).filter(
      (x) => typeof x === 'string' && x.length > 0,
    );
    await this.profileModel.create({
      userId: new Types.ObjectId(user._id),
      name: dto.name.trim(),
      age: 18,
      gender: 'other',
      interestedIn: [],
      bio: '',
      photos,
    });

    return { userId: user._id.toString() };
  }

  async login(dto: LoginDto) {
    console.log('login', dto);
    const user = await this.userModel.findOne({
      email: dto.email.toLowerCase(),
    });
    console.log('user', user);
    if (!user) throw new UnauthorizedException('Invalid credentials');

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Invalid credentials');

    const payload = { sub: user._id.toString(), email: user.email };
    const accessToken = await this.jwtService.signAsync(payload);
    console.log('accessToken', accessToken);
    return {
      accessToken,
      user: { id: user._id.toString(), email: user.email },
    };
  }
}
