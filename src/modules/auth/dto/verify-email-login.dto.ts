import { IsBoolean, IsEmail, IsNotEmpty, IsOptional, IsString, Length } from 'class-validator';
import { i18nMsg } from '../../../common/helpers/i18n.helper';

export class VerifyEmailLoginDto {
  @IsEmail({}, { message: i18nMsg('validation.register.email.isEmail') })
  @IsNotEmpty({ message: i18nMsg('validation.register.email.isNotEmpty') })
  email: string;

  @IsString({ message: i18nMsg('validation.login.emailOrPhone.isString') })
  @IsNotEmpty({ message: i18nMsg('validation.login.emailOrPhone.isNotEmpty') })
  @Length(4, 4, { message: i18nMsg('validation.login.otp.length') })
  otp: string;

  @IsOptional()
  @IsBoolean()
  rememberMe?: boolean;
}
