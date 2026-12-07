import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import type { Request, Response } from 'express';

@Catch()
export class HttpErrorFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const status = error instanceof HttpException ? error.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const body = error instanceof HttpException ? error.getResponse() : undefined;
    const code = typeof body === 'object' && body !== null && 'code' in body && typeof body.code === 'string'
      ? body.code
      : status === 401 ? 'UNAUTHORIZED' : status === 403 ? 'FORBIDDEN' : status === 404 ? 'NOT_FOUND' : 'INTERNAL_ERROR';
    const message = typeof body === 'string' ? body : typeof body === 'object' && body !== null && 'message' in body
      ? body.message : status === 500 ? 'Unexpected server error' : 'Request failed';
    const details = typeof body === 'object' && body !== null && 'details' in body ? body.details : undefined;
    response.status(status).json({ statusCode: status, code, message, ...(details === undefined ? {} : { details }), path: request.url });
  }
}
