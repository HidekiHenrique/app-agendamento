import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Role } from './roles.decorator';

/** Usuário autenticado, montado a partir do token em JwtStrategy.validate. */
export interface AuthUser {
  sub: string | number;
  role: Role;
  email: string;
  clientId?: number;
  name?: string;
}

/** Injeta o usuário autenticado no parâmetro: `@CurrentUser() user: AuthUser`. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthUser => context.switchToHttp().getRequest().user,
);
