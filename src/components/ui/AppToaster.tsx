'use client';

import { Toaster } from 'sonner';

/** Light-mode toast host styled to match the daylight catalog tokens. */
export function AppToaster() {
  return (
    <Toaster
      position="top-right"
      theme="light"
      richColors
      closeButton
      toastOptions={{
        style: {
          borderRadius: '6px',
          border: '1px solid #E2E5EA',
          background: '#FFFFFF',
          color: '#182230',
        },
      }}
    />
  );
}
