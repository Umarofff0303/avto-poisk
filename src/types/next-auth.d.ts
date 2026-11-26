import type { Role } from '@prisma/client';
import type { DefaultSession } from 'next-auth';
import type { DefaultUser } from '@auth/core/types';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      role?: Role;
      authMethod?: string | null;
    } & DefaultSession['user'];
  }

  interface User {
    role?: Role;
    authMethod?: string | null;
  }
}

declare module '@auth/core/types' {
  interface Session {
    user: {
      id: string;
      role?: Role;
      authMethod?: string | null;
    } & DefaultUser;
  }

  interface User {
    role?: Role;
    authMethod?: string | null;
  }
}

declare module '@auth/core/jwt' {
  interface JWT {
    id?: string;
    role?: Role;
    authMethod?: string | null;
    adminCredentialVersion?: string | null;
  }
}
