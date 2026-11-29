import React, { useRef } from 'react';
import {
  Download,
  History,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { usePjok } from '../context/PjokContext';

export const BackupRestoreView: React.FC = () => {
  const {
    db,
    exportBackupData,
    restoreBackupData,
    resetAllData,
    requestConfirm,
    showToast,
  } = usePjok();

  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  const handleDownloadBackup = () => {
    const json = exportBackupData();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStr = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `Backup_Penilaian_PJOK_${db.school.namaSekolah.replace(/\s+/g, '_')}_${dateStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('File backup JSON berhasil diunduh.');
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      requestConfirm({
        title: 'Pulihkan Data dari Backup?',
        message:
          'Seluruh data saat ini akan digantikan oleh data dari file backup yang dipilih. Pastikan Anda sudah mencadangkan data terbaru bila perlu.',
        confirmLabel: 'Ya, Restore Data',
        onConfirm: () => {
          const res = restoreBackupData(content);
          if (!res.ok) {
            showToast(res.error ?? 'Gagal memulihkan backup.', 'error');
          }
        },
      });
    } catch {
      showToast('Gagal membaca file backup.', 'error');
    } finally {
      if (restoreInputRef.current) restoreInputRef.current.value = '';
    }
  };

  const handleReset = () => {
    requestConfirm({
      title: 'Reset Data ke Awal?',
      message:
        'Tindakan ini akan menghapus seluruh perubahan Anda dan mengembalikan aplikasi ke data awal bawaan.',
      confirmLabel: 'Reset Data',
      danger: true,
      onConfirm: () => resetAllData(),
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Backup, Restore & Riwayat Nilai</h1>
        <p className="text-sm text-slate-500">
          Data tersimpan otomatis di browser. Gunakan fitur backup berkala untuk menyimpan arsip ke perangkat Anda.
        </p>
      </div>

      {/* Backup & Restore Cards */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
            <Download className="h-5 w-5" />
          </div>
          <h2 className="text-base font-bold text-slate-900">Backup Data (.json)</h2>
          <p className="text-xs leading-relaxed text-slate-600">
            Unduh seluruh data sekolah, daftar peserta didik kelas 1–6, nilai, pengaturan, dan riwayat penilaian ke file cadangan.
          </p>
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Download className="h-4 w-4" />
            <span>Unduh File Backup</span>
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
            <Upload className="h-5 w-5" />
          </div>
          <h2 className="text-base font-bold text-slate-900">Restore Data (.json)</h2>
          <p className="text-xs leading-relaxed text-slate-600">
            Pulihkan seluruh database aplikasi dari file backup JSON yang sebelumnya pernah Anda unduh.
          </p>
          <input
            ref={restoreInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleRestoreFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => restoreInputRef.current?.click()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Upload className="h-4 w-4" />
            <span>Pilih File Backup</span>
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-50 text-red-600">
            <RotateCcw className="h-5 w-5" />
          </div>
          <h2 className="text-base font-bold text-slate-900">Reset Data Awal</h2>
          <p className="text-xs leading-relaxed text-slate-600">
            Kembalikan data siswa dan contoh penilaian ke kondisi awal aplikasi jika ingin memulai ulang.
          </p>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-100"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Reset ke Data Awal</span>
          </button>
        </div>
      </div>

      {/* Ringkasan Kapasitas Data */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-bold text-slate-900 mb-3">Statistik Data Tersimpan</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 text-xs">
          <div>
            <div className="text-slate-500">Peserta Didik</div>
            <div className="font-mono-num mt-0.5 text-lg font-bold text-slate-900">
              {db.students.length}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Catatan Nilai</div>
            <div className="font-mono-num mt-0.5 text-lg font-bold text-slate-900">
              {db.grades.length}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Riwayat Aktivitas</div>
            <div className="font-mono-num mt-0.5 text-lg font-bold text-slate-900">
              {db.history.length}
            </div>
          </div>
        </div>
      </div>

      {/* Riwayat Perubahan Nilai */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3 mb-4">
          <History className="h-4 w-4 text-blue-600" />
          <h2 className="text-base font-bold text-slate-900">
            Riwayat Perubahan Nilai & Aktivitas
          </h2>
        </div>

        {db.history.length === 0 ? (
          <p className="text-sm text-slate-500">Belum ada riwayat aktivitas tercatat.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <th className="px-3 py-2.5">Waktu</th>
                  <th className="px-3 py-2.5">Aktivitas</th>
                  <th className="px-3 py-2.5">Detail Perubahan</th>
                  <th className="px-3 py-2.5">Semester</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.history.map((h) => (
                  <tr key={h.id}>
                    <td className="font-mono-num px-3 py-2.5 text-slate-500 whitespace-nowrap">
                      {new Date(h.timestamp).toLocaleString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-slate-800 whitespace-nowrap">
                      {h.aktivitas}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">{h.detail}</td>
                    <td className="px-3 py-2.5 text-slate-500 whitespace-nowrap">
                      {h.semester} · {h.tahunPelajaran}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
