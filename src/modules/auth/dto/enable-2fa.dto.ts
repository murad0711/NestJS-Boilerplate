import { IsIn, IsNotEmpty, IsString } from 'class-validator';
import { i18nMsg } from '../../../common/helpers/i18n.helper';

export class EnableTwoFactorDto {
  @IsString({ message: i18nMsg('validation.login.emailOrPhone.isString') })
  @IsNotEmpty({ message: i18nMsg('validation.login.emailOrPhone.isNotEmpty') })
  @IsIn(['email', 'sms', 'totp'], { message: 'Method must be email, sms, or totp' })
  method: 'email' | 'sms' | 'totp';
}
