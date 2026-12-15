import { NextRequest } from 'next/server';
import { auth } from '@/lib/auth';
import { createManagedSseResponse } from '@/lib/realtime';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const session = await auth().catch(() => null);
  const user = session?.user;

  return createManagedSseResponse(req, {
    initialPayload: { status: 'connected', time: Date.now() },
    heartbeatMs: 15_000,
    onEvent: (event) => {
      let shouldDeliver = false;

      if (!event.targetUserIds && !event.targetRoles && !event.targetBrands) {
        shouldDeliver = true;
      } else if (user?.id && event.targetUserIds?.includes(user.id)) {
        shouldDeliver = true;
      } else if (user && (user as any).role && event.targetRoles?.includes((user as any).role)) {
        if (event.targetBrands && event.targetBrands.length > 0) {
          const sellerBrands: string[] = (user as any).specializationBrands || [];
          shouldDeliver = sellerBrands.some((b) => event.targetBrands?.includes(b));
        } else {
          shouldDeliver = true;
        }
      }

      return shouldDeliver ? { type: event.type, payload: event.payload } : null;
    },
  });
}
