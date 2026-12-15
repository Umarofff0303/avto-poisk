'use client';

import { useEffect, useState } from 'react';
import type { Dispatch, FormEvent, ReactNode, SetStateAction } from 'react';
import { CheckCircle2, Eye, EyeOff, Save } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import type { AdminSettingsSection, SystemConfigState } from './types';

interface AdminMonetizationTabProps {
  config: SystemConfigState;
  setConfig: Dispatch<SetStateAction<SystemConfigState>>;
  savedConfig: SystemConfigState;
  onSaved: (config: SystemConfigState) => void;
  initialSection: AdminSettingsSection;
  onSectionChange: (section: AdminSettingsSection) => void;
}

const sections: Array<[AdminSettingsSection, string]> = [
  ['MONETIZATION', 'E’lon tariflari'],
  ['RATES', 'Valyuta kurslari'], ['PAYMENT', 'To‘lov rekvizitlari'],
];

export function AdminMonetizationTab({ config, setConfig, savedConfig, onSaved, initialSection, onSectionChange }: AdminMonetizationTabProps) {
  const [section, setSection] = useState<AdminSettingsSection>(initialSection);
  const [saving, setSaving] = useState(false);
  const [showCard, setShowCard] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'save' | 'section' | null>(null);
  const [nextSection, setNextSection] = useState<AdminSettingsSection | null>(null);
  const dirty = JSON.stringify(config) !== JSON.stringify(savedConfig);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const changeSection = (next: AdminSettingsSection) => {
    if (dirty && next !== section) { setNextSection(next); setConfirmAction('section'); return; }
    setSection(next);
    onSectionChange(next);
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (section === 'GENERAL' || section === 'INTEGRATIONS') return;
    if (section === 'MONETIZATION' && (!Number.isInteger(config.freeListingLimit) || config.freeListingLimit < 0 || config.fixedFeeAmount < 0 || config.percentageRate < 0 || config.percentageRate > 100)) { toast.error('Tarif qiymatlarini tekshiring. Foiz 0–100 oralig‘ida bo‘lishi kerak.'); return; }
    if (section === 'RATES' && (!Number.isFinite(config.usdToUzsRate) || config.usdToUzsRate <= 0)) { toast.error('Valyuta kursi noldan katta bo‘lishi kerak.'); return; }
    if (section === 'PAYMENT' && (!/^\d{16}$/.test(config.adminCardNumber.replace(/\s/g, '')) || !config.adminCardName.trim())) { toast.error('16 xonali karta raqami va karta egasi ismini kiriting.'); return; }
    if (dirty) { setConfirmAction('save'); return; }
    await persist();
  };

  const persist = async () => {
    if (section === 'GENERAL' || section === 'INTEGRATIONS') return;
    const fields: Record<Exclude<AdminSettingsSection, 'GENERAL' | 'INTEGRATIONS'>, Partial<SystemConfigState>> = {
      MONETIZATION: { chargeMode: config.chargeMode, freeListingLimit: config.freeListingLimit, fixedFeeAmount: config.fixedFeeAmount, percentageRate: config.percentageRate },
      RATES: { usdToUzsRate: config.usdToUzsRate, manualOverride: config.manualOverride },
      PAYMENT: { adminCardNumber: config.adminCardNumber, adminCardName: config.adminCardName },
    };

    setSaving(true);
    try {
      const response = await fetch('/api/admin/config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(fields[section]) });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || 'Sozlamalarni saqlab bo‘lmadi.');
      onSaved(config);
      toast.success('Sozlamalar saqlandi.');
    } catch (failure) {
      toast.error(failure instanceof Error ? failure.message : 'Saqlashda xatolik yuz berdi.');
    } finally { setSaving(false); setConfirmAction(null); }
  };

  const inputClass = 'mt-1.5 min-h-10 w-full max-w-xl rounded-md border border-[var(--border)] bg-white px-3 text-sm text-[var(--foreground)] focus:border-[var(--accent)]';
  const update = <K extends keyof SystemConfigState>(key: K, value: SystemConfigState[K]) => setConfig((current) => ({ ...current, [key]: value }));

  return (
    <section className="max-w-4xl">
      <nav aria-label="Sozlamalar bo‘limlari" className="mb-6 flex gap-1 overflow-x-auto border-b border-[var(--border)]">
        {sections.map(([key, label]) => <button key={key} type="button" aria-current={section === key ? 'page' : undefined} onClick={() => changeSection(key)} className={`min-h-11 shrink-0 border-b-2 px-3 text-sm font-medium ${section === key ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-transparent text-[var(--muted)] hover:text-[var(--foreground)]'}`}>{label}</button>)}
      </nav>

      {section === 'GENERAL' || section === 'INTEGRATIONS' ? (
        <div className="max-w-2xl rounded-md bg-[var(--surface-muted)] p-5">
          <h2 className="text-base font-semibold">{section === 'GENERAL' ? 'Umumiy sozlamalar' : 'Integratsiyalar'}</h2>
          <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{section === 'GENERAL' ? 'Platforma nomi va yordam ma’lumotlarini o‘zgartirish imkoniyati hali ulanmagan.' : 'Tashqi xizmatlar kalitlari va holatini bu sahifadan boshqarib bo‘lmaydi. Maxfiy kalitlar ko‘rsatilmaydi.'}</p>
        </div>
      ) : (
        <form onSubmit={save} className="space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border)] pb-4">
            <div><h2 className="text-base font-semibold">{sections.find(([key]) => key === section)?.[1]}</h2><p className="mt-1 text-sm text-[var(--muted)]">O‘zgarishlar asosiy ma’lumotlar bazasida saqlanadi.</p></div>
            <button type="submit" disabled={!dirty || saving} className="inline-flex min-h-10 items-center gap-2 rounded-md bg-[var(--accent)] px-4 text-sm font-medium text-white hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-50"><Save aria-hidden="true" className="size-4" />{saving ? 'Saqlanmoqda…' : 'O‘zgarishlarni saqlash'}</button>
          </div>

          {section === 'MONETIZATION' && <div className="space-y-5">
            <Field id="charge-mode" label="E’lonlar uchun to‘lov tartibi" help="Har bir sotuvchi uchun amaldagi hisob-kitob qoidasini tanlang."><select id="charge-mode" name="chargeMode" value={config.chargeMode} onChange={(event) => update('chargeMode', event.target.value as SystemConfigState['chargeMode'])} className={inputClass}><option value="FREE">Bepul</option><option value="FIXED_FEE">Belgilangan summa</option><option value="PERCENTAGE">E’lon narxidan foiz</option></select></Field>
            {config.chargeMode !== 'FREE' && <Field id="free-listing-limit" label="Bepul e’lonlar limiti" help="To‘lov boshlanishidan oldin sotuvchiga beriladigan bepul e’lonlar soni."><input id="free-listing-limit" name="freeListingLimit" type="number" min="0" step="1" value={config.freeListingLimit} onChange={(event) => update('freeListingLimit', Number(event.target.value))} className={inputClass} /></Field>}
            {config.chargeMode === 'FIXED_FEE' && <Field id="fixed-fee" label="Har bir e’lon uchun summa (so‘m)"><input id="fixed-fee" name="fixedFeeAmount" type="number" min="0" step="100" value={config.fixedFeeAmount} onChange={(event) => update('fixedFeeAmount', Number(event.target.value))} className={inputClass} /></Field>}
            {config.chargeMode === 'PERCENTAGE' && <Field id="percentage-rate" label="E’lon narxidan olinadigan foiz"><input id="percentage-rate" name="percentageRate" type="number" min="0" max="100" step="0.1" value={config.percentageRate} onChange={(event) => update('percentageRate', Number(event.target.value))} className={inputClass} /></Field>}
          </div>}

          {section === 'RATES' && <div className="space-y-5">
            <Field id="exchange-rate" label="1 AQSH dollari kursi (so‘m)" help={config.manualOverride ? 'Kurs qo‘lda boshqariladi.' : 'Markaziy bank sinxronlashi faol; qo‘lda o‘zgartirish uchun belgini yoqing.'}><input id="exchange-rate" name="usdToUzsRate" type="number" min="1" step="0.01" value={config.usdToUzsRate} disabled={!config.manualOverride} onChange={(event) => update('usdToUzsRate', Number(event.target.value))} className={`${inputClass} disabled:bg-[var(--surface-muted)]`} /></Field>
            <label className="flex min-h-11 max-w-xl items-center gap-3 text-sm"><input name="manualOverride" type="checkbox" checked={config.manualOverride} onChange={(event) => update('manualOverride', event.target.checked)} className="size-4 accent-[var(--accent)]" />Kursni qo‘lda boshqarish</label>
          </div>}

          {section === 'PAYMENT' && <div className="space-y-5">
            <Field id="admin-card" label="Pul o‘tkazmalari uchun karta raqami" help="Faqat adminlar ko‘radi. Saqlashda raqam 16 xonadan iborat bo‘lishi kerak."><div className="relative max-w-xl"><input id="admin-card" name="adminCardNumber" type={showCard ? 'text' : 'password'} autoComplete="off" inputMode="numeric" value={config.adminCardNumber} onChange={(event) => update('adminCardNumber', event.target.value)} className={`${inputClass} pr-12`} /><button type="button" aria-label={showCard ? 'Karta raqamini yashirish' : 'Karta raqamini ko‘rsatish'} onClick={() => setShowCard((value) => !value)} className="absolute right-2 top-3 inline-flex size-8 items-center justify-center rounded text-[var(--muted)] hover:bg-slate-100">{showCard ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}</button></div></Field>
            <Field id="admin-card-name" label="Karta egasining ismi"><input id="admin-card-name" name="adminCardName" autoComplete="off" value={config.adminCardName} onChange={(event) => update('adminCardName', event.target.value)} className={inputClass} /></Field>
          </div>}

          {dirty && <p aria-live="polite" className="text-sm text-amber-800">Saqlanmagan o‘zgarishlar bor.</p>}
          {!dirty && <p aria-live="polite" className="flex items-center gap-2 text-sm text-[var(--success)]"><CheckCircle2 aria-hidden="true" className="size-4" />Sozlamalar saqlangan.</p>}
        </form>
      )}
      <ConfirmDialog open={Boolean(confirmAction)} title={confirmAction === 'save' ? 'Sozlamani saqlaysizmi?' : 'Boshqa bo‘limga o‘tasizmi?'} description={confirmAction === 'save' ? 'Yangi tarif yoki to‘lov qiymatlari platforma hisob-kitoblariga ta’sir qiladi.' : 'Saqlanmagan qiymatlar bekor qilinadi.'} confirmLabel={confirmAction === 'save' ? 'Saqlash' : 'Bekor qilib o‘tish'} tone={confirmAction === 'save' ? 'primary' : 'danger'} busy={saving} onCancel={() => { setConfirmAction(null); setNextSection(null); }} onConfirm={async () => {
        if (confirmAction === 'save') { await persist(); return; }
        if (nextSection) { setConfig(savedConfig); setSection(nextSection); onSectionChange(nextSection); }
        setNextSection(null); setConfirmAction(null);
      }} />
    </section>
  );
}

function Field({ id, label, help, children }: { id: string; label: string; help?: string; children: ReactNode }) {
  return <div><label className="block text-sm font-medium" htmlFor={id}>{label}</label>{children}{help && <p className="mt-1.5 text-xs leading-5 text-[var(--muted)]">{help}</p>}</div>;
}
