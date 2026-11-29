import React, { useEffect, useState } from 'react';
import { Calendar, Clock } from 'lucide-react';

export const DigitalClockCard: React.FC = () => {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);

    return () => {
      window.clearInterval(timer);
    };
  }, []);

  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');

  const formattedDate = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(now);

  return (
    <div
      className="rounded-xl border border-slate-200 bg-white p-5"
      aria-label="Jam digital dan tanggal saat ini"
    >
      <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
        <span>Jam &amp; Tanggal</span>
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
          <Clock className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>

      <div className="font-mono-num mt-2 flex items-baseline text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
        <span>{hours}</span>
        <span className="mx-0.5 text-slate-400">:</span>
        <span>{minutes}</span>
        <span className="mx-0.5 text-slate-400">:</span>
        <span className="text-emerald-700">{seconds}</span>
      </div>

      <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-2.5 text-xs font-medium text-slate-600">
        <Calendar className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
        <span className="truncate">{formattedDate}</span>
      </div>
    </div>
  );
};
