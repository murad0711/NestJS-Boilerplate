import { IsBoolean, IsEmail, IsNotEmpty, IsOptional } from 'class-validator';
import { i18nMsg } from '../../../common/helpers/i18n.helper';

export class EmailLoginDto {
  @IsEmail({}, { message: i18nMsg('validation.register.email.isEmail') })
  @IsNotEmpty({ message: i18nMsg('validation.register.email.isNotEmpty') })
  email: string;

  @IsOptional()
  @IsBoolean()
  rememberMe?: boolean;
}
