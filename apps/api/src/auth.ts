import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { eq, and, gt, lt } from 'drizzle-orm';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { db, sessions, users } from './db';
import type { User } from '../../../packages/shared/src/index';

export type Request = FastifyRequest & { user: User; sessionId: string };
export function safeUser(user: typeof users.$inferSelect): User {
  const { password, ...rest } = user;
  return rest;
}
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
export function createSession(userId: string, reply: FastifyReply) {
  const token = randomBytes(32).toString('hex'),
    csrf = randomBytes(24).toString('hex');
  db.delete(sessions).where(lt(sessions.expiresAt, Date.now())).run();
  db.insert(sessions)
    .values({ id: hashToken(token), userId, csrf, expiresAt: Date.now() + 7 * 86400000 })
    .run();
  reply.setCookie('zp_session', token, {
    path: '/',
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.COOKIE_SECURE === 'true',
    maxAge: 7 * 86400,
  });
  return csrf;
}
@Injectable()
export class AuthGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<Request>();
    const token = req.cookies?.zp_session;
    if (!token) throw new UnauthorizedException('Please sign in');
    const session = db
      .select()
      .from(sessions)
      .where(and(eq(sessions.id, hashToken(token)), gt(sessions.expiresAt, Date.now())))
      .get();
    if (!session) throw new UnauthorizedException('Your session has expired');
    const user = db.select().from(users).where(eq(users.id, session.userId)).get();
    if (!user) throw new UnauthorizedException();
    req.user = safeUser(user);
    req.sessionId = session.id;
    if (
      !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
      req.headers['x-csrf-token'] !== session.csrf
    )
      throw new ForbiddenException('Invalid security token. Refresh and try again.');
    return true;
  }
}
export function requireRole(user: User, ...roles: User['role'][]) {
  if (!roles.includes(user.role))
    throw new ForbiddenException('Your role does not allow this action');
}
