'use client';
import Link from 'next/link';
import { useSession, signOut } from 'next-auth/react';
import { ClipboardList, Store, User, ChevronRight, Shield } from 'lucide-react';
import { useIsTelegram } from '@/context/TelegramContext';

export default function ProfilePage() {
  const { data: session, status } = useSession();
  const isTma = useIsTelegram();
  const role = (session?.user as { role?: string } | undefined)?.role;
  return <div className="mx-auto max-w-xl px-4 py-6"><h1 className="mb-4 text-xl font-semibold">Mening profilim</h1>
    {status === 'loading' ? <p role="status" className="text-sm text-gray-500">Profil yuklanmoqda…</p> : !session?.user ? <div className="rounded border border-gray-300 bg-white p-5"><User size={28} className="text-gray-400" /><p className="my-3 text-sm text-gray-600">So‘rovlaringiz va profilingizni boshqarish uchun tizimga kiring.</p><Link href="/login?callbackUrl=/profile" className="inline-flex h-10 items-center rounded bg-[#007AFF] px-4 text-sm font-semibold text-white">Kirish</Link></div> : <>
      <div className="mb-4 rounded border border-gray-300 bg-white p-4"><h2 className="font-semibold">{session.user.name || 'Foydalanuvchi'}</h2><p className="mt-1 break-all text-sm text-gray-500">{session.user.email}</p><p className="mt-2 text-xs text-gray-500">{role === 'SELLER' ? 'Tasdiqlangan sotuvchi' : role === 'ADMIN' ? 'Administrator' : 'Xaridor'}</p></div>
      <nav className="divide-y divide-gray-200 rounded border border-gray-300 bg-white">
        <Link href="/requests" className="flex items-center gap-3 p-4 text-sm"><ClipboardList size={18} />So‘rovlarim<ChevronRight size={15} className="ml-auto text-gray-400" /></Link>
        <Link href={role === 'SELLER' ? '/seller/listings' : '/seller/register'} className="flex items-center gap-3 p-4 text-sm"><Store size={18} />{role === 'SELLER' ? 'Sotuvchi kabineti' : 'Sotuvchi bo‘lish'}<ChevronRight size={15} className="ml-auto text-gray-400" /></Link>
        {role === 'ADMIN' && <Link href="/admin" className="flex items-center gap-3 p-4 text-sm"><Shield size={18} />Administrator paneli</Link>}
      </nav>
      {!isTma && <button type="button" onClick={() => void signOut({ callbackUrl: '/' })} className="mt-4 rounded border border-gray-300 bg-white px-4 py-2 text-sm text-red-700">Chiqish</button>}
    </>}
  </div>;
}
