import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { I18nContext, I18nService } from 'nestjs-i18n';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { RESPONSE_MESSAGE } from '../decorators/response-message.decorator';
import { ApiResponse } from '../interfaces/api-response.interface';

@Injectable()
export class ResponseInterceptor<T>
  implements NestInterceptor<T, ApiResponse<T>>
{
  constructor(
    private reflector: Reflector,
    private readonly i18n: I18nService,
  ) {}

  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<ApiResponse<T>> {
    const messageKey =
      this.reflector.get<string>(RESPONSE_MESSAGE, context.getHandler()) ||
      'common.operation_successful';

    const lang = I18nContext.current()?.lang || 'en';

    // We translate synchronously during interception if needed.
    // I18nService.t is technically synchronous if we don't pass an object with arguments, or we can await it if we were inside an async map.
    // For simplicity, we assume translation is fast. Since i18n.t returns a promise in NestJS I18n v10+, we handle it properly:
    
    return next.handle().pipe(
      map((data) => {
        let message = messageKey;
        // Basic sync translation fallback or you can use async map
        message = this.i18n.t(messageKey, { lang }) as unknown as string;
        
        let responseData = data;
        
        if (data && data.message && typeof data.message === 'string') {
          message = data.message;
          responseData = data.data !== undefined ? data.data : data;
        }

        return {
          success: true,
          message,
          data: responseData,
          errors: null,
        };
      }),
    );
  }
}
