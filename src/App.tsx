import React, { useState } from 'react';
import { Loader2, LogOut, Menu, Printer, Smartphone } from 'lucide-react';
import { AndroidAppModal } from './components/AndroidAppModal';
import { ConfirmModal } from './components/ConfirmModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/OfflineIndicator';
import { Sidebar } from './components/Sidebar';
import { ToastContainer } from './components/ToastContainer';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PjokProvider, usePjok } from './context/PjokContext';
import { KelasNumber, MenuId } from './types/pjok';
import { AkunView } from './views/AkunView';
import { AuthGateView } from './views/AuthGateView';
import { BackupRestoreView } from './views/BackupRestoreView';
import { CetakLaporanView } from './views/CetakLaporanView';
import { DashboardView } from './views/DashboardView';
import { IdentitasSekolahView } from './views/IdentitasSekolahView';
import { InputNilaiView } from './views/InputNilaiView';
import { PengaturanView } from './views/PengaturanView';
import { PesertaDidikView } from './views/PesertaDidikView';
import { RekapitulasiView } from './views/RekapitulasiView';

const MENU_TITLES: Record<MenuId, string> = {
  dashboard: 'Dashboard',
  identitas: 'Identitas Sekolah',
  'peserta-didik': 'Data Peserta Didik',
  'input-nilai': 'Input Nilai PJOK',
  rekapitulasi: 'Rekapitulasi Nilai',
  'cetak-laporan': 'Cetak Laporan',
  pengaturan: 'Pengaturan',
  'backup-restore': 'Backup dan Restore',
  akun: 'Akun & Login',
};

const MainShell: React.FC = () => {
  const { db, setActiveSemester, requestConfirm } = usePjok();
  const { userAccount, logout } = useAuth();
  const [activeMenu, setActiveMenu] = useState<MenuId>('dashboard');
  const [selectedStudentKelas, setSelectedStudentKelas] = useState<KelasNumber | undefined>(
    undefined
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [androidModalOpen, setAndroidModalOpen] = useState(false);

  const handleNavigate = (menu: MenuId, kelas?: KelasNumber) => {
    if (menu === 'peserta-didik' && kelas) {
      setSelectedStudentKelas(kelas);
    } else if (menu === 'peserta-didik') {
      setSelectedStudentKelas(undefined);
    }
    setActiveMenu(menu);
  };

  const handleHeaderLogout = () => {
    requestConfirm({
      title: 'Konfirmasi Logout',
      message: `Keluar dari akun ${userAccount?.email ?? 'aktif'}? Anda harus login kembali untuk mengakses dashboard.`,
      confirmLabel: 'Logout',
      danger: true,
      onConfirm: () => {
        void logout();
      },
    });
  };

  const renderContent = () => {
    switch (activeMenu) {
      case 'dashboard':
        return <DashboardView onNavigate={handleNavigate} />;
      case 'identitas':
        return <IdentitasSekolahView />;
      case 'peserta-didik':
        return <PesertaDidikView initialKelas={selectedStudentKelas} />;
      case 'input-nilai':
        return <InputNilaiView />;
      case 'rekapitulasi':
        return <RekapitulasiView />;
      case 'cetak-laporan':
        return <CetakLaporanView />;
      case 'pengaturan':
        return <PengaturanView />;
      case 'backup-restore':
        return <BackupRestoreView />;
      case 'akun':
        return <AkunView />;
      default:
        return <DashboardView onNavigate={handleNavigate} />;
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <Sidebar
        activeMenu={activeMenu}
        onSelectMenu={setActiveMenu}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onOpenAndroidApp={() => setAndroidModalOpen(true)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-2 sm:gap-4 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="Buka menu navigasi"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400">E-MAPJOK</span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <span className="truncate font-semibold text-slate-900">
                {MENU_TITLES[activeMenu]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="hidden md:flex items-center gap-2 text-xs text-slate-500">
              <span className="font-mono-num">{db.school.tahunPelajaran}</span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() =>
                  setActiveSemester(
                    db.school.semesterAktif === 'Ganjil' ? 'Genap' : 'Ganjil'
                  )
                }
                title="Klik untuk berganti semester Ganjil / Genap"
                className="font-semibold text-emerald-700 hover:underline whitespace-nowrap"
              >
                Semester {db.school.semesterAktif}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setAndroidModalOpen(true)}
              title="Pasang Aplikasi Android / Unduh APK Builder (< 300 MB)"
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 whitespace-nowrap shrink-0"
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">APK Android</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveMenu('cetak-laporan')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 sm:px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
            >
              <Printer className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Cetak Laporan</span>
            </button>

            <button
              type="button"
              onClick={handleHeaderLogout}
              title="Logout dari akun aktif"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">{renderContent()}</div>
        </main>
      </div>

      <AndroidAppModal open={androidModalOpen} onClose={() => setAndroidModalOpen(false)} />
      <ConfirmModal />
      <ToastContainer />
    </div>
  );
};

const AppGate: React.FC = () => {
  const { userAccount, authLoading } = useAuth();

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
          <p className="text-sm font-medium text-slate-600">
            Memeriksa status akun terdaftar...
          </p>
        </div>
      </div>
    );
  }

  if (!userAccount) {
    return <AuthGateView />;
  }

  return (
    <PjokProvider>
      <MainShell />
    </PjokProvider>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppGate />
        <OfflineIndicator />
      </AuthProvider>
    </ErrorBoundary>
  );
}
