import { Module } from '@nestjs/common';
import { RolesModule } from './roles.module';
import { PermissionsModule } from './permissions.module';

@Module({
  imports: [RolesModule, PermissionsModule],
  exports: [RolesModule, PermissionsModule],
})
export class RbacModule {}
