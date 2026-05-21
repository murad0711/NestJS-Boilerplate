import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Role } from './entities/role.entity';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { PermissionsService } from './permissions.service';
import { RolesFilterDto } from './dto/roles-filter.dto';
import { paginate } from '../../common/utils/pagination.util';

@Injectable()
export class RolesService {
  constructor(
    @InjectRepository(Role)
    private roleRepository: Repository<Role>,
    private permissionsService: PermissionsService,
  ) {}

  async findByName(name: string): Promise<Role | null> {
    return this.roleRepository.findOne({ where: { name } });
  }

  async create(createRoleDto: CreateRoleDto) {
    const { permissionIds, ...roleData } = createRoleDto;
    
    const role = this.roleRepository.create(roleData);
    
    if (permissionIds && permissionIds.length > 0) {
      role.permissions = await this.permissionsService.findByIds(permissionIds);
    }
    
    return this.roleRepository.save(role);
  }

  async findAll(filterDto: RolesFilterDto) {
    const queryBuilder = this.roleRepository
      .createQueryBuilder('role')
      .leftJoinAndSelect('role.permissions', 'permissions');

    if (filterDto.isActive !== undefined) {
      queryBuilder.andWhere('role.isActive = :isActive', {
        isActive: filterDto.isActive,
      });
    }

    return paginate(queryBuilder, filterDto as any, ['role.name', 'role.description']);
  }

  async findOne(id: number) {
    const role = await this.roleRepository.findOne({
      where: { id },
      relations: { permissions: true },
    });

    if (!role) {
      throw new NotFoundException(`Role with ID ${id} not found`);
    }
    return role;
  }

  async update(id: number, updateRoleDto: UpdateRoleDto) {
    const role = await this.findOne(id);
    
    const { permissionIds, ...updateData } = updateRoleDto;
    
    Object.assign(role, updateData);

    if (permissionIds) {
      role.permissions = await this.permissionsService.findByIds(permissionIds);
    }

    return this.roleRepository.save(role);
  }

  async remove(id: number) {
    const role = await this.findOne(id);
    if (role.isStatic) {
      throw new Error('Cannot delete static role');
    }
    return this.roleRepository.remove(role);
  }

  async findByIds(ids: number[]) {
    return this.roleRepository.find({ where: { id: In(ids) } });
  }

  async ensureUserRole() {
    const role = await this.roleRepository.findOne({ where: { name: 'user' } });
    if (role) return role;
    return this.roleRepository.save(
      this.roleRepository.create({ name: 'user', description: 'Standard user', isStatic: true })
    );
  }
}
