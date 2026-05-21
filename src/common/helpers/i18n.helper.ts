import { i18nValidationMessage } from 'nestjs-i18n';

export const i18nMsg = (key: string, args?: any) => {
  return i18nValidationMessage(key, args);
};
