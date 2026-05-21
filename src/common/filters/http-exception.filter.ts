import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { I18nValidationException } from 'nestjs-i18n';

@Catch(HttpException, I18nValidationException)
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: HttpException | I18nValidationException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const status = exception.getStatus();
    const exceptionResponse = exception.getResponse();

    let message = exception.message;
    let errors = null;

    if (exception instanceof I18nValidationException) {
      // Map nestjs-i18n validation errors nicely
      message = 'Validation Failed';
      errors = exception.errors.reduce((acc: Record<string, any>, error) => {
        const field = error.property;
        // Take the first available error message if multiple constraints failed
        const constraints = Object.values(error.constraints || {});
        acc[field] = constraints.length > 0 ? constraints[0] : 'Invalid input';
        return acc;
      }, {});
    } else if (
      typeof exceptionResponse === 'object' &&
      exceptionResponse !== null
    ) {
      const responseObj = exceptionResponse as any;
      message = responseObj.message || message;
      if (responseObj.errors) {
        errors = responseObj.errors;
      } else if (Array.isArray(responseObj.message)) {
        // Handle standard class-validator format if not using i18n
        errors = responseObj.message;
        message = 'Validation Failed';
      }
    }

    response.status(status).json({
      success: false,
      message,
      data: null,
      errors,
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }
}
