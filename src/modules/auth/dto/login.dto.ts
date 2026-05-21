import { IsBoolean, IsNotEmpty, IsString } from 'class-validator';
import { i18nMsg } from '../../../common/helpers/i18n.helper';

export class LoginDto {
  @IsString({ message: i18nMsg('validation.login.emailOrPhone.isString') })
  @IsNotEmpty({ message: i18nMsg('validation.login.emailOrPhone.isNotEmpty') })
  emailOrPhone: string;

  @IsString({ message: i18nMsg('validation.login.password.isString') })
  @IsNotEmpty({ message: i18nMsg('validation.login.password.isNotEmpty') })
  password: string;

  @IsBoolean({ message: i18nMsg('validation.login.rememberMe.isBoolean') })
  @IsNotEmpty({ message: i18nMsg('validation.login.rememberMe.isNotEmpty') })
  rememberMe: boolean;
}
