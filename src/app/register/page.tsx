import React, { Suspense } from 'react';
import { AuthScreen } from '@/components/auth/AuthScreen';

export const dynamic = 'force-dynamic';

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[calc(100vh-8rem)] items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-[var(--accent)] border-t-transparent" />
        </div>
      }
    >
      <AuthScreen initialMode="register" />
    </Suspense>
  );
}
