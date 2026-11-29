import React, { useState } from 'react';
import { KelasNumber } from '../types/pjok';

export interface ClassChartDatum {
  kelas: KelasNumber;
  label: string;
  rataRata: number;
  jumlahSiswa: number;
  ketuntasan: number;
}

interface ClassAverageChartProps {
  data: ClassChartDatum[];
  kktp: number;
  mode?: 'rataRata' | 'ketuntasan';
  onSelectClass?: (kelas: KelasNumber) => void;
}

export const ClassAverageChart: React.FC<ClassAverageChartProps> = ({
  data,
  kktp,
  mode = 'rataRata',
  onSelectClass,
}) => {
  const [hovered, setHovered] = useState<KelasNumber | null>(null);

  const chartHeight = 236;
  const maxVal = 100;
  const referenceThreshold = mode === 'rataRata' ? kktp : 75;
  const thresholdPercent = Math.min(100, Math.max(0, (referenceThreshold / maxVal) * 100));

  return (
    <div className="w-full">
      <div className="relative flex flex-col">
        {/* Y-axis + bars area */}
        <div className="relative h-[236px] w-full pl-10 pr-2 pt-5 pb-1">
          {/* Horizontal Gridlines */}
          {[100, 75, 50, 25, 0].map((tick) => {
            const bottomPct = (tick / maxVal) * 100;
            return (
              <div
                key={tick}
                className="pointer-events-none absolute left-10 right-2 border-b border-slate-100"
                style={{ bottom: `${bottomPct}%` }}
              >
                <span className="font-mono-num absolute -left-10 -top-2 w-8 text-right text-[11px] text-slate-400">
                  {mode === 'ketuntasan' ? `${tick}%` : tick}
                </span>
              </div>
            );
          })}

          {/* Threshold Reference Line */}
          <div
            className="pointer-events-none absolute left-10 right-2 z-10 border-b border-dashed border-amber-500/80"
            style={{ bottom: `${thresholdPercent}%` }}
          >
            <span className="font-mono-num absolute right-0 -top-4 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 border border-amber-200/70">
              {mode === 'rataRata' ? `KKTP ${kktp}` : 'Target 75%'}
            </span>
          </div>

          {/* Bars */}
          <div
            className="relative z-20 grid h-full grid-cols-6 items-end gap-3 sm:gap-5"
            style={{ height: `${chartHeight - 24}px` }}
          >
            {data.map((item) => {
              const rawVal = mode === 'rataRata' ? item.rataRata : item.ketuntasan;
              const barHeightPct = Math.min(100, Math.max(0, rawVal));
              const meetsTarget = rawVal >= referenceThreshold;
              const isHovered = hovered === item.kelas;

              return (
                <div
                  key={item.kelas}
                  className="group relative flex h-full flex-col items-center justify-end"
                  onMouseEnter={() => setHovered(item.kelas)}
                  onMouseLeave={() => setHovered(null)}
                >
                  {/* Tooltip */}
                  {isHovered && (
                    <div className="pointer-events-none absolute -top-2 z-30 -translate-y-full whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white shadow-lg">
                      <div className="font-semibold text-white">{item.label}</div>
                      <div className="font-mono-num mt-0.5 text-emerald-300">
                        Rata-rata: {item.rataRata > 0 ? item.rataRata.toFixed(1) : '-'}
                      </div>
                      <div className="font-mono-num text-sky-300">
                        Ketuntasan: {item.ketuntasan.toFixed(1)}%
                      </div>
                      <div className="font-mono-num text-slate-300">
                        Jumlah: {item.jumlahSiswa} siswa
                      </div>
                    </div>
                  )}

                  {/* Full-height subtle track + filled gradient bar */}
                  <div className="relative flex h-full w-full max-w-[52px] flex-col items-center justify-end rounded-t-lg bg-slate-100/75 px-0.5 pt-5">
                    <span className="font-mono-num mb-1 text-[11px] font-bold text-slate-800">
                      {rawVal > 0
                        ? mode === 'ketuntasan'
                          ? `${rawVal.toFixed(0)}%`
                          : rawVal.toFixed(1)
                        : '0'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectClass?.(item.kelas)}
                      title={`Lihat rekap ${item.label}`}
                      className={`w-full rounded-t-md transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                        rawVal === 0
                          ? 'bg-slate-200'
                          : meetsTarget
                          ? 'bg-gradient-to-t from-emerald-700 via-emerald-600 to-teal-400 hover:brightness-110'
                          : 'bg-gradient-to-t from-blue-700 via-blue-600 to-sky-400 hover:brightness-110'
                      }`}
                      style={{
                        height: rawVal > 0 ? `${Math.max(8, barHeightPct)}%` : '4px',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* X-axis labels */}
        <div className="mt-2.5 grid grid-cols-6 gap-3 pl-10 pr-2 sm:gap-5">
          {data.map((item) => (
            <button
              key={item.kelas}
              type="button"
              onClick={() => onSelectClass?.(item.kelas)}
              className="rounded-md py-1 text-center text-xs font-semibold text-slate-700 transition-colors hover:bg-emerald-50 hover:text-emerald-800"
            >
              <div>{item.label}</div>
              <div className="font-mono-num text-[11px] font-normal text-slate-400">
                {item.jumlahSiswa} siswa
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div className="mt-4 flex flex-wrap items-center gap-5 border-t border-slate-100 pt-3 text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-gradient-to-t from-emerald-700 to-teal-400" />
          <span>
            {mode === 'rataRata' ? `Mencapai KKTP (≥ ${kktp})` : 'Ketuntasan ≥ 75%'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-gradient-to-t from-blue-700 to-sky-400" />
          <span>
            {mode === 'rataRata' ? `Di bawah KKTP (< ${kktp})` : 'Ketuntasan < 75%'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-block w-4 border-b border-dashed border-amber-500" />
          <span>{mode === 'rataRata' ? 'Garis Batas KKTP' : 'Target Ketuntasan 75%'}</span>
        </div>
      </div>
    </div>
  );
};
