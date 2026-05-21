import { registerAs } from '@nestjs/config';

export default registerAs('jwt', () => ({
  access: {
    secret: process.env.JWT_ACCESS_SECRET || 'secretKey',
    expiresIn: process.env.JWT_ACCESS_EXPIRATION || '15m',
  },
  refresh: {
    secret: process.env.JWT_REFRESH_SECRET || 'refreshSecretKey',
    expiresIn: process.env.JWT_REFRESH_EXPIRATION || '7d',
  },
}));
