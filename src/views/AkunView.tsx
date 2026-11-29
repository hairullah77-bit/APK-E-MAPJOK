import React, { useState } from 'react';
import { CheckCircle2, LogOut, Save, ShieldCheck, Smartphone, UserCheck } from 'lucide-react';
import { AndroidAppModal } from '../components/AndroidAppModal';
import { useAuth } from '../context/AuthContext';
import { usePjok } from '../context/PjokContext';

export const AkunView: React.FC = () => {
  const { userAccount, authBusy, authError, updateAccountProfile, logout } = useAuth();
  const { showToast, requestConfirm } = usePjok();

  const [namaLengkap, setNamaLengkap] = useState(userAccount?.namaLengkap ?? '');
  const [nip, setNip] = useState(userAccount?.nip ?? '');
  const [namaSekolah, setNamaSekolah] = useState(userAccount?.namaSekolah ?? '');
  const [kota, setKota] = useState(userAccount?.kota ?? '');
  const [androidModalOpen, setAndroidModalOpen] = useState(false);

  if (!userAccount) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await updateAccountProfile({
      namaLengkap,
      nip,
      namaSekolah,
      kota,
    });
    if (ok) {
      showToast('Profil akun terdaftar berhasil diperbarui.');
    }
  };

  const handleRequestLogout = () => {
    requestConfirm({
      title: 'Konfirmasi Logout',
      message: `Anda akan keluar dari akun ${userAccount.email}. Untuk masuk kembali ke dashboard, Anda perlu login dengan akun Google Anda.`,
      confirmLabel: 'Logout Sekarang',
      danger: true,
      onConfirm: () => {
        void logout();
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-slate-900">
                Akun Terdaftar &amp; Sesi Login
              </h1>
              <p className="mt-0.5 text-xs text-slate-500">
                Informasi akun guru PJOK yang aktif pada dashboard E-MAPJOK.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setAndroidModalOpen(true)}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 whitespace-nowrap shrink-0"
            >
              <Smartphone className="h-4 w-4" />
              <span>Aplikasi Android / APK</span>
            </button>

            <button
              type="button"
              onClick={handleRequestLogout}
              disabled={authBusy}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-4 w-4" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Status Akun */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>Status Verifikasi Akun</span>
          </div>

          <div className="space-y-3 text-xs">
            <div className="border-b border-slate-100 pb-2.5">
              <div className="text-slate-500">Status Pendaftaran</div>
              <div className="mt-1 flex items-center gap-1.5 font-semibold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Akun Terdaftar &amp; Aktif</span>
              </div>
            </div>

            <div className="border-b border-slate-100 pb-2.5">
              <div className="text-slate-500">Email Login</div>
              <div className="mt-0.5 font-medium text-slate-900 break-all">
                {userAccount.email}
              </div>
            </div>

            <div className="border-b border-slate-100 pb-2.5">
              <div className="text-slate-500">Peran</div>
              <div className="mt-0.5 font-medium text-slate-900">Guru PJOK SD</div>
            </div>

            {userAccount.createdAt && (
              <div>
                <div className="text-slate-500">Terdaftar Sejak</div>
                <div className="font-mono-num mt-0.5 text-slate-700">
                  {new Date(userAccount.createdAt).toLocaleString('id-ID', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Form Profil Akun */}
        <form
          onSubmit={(e) => void handleSave(e)}
          className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-2 space-y-4"
        >
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Profil Akun Terdaftar
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Perbarui identitas akun terdaftar Anda jika terjadi perubahan data guru atau sekolah.
            </p>
          </div>

          {authError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              {authError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="akun-nama"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Nama Lengkap Guru
              </label>
              <input
                id="akun-nama"
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={namaLengkap}
                onChange={(e) => setNamaLengkap(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="akun-nip"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                NIP / NUPTK
              </label>
              <input
                id="akun-nip"
                type="text"
                maxLength={40}
                value={nip}
                onChange={(e) => setNip(e.target.value)}
                className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="akun-sekolah"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Nama Sekolah
              </label>
              <input
                id="akun-sekolah"
                type="text"
                required
                minLength={2}
                maxLength={160}
                value={namaSekolah}
                onChange={(e) => setNamaSekolah(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="akun-kota"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Kota / Kabupaten
              </label>
              <input
                id="akun-kota"
                type="text"
                maxLength={100}
                value={kota}
                onChange={(e) => setKota(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={handleRequestLogout}
              disabled={authBusy}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5 text-rose-600" />
              <span>Keluar dari Akun (Logout)</span>
            </button>

            <button
              type="submit"
              disabled={authBusy}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{authBusy ? 'Menyimpan...' : 'Simpan Perubahan Akun'}</span>
            </button>
          </div>
        </form>
      </div>

      <AndroidAppModal open={androidModalOpen} onClose={() => setAndroidModalOpen(false)} />
    </div>
  );
};
