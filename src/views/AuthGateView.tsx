import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  LogIn,
  LogOut,
  ShieldCheck,
  Smartphone,
  UserPlus,
} from 'lucide-react';
import { AndroidAppModal } from '../components/AndroidAppModal';
import { useAuth } from '../context/AuthContext';

export const AuthGateView: React.FC = () => {
  const {
    unregisteredUser,
    authBusy,
    authError,
    clearAuthError,
    loginWithGoogle,
    registerAccount,
    logout,
  } = useAuth();

  const [mode, setMode] = useState<'login' | 'register'>(() =>
    unregisteredUser ? 'register' : 'login'
  );
  const [namaLengkap, setNamaLengkap] = useState('');
  const [nip, setNip] = useState('');
  const [namaSekolah, setNamaSekolah] = useState('');
  const [kota, setKota] = useState('');
  const [androidModalOpen, setAndroidModalOpen] = useState(false);
  const lastUnregisteredUidRef = useRef<string | null>(null);

  useEffect(() => {
    const currentUid = unregisteredUser?.uid ?? null;
    if (currentUid && currentUid !== lastUnregisteredUidRef.current) {
      lastUnregisteredUidRef.current = currentUid;
      setMode('register');
      if (unregisteredUser?.displayName) {
        setNamaLengkap((prev) => prev || unregisteredUser.displayName || '');
      }
    } else if (!currentUid) {
      lastUnregisteredUidRef.current = null;
    }
  }, [unregisteredUser]);

  const handleSwitchMode = (nextMode: 'login' | 'register') => {
    clearAuthError();
    setMode(nextMode);
  };

  const handleLogin = async () => {
    await loginWithGoogle();
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await registerAccount({
      namaLengkap,
      nip,
      namaSekolah,
      kota,
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center p-4 sm:p-6 lg:p-10">
      <div className="mx-auto grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:grid-cols-12">
        {/* Left: E-MAPJOK Brand & Security Overview */}
        <div className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-900 p-7 text-white sm:p-9 lg:col-span-6">
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -bottom-20 h-72 w-72 text-emerald-400/10"
            viewBox="0 0 240 240"
            fill="none"
          >
            <circle cx="120" cy="120" r="110" stroke="currentColor" strokeWidth="1.5" />
            <circle cx="120" cy="120" r="84" stroke="currentColor" strokeWidth="1.5" />
            <circle cx="120" cy="120" r="58" stroke="currentColor" strokeWidth="1.5" />
          </svg>

          <div className="relative z-10 space-y-6">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500 text-slate-950 shadow-sm">
                <Activity className="h-6 w-6" />
              </div>
              <div>
                <div className="font-display text-xl font-bold tracking-tight text-white">
                  E-MAPJOK
                </div>
                <div className="text-xs font-medium text-emerald-200">
                  Elektronik Manajemen Asesmen PJOK
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <h1 className="font-display text-2xl font-bold leading-tight text-white sm:text-3xl text-balance">
                Portal Akses Guru PJOK Sekolah Dasar
              </h1>
              <p className="text-xs leading-relaxed text-emerald-100/80">
                Mendukung login dengan semua akun Google (Gmail maupun Belajar.id). Setiap guru
                memiliki ruang kerja dan data penilaian tersendiri yang tersimpan aman di cloud.
              </p>
            </div>
          </div>

          <div className="relative z-10 mt-8 flex items-center gap-3 border-t border-white/15 pt-5">
            <img
              src="/assets/aistudio/unnamed_3acc9532.jpg"
              alt="Hairullah, S.Pd.M.Pd."
              className="h-12 w-10 shrink-0 rounded-lg border border-white/25 object-cover object-top"
            />
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-amber-300">Pembuat Aplikasi</div>
              <div className="truncate text-sm font-bold text-white">Hairullah, S.Pd.M.Pd.</div>
              <div className="truncate text-[11px] text-emerald-100/75">
                Sistem Manajemen Asesmen PJOK SD Kelas 1–6
              </div>
            </div>
          </div>
        </div>

        {/* Right: Login & Registration Panel */}
        <div className="flex flex-col justify-center p-7 sm:p-9 lg:col-span-6">
          {/* Segmented Mode Switch */}
          <div
            className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1"
            role="tablist"
            aria-label="Mode Akses Akun"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => handleSwitchMode('login')}
              className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Masuk Google</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => handleSwitchMode('register')}
              className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Isi Profil &amp; Daftar</span>
            </button>
          </div>

          {authError && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>{authError}</span>
            </div>
          )}

          {mode === 'login' ? (
            <div className="mt-6 space-y-5">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900">
                  Masuk ke Dashboard E-MAPJOK
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Pilih akun Gmail atau Belajar.id Anda. Jika baru pertama kali masuk, akun guru dan
                  ruang kerja Anda akan dibuat otomatis.
                </p>
              </div>

              <button
                type="button"
                onClick={() => void handleLogin()}
                disabled={authBusy}
                className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>
                  {authBusy ? 'Memverifikasi Akun...' : 'Masuk dengan Akun Google (Gmail)'}
                </span>
              </button>

              <div className="border-t border-slate-100 pt-4 text-center text-xs text-slate-500">
                Ingin melengkapi nama sekolah &amp; NIP sebelum masuk?{' '}
                <button
                  type="button"
                  onClick={() => handleSwitchMode('register')}
                  className="font-semibold text-emerald-700 hover:underline"
                >
                  Isi Profil Terlebih Dahulu
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={(e) => void handleRegisterSubmit(e)} className="mt-6 space-y-4">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900">
                  Pendaftaran Akun Guru PJOK
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Lengkapi identitas berikut lalu verifikasi akun Google Anda untuk mengaktifkan
                  akses dashboard.
                </p>
              </div>

              {unregisteredUser && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs">
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-emerald-800">
                      Akun Google Terverifikasi
                    </div>
                    <div className="truncate font-medium text-emerald-950">
                      {unregisteredUser.email}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void logout()}
                    disabled={authBusy}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    <LogOut className="h-3 w-3" />
                    <span>Ganti Akun</span>
                  </button>
                </div>
              )}

              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="reg-nama"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Nama Lengkap Guru PJOK <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="reg-nama"
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    value={namaLengkap}
                    onChange={(e) => setNamaLengkap(e.target.value)}
                    placeholder="Contoh: Ahmad Fauzi, S.Pd."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="reg-nip"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    NIP / NUPTK
                  </label>
                  <input
                    id="reg-nip"
                    type="text"
                    maxLength={40}
                    value={nip}
                    onChange={(e) => setNip(e.target.value)}
                    placeholder="Opsional, contoh: 199108172019031008"
                    className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="reg-sekolah"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Nama Sekolah <span className="text-rose-600">*</span>
                    </label>
                    <input
                      id="reg-sekolah"
                      type="text"
                      required
                      minLength={2}
                      maxLength={160}
                      value={namaSekolah}
                      onChange={(e) => setNamaSekolah(e.target.value)}
                      placeholder="Contoh: SD Negeri 01 Nusantara"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="reg-kota"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Kota / Kabupaten
                    </label>
                    <input
                      id="reg-kota"
                      type="text"
                      maxLength={100}
                      value={kota}
                      onChange={(e) => setKota(e.target.value)}
                      placeholder="Contoh: Harapan Jaya"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={authBusy}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <UserPlus className="h-4 w-4" />
                <span>
                  {authBusy
                    ? 'Menyimpan Pendaftaran...'
                    : unregisteredUser
                    ? 'Simpan & Masuk ke Dashboard'
                    : 'Daftar & Verifikasi Akun Google'}
                </span>
              </button>

              <div className="border-t border-slate-100 pt-3 text-center text-xs text-slate-500">
                Ingin langsung masuk tanpa mengisi formulir?{' '}
                <button
                  type="button"
                  onClick={() => handleSwitchMode('login')}
                  className="font-semibold text-emerald-700 hover:underline"
                >
                  Masuk Langsung dengan Google
                </button>
              </div>
            </form>
          )}

          {/* Android / Mobile App Install & APK Builder Entry */}
          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    Gunakan di HP Android (Ukuran &lt; 300 MB)
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Pasang WebAPK (±3 MB) atau unduh paket APK Builder.
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAndroidModalOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-50 whitespace-nowrap shrink-0"
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span>Download / Pasang Android</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <AndroidAppModal open={androidModalOpen} onClose={() => setAndroidModalOpen(false)} />
    </div>
  );
};
