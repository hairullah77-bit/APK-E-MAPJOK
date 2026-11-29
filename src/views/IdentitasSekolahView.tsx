import React, { useRef, useState } from 'react';
import {
  Building2,
  ImagePlus,
  Save,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import { usePjok } from '../context/PjokContext';
import { SchoolIdentity } from '../types/pjok';

type LogoField = 'logoKemendikbud' | 'logoSekolah';

const MAX_LOGO_DIMENSION = 320;
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;

function resizeImageToPngDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        reject(new Error('File gambar kosong.'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('File tidak dapat dimuat sebagai gambar.'));
      img.onload = () => {
        const srcW = img.naturalWidth || img.width || MAX_LOGO_DIMENSION;
        const srcH = img.naturalHeight || img.height || MAX_LOGO_DIMENSION;
        const scale = Math.min(1, MAX_LOGO_DIMENSION / Math.max(srcW, srcH));
        const targetW = Math.max(1, Math.round(srcW * scale));
        const targetH = Math.max(1, Math.round(srcH * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.clearRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);
        resolve(canvas.toDataURL('image/png'));
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

export const IdentitasSekolahView: React.FC = () => {
  const { db, updateSchool, showToast } = usePjok();
  const [form, setForm] = useState<SchoolIdentity>(db.school);
  const [draggingField, setDraggingField] = useState<LogoField | null>(null);

  const kemendikbudInputRef = useRef<HTMLInputElement | null>(null);
  const sekolahInputRef = useRef<HTMLInputElement | null>(null);

  const handleChange = <K extends keyof SchoolIdentity>(
    field: K,
    value: SchoolIdentity[K]
  ) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleLogoFile = async (field: LogoField, file?: File | null) => {
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('Format file harus berupa gambar (PNG, JPG, WEBP, atau SVG).', 'error');
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      showToast('Ukuran file logo maksimal 5 MB.', 'error');
      return;
    }

    try {
      const pngDataUrl = await resizeImageToPngDataUrl(file);
      setForm((prev) => ({ ...prev, [field]: pngDataUrl }));
      showToast(
        field === 'logoKemendikbud'
          ? 'Logo Kemendikbud berhasil dimuat. Klik "Simpan Identitas Sekolah" untuk menyimpan.'
          : 'Logo Sekolah berhasil dimuat. Klik "Simpan Identitas Sekolah" untuk menyimpan.',
        'info'
      );
    } catch {
      showToast('Gagal memproses file logo. Coba gunakan format PNG atau JPG.', 'error');
    }
  };

  const handleRemoveLogo = (field: LogoField) => {
    setForm((prev) => ({ ...prev, [field]: undefined }));
    if (field === 'logoKemendikbud' && kemendikbudInputRef.current) {
      kemendikbudInputRef.current.value = '';
    }
    if (field === 'logoSekolah' && sekolahInputRef.current) {
      sekolahInputRef.current.value = '';
    }
    showToast(
      field === 'logoKemendikbud'
        ? 'Logo Kemendikbud dihapus dari formulir. Klik "Simpan Identitas Sekolah" untuk menerapkan.'
        : 'Logo Sekolah dihapus dari formulir. Klik "Simpan Identitas Sekolah" untuk menerapkan.',
      'info'
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateSchool(form);
  };

  const renderLogoUploader = (
    field: LogoField,
    title: string,
    subtitle: string,
    inputRef: React.RefObject<HTMLInputElement | null>,
    accentClass: string
  ) => {
    const logoUrl = form[field];
    const isDragging = draggingField === field;

    return (
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDraggingField(field);
        }}
        onDragLeave={() => setDraggingField(null)}
        onDrop={(e) => {
          e.preventDefault();
          setDraggingField(null);
          const droppedFile = e.dataTransfer.files?.[0];
          void handleLogoFile(field, droppedFile);
        }}
        className={`rounded-xl border p-4 transition-colors ${
          isDragging
            ? 'border-emerald-500 bg-emerald-50/50'
            : 'border-slate-200 bg-slate-50/50'
        }`}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white p-2">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={title}
                className="max-h-full max-w-full object-contain"
              />
            ) : (
              <div className="flex flex-col items-center gap-1 text-center text-slate-400">
                <ImagePlus className="h-6 w-6" />
                <span className="text-[10px] font-medium">Belum ada logo</span>
              </div>
            )}
          </div>

          <div className="flex-1 min-w-0 space-y-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">{title}</h3>
              <p className="text-xs text-slate-500">{subtitle}</p>
            </div>

            <input
              ref={inputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              onChange={(e) => {
                const selected = e.target.files?.[0];
                void handleLogoFile(field, selected);
              }}
              className="hidden"
            />

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition-colors ${accentClass}`}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{logoUrl ? 'Ganti Logo' : 'Unggah Logo'}</span>
              </button>

              {logoUrl && (
                <button
                  type="button"
                  onClick={() => handleRemoveLogo(field)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Hapus</span>
                </button>
              )}
            </div>
            <p className="text-[11px] text-slate-400">
              Format PNG (latar transparan disarankan), JPG, WEBP, atau SVG · Maks. 5 MB
            </p>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Identitas Sekolah & Guru PJOK</h1>
          <p className="text-sm text-slate-500">
            Data ini digunakan pada kop surat laporan cetak (A4/F4), ekspor PDF/Excel, dan blok tanda tangan.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Upload Logo Kemendikbud & Logo Sekolah */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <ImagePlus className="h-5 w-5 text-emerald-600" />
              <div>
                <h2 className="text-base font-bold text-slate-900">Logo Kop Surat Laporan</h2>
                <p className="text-xs text-slate-500">
                  Unggah Logo Kemendikbud dan Logo Sekolah secara terpisah untuk ditampilkan di kop surat cetak & PDF.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {renderLogoUploader(
              'logoKemendikbud',
              'Logo Kemendikbud (Kiri Kop Surat)',
              'Ditampilkan di sisi kiri kop surat laporan resmi sekolah.',
              kemendikbudInputRef,
              'bg-blue-600 hover:bg-blue-700'
            )}

            {renderLogoUploader(
              'logoSekolah',
              'Logo Sekolah (Kanan Kop Surat)',
              'Ditampilkan di sisi kanan kop surat dan identitas sekolah.',
              sekolahInputRef,
              'bg-emerald-600 hover:bg-emerald-700'
            )}
          </div>

          {/* Pratinjau Kop Surat Langsung */}
          <div className="rounded-lg border border-dashed border-slate-300 bg-white p-4">
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Pratinjau Kop Surat Laporan
            </div>
            <div className="flex items-center justify-between gap-4 border-b-4 border-double border-slate-900 pb-3">
              <div className="flex h-14 w-14 sm:h-16 sm:w-16 shrink-0 items-center justify-center">
                {form.logoKemendikbud ? (
                  <img
                    src={form.logoKemendikbud}
                    alt="Logo Kemendikbud"
                    className="max-h-full max-w-full object-contain"
                  />
                ) : null}
              </div>

              <div className="flex-1 text-center min-w-0">
                <div className="truncate text-sm sm:text-base font-bold uppercase tracking-wide text-slate-900">
                  {form.namaSekolah || 'Nama Sekolah'}
                </div>
                <div className="truncate text-xs text-slate-700">
                  {form.alamatSekolah}, {form.kecamatan}, {form.kabupaten}
                </div>
                <div className="font-mono-num text-xs text-slate-600">
                  NPSN: {form.npsn || '-'}
                </div>
              </div>

              <div className="flex h-14 w-14 sm:h-16 sm:w-16 shrink-0 items-center justify-center">
                {form.logoSekolah ? (
                  <img
                    src={form.logoSekolah}
                    alt="Logo Sekolah"
                    className="max-h-full max-w-full object-contain"
                  />
                ) : null}
              </div>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Profil Satuan Pendidikan */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <Building2 className="h-5 w-5 text-emerald-600" />
              <h2 className="text-base font-bold text-slate-900">Data Satuan Pendidikan</h2>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Nama Sekolah
                </label>
                <input
                  type="text"
                  required
                  value={form.namaSekolah}
                  onChange={(e) => handleChange('namaSekolah', e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  NPSN
                </label>
                <input
                  type="text"
                  required
                  value={form.npsn}
                  onChange={(e) => handleChange('npsn', e.target.value)}
                  className="font-mono-num w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Tahun Pelajaran
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: 2025/2026"
                  value={form.tahunPelajaran}
                  onChange={(e) => handleChange('tahunPelajaran', e.target.value)}
                  className="font-mono-num w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Alamat Sekolah
                </label>
                <input
                  type="text"
                  required
                  value={form.alamatSekolah}
                  onChange={(e) => handleChange('alamatSekolah', e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Kecamatan
                </label>
                <input
                  type="text"
                  required
                  value={form.kecamatan}
                  onChange={(e) => handleChange('kecamatan', e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Kabupaten / Kota
                </label>
                <input
                  type="text"
                  required
                  value={form.kabupaten}
                  onChange={(e) => handleChange('kabupaten', e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Semester Aktif
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {(['Ganjil', 'Genap'] as const).map((sem) => (
                    <button
                      key={sem}
                      type="button"
                      onClick={() => handleChange('semesterAktif', sem)}
                      className={`rounded-lg border px-4 py-2 text-sm font-semibold transition-colors ${
                        form.semesterAktif === sem
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      Semester {sem}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Kepala Sekolah & Guru PJOK */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <UserCheck className="h-5 w-5 text-blue-600" />
              <h2 className="text-base font-bold text-slate-900">Pimpinan & Guru Mata Pelajaran</h2>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Nama Kepala Sekolah
                </label>
                <input
                  type="text"
                  required
                  value={form.namaKepalaSekolah}
                  onChange={(e) => handleChange('namaKepalaSekolah', e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  NIP Kepala Sekolah
                </label>
                <input
                  type="text"
                  value={form.nipKepalaSekolah}
                  onChange={(e) => handleChange('nipKepalaSekolah', e.target.value)}
                  className="font-mono-num w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Nama Guru PJOK
                </label>
                <input
                  type="text"
                  required
                  value={form.namaGuruPjok}
                  onChange={(e) => handleChange('namaGuruPjok', e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  NIP Guru PJOK
                </label>
                <input
                  type="text"
                  value={form.nipGuru}
                  onChange={(e) => handleChange('nipGuru', e.target.value)}
                  className="font-mono-num w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Kota Tanda Tangan Laporan
                </label>
                <input
                  type="text"
                  value={form.kotaTandaTangan}
                  onChange={(e) => handleChange('kotaTandaTangan', e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Tanggal Tanda Tangan
                </label>
                <input
                  type="text"
                  value={form.tanggalLaporan}
                  onChange={(e) => handleChange('tanggalLaporan', e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
          >
            <Save className="h-4 w-4" />
            <span>Simpan Identitas Sekolah</span>
          </button>
        </div>
      </form>
    </div>
  );
};
