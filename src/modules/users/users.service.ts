import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './entities/user.entity';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UsersFilterDto } from './dto/users-filter.dto';
import { paginate } from '../../common/utils/pagination.util';
import { hashPassword } from '../../common/utils/hash.util';
import { RolesService } from '../rbac/roles.service';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly rolesService: RolesService,
  ) {}

  async create(createUserDto: CreateUserDto) {
    const { password, roleIds, ...userData } = createUserDto;
    
    const hashedPassword = await hashPassword(password);
    const user = this.userRepository.create({
      ...userData,
      password: hashedPassword,
    });

    if (roleIds && roleIds.length > 0) {
      user.roles = await this.rolesService.findByIds(roleIds);
    }

    return this.userRepository.save(user);
  }

  async findAll(filterDto: UsersFilterDto) {
    const queryBuilder = this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.roles', 'roles');

    if (filterDto.isActive !== undefined) {
      queryBuilder.andWhere('user.isActive = :isActive', {
        isActive: filterDto.isActive,
      });
    }

    if (filterDto.roleId) {
      queryBuilder.andWhere('roles.id = :roleId', { roleId: filterDto.roleId });
    }

    return paginate(queryBuilder, filterDto as any, [
      'user.fullName',
      'user.email',
      'user.phone',
    ]);
  }

  async findOne(id: number) {
    const user = await this.userRepository.findOne({
      where: { id },
      relations: {
        roles: {
          permissions: true,
        },
      },
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }
    return user;
  }

  async update(id: number, updateUserDto: UpdateUserDto) {
    const user = await this.findOne(id);
    
    const { password, roleIds, ...updateData } = updateUserDto;
    
    if (password) {
      user.password = await hashPassword(password);
    }
    
    Object.assign(user, updateData);

    if (roleIds) {
      user.roles = await this.rolesService.findByIds(roleIds);
    }

    return this.userRepository.save(user);
  }

  async remove(id: number) {
    const user = await this.findOne(id);
    return this.userRepository.remove(user);
  }
}
