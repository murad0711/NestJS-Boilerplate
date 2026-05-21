import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { I18nContext, I18nService } from 'nestjs-i18n';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThan, Repository } from 'typeorm';
import {
  comparePassword,
  compareToken,
  hashPassword,
} from '../../common/utils/hash.util';
import { generateOTP } from '../../common/utils/otp.util';
import { User } from '../users/entities/user.entity';
import { RolesService } from '../rbac/roles.service';
import { RefreshToken } from './entities/refresh-token.entity';
import { Otp, OtpPurpose } from './entities/otp.entity';
import * as OTPAuth from 'otpauth';
import { toDataURL } from 'qrcode';
import { EmailService } from '../email/email.service';
import { SmsService } from '../sms/sms.service';

import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { VerifyRegistrationDto } from './dto/verify-registration.dto';
import { VerifyLoginDto } from './dto/verify-login.dto';
import { VerifyForgotPasswordOtpDto } from './dto/verify-forgot-password-otp.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { EnableTwoFactorDto } from './dto/enable-2fa.dto';
import { ConfirmTwoFactorDto } from './dto/confirm-2fa.dto';
import { VerifyTwoFactorLoginDto } from './dto/verify-2fa-login.dto';
import { EmailLoginDto } from './dto/email-login.dto';
import { VerifyEmailLoginDto } from './dto/verify-email-login.dto';

