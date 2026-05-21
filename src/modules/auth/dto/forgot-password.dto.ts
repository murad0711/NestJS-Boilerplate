import { IsNotEmpty, IsString } from 'class-validator';
import { i18nMsg } from '../../../common/helpers/i18n.helper';

export class ForgotPasswordDto {
  @IsString({ message: i18nMsg('validation.login.emailOrPhone.isString') })
  @IsNotEmpty({ message: i18nMsg('validation.login.emailOrPhone.isNotEmpty') })
  emailOrPhone: string;
}
