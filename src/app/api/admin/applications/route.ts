import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Ruxsat etilmagan' }, { status: 403 });
    }

    const applications = await prisma.sellerApplication.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            telegramUsername: true,
            telegramId: true,
            role: true,
          },
        },
      },
    });

    const serialized = applications.map((app) => ({
      ...app,
      user: {
        ...app.user,
        telegramId: app.user.telegramId ? app.user.telegramId.toString() : null,
      },
    }));

    return NextResponse.json({ applications: serialized });
  } catch (error: any) {
    console.error('[AdminApplications GET Error]:', error);
    return NextResponse.json({ error: 'Arizalarni yuklashda xatolik' }, { status: 500 });
  }
}
