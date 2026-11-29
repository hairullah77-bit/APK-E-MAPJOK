import React, { useState } from 'react';
import { Save, Sliders } from 'lucide-react';
import { usePjok } from '../context/PjokContext';
import {
  AssessmentSettings,
  KelasNumber,
} from '../types/pjok';

export const PengaturanView: React.FC = () => {
  const { db, updateSettings, showToast } = usePjok();
  const [form, setForm] = useState<AssessmentSettings>(db.settings);

  const totalBobot =
    Number(form.bobot.pengetahuan) +
    Number(form.bobot.keterampilan) +
    Number(form.bobot.sas);

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    if (totalBobot !== 100) {
      showToast(`Total bobot penilaian harus 100% (saat ini ${totalBobot}%).`, 'error');
      return;
    }
    updateSettings(form);
  };

  const handleApplyDefaultKktpToAll = () => {
    const updated = { ...form.kelasConfigs };
    ([1, 2, 3, 4, 5, 6] as KelasNumber[]).forEach((k) => {
      updated[k] = { ...updated[k], kktp: form.kktpDefault };
    });
    setForm((prev) => ({ ...prev, kelasConfigs: updated }));
    showToast(`KKTP ${form.kktpDefault} diterapkan ke Kelas 1–6 (klik Simpan untuk menyimpan).`, 'info');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Pengaturan Penilaian & Kelas</h1>
        <p className="text-sm text-slate-500">
          Atur bobot komponen nilai, KKTP, rentang predikat, dan konfigurasi Kelas 1–6.
        </p>
      </div>

      <form onSubmit={handleSaveSettings} className="space-y-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Pengaturan Bobot Penilaian */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Sliders className="h-4 w-4 text-emerald-600" />
                <h2 className="text-base font-bold text-slate-900">Bobot Pengolahan Nilai (%)</h2>
              </div>
              <span
                className={`font-mono-num text-xs font-bold ${
                  totalBobot === 100 ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                Total: {totalBobot}%
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Pengetahuan (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={form.bobot.pengetahuan}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      bobot: { ...prev.bobot, pengetahuan: Number(e.target.value) },
                    }))
                  }
                  className="font-mono-num w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Keterampilan / Praktik (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={form.bobot.keterampilan}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      bobot: { ...prev.bobot, keterampilan: Number(e.target.value) },
                    }))
                  }
                  className="font-mono-num w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Sumatif Akhir Semester (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={form.bobot.sas}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      bobot: { ...prev.bobot, sas: Number(e.target.value) },
                    }))
                  }
                  className="font-mono-num w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="border-t border-slate-100 pt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  KKTP Default Sekolah
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={form.kktpDefault}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, kktpDefault: Number(e.target.value) }))
                    }
                    className="font-mono-num w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleApplyDefaultKktpToAll}
                    className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 whitespace-nowrap"
                  >
                    Terapkan Semua
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ukuran Kertas Laporan Default
                </label>
                <select
                  value={form.ukuranKertasDefault}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      ukuranKertasDefault: e.target.value as 'A4' | 'F4',
                    }))
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="A4">Kertas A4</option>
                  <option value="F4">Kertas F4 (Folio)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Kriteria Predikat */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
            <h2 className="border-b border-slate-100 pb-3 text-base font-bold text-slate-900">
              Kriteria Predikat Nilai
            </h2>
            <div className="space-y-3">
              {form.predikatRules.map((rule, idx) => (
                <div key={rule.kode} className="grid grid-cols-12 items-center gap-2">
                  <div className="col-span-2 font-mono-num text-sm font-bold text-slate-900">
                    Predikat {rule.kode}
                  </div>
                  <div className="col-span-4">
                    <input
                      type="text"
                      value={rule.label}
                      onChange={(e) => {
                        const next = [...form.predikatRules];
                        next[idx] = { ...rule, label: e.target.value };
                        setForm((prev) => ({ ...prev, predikatRules: next }));
                      }}
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div className="col-span-3">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={rule.min}
                      onChange={(e) => {
                        const next = [...form.predikatRules];
                        next[idx] = { ...rule, min: Number(e.target.value) };
                        setForm((prev) => ({ ...prev, predikatRules: next }));
                      }}
                      className="font-mono-num w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-right"
                      title="Nilai Minimum"
                    />
                  </div>
                  <div className="col-span-3">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={rule.max}
                      onChange={(e) => {
                        const next = [...form.predikatRules];
                        next[idx] = { ...rule, max: Number(e.target.value) };
                        setForm((prev) => ({ ...prev, predikatRules: next }));
                      }}
                      className="font-mono-num w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-right"
                      title="Nilai Maksimum"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Pengaturan Kelas 1 - 6 */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
          <h2 className="border-b border-slate-100 pb-3 text-base font-bold text-slate-900">
            Pengaturan Kelas 1, 2, 3, 4, 5, dan 6
          </h2>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-3 py-2.5">Tingkat</th>
                  <th className="px-3 py-2.5">Label Kelas</th>
                  <th className="px-3 py-2.5">Fase</th>
                  <th className="px-3 py-2.5">Wali Kelas</th>
                  <th className="px-3 py-2.5 w-28">KKTP Kelas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {([1, 2, 3, 4, 5, 6] as KelasNumber[]).map((k) => {
                  const cfg = form.kelasConfigs[k];
                  return (
                    <tr key={k}>
                      <td className="font-mono-num px-3 py-2 font-semibold text-slate-800">
                        Kelas {k}
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="text"
                          value={cfg.namaKelas}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              kelasConfigs: {
                                ...prev.kelasConfigs,
                                [k]: { ...cfg, namaKelas: e.target.value },
                              },
                            }))
                          }
                          className="w-full rounded border border-slate-200 px-2.5 py-1.5 text-xs"
                        />
                      </td>
                      <td className="px-3 py-2 text-xs text-slate-600">Fase {cfg.fase}</td>
                      <td className="px-3 py-2">
                        <input
                          type="text"
                          value={cfg.waliKelas}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              kelasConfigs: {
                                ...prev.kelasConfigs,
                                [k]: { ...cfg, waliKelas: e.target.value },
                              },
                            }))
                          }
                          className="w-full rounded border border-slate-200 px-2.5 py-1.5 text-xs"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={cfg.kktp}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              kelasConfigs: {
                                ...prev.kelasConfigs,
                                [k]: { ...cfg, kktp: Number(e.target.value) },
                              },
                            }))
                          }
                          className="font-mono-num w-full rounded border border-slate-200 px-2.5 py-1.5 text-xs text-right"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <Save className="h-4 w-4" />
            <span>Simpan Pengaturan Penilaian</span>
          </button>
        </div>
      </form>
    </div>
  );
};
