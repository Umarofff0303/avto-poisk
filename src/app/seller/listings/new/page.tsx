'use client';

import { Button } from '@/components/ui/Button';
import { useNewListing } from '@/components/seller/useNewListing';
import { ListingFormSection } from '@/components/seller/ListingFormSection';
import { ListingDetailFields } from '@/components/seller/ListingDetailFields';
import { ListingPriceFields } from '@/components/seller/ListingPriceFields';
import { ListingFitmentFields } from '@/components/seller/ListingFitmentFields';
import { ListingPublishFields } from '@/components/seller/ListingPublishFields';

export default function NewListingPage() {
  const form = useNewListing();
  return <div>
    <h1 className="mb-6 text-2xl font-semibold">Yangi e’lon</h1>
    <form onSubmit={form.handleSubmit} onInvalidCapture={event => {
      if (event.target instanceof HTMLElement) {
        const section = event.target.closest('details');
        if (section) section.open = true;
      }
    }} className="grid gap-6 lg:grid-cols-2">
      <ListingFormSection title="Detal" initialOpen><ListingDetailFields form={form} /></ListingFormSection>
      <ListingFormSection title="Moslik"><ListingFitmentFields form={form} /></ListingFormSection>
      <ListingFormSection title="Narx va mavjudlik"><ListingPriceFields form={form} /></ListingFormSection>
      <ListingFormSection title="Rasmlar va nashr"><ListingPublishFields form={form} />
        <p className="mt-4 text-sm text-muted">{form.billing ? `Nashr narxi: ${new Intl.NumberFormat('uz-UZ').format(form.calculatedFeeUzs)} so‘m` : 'To‘lov shartlari yuklanmoqda…'}</p>
        {form.hasInsufficientBalance && <p role="alert" className="mt-3 text-sm text-red-800">Balans yetarli emas. Hamyonni to‘ldiring.</p>}
        {form.errorMsg && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">{form.errorMsg}</p>}
        <Button type="submit" className="mt-4 w-full" disabled={form.isSubmitting || form.uploading || !form.billing || form.hasInsufficientBalance}>{form.isSubmitting ? 'Joylashtirilmoqda…' : 'E’lonni joylashtirish'}</Button>
      </ListingFormSection>
    </form>
  </div>;
}
