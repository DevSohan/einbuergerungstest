import {
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { createClerkClient } from '@clerk/backend';
import type { Request as ExpressRequest } from 'express';

export type AuthRequest = ExpressRequest & { userId: string };
@Injectable()
export class AuthGuard implements CanActivate {
  private clerk = createClerkClient({
    secretKey: process.env.CLERK_SECRET_KEY,
    publishableKey: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
  });
  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<AuthRequest>();
    const token = req.headers.authorization;
    if (!token?.startsWith('Bearer ')) throw new UnauthorizedException('Please sign in.');
    const request = new Request('http://localhost' + req.originalUrl, {
      headers: { authorization: token },
    });
    try {
      const state = await this.clerk.authenticateRequest(request, {
        authorizedParties: process.env.CLERK_AUTHORIZED_PARTIES!.split(',').map((s) => s.trim()),
      });
      const auth = state.toAuth();
      if (!auth?.userId) throw new Error('Invalid session');
      req.userId = auth.userId;
      return true;
    } catch {
      throw new UnauthorizedException('Your session has expired. Please sign in again.');
    }
  }
}
