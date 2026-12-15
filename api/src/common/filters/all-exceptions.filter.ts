import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import { Request, Response } from 'express';
import { STATUS_CODES } from 'http';

export interface ErrorBody {
  statusCode: number;
  error: string;
  message: string;
  errors?: string[]; // validation details, one string per problem
  path: string;
  timestamp: string;
  requestId?: string;
}

/**
 * The ONE place that decides what an error looks like.
 * Known HttpExceptions keep their status; anything unexpected becomes a generic 500
 * (details go to the log, never to the client, so no stack traces leak).
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly log = new Logger('Exceptions');

  catch(exception: unknown, host: ArgumentsHost) {
    if (host.getType() !== 'http') return; // gateways handle their own errors

    const http = host.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();

    let status = 500;
    let message = 'Internal server error';
    let errors: string[] | undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'string') {
        message = body;
      } else {
        const b = body as { message?: string | string[] };
        if (Array.isArray(b.message)) {
          errors = b.message;
          message = 'Validation failed';
        } else if (b.message) {
          message = b.message;
        }
      }
    } else if (isHttpLikeError(exception)) {
      // e.g. malformed JSON rejected by the body parser
      status = exception.status;
      message = status === 413 ? 'Request body is too large' : 'Malformed request';
    }

    if (status >= 500) {
      this.log.error(`${req.method} ${req.originalUrl} -> ${status} [${req.id}]`, exception instanceof Error ? exception.stack : String(exception));
    } else {
      this.log.warn(`${req.method} ${req.originalUrl} -> ${status} ${message} [${req.id}]`);
    }

    const payload: ErrorBody = {
      statusCode: status,
      error: STATUS_CODES[status] ?? 'Error',
      message,
      ...(errors ? { errors } : {}),
      path: req.originalUrl,
      timestamp: new Date().toISOString(),
      requestId: req.id,
    };
    res.status(status).json(payload);
  }
}

function isHttpLikeError(e: unknown): e is { status: number } {
  return typeof e === 'object' && e !== null && typeof (e as { status?: unknown }).status === 'number'
    && (e as { status: number }).status >= 400 && (e as { status: number }).status < 500;
}
