import { IsEmail, IsOptional, IsString } from 'class-validator';
import { i18nMsg } from '../../../common/helpers/i18n.helper';

export class UpdateProfileDto {
  @IsOptional()
  @IsString({ message: i18nMsg('validation.register.fullName.isString') })
  fullName?: string;

  @IsOptional()
  @IsEmail({}, { message: i18nMsg('validation.register.email.isEmail') })
  email?: string;

  @IsOptional()
  @IsString({ message: i18nMsg('validation.register.phone.isString') })
  phone?: string;

  @IsOptional()
  @IsString()
  touristType?: string;

  @IsOptional()
  @IsString()
  designation?: string;

  @IsOptional()
  @IsString()
  department?: string;
}
