import { IsNotEmpty, IsString, MinLength } from 'class-validator';
import { i18nMsg } from '../../../common/helpers/i18n.helper';

export class ChangePasswordDto {
  @IsString({ message: i18nMsg('validation.login.password.isString') })
  @IsNotEmpty({ message: i18nMsg('validation.login.password.isNotEmpty') })
  currentPassword: string;

  @IsString({ message: i18nMsg('validation.register.password.isString') })
  @IsNotEmpty({ message: i18nMsg('validation.register.password.isNotEmpty') })
  @MinLength(6, { message: i18nMsg('validation.register.password.minLength') })
  newPassword: string;
}
