import { SelectQueryBuilder } from 'typeorm';
import { PaginationDto } from '../dto/pagination.dto';
import { PaginatedResult } from '../interfaces/paginated-result.interface';

export async function paginate<T extends import('typeorm').ObjectLiteral>(
  queryBuilder: SelectQueryBuilder<T>,
  paginationDto: PaginationDto,
  searchFields?: string[],
): Promise<PaginatedResult<T>> {
  const { page = 1, limit = 10, search, sortBy, sortOrder } = paginationDto;
  const skip = (page - 1) * limit;

  if (search && searchFields && searchFields.length > 0) {
    const searchConditions = searchFields
      .map((field) => `${field} ILIKE :search`)
      .join(' OR ');
    queryBuilder.andWhere(`(${searchConditions})`, { search: `%${search}%` });
  }

  if (sortBy) {
    const order = sortOrder?.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
    // If the sortBy already includes an alias (e.g., 'user.createdAt'), use it directly
    // Otherwise, append the default alias from the queryBuilder
    const sortField = sortBy.includes('.')
      ? sortBy
      : `${queryBuilder.alias}.${sortBy}`;
    queryBuilder.orderBy(sortField, order);
  }

  const [results, totalResults] = await queryBuilder
    .skip(skip)
    .take(limit)
    .getManyAndCount();

  const totalPages = Math.ceil(totalResults / limit);

  return {
    results,
    page,
    limit,
    totalPages,
    totalResults,
  };
}
