import { IsNotEmpty, IsString, Length, MinLength } from 'class-validator';
import { i18nMsg } from '../../../common/helpers/i18n.helper';

export class ResetPasswordDto {
  @IsString()
  @IsNotEmpty()
  resetToken: string;

  @IsString({ message: i18nMsg('validation.register.password.isString') })
  @IsNotEmpty({ message: i18nMsg('validation.register.password.isNotEmpty') })
  @MinLength(6, { message: i18nMsg('validation.register.password.minLength') })
  newPassword: string;

  @IsString({ message: i18nMsg('validation.register.password.isString') })
  @IsNotEmpty({ message: i18nMsg('validation.register.password.isNotEmpty') })
  @MinLength(6, { message: i18nMsg('validation.register.password.minLength') })
  confirmPassword: string;
}
