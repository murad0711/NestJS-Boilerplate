import {
  registerDecorator,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
  ValidationArguments,
} from 'class-validator';
import { parsePhoneNumberFromString } from 'libphonenumber-js';

@ValidatorConstraint({ name: 'isGlobalPhoneNumber', async: false })
export class IsGlobalPhoneNumberConstraint
  implements ValidatorConstraintInterface
{
  validate(phone: string, args: ValidationArguments) {
    if (!phone) return false;
    
    // Ensure phone starts with '+'
    if (!phone.startsWith('+')) {
        return false;
    }

    try {
      const phoneNumber = parsePhoneNumberFromString(phone);
      return phoneNumber ? phoneNumber.isValid() : false;
    } catch (error) {
      return false;
    }
  }

  defaultMessage(args: ValidationArguments) {
    return `${args.property} must be a valid global phone number starting with '+' and a country code.`;
  }
}

export function IsGlobalPhoneNumber(validationOptions?: ValidationOptions) {
  return function (object: Object, propertyName: string) {
    registerDecorator({
      target: object.constructor,
      propertyName: propertyName,
      options: validationOptions,
      constraints: [],
      validator: IsGlobalPhoneNumberConstraint,
    });
  };
}
