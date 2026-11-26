import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { hashAdminPassword } from '@/lib/admin-password';

/** List all administrators */
export async function GET() {
  const session = await auth();
  if (session?.user?.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Ruxsat etilmagan.' }, { status: 403 });
  }

  const admins = await prisma.user.findMany({
    where: { role: 'ADMIN' },
    select: {
      id: true,
      name: true,
      email: true,
      createdAt: true,
      updatedAt: true,
    },
    orderBy: { createdAt: 'asc' },
  });

  return NextResponse.json({ admins });
}

/** Add a new administrator or promote user */
export async function POST(req: NextRequest) {
  const session = await auth();
  if (session?.user?.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Ruxsat etilmagan.' }, { status: 403 });
  }

  try {
    const { email, name, password } = await req.json();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Yaroqli email kiriting.' }, { status: 400 });
    }

    if (!password || password.length < 8) {
      return NextResponse.json({ error: 'Parol kamida 8 ta belgidan iborat bo‘lishi kerak.' }, { status: 400 });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = (name || cleanEmail.split('@')[0]).trim();
    const passwordHash = await hashAdminPassword(password.trim());

    const admin = await prisma.user.upsert({
      where: { email: cleanEmail },
      update: {
        role: 'ADMIN',
        name: cleanName,
        passwordHash,
        emailVerified: new Date(),
      },
      create: {
        email: cleanEmail,
        name: cleanName,
        role: 'ADMIN',
        passwordHash,
        emailVerified: new Date(),
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Yangi administrator muvaffaqiyatli saqlandi.',
      admin,
    });
  } catch (error: any) {
    console.error('Create admin error:', error);
    return NextResponse.json({ error: error.message || 'Admin yaratishda xatolik yuz berdi.' }, { status: 500 });
  }
}

/** Remove administrator (demote to BUYER) */
export async function DELETE(req: NextRequest) {
  const session = await auth();
  if (session?.user?.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Ruxsat etilmagan.' }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Admin ID ko‘rsatilmadi.' }, { status: 400 });
    }

    if (id === session.user.id) {
      return NextResponse.json({ error: 'O‘zingizni adminlikdan chiqara olmaysiz.' }, { status: 400 });
    }

    await prisma.user.update({
      where: { id },
      data: {
        role: 'BUYER',
        passwordHash: null,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Admin muvaffaqiyatli o‘chirildi (foydalanuvchi xaridor roliga o‘tkazildi).',
    });
  } catch (error: any) {
    console.error('Delete admin error:', error);
    return NextResponse.json({ error: error.message || 'Adminni o‘chirishda xatolik yuz berdi.' }, { status: 500 });
  }
}