interface JwtPayload {
  sub: number;
  email: string;
}

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    private rolesService: RolesService,
    @InjectRepository(RefreshToken)
    private refreshTokenRepository: Repository<RefreshToken>,
    @InjectRepository(Otp)
    private otpRepository: Repository<Otp>,
    private jwtService: JwtService,
    private configService: ConfigService,
    private readonly emailService: EmailService,
    private readonly smsService: SmsService,
    private readonly i18n: I18nService,
  ) {}

  // ─── Public Methods ───────────────────────────────────────────────────

  async register(registerDto: RegisterDto, ip = '127.0.0.1') {
    const { email, password, fullName, phone } = registerDto;

    const existingUser = await this.userRepository.findOne({
      where: email ? [{ email }, { phone }] : { phone },
    });

    if (existingUser) {
      if (existingUser.isPhoneVerified) {
        throw new ConflictException('User already exists and is verified.');
      }
      if (email) {
        existingUser.email = email;
      }
      existingUser.password = await hashPassword(password);
      await this.userRepository.save(existingUser);

      await this.generateAndSendOtp(existingUser, OtpPurpose.REGISTRATION, ip, 'sms');
      return { message: 'Registration initiation successful.', phone };
    }

    const hashedPassword = await hashPassword(password);
    const role = await this.rolesService.findByName('user');

    const user = this.userRepository.create({
      fullName,
      email: email || undefined,
      phone,
      password: hashedPassword,
      isActive: true,
      isEmailVerified: false,
      isPhoneVerified: false,
      roles: role ? [role] : [],
    });

    await this.userRepository.save(user);
    await this.generateAndSendOtp(user, OtpPurpose.REGISTRATION, ip, 'sms');

    return { message: 'Registration initiation successful.', phone };
  }

  async verifyRegistration(phone: string, otp: string) {
    const user = await this.userRepository.findOne({ where: { phone } });

    if (!user) {
      throw new BadRequestException('No registration attempt found');
    }

    if (user.isPhoneVerified) {
      throw new ConflictException('Phone already verified');
    }

    await this.verifyOtp(user.id, otp, OtpPurpose.REGISTRATION);

    user.isPhoneVerified = true;
    await this.userRepository.save(user);

    return this.buildAuthResponse(user, false);
  }

  async login(loginDto: LoginDto, ip = '127.0.0.1') {
    const { emailOrPhone, password, rememberMe } = loginDto;

    const user = await this.findUserByEmailOrPhone(emailOrPhone);
    if (!user || !user.password) {
      throw new UnauthorizedException('Invalid credentials');
    }

    await this.verifyUserPassword(password, user.password);
    this.ensureUserActive(user);

    const isVerified =
      (emailOrPhone === user.phone && user.isPhoneVerified) ||
      (emailOrPhone === user.email && user.isEmailVerified);

    if (isVerified) {
      if (user.isTwoFactorEnabled && user.twoFactorMethod !== 'none') {
        const channel = user.twoFactorMethod;
        if (channel !== 'totp') {
          await this.generateAndSendOtp(user, OtpPurpose.TWO_FACTOR_LOGIN, ip, channel);
        }
        return {
          twoFactorRequired: true,
          method: channel,
          emailOrPhone,
          message: channel === 'totp' ? 'Please enter the code from your authenticator app' : (channel === 'sms' ? '2FA OTP sent to phone' : '2FA OTP sent to email'),
        };
      }
      return this.buildAuthResponse(user, rememberMe);
    }

    const channel = this.determineChannel(emailOrPhone, user);
    await this.generateAndSendOtp(user, OtpPurpose.LOGIN, ip, channel);

    return {
      message: channel === 'sms' ? 'OTP sent to phone' : 'OTP sent to email',
      ...(channel === 'sms' ? { phone: user.phone } : { email: user.email }),
    };
  }

  async verifyLogin(emailOrPhone: string, otp: string, rememberMe = false) {
    const user = await this.findUserByEmailOrPhone(emailOrPhone);
    if (!user) throw new UnauthorizedException('Invalid credentials');

    if (
      (emailOrPhone === user.phone && user.isPhoneVerified) ||
      (emailOrPhone === user.email && user.isEmailVerified)
    ) {
      throw new UnauthorizedException('Already verified');
    }

    this.ensureUserActive(user);
    await this.verifyOtp(user.id, otp, OtpPurpose.LOGIN);

    if (emailOrPhone === user.phone) user.isPhoneVerified = true;
    if (emailOrPhone === user.email) user.isEmailVerified = true;
    
    await this.userRepository.save(user);
    return this.buildAuthResponse(user, rememberMe);
  }

  async forgotPassword(emailOrPhone: string, ip: string = '127.0.0.1') {
    const user = await this.findUserByEmailOrPhone(emailOrPhone);
    if (!user) throw new NotFoundException('User not found');

    const channel = this.determineChannel(emailOrPhone, user);
    await this.generateAndSendOtp(user, OtpPurpose.FORGOT_PASSWORD, ip, channel);

    return { message: 'OTP sent successfully for password reset' };
  }

  async verifyForgotPasswordOtp(emailOrPhone: string, otp: string) {
    const user = await this.findUserByEmailOrPhone(emailOrPhone);
    if (!user) throw new BadRequestException('User not found');

    await this.verifyOtp(user.id, otp, OtpPurpose.FORGOT_PASSWORD);
    const resetToken = await this.generateResetToken(user.id);

    return { resetToken, message: 'OTP verified' };
  }

  async resetPassword(resetPasswordDto: ResetPasswordDto) {
    const { resetToken, newPassword, confirmPassword } = resetPasswordDto;

    if (newPassword !== confirmPassword) {
      throw new BadRequestException('Passwords do not match');
    }

    let decoded: any;
    try {
      decoded = this.jwtService.verify(resetToken, {
        secret: this.configService.get<string>('jwt.access.secret') || 'secret',
      });
    } catch {
      throw new BadRequestException('Invalid reset token');
    }

    if (decoded.purpose !== 'password_reset') {
      throw new BadRequestException('Invalid reset token purpose');
    }

    const user = await this.findUserByIdOrFail(decoded.sub);
    user.password = await hashPassword(newPassword);
    await this.userRepository.save(user);
    await this.revokeAllRefreshTokens(user.id);

    return { message: 'Password reset successful' };
  }

  async resendOtp(emailOrPhone: string, ip: string = '127.0.0.1') {
    const user = await this.findUserByEmailOrPhone(emailOrPhone);
    if (!user) throw new BadRequestException('User not found');

    this.ensureUserActive(user);

    let otpPurposeToUse = OtpPurpose.LOGIN;
    if (!user.isEmailVerified && user.email === emailOrPhone) {
      otpPurposeToUse = OtpPurpose.EMAIL_VERIFICATION;
    } else if (!user.isPhoneVerified && user.phone === emailOrPhone) {
      otpPurposeToUse = OtpPurpose.REGISTRATION;
    }

    const channel = this.determineChannel(emailOrPhone, user);
    await this.generateAndSendOtp(user, otpPurposeToUse, ip, channel);

    return {
      message: channel === 'sms' ? 'OTP sent to phone' : 'OTP sent to email',
    };
  }

  async verifyEmailOtp(email: string, otp: string) {
    const user = await this.findUserByEmailOrPhone(email);
    if (!user) throw new BadRequestException('User not found');

    this.ensureUserActive(user);
    if (user.isEmailVerified && user.email === email) {
      throw new BadRequestException('Email already verified');
    }

    await this.verifyOtp(user.id, otp, OtpPurpose.EMAIL_VERIFICATION);
    user.isEmailVerified = true;
    await this.userRepository.save(user);

    return { message: 'Email verified successfully' };
  }

  async verifyPhoneOtp(phone: string, otp: string) {
    const user = await this.findUserByEmailOrPhone(phone);
    if (!user) throw new BadRequestException('User not found');

    this.ensureUserActive(user);
    if (user.isPhoneVerified && user.phone === phone) {
      throw new BadRequestException('Phone already verified');
    }

    await this.verifyOtp(user.id, otp, OtpPurpose.PHONE_VERIFICATION);
    user.isPhoneVerified = true;
    await this.userRepository.save(user);

    return { message: 'Phone verified successfully' };
  }

  async refreshToken(refreshToken: string) {
    try {
      const payload = this.jwtService.verify(refreshToken, {
        secret: this.configService.get<string>('jwt.refresh.secret'),
      }) as JwtPayload;

      const storedToken = await this.refreshTokenRepository.findOne({
        where: {
          userId: payload.sub,
          isRevoked: false,
          expiresAt: MoreThan(new Date()),
        },
      });

      if (!storedToken) throw new UnauthorizedException('Invalid token');

      const isTokenValid = await compareToken(refreshToken, storedToken.token);
      if (!isTokenValid) throw new UnauthorizedException('Invalid token');

      const user = await this.findUserByIdOrFail(payload.sub);
      this.ensureUserActive(user);

      storedToken.isRevoked = true;
      await this.refreshTokenRepository.save(storedToken);

      const { permissions } = await this.loadPermissions(user.id);
      return this.generateTokens(user, permissions, storedToken.rememberMe);
    } catch {
      throw new UnauthorizedException('Invalid token');
    }
  }

  async logout(userId: number) {
    await this.revokeAllRefreshTokens(userId);
    return { message: 'Logout successful' };
  }

  async getProfile(userId: number) {
    const user = await this.findUserByIdOrFail(userId);
    this.ensureUserActive(user);
    const { userWithRoles, permissions } = await this.loadPermissions(user.id);

    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      designation: user.designation,
      department: user.department,
      isEmailVerified: user.isEmailVerified,
      isPhoneVerified: user.isPhoneVerified,
      isActive: user.isActive,
      roles: userWithRoles?.roles?.map((r) => r.name) || [],
      permissions,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  async updateProfile(userId: number, updateProfileDto: UpdateProfileDto) {
    const user = await this.findUserByIdOrFail(userId);

    if (updateProfileDto.fullName !== undefined) user.fullName = updateProfileDto.fullName;
    if (updateProfileDto.email && updateProfileDto.email !== user.email) {
      await this.ensureFieldUnique('email', updateProfileDto.email);
      user.email = updateProfileDto.email;
      user.isEmailVerified = false;
    }
    if (updateProfileDto.phone && updateProfileDto.phone !== user.phone) {
      await this.ensureFieldUnique('phone', updateProfileDto.phone);
      user.phone = updateProfileDto.phone;
      user.isPhoneVerified = false;
    }
    if (updateProfileDto.designation !== undefined) user.designation = updateProfileDto.designation;
    if (updateProfileDto.department !== undefined) user.department = updateProfileDto.department;

    await this.userRepository.save(user);
    return user;
  }

  async changePassword(userId: number, changePasswordDto: ChangePasswordDto) {
    const { currentPassword, newPassword } = changePasswordDto;
    const user = await this.findUserByIdOrFail(userId);
    if (!user.password) throw new UnauthorizedException('No password set');

    await this.verifyUserPassword(currentPassword, user.password);
    user.password = await hashPassword(newPassword);
    
    await this.userRepository.save(user);
    await this.revokeAllRefreshTokens(user.id);

    return { message: 'Password changed successfully' };
  }

  async enableTwoFactor(userId: number, dto: EnableTwoFactorDto) {
    const user = await this.findUserByIdOrFail(userId);
    if (dto.method === 'email') {
      if (!user.email || !user.isEmailVerified) {
        throw new BadRequestException('Please verify your email before enabling Email 2FA');
      }
    } else if (dto.method === 'sms') {
      if (!user.phone || !user.isPhoneVerified) {
        throw new BadRequestException('Please verify your phone before enabling SMS 2FA');
      }
    } else if (dto.method === 'totp') {
      return this.generateTwoFactorSecret(user);
    }

    await this.generateAndSendOtp(user, OtpPurpose.TWO_FACTOR_ENABLE, '127.0.0.1', dto.method);
    return { message: `Verification OTP sent to your ${dto.method} to enable 2FA` };
  }

  async confirmEnableTwoFactor(userId: number, dto: ConfirmTwoFactorDto) {
    const user = await this.findUserByIdOrFail(userId);
    if (dto.method === 'email') {
      if (!user.email || !user.isEmailVerified) {
        throw new BadRequestException('Please verify your email before enabling Email 2FA');
      }
      await this.verifyOtp(user.id, dto.otp, OtpPurpose.TWO_FACTOR_ENABLE);
    } else if (dto.method === 'sms') {
      if (!user.phone || !user.isPhoneVerified) {
        throw new BadRequestException('Please verify your phone before enabling SMS 2FA');
      }
      await this.verifyOtp(user.id, dto.otp, OtpPurpose.TWO_FACTOR_ENABLE);
    } else if (dto.method === 'totp') {
      if (!user.twoFactorAuthenticationSecret) {
        throw new BadRequestException('TOTP secret not generated. Call enable first.');
      }
      const totp = new OTPAuth.TOTP({
        issuer: 'NEST_AUTH_APP',
        label: user.email || user.phone,
        algorithm: 'SHA1',
        digits: 6,
        period: 30,
        secret: OTPAuth.Secret.fromBase32(user.twoFactorAuthenticationSecret),
      });

      const isValid = totp.validate({ token: dto.otp, window: 1 }) !== null;
      if (!isValid) {
        throw new BadRequestException('Invalid TOTP code');
      }
    }

    user.isTwoFactorEnabled = true;
    user.twoFactorMethod = dto.method;
    await this.userRepository.save(user);

    return {
      message: '2FA has been successfully enabled',
      isTwoFactorEnabled: user.isTwoFactorEnabled,
      twoFactorMethod: user.twoFactorMethod,
    };
  }

  async disableTwoFactor(userId: number) {
    const user = await this.findUserByIdOrFail(userId);
    user.isTwoFactorEnabled = false;
    user.twoFactorMethod = 'none';
    await this.userRepository.save(user);

    return {
      message: '2FA has been successfully disabled',
      isTwoFactorEnabled: user.isTwoFactorEnabled,
      twoFactorMethod: user.twoFactorMethod,
    };
  }

  async getTwoFactorStatus(userId: number) {
    const user = await this.findUserByIdOrFail(userId);
    return {
      isTwoFactorEnabled: user.isTwoFactorEnabled,
      twoFactorMethod: user.twoFactorMethod,
    };
  }

  async verifyTwoFactorLogin(dto: VerifyTwoFactorLoginDto) {
    const { emailOrPhone, otp, rememberMe } = dto;
    const user = await this.findUserByEmailOrPhone(emailOrPhone);
    if (!user) throw new UnauthorizedException('Invalid credentials');

    this.ensureUserActive(user);
    if (!user.isTwoFactorEnabled || user.twoFactorMethod === 'none') {
      throw new BadRequestException('2FA is not enabled for this account');
    }

    if (user.twoFactorMethod === 'totp') {
      if (!user.twoFactorAuthenticationSecret) {
        throw new BadRequestException('TOTP secret not found for this account');
      }
      const totp = new OTPAuth.TOTP({
        issuer: 'NEST_AUTH_APP',
        label: user.email || user.phone,
        algorithm: 'SHA1',
        digits: 6,
        period: 30,
        secret: OTPAuth.Secret.fromBase32(user.twoFactorAuthenticationSecret),
      });
      const isValid = totp.validate({ token: otp, window: 1 }) !== null;
      if (!isValid) {
        throw new BadRequestException('Invalid TOTP code');
      }
    } else {
      await this.verifyOtp(user.id, otp, OtpPurpose.TWO_FACTOR_LOGIN);
    }

    return this.buildAuthResponse(user, rememberMe || false);
  }

  private async generateTwoFactorSecret(user: User) {
    const secret = new OTPAuth.Secret().base32;
    const totp = new OTPAuth.TOTP({
      issuer: 'NEST_AUTH_APP',
      label: user.email || user.phone,
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
      secret: OTPAuth.Secret.fromBase32(secret),
    });
    const otpauthUrl = totp.toString();

    await this.userRepository.update(
      { id: user.id },
      { twoFactorAuthenticationSecret: secret },
    );

    return {
      secret,
      qrCodeUrl: await toDataURL(otpauthUrl),
      message: 'Scan the QR code with your authenticator app, then confirm with the code it provides.',
    };
  }

  async emailLogin(dto: EmailLoginDto, ip = '127.0.0.1') {
    const { email } = dto;
    let user = await this.userRepository.findOne({ where: { email } });

    if (!user) {
      const role = await this.rolesService.findByName('user');
      user = this.userRepository.create({
        email,
        fullName: email.split('@')[0],
        phone: '',
        isActive: true,
        isEmailVerified: false,
        isPhoneVerified: false,
        roles: role ? [role] : [],
      });
      await this.userRepository.save(user);
    }

    this.ensureUserActive(user);
    await this.generateAndSendOtp(user, OtpPurpose.EMAIL_LOGIN, ip, 'email');

    return {
      message: 'Login OTP sent to your email',
      email,
    };
  }

  async verifyEmailLogin(dto: VerifyEmailLoginDto) {
    const { email, otp, rememberMe } = dto;
    const user = await this.userRepository.findOne({ where: { email } });
    if (!user) throw new UnauthorizedException('Invalid credentials');

    this.ensureUserActive(user);
    await this.verifyOtp(user.id, otp, OtpPurpose.EMAIL_LOGIN);

    if (!user.isEmailVerified) {
      user.isEmailVerified = true;
      await this.userRepository.save(user);
    }

    return this.buildAuthResponse(user, rememberMe || false);
  }

  async googleLogin(req: any) {
    if (!req.user) {
      throw new BadRequestException('No user from google');
    }

    const { googleId, email, fullName } = req.user;
    
    let user = await this.userRepository.findOne({ where: { email } });

    if (!user) {
      const role = await this.rolesService.findByName('user');
      user = this.userRepository.create({
        email,
        fullName,
        authProvider: 'google',
        googleId,
        isActive: true,
        isEmailVerified: true, // Google verifies emails
        isPhoneVerified: false,
        roles: role ? [role] : [],
      });
      await this.userRepository.save(user);
    } else {
      // Auto-link existing account with Google ID
      if (!user.googleId) {
        user.googleId = googleId;
        user.isEmailVerified = true;
        await this.userRepository.save(user);
      }
    }

    this.ensureUserActive(user);

    // Bypass 2FA for Google login
    return this.buildAuthResponse(user, true); // Assuming rememberMe true for social logins
  }

  // ─── Private Helpers ──────────────────────────────────────────────────

  private async findUserByEmailOrPhone(emailOrPhone: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: [{ email: emailOrPhone }, { phone: emailOrPhone }],
    });
  }

  private async findUserByIdOrFail(userId: number): Promise<User> {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  private ensureUserActive(user: User): void {
    if (!user.isActive) throw new UnauthorizedException('Account deactivated');
  }

  private async verifyUserPassword(plain: string, hashed: string, msg = 'Invalid credentials') {
    const isValid = await comparePassword(plain, hashed);
    if (!isValid) throw new UnauthorizedException(msg);
  }

  private determineChannel(emailOrPhone: string, user: User): 'sms' | 'email' {
    return emailOrPhone === user.phone ? 'sms' : 'email';
  }

  private async revokeAllRefreshTokens(userId: number) {
    await this.refreshTokenRepository.update(
      { userId, isRevoked: false },
      { isRevoked: true },
    );
  }

  private async ensureFieldUnique(field: 'email' | 'phone', value: string) {
    const existing = await this.userRepository.findOne({ where: { [field]: value } });
    if (existing) {
      throw new ConflictException(`${field} already exists`);
    }
  }

  private async loadPermissions(userId: number) {
    const userWithRoles = await this.userRepository.findOne({
      where: { id: userId },
      relations: { roles: { permissions: true } },
    });
    const permissions = Array.from(
      new Set(
        userWithRoles?.roles
          ?.flatMap((role: any) => role.permissions)
          ?.map((perm: any) => perm.slug) || [],
      ),
    );
    return { userWithRoles, permissions };
  }

  private async buildAuthResponse(user: User, rememberMe: boolean) {
    const { userWithRoles, permissions } = await this.loadPermissions(user.id);
    const tokens = await this.generateTokens(user, permissions, rememberMe);

    return {
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        isEmailVerified: user.isEmailVerified,
        isPhoneVerified: user.isPhoneVerified,
        roles: userWithRoles?.roles?.map((r) => r.name) || [],
        permissions,
      },
      ...tokens,
    };
  }

  private async generateAndSendOtp(user: User, purpose: OtpPurpose, ip = '127.0.0.1', channel: 'sms' | 'email' = 'sms') {
    await this.otpRepository.update({ userId: user.id, purpose, isUsed: false }, { isUsed: true });

    const code = generateOTP(4);
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + 10);

    const otpRecord = this.otpRepository.create({
      userId: user.id,
      code,
      purpose,
      expiresAt,
    });
    await this.otpRepository.save(otpRecord);

    const target = channel === 'sms' ? user.phone : user.email;
    if (target) {
      if (channel === 'sms') await this.smsService.sendOtp(target, code);
      else await this.emailService.sendOtp(target, code);
    }
  }

  private async verifyOtp(userId: number, code: string, purpose: OtpPurpose) {
    const otpRecord = await this.otpRepository.findOne({
      where: { userId, purpose, isUsed: false },
      order: { createdAt: 'DESC' },
    });

    if (!otpRecord) throw new BadRequestException('No active OTP found');
    if (otpRecord.expiresAt < new Date()) throw new BadRequestException('OTP has expired');
    if (otpRecord.code !== code) throw new UnauthorizedException('Invalid OTP');

    otpRecord.isUsed = true;
    await this.otpRepository.save(otpRecord);
  }

  private async generateTokens(user: User, permissions: string[], rememberMe: boolean) {
    const payload = { sub: user.id, email: user.email, permissions };
    // @ts-expect-error - JWT library type issue, works fine at runtime
    const accessToken = this.jwtService.sign(payload, {
      secret: this.configService.get<string>('jwt.access.secret') || 'secret',
      expiresIn: this.configService.get<string>('jwt.access.expiresIn') || '15m',
    });
    // @ts-expect-error - JWT library type issue, works fine at runtime
    const refreshToken = this.jwtService.sign(payload, {
      secret: this.configService.get<string>('jwt.refresh.secret') || 'secret',
      expiresIn: this.configService.get<string>('jwt.refresh.expiresIn') || '7d',
    });

    const hashedToken = await hashPassword(refreshToken); // Using hashPassword for generic hash
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + (rememberMe ? 30 : 7));

    await this.refreshTokenRepository.save(
      this.refreshTokenRepository.create({
        token: hashedToken,
        userId: user.id,
        expiresAt,
        rememberMe,
      }),
    );

    return { accessToken, refreshToken };
  }

  private async generateResetToken(userId: number) {
    return this.jwtService.signAsync(
      { sub: userId, purpose: 'password_reset' },
      {
        secret: this.configService.get<string>('jwt.access.secret') || 'secret',
        expiresIn: '15m',
      },
    );
  }
}
