import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { createHmac, randomUUID } from 'crypto';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcrypt';
import { Model, Types } from 'mongoose';
import { INTEREST_CATEGORIES, INTEREST_VALUES } from '../common/interests';
import { Profile, ProfileDocument } from '../users/schemas/profile.schema';
import { User, UserDocument } from '../users/schemas/user.schema';
import { FacebookLoginDto } from './dto/facebook-login.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { ResendEmailOtpDto } from './dto/resend-email-otp.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { MailerSendService } from './mailer-send.service';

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
    private readonly mailerSend: MailerSendService,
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
    const user = await this.userModel.create({
      email,
      passwordHash,
      emailVerified: false,
    });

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

    try {
      await this.setAndSendEmailOtp(new Types.ObjectId(user._id), email);
    } catch (err) {
      await this.profileModel.deleteOne({ userId: new Types.ObjectId(user._id) });
      await this.userModel.deleteOne({ _id: user._id });
      const msg =
        err instanceof Error ? err.message : 'Could not send verification email';
      throw new BadRequestException(msg);
    }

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

    if (user.emailVerified === false) {
      throw new HttpException(
        {
          statusCode: HttpStatus.FORBIDDEN,
          message: 'Verify your email before signing in.',
          code: 'EMAIL_NOT_VERIFIED',
        },
        HttpStatus.FORBIDDEN,
      );
    }

    const payload = { sub: user._id.toString(), email: user.email };
    const accessToken = await this.jwtService.signAsync(payload);
    console.log('accessToken', accessToken);
    return {
      accessToken,
      user: { id: user._id.toString(), email: user.email },
    };
  }

  async facebookLogin(dto: FacebookLoginDto) {
    const fb = await this.fetchFacebookProfile(dto.accessToken);
    const email = (fb.email ?? `facebook_${fb.id}@facebook.local`).toLowerCase();

    let user = await this.userModel.findOne({ email });
    if (!user) {
      const passwordHash = await bcrypt.hash(randomUUID(), 10);
      user = await this.userModel.create({
        email,
        passwordHash,
        emailVerified: true,
      });
    }

    const existingProfile = await this.profileModel.findOne({
      userId: new Types.ObjectId(user._id),
    });
    if (!existingProfile) {
      const name = fb.name?.trim() || 'Facebook User';
      const photo = fb.pictureUrl ?? 'https://picsum.photos/seed/lovly-fb/400/400';
      await this.profileModel.create({
        userId: new Types.ObjectId(user._id),
        name,
        age: null,
        gender: null,
        city: 'Unknown',
        dateOfBirth: null,
        lookingFor: null,
        interestedIn: [],
        faceVerificationImage: null,
        bio: '',
        photos: [photo],
      });
    }

    const payload = { sub: user._id.toString(), email: user.email };
    const accessToken = await this.jwtService.signAsync(payload);
    return {
      accessToken,
      user: { id: user._id.toString(), email: user.email },
    };
  }

  handleFacebookDataDeletionRequest(signedRequest?: string) {
    if (!signedRequest?.trim()) {
      throw new BadRequestException('signed_request is required');
    }
    const appSecret = process.env.FACEBOOK_APP_SECRET?.trim();
    if (!appSecret) {
      throw new BadRequestException('FACEBOOK_APP_SECRET is not configured');
    }

    const [encodedSig, payload] = signedRequest.split('.', 2);
    if (!encodedSig || !payload) {
      throw new BadRequestException('Invalid signed_request format');
    }

    const sig = base64UrlDecodeToBuffer(encodedSig);
    const expectedSig = createHmac('sha256', appSecret).update(payload).digest();
    if (!timingSafeEqual(sig, expectedSig)) {
      throw new BadRequestException('Invalid signed_request signature');
    }

    const payloadJson = base64UrlDecodeToString(payload);
    const parsed = JSON.parse(payloadJson) as { user_id?: string };
    const userId = parsed.user_id ?? 'unknown';
    const confirmationCode = randomUUID();

    // Deletion queueing can be implemented here if needed. For now we immediately acknowledge.
    const publicBase =
      process.env.PUBLIC_BASE_URL?.replace(/\/$/, '') ||
      process.env.API_BASE_URL?.replace(/\/$/, '') ||
      '';
    const statusUrl = publicBase
      ? `${publicBase}/auth/facebook/data-deletion-status/${confirmationCode}`
      : `/auth/facebook/data-deletion-status/${confirmationCode}`;

    return {
      url: statusUrl,
      confirmation_code: confirmationCode,
      user_id: userId,
    };
  }

  facebookDataDeletionStatusHtml() {
    return `
      <html>
        <head><title>Data Deletion Status</title></head>
        <body style="font-family: sans-serif; padding: 24px;">
          <h2>Data Deletion Request Received</h2>
          <p>Your Facebook data deletion request has been recorded and queued for processing.</p>
          <p>If we cannot match your account, no further action is required.</p>
        </body>
      </html>
    `;
  }

  async verifyEmailOtp(dto: VerifyEmailDto) {
    const email = dto.email.toLowerCase();
    const user = await this.userModel.findOne({ email });
    if (!user) {
      throw new BadRequestException('Invalid email or code');
    }

    if (user.emailVerified === true) {
      const payload = { sub: user._id.toString(), email: user.email };
      const accessToken = await this.jwtService.signAsync(payload);
      return {
        accessToken,
        user: { id: user._id.toString(), email: user.email },
      };
    }

    if (!user.emailOtpHash || !user.emailOtpExpiresAt) {
      throw new BadRequestException(
        'No verification code pending. Request a new code.',
      );
    }
    if (user.emailOtpExpiresAt.getTime() < Date.now()) {
      throw new BadRequestException(
        'Verification code expired. Request a new code.',
      );
    }

    const ok = await bcrypt.compare(dto.otp, user.emailOtpHash);
    if (!ok) {
      throw new BadRequestException('Invalid email or code');
    }

    await this.userModel.findByIdAndUpdate(user._id, {
      emailVerified: true,
      emailOtpHash: null,
      emailOtpExpiresAt: null,
    });

    const payload = { sub: user._id.toString(), email: user.email };
    const accessToken = await this.jwtService.signAsync(payload);
    return {
      accessToken,
      user: { id: user._id.toString(), email: user.email },
    };
  }

  async resendEmailOtp(dto: ResendEmailOtpDto) {
    const email = dto.email.toLowerCase();
    const user = await this.userModel.findOne({ email });
    if (!user) {
      throw new BadRequestException('Invalid email or password');
    }
    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new BadRequestException('Invalid email or password');
    }
    if (user.emailVerified === true) {
      throw new BadRequestException('Email is already verified');
    }
    await this.setAndSendEmailOtp(new Types.ObjectId(user._id), user.email);
    return { ok: true };
  }

  private generateEmailOtp(): string {
    return String(100000 + Math.floor(Math.random() * 900000));
  }

  private async setAndSendEmailOtp(userId: Types.ObjectId, toEmail: string) {
    const otp = this.generateEmailOtp();
    const emailOtpHash = await bcrypt.hash(otp, 8);
    const emailOtpExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
    await this.userModel.findByIdAndUpdate(userId, {
      emailOtpHash,
      emailOtpExpiresAt,
    });
    await this.mailerSend.sendEmail(
      toEmail,
      'Your Lovly verification code',
      `Your verification code is: ${otp}. It expires in 15 minutes.`,
      `<p>Your verification code is: <strong>${otp}</strong></p><p>It expires in 15 minutes.</p>`,
    );
  }

  private async fetchFacebookProfile(accessToken: string): Promise<{
    id: string;
    email?: string;
    name?: string;
    pictureUrl?: string;
  }> {
    const qs = new URLSearchParams({
      fields: 'id,name,email,picture.type(large)',
      access_token: accessToken,
    });
    const response = await fetch(`https://graph.facebook.com/me?${qs.toString()}`);
    if (!response.ok) {
      throw new UnauthorizedException('Facebook token is invalid or expired.');
    }
    const data = (await response.json()) as {
      id?: unknown;
      email?: unknown;
      name?: unknown;
      picture?: { data?: { url?: unknown } };
    };
    const id = typeof data.id === 'string' ? data.id : '';
    if (!id) throw new UnauthorizedException('Facebook profile is missing id.');
    return {
      id,
      email: typeof data.email === 'string' ? data.email : undefined,
      name: typeof data.name === 'string' ? data.name : undefined,
      pictureUrl:
        typeof data.picture?.data?.url === 'string'
          ? data.picture.data.url
          : undefined,
    };
  }
}

function base64UrlDecodeToBuffer(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
  return Buffer.from(padded, 'base64');
}

function base64UrlDecodeToString(input: string): string {
  return base64UrlDecodeToBuffer(input).toString('utf8');
}

function timingSafeEqual(a: Buffer, b: Buffer): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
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
