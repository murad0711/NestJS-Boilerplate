import { IsEmail, IsNotEmpty, IsString, Length } from 'class-validator';
import { i18nMsg } from '../../../common/helpers/i18n.helper';

export class VerifyEmailOtpDto {
  @IsEmail({}, { message: i18nMsg('validation.register.email.isEmail') })
  @IsNotEmpty({ message: i18nMsg('validation.register.email.isNotEmpty') })
  email: string;

  @IsString({ message: i18nMsg('validation.otp.isString') })
  @IsNotEmpty({ message: i18nMsg('validation.otp.isNotEmpty') })
  @Length(4, 6, { message: i18nMsg('validation.otp.length') })
  otp: string;
}
