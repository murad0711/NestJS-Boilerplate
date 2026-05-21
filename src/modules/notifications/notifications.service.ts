import { Injectable } from '@nestjs/common';
import { I18nContext, I18nService } from 'nestjs-i18n';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PaginatedResult } from '../../common/interfaces/paginated-result.interface';
import { paginate } from '../../common/utils/pagination.util';
import { User } from '../users/entities/user.entity';
import { Notification, NotificationType } from './entities/notification.entity';
import { NotificationFilterDto } from './dto/notification-filter.dto';

import { NotificationsGateway } from './notifications.gateway';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notification)
    private readonly notificationRepository: Repository<Notification>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly i18n: I18nService,
    private readonly notificationsGateway: NotificationsGateway,
  ) {}

  async createNotification(
    userId: number,
    title: string,
    message: string,
    type: NotificationType = NotificationType.GENERAL,
    metadata?: object,
    args?: any,
  ): Promise<Notification> {
    const extendedMetadata = { ...metadata, _args: args };

    const notification = this.notificationRepository.create({
      userId,
      title,
      message,
      type,
      metadata: extendedMetadata,
    });
    const savedNotification = await this.notificationRepository.save(notification);

    this.notificationsGateway.emitToUser(
      userId,
      'new_notification',
      savedNotification,
    );

    return savedNotification;
  }

  async notifyAdmins(
    title: string,
    message: string,
    type: NotificationType = NotificationType.GENERAL,
    metadata?: object,
    args?: any,
  ): Promise<void> {
    const admins = await this.userRepository
      .createQueryBuilder('user')
      .innerJoin('user.roles', 'role')
      .where('role.name IN (:...roleNames)', {
        roleNames: ['admin', 'super-admin'],
      })
      .getMany();

    const notifications = admins.map((admin) => {
      const extendedMetadata = { ...metadata, _args: args };
      return this.notificationRepository.create({
        userId: admin.id,
        title,
        message,
        type,
        metadata: extendedMetadata,
      });
    });

    if (notifications.length > 0) {
      const savedNotifications = await this.notificationRepository.save(notifications);

      for (const notif of savedNotifications) {
        this.notificationsGateway.emitToUser(
          notif.userId,
          'new_notification',
          notif,
        );
      }
    }
  }

  async findAllForUser(
    userId: number,
    filterDto: NotificationFilterDto,
  ): Promise<PaginatedResult<Notification>> {
    const queryBuilder = this.notificationRepository
      .createQueryBuilder('notification')
      .where('notification.userId = :userId', { userId });

    if (filterDto.isRead !== undefined) {
      queryBuilder.andWhere('notification.isRead = :isRead', {
        isRead: filterDto.isRead,
      });
    }

    const paginatedData = await paginate(queryBuilder, filterDto, [
      'notification.title',
      'notification.message',
    ]);

    const lang = I18nContext.current()?.lang || 'en';

    for (const item of paginatedData.results) {
      const metadata = item.metadata as any;
      const args = metadata?._args || {};

      if (item.title && item.title.includes('.')) {
        item.title = (await this.i18n.t(item.title, {
          lang,
          args,
        })) as unknown as string;
      }
      if (item.message && item.message.includes('.')) {
        item.message = (await this.i18n.t(item.message, {
          lang,
          args,
        })) as unknown as string;
      }
    }

    return paginatedData;
  }

  async getUnreadCount(userId: number): Promise<number> {
    return this.notificationRepository.count({
      where: { userId, isRead: false },
    });
  }

  async markAsRead(id: number, userId: number): Promise<Notification | null> {
    const notification = await this.notificationRepository.findOne({
      where: { id, userId },
    });
    if (!notification) {
      return null;
    }
    notification.isRead = true;
    return this.notificationRepository.save(notification);
  }

  async markAllAsRead(userId: number): Promise<void> {
    await this.notificationRepository.update(
      { userId, isRead: false },
      { isRead: true },
    );
  }
}
