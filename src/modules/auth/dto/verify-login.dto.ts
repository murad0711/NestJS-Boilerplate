import { IsBoolean, IsNotEmpty, IsOptional, IsString, Length } from 'class-validator';
import { i18nMsg } from '../../../common/helpers/i18n.helper';

export class VerifyLoginDto {
  @IsString({ message: i18nMsg('validation.login.emailOrPhone.isString') })
  @IsNotEmpty({ message: i18nMsg('validation.login.emailOrPhone.isNotEmpty') })
  emailOrPhone: string;

  @IsString({ message: i18nMsg('validation.otp.isString') })
  @IsNotEmpty({ message: i18nMsg('validation.otp.isNotEmpty') })
  @Length(4, 6, { message: i18nMsg('validation.otp.length') })
  otp: string;

  @IsOptional()
  @IsBoolean()
  rememberMe?: boolean;
}
