import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import { i18nMsg } from '../../../common/helpers/i18n.helper';
import { IsGlobalPhoneNumber } from '../../../common/validators/is-global-phone.validator';

export class RegisterDto {
  @IsString({ message: i18nMsg('validation.register.fullName.isString') })
  @IsNotEmpty({ message: i18nMsg('validation.register.fullName.isNotEmpty') })
  fullName: string;

  @IsOptional()
  @IsEmail({}, { message: i18nMsg('validation.register.email.isEmail') })
  email?: string;

  @IsString({ message: i18nMsg('validation.register.phone.isString') })
  @IsNotEmpty({ message: i18nMsg('validation.register.phone.isNotEmpty') })
  @IsGlobalPhoneNumber({
    message: i18nMsg('validation.register.phone.isGlobalPhone'),
  })
  phone: string;

  @IsString({ message: i18nMsg('validation.register.password.isString') })
  @MinLength(6, { message: i18nMsg('validation.register.password.minLength') })
  password: string;
}
