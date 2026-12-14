import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Dispatch, SetStateAction } from 'react';
export function InventoryPagination({ page, total, setPage }: { page: number; total: number; setPage: Dispatch<SetStateAction<number>> }) {
  return (<div className="mt-4 flex items-center justify-end gap-3">
          <button
            type="button"
            disabled={page === 1}
            onClick={() => setPage((value) => value - 1)}
            aria-label="Oldingi sahifa"
            className="rounded border border-gray-300 bg-white p-2 disabled:opacity-30"
          >
            <ChevronLeft size={16} />
          </button>
          <span className="font-sans text-xs tabular-nums">
            {page} / {Math.ceil(total / 40)}
          </span>
          <button
            type="button"
            disabled={page * 40 >= total}
            onClick={() => setPage((value) => value + 1)}
            aria-label="Keyingi sahifa"
            className="rounded border border-gray-300 bg-white p-2 disabled:opacity-30"
          >
            <ChevronRight size={16} />
          </button>
        </div>);
}
