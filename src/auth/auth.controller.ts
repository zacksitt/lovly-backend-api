import { Body, Controller, Get, Header, Post } from '@nestjs/common';
import { AuthService } from './auth.service';
import { FacebookLoginDto } from './dto/facebook-login.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { ResendEmailOtpDto } from './dto/resend-email-otp.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get('cities')
  listCities() {
    return this.authService.listCities();
  }

  @Get('interests')
  listInterests() {
    return this.authService.listInterests();
  }

  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('verify-email')
  verifyEmail(@Body() dto: VerifyEmailDto) {
    return this.authService.verifyEmailOtp(dto);
  }

  @Post('resend-email-otp')
  resendEmailOtp(@Body() dto: ResendEmailOtpDto) {
    return this.authService.resendEmailOtp(dto);
  }

  @Post('facebook')
  facebookLogin(@Body() dto: FacebookLoginDto) {
    return this.authService.facebookLogin(dto);
  }

  @Post('facebook/data-deletion')
  facebookDataDeletion(@Body('signed_request') signedRequest?: string) {
    return this.authService.handleFacebookDataDeletionRequest(signedRequest);
  }

  @Get('facebook/data-deletion-status/:id')
  @Header('Content-Type', 'text/html; charset=utf-8')
  facebookDataDeletionStatus() {
    return this.authService.facebookDataDeletionStatusHtml();
  }
}
