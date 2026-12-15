'use client';

import * as Dialog from '@radix-ui/react-dialog';
import Image from 'next/image';
import { Check, Copy, ExternalLink, Plus, X } from 'lucide-react';
import { ImageUploader } from '@/components/upload/ImageUploader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { amountText, type useWallet } from './useWallet';

const paymentLogos = {
  click: 'data:image/png;base64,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',
  payme: 'data:image/png;base64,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',
} as const;


export function WalletTopUp({ wallet }: { wallet: ReturnType<typeof useWallet> }) {
  const { data, topUpAmount, setTopUpAmount, isSubmitting, uploading, receiptUrls } = wallet;
  if (!data) return null;
  const amount = Number(topUpAmount.replace(/\D/g, ''));
  const valid = amount >= 10000;
  return <Dialog.Root open={wallet.open} onOpenChange={value => { if (!isSubmitting && !uploading) wallet.setOpen(value); }}>
    <Dialog.Trigger asChild><Button><Plus size={17} />Hamyonni to‘ldirish</Button></Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/35" />
      <Dialog.Content className="fixed inset-y-0 right-0 z-50 w-full max-w-lg overflow-y-auto overscroll-contain bg-white px-5 py-6 text-sm text-slate-900 sm:p-8"
        style={{ '--accent': '#175cd3', '--accent-hover': '#144ba8', paddingTop: 'calc(1.5rem + var(--app-safe-top, 0px))', paddingBottom: 'calc(2rem + var(--app-safe-bottom, 0px))' } as React.CSSProperties}>
        <div className="flex items-center justify-between">
          <Dialog.Title className="text-xl font-semibold">Hamyonni to‘ldirish</Dialog.Title>
          <Dialog.Close asChild><Button variant="ghost" aria-label="Yopish" disabled={isSubmitting || uploading}><X size={18} /></Button></Dialog.Close>
        </div>
        <Dialog.Description className="mt-2 text-slate-600">{data.adminCardNumber
          ? 'Pul o‘tkazing va chekni yuboring. Tasdiqlangach, balans yangilanadi.'
          : 'To‘lov kartasi sozlanmagan. Administratorga murojaat qiling.'}</Dialog.Description>
        {data.adminCardNumber && <form className="mt-6 grid gap-5" onSubmit={wallet.handleTopUpSubmit}>
          <div className="grid gap-2">
            <label className="font-semibold" htmlFor="amount">Summa, so‘m</label>
            <Input id="amount" inputMode="numeric" value={topUpAmount} placeholder="Kamida 10 000" required
              onChange={e => { const digits = e.target.value.replace(/\D/g, '').slice(0, 12); setTopUpAmount(digits ? amountText(Number(digits)) : ''); }} />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[50000,100000,200000,500000].map(sum => <Button key={sum} size="sm" className="px-1 text-xs" aria-pressed={sum === amount}
                variant={sum === amount ? 'primary' : 'secondary'} onClick={() => setTopUpAmount(amountText(sum))}>{amountText(sum)}</Button>)}
            </div>
            {amount > 0 && !valid && <p role="alert" className="text-red-700">Kamida 10 000 so‘m kiriting.</p>}
          </div>
          <div className="flex items-center justify-between rounded-xl bg-slate-50 p-4">
            <div><p className="font-mono text-base font-semibold">{data.adminCardNumber}</p><p className="mt-1 text-slate-600">{data.adminCardName}</p></div>
            <Button variant="secondary" onClick={wallet.handleCopyCard} aria-label="Kartani nusxalash">{wallet.copiedCard ? <Check size={17}/> : <Copy size={17}/>}</Button>
          </div>
        <div className="grid grid-cols-2 gap-2">
          <a
            href={`https://my.click.uz/clickp2p?card=${data.adminCardNumber.replace(/\s+/g, '')}${
              valid ? `&amount=${parseInt(topUpAmount.replace(/\D/g, ''), 10)}` : ''
            }`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-12 items-center justify-center space-x-2 rounded border border-[var(--border)] bg-white px-2 text-sm font-medium text-[var(--foreground)] hover:bg-slate-50"
          >
            <Image src={paymentLogos.click} alt="" width={22} height={22} unoptimized className="shrink-0 object-contain" />
            <span>Click</span>
            <ExternalLink className="h-3.5 w-3.5 opacity-80" />
          </a>

          <a
            href={`https://payme.uz/fallback/p2p?to=${data.adminCardNumber.replace(/\s+/g, '')}${
              valid ? `&amount=${parseInt(topUpAmount.replace(/\D/g, ''), 10) * 100}` : ''
            }`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-12 items-center justify-center space-x-2 rounded border border-[var(--border)] bg-white px-2 text-sm font-medium text-[var(--foreground)] hover:bg-slate-50"
          >
            <Image src={paymentLogos.payme} alt="" width={22} height={22} unoptimized className="shrink-0 object-contain" />
            <span>Payme</span>
            <ExternalLink className="h-3.5 w-3.5 opacity-80" />
          </a>
        </div>

          <div><h3 className="mb-2 font-semibold">To‘lov cheki</h3>
            <ImageUploader uploadEndpoint="/api/upload?type=receipt" maxImages={1} initialImages={receiptUrls}
              onBusyChange={wallet.setUploading} onUploadComplete={wallet.setReceiptUrls} />
          </div>
          {wallet.submitError && <p role="alert" className="text-red-700">{wallet.submitError}</p>}
          <Button type="submit" disabled={!valid || !receiptUrls.length || uploading || isSubmitting}>{isSubmitting ? 'Yuborilmoqda…' : 'Tasdiqlash uchun yuborish'}</Button>
        </form>}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
