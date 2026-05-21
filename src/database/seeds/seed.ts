import * as bcrypt from 'bcrypt';
import { config } from 'dotenv';
import { DataSource } from 'typeorm';

import { RefreshToken } from '../../modules/auth/entities/refresh-token.entity';
import { Media } from '../../modules/media/entities/media.entity';
import { Otp } from '../../modules/auth/entities/otp.entity';
import { Permission } from '../../modules/rbac/entities/permission.entity';
import { Role } from '../../modules/rbac/entities/role.entity';
import { User } from '../../modules/users/entities/user.entity';
import { Notification } from '../../modules/notifications/entities/notification.entity';

// Load environment variables
config();

const AppDataSource = new DataSource({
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
  synchronize: false,
  logging: true,
});

// ─── Permission Definitions ────────────────────────────────────────────

const PERMISSIONS = [
  { slug: 'users.read', description: 'View users list and details' },
  { slug: 'users.create', description: 'Create new users' },
  { slug: 'users.update', description: 'Update existing users' },
  { slug: 'users.delete', description: 'Delete users' },
  
  { slug: 'roles.manage', description: 'Full management of roles' },
  { slug: 'roles.read', description: 'View roles list and details' },
  { slug: 'roles.create', description: 'Create new roles' },
  { slug: 'roles.update', description: 'Update existing roles' },
  { slug: 'roles.delete', description: 'Delete roles' },
  
  { slug: 'permissions.manage', description: 'Full management of permissions' },
  { slug: 'permissions.read', description: 'View permissions list and details' },
];

// ─── Role Definitions ──────────────────────────────────────────────────

const ROLES = [
  {
    name: 'super-admin',
    description: 'Full access to all features',
    isStatic: true,
    permissions: [
      'users.read',
      'users.create',
      'users.update',
      'users.delete',
      'roles.manage',
      'roles.read',
      'roles.create',
      'roles.update',
      'roles.delete',
      'permissions.manage',
      'permissions.read',
    ],
  },
  {
    name: 'admin',
    description: 'Administrative access',
    isStatic: true,
    permissions: [
      'users.read',
      'users.create',
      'users.update',
      'roles.read',
      'permissions.read',
    ],
  },
  {
    name: 'user',
    description: 'Standard user access',
    isStatic: true,
    permissions: [],
  },
];

// ─── System User ───────────────────────────────────────────────────────
const SYSTEM_USER = {
  fullName: 'System Admin',
  email: 'admin@example.com',
  phone: '+8801700000000',
  password: 'Password@123',
  isActive: true,
  isEmailVerified: true,
  roleName: 'super-admin',
};

// ─── Seed Runner ───────────────────────────────────────────────────────

async function seed() {
  console.log('🌱 Starting database seed...\n');

  await AppDataSource.initialize();
  console.log('✅ Database connected\n');

  const permissionRepo = AppDataSource.getRepository(Permission);
  const roleRepo = AppDataSource.getRepository(Role);
  const userRepo = AppDataSource.getRepository(User);

  // 1. Seed Permissions
  console.log('📋 Seeding permissions...');
  const savedPermissions: Permission[] = [];

  for (const perm of PERMISSIONS) {
    let existing = await permissionRepo.findOne({
      where: { slug: perm.slug },
    });

    if (!existing) {
      existing = await permissionRepo.save(
        permissionRepo.create({
          slug: perm.slug,
          description: perm.description,
        }),
      );
      console.log(`  ✅ Created permission: ${perm.slug}`);
    } else {
      existing.description = perm.description;
      await permissionRepo.save(existing);
      console.log(`  ⏩ Permission already exists: ${perm.slug}`);
    }

    savedPermissions.push(existing);
  }

  console.log(`\n📋 Total permissions: ${savedPermissions.length}\n`);

  // 2. Seed Roles with Permissions
  console.log('👥 Seeding roles...');

  for (const roleDef of ROLES) {
    let role = await roleRepo.findOne({
      where: { name: roleDef.name },
      relations: { permissions: true },
    });

    const rolePermissions = savedPermissions.filter((p) =>
      roleDef.permissions.includes(p.slug),
    );

    if (!role) {
      role = roleRepo.create({
        name: roleDef.name,
        description: roleDef.description,
        isStatic: roleDef.isStatic,
        isActive: true,
        permissions: rolePermissions,
      });
      await roleRepo.save(role);
      console.log(
        `  ✅ Created role: ${roleDef.name} (${rolePermissions.length} permissions)`,
      );
    } else {
      role.description = roleDef.description;
      role.isStatic = roleDef.isStatic;
      role.permissions = rolePermissions;
      await roleRepo.save(role);
      console.log(
        `  ⏩ Role already exists, updated: ${roleDef.name} (${rolePermissions.length} permissions)`,
      );
    }
  }

  // 3. Seed System User
  console.log('\n👤 Seeding system admin user...');

  let systemUser = await userRepo.findOne({
    where: { email: SYSTEM_USER.email },
  });

  const superAdminRole = await roleRepo.findOne({
    where: { name: SYSTEM_USER.roleName },
  });

  if (!superAdminRole) {
    throw new Error(
      'Super-admin role not found — permissions seeding may have failed',
    );
  }

  if (!systemUser) {
    const hashedPassword = await bcrypt.hash(SYSTEM_USER.password, 10);

    systemUser = userRepo.create({
      fullName: SYSTEM_USER.fullName,
      email: SYSTEM_USER.email,
      phone: SYSTEM_USER.phone,
      password: hashedPassword,
      isActive: SYSTEM_USER.isActive,
      isEmailVerified: SYSTEM_USER.isEmailVerified,
      roles: [superAdminRole],
    });

    await userRepo.save(systemUser);
    console.log(`  ✅ Created system admin: ${SYSTEM_USER.email}`);
  } else {
    console.log(`  ⏩ System admin already exists: ${SYSTEM_USER.email}`);
  }

  // Summary
  console.log('\n────────────────────────────────────────');
  console.log('🎉 Seed completed successfully!');
  console.log('────────────────────────────────────────');
  console.log(`  Permissions: ${PERMISSIONS.length}`);
  console.log(`  Roles:       ${ROLES.length}`);
  console.log(
    `  System user: ${SYSTEM_USER.email} (password: ${SYSTEM_USER.password})`,
  );
  console.log('────────────────────────────────────────\n');

  await AppDataSource.destroy();
}

seed().catch((error) => {
  console.error('❌ Seed failed:', error);
  process.exit(1);
});
