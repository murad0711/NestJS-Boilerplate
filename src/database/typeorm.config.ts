import { config } from 'dotenv';
import { DataSource } from 'typeorm';

import { RefreshToken } from '../modules/auth/entities/refresh-token.entity';
import { Media } from '../modules/media/entities/media.entity';
import { Otp } from '../modules/auth/entities/otp.entity';
import { Notification } from '../modules/notifications/entities/notification.entity';
import { Permission } from '../modules/rbac/entities/permission.entity';
import { Role } from '../modules/rbac/entities/role.entity';
import { User } from '../modules/users/entities/user.entity';

// Load environment variables
config();

export const AppDataSource = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  username: process.env.DB_USERNAME || 'postgres',
  password: process.env.DB_PASSWORD || 'password',
  database: process.env.DB_DATABASE || 'nestjs_db',
  entities: [
    User,
    Role,
    Permission,
    RefreshToken,
    Otp,
    Media,
    Notification,
  ],
  migrations: ['src/database/migrations/*.ts'],
  synchronize: false, // Never use synchronize with migrations in prod
  logging: process.env.NODE_ENV === 'development',
});
