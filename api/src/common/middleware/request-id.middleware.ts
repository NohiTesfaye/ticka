import { Injectable, NestMiddleware } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { NextFunction, Request, Response } from 'express';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request { id?: string }
  }
}

const SAFE_ID = /^[\w-]{8,64}$/;

/**
 * Runs first, before Nest has picked a route, so it can only do route-independent work:
 * give every request an ID (reused from the caller if it looks safe) and echo it back.
 * The ID ends up in the access log and in every error response.
 */
@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const incoming = req.headers['x-request-id'];
    req.id = typeof incoming === 'string' && SAFE_ID.test(incoming) ? incoming : randomUUID();
    res.setHeader('X-Request-Id', req.id);
    next();
  }
}
