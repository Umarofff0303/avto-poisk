import type { Role } from '@prisma/client';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';

/** Server-side page authorization using the current database-backed session role. */
export async function requireRole(
  allowedRoles: readonly Role[],
  callbackPath: string,
  deniedPath = '/',
  loginPath = '/login',
) {
  const session = await auth();

  if (!session?.user?.id) {
    redirect(`${loginPath}?${new URLSearchParams({ callbackUrl: callbackPath })}`);
  }

  const role = (session.user as { role?: Role }).role;
  if (!role || !allowedRoles.includes(role)) {
    redirect(deniedPath);
  }

  return session;
}
