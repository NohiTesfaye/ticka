import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Request } from 'express';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UsersService } from '../users/users.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(cfg: ConfigService, private users: UsersService) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        (req: Request) => (req?.cookies?.access_token as string | undefined) ?? null,
        ExtractJwt.fromAuthHeaderAsBearerToken(),
      ]),
      secretOrKey: cfg.getOrThrow('JWT_SECRET'),
    });
  }

  // Re-check the DB on every request so deactivated users lose access immediately
  async validate(payload: { sub: string }) {
    const u = await this.users.findById(payload.sub);
    if (!u || !u.isActive) throw new UnauthorizedException();
    return { id: u.id, email: u.email, role: u.role };
  }
}
