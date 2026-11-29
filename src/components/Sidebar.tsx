import React from 'react';
import {
  Activity,
  BarChart3,
  BookOpenCheck,
  Building2,
  DatabaseBackup,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Printer,
  Settings,
  Smartphone,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePjok } from '../context/PjokContext';
import { MenuId } from '../types/pjok';

interface SidebarProps {
  activeMenu: MenuId;
  onSelectMenu: (menu: MenuId) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenAndroidApp: () => void;
}

interface MenuGroup {
  label: string;
  items: Array<{
    id: MenuId;
    title: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}

const MENU_GROUPS: MenuGroup[] = [
  {
    label: 'Utama',
    items: [
      { id: 'dashboard', title: 'Dashboard', icon: LayoutDashboard },
      { id: 'identitas', title: 'Identitas Sekolah', icon: Building2 },
      { id: 'peserta-didik', title: 'Data Peserta Didik', icon: Users },
    ],
  },
  {
    label: 'Penilaian & Pengolahan',
    items: [
      { id: 'input-nilai', title: 'Input Nilai', icon: FileSpreadsheet },
      { id: 'rekapitulasi', title: 'Rekapitulasi Nilai', icon: BarChart3 },
    ],
  },
  {
    label: 'Laporan & Sistem',
    items: [
      { id: 'cetak-laporan', title: 'Cetak Laporan', icon: Printer },
      { id: 'pengaturan', title: 'Pengaturan', icon: Settings },
      { id: 'backup-restore', title: 'Backup dan Restore', icon: DatabaseBackup },
      { id: 'akun', title: 'Akun & Login', icon: UserCheck },
    ],
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeMenu,
  onSelectMenu,
  mobileOpen,
  onCloseMobile,
  onOpenAndroidApp,
}) => {
  const { db, requestConfirm } = usePjok();
  const { userAccount, logout } = useAuth();

  const handleLogoutClick = () => {
    onCloseMobile();
    requestConfirm({
      title: 'Konfirmasi Logout',
      message: `Keluar dari akun ${userAccount?.email ?? 'aktif'}? Anda harus login kembali dengan akun terdaftar untuk mengakses dashboard.`,
      confirmLabel: 'Logout',
      danger: true,
      onConfirm: () => {
        void logout();
      },
    });
  };

  const content = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      {/* Brand header */}
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
            <Activity className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold tracking-tight text-slate-900">
              Penilaian PJOK SD
            </div>
            <div className="truncate text-xs text-slate-500">
              Kelas 1–6 · {db.school.semesterAktif}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 lg:hidden"
          aria-label="Tutup menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Scrollable menu */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Menu Utama">
        {MENU_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="px-2.5 pb-1.5 text-[11px] font-semibold tracking-wide text-slate-400">
              {group.label}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeMenu === item.id;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectMenu(item.id);
                      onCloseMobile();
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition-colors ${
                      isActive
                        ? 'bg-emerald-50 text-emerald-800 font-semibold'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isActive ? 'text-emerald-600' : 'text-slate-400'
                        }`}
                      />
                      <span className="truncate">{item.title}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        {/* Android App & Logout Menu Actions */}
        <div className="border-t border-slate-100 pt-3 space-y-1">
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onOpenAndroidApp();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-semibold text-emerald-700 transition-colors hover:bg-emerald-50 hover:text-emerald-800"
          >
            <Smartphone className="h-4 w-4 shrink-0" />
            <span className="truncate">Aplikasi Android (HP)</span>
          </button>

          <button
            type="button"
            onClick={handleLogoutClick}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-semibold text-rose-600 transition-colors hover:bg-rose-50 hover:text-rose-700"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span className="truncate">Logout</span>
          </button>
        </div>
      </nav>

      {/* School & Account footer summary */}
      <div className="border-t border-slate-200 px-4 py-3 text-xs text-slate-500">
        <div className="flex items-center gap-2 font-medium text-slate-700 truncate">
          {db.school.logoSekolah ? (
            <img
              src={db.school.logoSekolah}
              alt="Logo Sekolah"
              className="h-5 w-5 shrink-0 rounded object-contain"
            />
          ) : (
            <BookOpenCheck className="h-3.5 w-3.5 shrink-0 text-blue-600" />
          )}
          <span className="truncate">{db.school.namaSekolah}</span>
        </div>
        <div className="mt-0.5 truncate text-[11px] text-slate-500">
          {userAccount ? userAccount.namaLengkap : db.school.namaGuruPjok}
        </div>
        {userAccount && (
          <div className="truncate text-[10px] text-slate-400">{userAccount.email}</div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:block lg:w-[260px] lg:shrink-0">
        <div className="sticky top-0 h-screen">{content}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-50 h-full w-[270px] max-w-[85vw]">
            {content}
          </aside>
        </div>
      )}
    </>
  );
};
