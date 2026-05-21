import { IsNotEmpty, IsString, Length } from 'class-validator';
import { i18nMsg } from '../../../common/helpers/i18n.helper';

export class VerifyPhoneOtpDto {
  @IsString({ message: i18nMsg('validation.register.phone.isString') })
  @IsNotEmpty({ message: i18nMsg('validation.register.phone.isNotEmpty') })
  phone: string;

  @IsString({ message: i18nMsg('validation.otp.isString') })
  @IsNotEmpty({ message: i18nMsg('validation.otp.isNotEmpty') })
  @Length(4, 6, { message: i18nMsg('validation.otp.length') })
  otp: string;
}
