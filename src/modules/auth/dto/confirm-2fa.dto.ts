import { IsIn, IsNotEmpty, IsString, Length } from 'class-validator';
import { i18nMsg } from '../../../common/helpers/i18n.helper';

export class ConfirmTwoFactorDto {
  @IsString({ message: i18nMsg('validation.login.emailOrPhone.isString') })
  @IsNotEmpty({ message: i18nMsg('validation.login.emailOrPhone.isNotEmpty') })
  @IsIn(['email', 'sms', 'totp'], { message: 'Method must be email, sms, or totp' })
  method: 'email' | 'sms' | 'totp';

  @IsString({ message: i18nMsg('validation.login.emailOrPhone.isString') })
  @IsNotEmpty({ message: i18nMsg('validation.login.emailOrPhone.isNotEmpty') })
  @Length(4, 6, { message: i18nMsg('validation.login.otp.length') })
  otp: string;
}
