import React from 'react';
import { CheckCircle2, Info, AlertCircle, X } from 'lucide-react';
import { usePjok } from '../context/PjokContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = usePjok();

  if (toasts.length === 0) return null;

  return (
    <div className="no-print fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => {
        const Icon =
          toast.type === 'error'
            ? AlertCircle
            : toast.type === 'info'
            ? Info
            : CheckCircle2;
        const colorClass =
          toast.type === 'error'
            ? 'border-red-200 bg-white text-red-800'
            : toast.type === 'info'
            ? 'border-blue-200 bg-white text-blue-800'
            : 'border-emerald-200 bg-white text-emerald-800';

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm font-medium shadow-lg ${colorClass}`}
          >
            <div className="flex items-center gap-2.5">
              <Icon className="h-4 w-4 shrink-0" />
              <span>{toast.message}</span>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="rounded p-1 opacity-60 hover:opacity-100"
              aria-label="Tutup notifikasi"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
