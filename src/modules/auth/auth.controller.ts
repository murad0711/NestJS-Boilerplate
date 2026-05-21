import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Ip,
  Post,
  Put,
  UseGuards,
  Req,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { User } from '../users/entities/user.entity';
import { AuthService } from './auth.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { ResendOtpDto } from './dto/resend-otp.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { VerifyForgotPasswordOtpDto } from './dto/verify-forgot-password-otp.dto';
import { VerifyLoginDto } from './dto/verify-login.dto';
import { VerifyEmailOtpDto } from './dto/verify-email-otp.dto';
import { VerifyPhoneOtpDto } from './dto/verify-phone-otp.dto';
import { RegisterDto } from './dto/register.dto';
import { VerifyRegistrationDto } from './dto/verify-registration.dto';
import { ResponseMessage } from '../../common/decorators/response-message.decorator';
import { EnableTwoFactorDto } from './dto/enable-2fa.dto';
import { ConfirmTwoFactorDto } from './dto/confirm-2fa.dto';
import { VerifyTwoFactorLoginDto } from './dto/verify-2fa-login.dto';
import { EmailLoginDto } from './dto/email-login.dto';
import { VerifyEmailLoginDto } from './dto/verify-email-login.dto';

@Controller('auth')
@UseGuards(JwtAuthGuard)
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @ResponseMessage('auth.registration.initiation_success')
  async register(@Body() registerDto: RegisterDto, @Ip() ip: string) {
    return this.authService.register(registerDto, ip);
  }

  @Public()
  @Post('verify-registration')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('auth.registration.success')
  async verifyRegistration(@Body() dto: VerifyRegistrationDto) {
    return this.authService.verifyRegistration(dto.phone, dto.otp);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('auth.login.success')
  async login(@Body() loginDto: LoginDto, @Ip() ip: string) {
    return this.authService.login(loginDto, ip);
  }

  @Public()
  @Post('verify-login')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('auth.login.success')
  async verifyLogin(@Body() verifyLoginDto: VerifyLoginDto) {
    return this.authService.verifyLogin(
      verifyLoginDto.emailOrPhone,
      verifyLoginDto.otp,
      verifyLoginDto.rememberMe || false,
    );
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('auth.password.forgot_success')
  async forgotPassword(
    @Body() forgotPasswordDto: ForgotPasswordDto,
    @Ip() ip: string,
  ) {
    return this.authService.forgotPassword(forgotPasswordDto.emailOrPhone, ip);
  }

  @Public()
  @Post('verify-forgot-password-otp')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('auth.password.otp_verified')
  async verifyForgotPasswordOtp(@Body() dto: VerifyForgotPasswordOtpDto) {
    return this.authService.verifyForgotPasswordOtp(dto.emailOrPhone, dto.otp);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('auth.password.reset_success')
  async resetPassword(@Body() resetPasswordDto: ResetPasswordDto) {
    return this.authService.resetPassword(resetPasswordDto);
  }

  @Public()
  @Post('resend-otp')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('auth.otp.sent')
  async resendOtp(@Body() resendOtpDto: ResendOtpDto, @Ip() ip: string) {
    return this.authService.resendOtp(resendOtpDto.emailOrPhone, ip);
  }

  @Public()
  @Post('verify-email-otp')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('auth.otp.verification_success_email')
  async verifyEmailOtp(@Body() dto: VerifyEmailOtpDto) {
    return this.authService.verifyEmailOtp(dto.email, dto.otp);
  }

  @Public()
  @Post('verify-phone-otp')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('auth.otp.verification_success_phone')
  async verifyPhoneOtp(@Body() dto: VerifyPhoneOtpDto) {
    return this.authService.verifyPhoneOtp(dto.phone, dto.otp);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('auth.refresh.success')
  async refresh(@Body() refreshTokenDto: RefreshTokenDto) {
    return this.authService.refreshToken(refreshTokenDto.refreshToken);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('auth.password.logout_success')
  async logout(@CurrentUser() user: any) {
    return this.authService.logout(user.id);
  }

  @Public()
  @Get('google')
  @UseGuards(AuthGuard('google'))
  async googleAuth(@Req() req: any) {
    // Initiates the Google OAuth flow
  }

  @Public()
  @Get('google/callback')
  @UseGuards(AuthGuard('google'))
  async googleAuthRedirect(@Req() req: any) {
    return this.authService.googleLogin(req);
  }

  @Get('me')
  async getProfile(@CurrentUser() user: any) {
    return this.authService.getProfile(user.id);
  }

  @Put('me')
  async updateProfile(
    @CurrentUser() user: any,
    @Body() updateProfileDto: UpdateProfileDto,
  ) {
    return this.authService.updateProfile(user.id, updateProfileDto);
  }

  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('auth.password.change_success')
  async changePassword(
    @CurrentUser() user: any,
    @Body() changePasswordDto: ChangePasswordDto,
  ) {
    return this.authService.changePassword(user.id, changePasswordDto);
  }

  @Post('2fa/enable')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('auth.otp.sent')
  async enableTwoFactor(
    @CurrentUser() user: any,
    @Body() dto: EnableTwoFactorDto,
  ) {
    return this.authService.enableTwoFactor(user.id, dto);
  }

  @Post('2fa/confirm')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('auth.otp.verification_success_phone')
  async confirmEnableTwoFactor(
    @CurrentUser() user: any,
    @Body() dto: ConfirmTwoFactorDto,
  ) {
    return this.authService.confirmEnableTwoFactor(user.id, dto);
  }

  @Post('2fa/disable')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('auth.otp.verification_success_phone')
  async disableTwoFactor(@CurrentUser() user: any) {
    return this.authService.disableTwoFactor(user.id);
  }

  @Get('2fa/status')
  async getTwoFactorStatus(@CurrentUser() user: any) {
    return this.authService.getTwoFactorStatus(user.id);
  }

  @Public()
  @Post('verify-2fa')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('auth.login.success')
  async verifyTwoFactorLogin(@Body() dto: VerifyTwoFactorLoginDto) {
    return this.authService.verifyTwoFactorLogin(dto);
  }

  @Public()
  @Post('email-login')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('auth.otp.sent')
  async emailLogin(@Body() dto: EmailLoginDto, @Ip() ip: string) {
    return this.authService.emailLogin(dto, ip);
  }

  @Public()
  @Post('verify-email-login')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('auth.login.success')
  async verifyEmailLogin(@Body() dto: VerifyEmailLoginDto) {
    return this.authService.verifyEmailLogin(dto);
  }
}
