'use client';

import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { toast } from 'sonner';
import type { AdminApplication } from './types';
import { AdminApplicationFilters } from './AdminApplicationFilters';
import { AdminApplicationApproveDialog, AdminApplicationRejectDialog } from './AdminApplicationDialogs';
import { AdminApplicationTable, AdminApplicationsHeading } from './AdminApplicationTable';

interface AdminApplicationsTabProps {
  applications: AdminApplication[];
  onReload: () => Promise<void>;
}

type ApplicationFilter = 'ALL' | AdminApplication['status'];

export function AdminApplicationsTab({ applications, onReload }: AdminApplicationsTabProps) {
  const [filter, setFilter] = useState<ApplicationFilter>('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [newestFirst, setNewestFirst] = useState(true);
  const [approveApplication, setApproveApplication] = useState<AdminApplication | null>(null);
  const [contractNumber, setContractNumber] = useState('');
  const [approveLoading, setApproveLoading] = useState(false);
  const [rejectApplication, setRejectApplication] = useState<AdminApplication | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectLoading, setRejectLoading] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] = useState<string | null>(null);

  const filtered = useMemo(() => applications.filter((application) => {
    if (filter !== 'ALL' && application.status !== filter) return false;
    const query = search.trim().toLocaleLowerCase('uz');
    if (!query) return true;
    return [application.storeName, application.phone, application.innOrTaxId, application.address, application.region,
      application.user.name, application.user.email, application.user.telegramUsername]
      .some((value) => value?.toLocaleLowerCase('uz').includes(query));
  }), [applications, filter, search]);
  const sorted = useMemo(() => [...filtered].sort((a, b) => (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) * (newestFirst ? -1 : 1)), [filtered, newestFirst]);
  const pageCount = Math.max(1, Math.ceil(sorted.length / 25));
  const visibleApplications = sorted.slice((page - 1) * 25, page * 25);

  const submitReview = async (event: FormEvent<HTMLFormElement>, action: 'APPROVE' | 'REJECT') => {
    event.preventDefault();
    const application = action === 'APPROVE' ? approveApplication : rejectApplication;
    if (!application) return;
    const setLoading = action === 'APPROVE' ? setApproveLoading : setRejectLoading;
    setLoading(true);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    try {
      const response = await fetch(`/api/admin/applications/${application.id}/review`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(action === 'APPROVE'
          ? { action, contractNumber: contractNumber.trim() }
          : { action, rejectionReason: rejectionReason.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Arizani ko‘rib chiqib bo‘lmadi.');
      const message = action === 'APPROVE' ? data.message || 'Ariza tasdiqlandi.' : 'Ariza rad etildi.';
      setFeedbackSuccess(message);
      toast.success(message);
      setApproveApplication(null);
      setRejectApplication(null);
      setContractNumber('');
      setRejectionReason('');
      await onReload();
    } catch (failure) {
      const message = failure instanceof Error ? failure.message : 'Amalni bajarib bo‘lmadi.';
      setFeedbackError(message);
      toast.error(message);
    } finally { setLoading(false); }
  };

  return (
    <section className="space-y-4">
      <header className="border-b border-[var(--border)] pb-4"><AdminApplicationsHeading count={applications.length} /></header>
      <AdminApplicationFilters applications={applications} filter={filter} onFilterChange={(value) => { setFilter(value); setPage(1); }} search={search} onSearchChange={(value) => { setSearch(value); setPage(1); }} />
      {feedbackSuccess && <p role="status" className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800">{feedbackSuccess}</p>}
      {feedbackError && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{feedbackError}</p>}
      <AdminApplicationTable applications={sorted} visibleApplications={visibleApplications} page={page} pageCount={pageCount}
        newestFirst={newestFirst} onSort={() => setNewestFirst((value) => !value)} onPageChange={setPage}
        onApprove={(application) => { setApproveApplication(application); setContractNumber(`SH-${new Date().getFullYear()}/${application.id.slice(-8).toUpperCase()}`); }}
        onReject={(application) => { setRejectApplication(application); setRejectionReason('Do‘kon ma’lumotlari yoki hujjatlar talablarga to‘liq javob bermadi.'); }} />
      <AdminApplicationApproveDialog application={approveApplication} contractNumber={contractNumber} saving={approveLoading}
        onContractNumberChange={setContractNumber} onClose={() => setApproveApplication(null)} onSubmit={(event) => void submitReview(event, 'APPROVE')} />
      <AdminApplicationRejectDialog application={rejectApplication} reason={rejectionReason} saving={rejectLoading}
        onReasonChange={setRejectionReason} onClose={() => setRejectApplication(null)} onSubmit={(event) => void submitReview(event, 'REJECT')} />
    </section>
  );
}
