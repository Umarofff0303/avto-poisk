import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { Role } from '@prisma/client';

export interface AuthenticatedUser {
  id: string;
  email?: string | null;
  name?: string | null;
  role: Role;
}

export interface AuthContext {
  user: AuthenticatedUser;
  params?: Record<string, string | string[]>;
}

export type AuthenticatedRouteHandler = (
  req: NextRequest,
  ctx: AuthContext
) => Promise<NextResponse> | NextResponse;

export interface AuthOptions {
  allowedRoles?: Role[];
}

/**
 * Standardized High-Order Function for Protecting API Route Handlers
 * - Verifies active session
 * - Enforces role-based permissions (e.g. ADMIN or SELLER)
 * - Returns clean, structured 401 Unauthorized / 403 Forbidden responses
 * - Injects strongly-typed `ctx.user` into the handler
 */
export function withAuth(handler: AuthenticatedRouteHandler, options: AuthOptions = {}) {
  return async (req: NextRequest, rawCtx?: { params?: Promise<Record<string, string | string[]>> | Record<string, string | string[]> }) => {
    try {
      const session = await auth();

      if (!session?.user?.id) {
        return NextResponse.json(
          {
            error: 'UNAUTHORIZED',
            message: 'Tizimga kirish talab qilinadi. Iltimos, avtorizatsiyadan o‘ting.',
          },
          { status: 401 }
        );
      }

      const userRole = (session.user as any).role as Role;

      if (options.allowedRoles && options.allowedRoles.length > 0) {
        if (!options.allowedRoles.includes(userRole)) {
          return NextResponse.json(
            {
              error: 'FORBIDDEN',
              message: 'Ushbu amalni bajarish uchun ruxsat berilmagan.',
              requiredRoles: options.allowedRoles,
            },
            { status: 403 }
          );
        }
      }

      const user: AuthenticatedUser = {
        id: session.user.id,
        email: session.user.email,
        name: session.user.name,
        role: userRole || Role.BUYER,
      };

      const resolvedParams = rawCtx?.params
        ? rawCtx.params instanceof Promise
          ? await rawCtx.params
          : rawCtx.params
        : undefined;

      return await handler(req, { user, params: resolvedParams });
    } catch (error) {
      console.error('[API Auth Handler Error]:', error);
      return NextResponse.json(
        {
          error: 'INTERNAL_SERVER_ERROR',
          message: 'Serverda xatolik yuz berdi.',
        },
        { status: 500 }
      );
    }
  };
}
