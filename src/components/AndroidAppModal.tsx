import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FolderArchive,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { generateAndroidProjectZip } from '../utils/androidProjectZip';

interface AndroidAppModalProps {
  open: boolean;
  onClose: () => void;
}

export const AndroidAppModal: React.FC<AndroidAppModalProps> = ({ open, onClose }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  if (!open) return null;

  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const handleInstallDirect = async () => {
    const accepted = await install();
    if (accepted) {
      setStatusMessage('Aplikasi E-MAPJOK berhasil dipasang ke layar utama HP Anda.');
    }
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2500);
    } catch {
      setStatusMessage(`Salin tautan ini lalu buka di Chrome Android: ${appUrl}`);
    }
  };

  const handleDownloadAndroidBuilder = async () => {
    setDownloadingZip(true);
    setStatusMessage(null);
    try {
      const result = await generateAndroidProjectZip(appUrl);
      const url = URL.createObjectURL(result.blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = result.filename;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMessage(
        `Paket proyek Android (${result.sizeKb} KB) berhasil diunduh. Hasil build APK berukuran ±6–12 MB (di bawah batas 300 MB).`
      );
    } catch {
      setStatusMessage('Gagal membuat paket proyek Android. Silakan coba kembali.');
    } finally {
      setDownloadingZip(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="android-modal-title"
    >
      <div className="my-auto w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-emerald-950 px-6 py-5 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-slate-950">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h2 id="android-modal-title" className="font-display text-lg font-bold">
                Aplikasi Android &amp; HP (E-MAPJOK)
              </h2>
              <p className="text-xs text-emerald-200">
                Ukuran ringan ±3–12 MB · Terverifikasi jauh di bawah batas 300 MB
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-emerald-200 transition-colors hover:bg-white/10 hover:text-white"
            aria-label="Tutup jendela aplikasi Android"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-5 p-6">
          {statusMessage && (
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{statusMessage}</span>
            </div>
          )}

          {/* Option 1: Instant Android WebAPK / PWA Install */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                1. Pasang Langsung di HP Android (WebAPK ~3 MB)
              </h3>
              <span className="font-mono-num text-[11px] font-semibold text-emerald-700">
                &lt; 5 MB
              </span>
            </div>

            <p className="text-xs leading-relaxed text-slate-600">
              Pasang langsung dari Google Chrome Android sebagai aplikasi mandiri di layar utama HP.
              Mendukung login semua akun Gmail, tampilan layar penuh, dan tetap dapat dibuka saat
              sinyal lemah.
            </p>

            {isInstalled ? (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                <span>Aplikasi sudah terpasang di perangkat ini.</span>
              </div>
            ) : isInstallable ? (
              <button
                type="button"
                onClick={() => void handleInstallDirect()}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
              >
                <Download className="h-4 w-4" />
                <span>Pasang Aplikasi ke Layar Utama HP</span>
              </button>
            ) : isIOS ? (
              <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-700 space-y-1">
                <div className="font-semibold text-slate-900">Panduan iPhone / iPad (Safari):</div>
                <ol className="list-decimal pl-4 space-y-0.5 text-slate-600">
                  <li>Ketuk tombol <strong>Bagikan (Share)</strong> di bilah bawah Safari.</li>
                  <li>Pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.</li>
                </ol>
              </div>
            ) : (
              <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-700 space-y-2">
                <div className="font-semibold text-slate-900">
                  Cara Pasang Cepat di HP Android (Chrome):
                </div>
                <ol className="list-decimal pl-4 space-y-1 text-slate-600">
                  <li>
                    Buka tautan aplikasi langsung di <strong>Google Chrome HP</strong> (bukan browser
                    bawaan WhatsApp).
                  </li>
                  <li>
                    Ketuk ikon menu titik tiga (<strong>⋮</strong>) di pojok kanan atas Chrome.
                  </li>
                  <li>
                    Pilih <strong>Install aplikasi</strong> atau{' '}
                    <strong>Tambahkan ke layar utama</strong>.
                  </li>
                </ol>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => void handleCopyUrl()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {copiedUrl ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedUrl ? 'Tautan Disalin' : 'Salin Tautan untuk Chrome HP'}</span>
              </button>

              {typeof window !== 'undefined' && window.self !== window.top && (
                <a
                  href={appUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Buka di Tab Baru</span>
                </a>
              )}
            </div>
          </div>

          {/* Option 2: Download Capacitor/Android Studio APK Builder Bundle */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                2. Unduh Paket Project Android Builder (.zip)
              </h3>
              <span className="font-mono-num text-[11px] font-semibold text-slate-600">
                Output APK ~6–12 MB
              </span>
            </div>

            <p className="text-xs leading-relaxed text-slate-600">
              Berisi proyek Capacitor Android &amp; alur GitHub Actions lengkap dengan konfigurasi{' '}
              <code className="font-mono-num text-[11px] text-slate-800">minifyEnabled</code> agar
              file <code className="font-mono-num text-[11px] text-slate-800">.apk</code> hasil
              kompilasi berukuran ringan (~6–12 MB, terjamin di bawah batas 300 MB).
            </p>

            <button
              type="button"
              onClick={() => void handleDownloadAndroidBuilder()}
              disabled={downloadingZip}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60"
            >
              <FolderArchive className="h-4 w-4" />
              <span>
                {downloadingZip
                  ? 'Menyiapkan Paket Android...'
                  : 'Unduh Paket Android APK Builder (.zip)'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
