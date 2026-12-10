import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { env } from '../config/env';
import { AuthUser } from './auth-user';
import { ROLES } from './roles.decorator';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: env.JWT_SECRET,
    });
  }

  // O retorno daqui vira "request.user" em qualquer rota protegida.
  // Token sem papel válido (ex: emitido antes da troca master -> admin) é recusado.
  validate(payload: Partial<AuthUser>): AuthUser {
    if (!payload.role || !ROLES.includes(payload.role) || !payload.sub || !payload.email) {
      throw new UnauthorizedException('Token inválido.');
    }
    return {
      sub: payload.sub,
      role: payload.role,
      email: payload.email,
      clientId: payload.clientId,
      name: payload.name,
    };
  }
}
