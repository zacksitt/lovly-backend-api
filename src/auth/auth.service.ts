import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcrypt';
import { Model, Types } from 'mongoose';
import { INTEREST_CATEGORIES, INTEREST_VALUES } from '../common/interests';
import { Profile, ProfileDocument } from '../users/schemas/profile.schema';
import { User, UserDocument } from '../users/schemas/user.schema';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

const CITY_OPTIONS = [
  'New York',
  'Los Angeles',
  'Chicago',
  'Houston',
  'Miami',
  'San Francisco',
  'Seattle',
  'Austin',
  'Boston',
  'Denver',
];

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Profile.name)
    private readonly profileModel: Model<ProfileDocument>,
    private readonly jwtService: JwtService,
  ) {}

  listCities() {
    return CITY_OPTIONS;
  }

  listInterests() {
    return INTEREST_CATEGORIES;
  }

  async register(dto: RegisterDto) {
    const email = dto.email.toLowerCase();
    const exists = await this.userModel.exists({ email });
    if (exists) throw new BadRequestException('Email already in use');

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.userModel.create({ email, passwordHash });

    const photos = (dto.photos ?? []).filter(
      (x) => typeof x === 'string' && x.length > 0,
    );
    if (photos.length === 0) {
      throw new BadRequestException('At least one photo is required.');
    }
    const interests = (dto.interests ?? [])
      .map((x) => x.trim())
      .filter((x) => x.length > 0 && INTEREST_VALUES.includes(x));
    const lookingFor = dto.lookingFor
      ? normalizeLookingFor(dto.lookingFor)
      : null;
    const age = dto.dateOfBirth
      ? computeAgeFromDateOfBirth(dto.dateOfBirth)
      : null;
    if (dto.dateOfBirth && age != null && age < 18) {
      throw new BadRequestException('You must be at least 18 years old');
    }
    await this.profileModel.create({
      userId: new Types.ObjectId(user._id),
      name: dto.name.trim(),
      age,
      gender: dto.gender?.trim() || null,
      city: dto.city?.trim() || 'Unknown',
      dateOfBirth: dto.dateOfBirth || null,
      lookingFor,
      interestedIn: interests,
      faceVerificationImage: null,
      bio: dto.bio?.trim() ?? '',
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
    if (!user) {
      throw new UnauthorizedException('No account found for this email.');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Incorrect password.');
    }

    const payload = { sub: user._id.toString(), email: user.email };
    const accessToken = await this.jwtService.signAsync(payload);
    console.log('accessToken', accessToken);
    return {
      accessToken,
      user: { id: user._id.toString(), email: user.email },
    };
  }
}

function normalizeLookingFor(value: string): 'male' | 'female' | 'both' {
  const v = value.trim().toLowerCase();
  if (v === 'male' || v === 'female' || v === 'both') return v;
  throw new BadRequestException(
    'lookingFor must be one of: male, female, both',
  );
}

function computeAgeFromDateOfBirth(dobIso: string): number {
  const dob = new Date(dobIso);
  if (Number.isNaN(dob.getTime())) {
    throw new BadRequestException('Invalid dateOfBirth');
  }
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const hasBirthdayPassed =
    now.getMonth() > dob.getMonth() ||
    (now.getMonth() === dob.getMonth() && now.getDate() >= dob.getDate());
  if (!hasBirthdayPassed) age -= 1;
  return age;
}
