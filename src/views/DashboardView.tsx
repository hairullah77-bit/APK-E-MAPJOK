import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  GraduationCap,
  History,
  Printer,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import { ClassAverageChart, ClassChartDatum } from '../components/ClassAverageChart';
import { DigitalClockCard } from '../components/DigitalClockCard';
import { usePjok } from '../context/PjokContext';
import { KelasNumber, MenuId } from '../types/pjok';
import {
  computeRecapForStudents,
  getKktpForKelas,
  getPredikatKode,
} from '../utils/calculations';

interface DashboardViewProps {
  onNavigate: (menu: MenuId, kelas?: KelasNumber) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ onNavigate }) => {
  const { db, setActiveSemester } = usePjok();
  const { school, settings, students, grades, history } = db;
  const activeSemester = school.semesterAktif;
  const activeTa = school.tahunPelajaran;

  const [chartMode, setChartMode] = useState<'rataRata' | 'ketuntasan'>('rataRata');

  const dashboardMetrics = useMemo(() => {
    const semesterGrades = grades.filter(
      (g) => g.semester === activeSemester && g.tahunPelajaran === activeTa
    );

    const perKelas: ClassChartDatum[] = ([1, 2, 3, 4, 5, 6] as KelasNumber[]).map((kelas) => {
      const kStudents = students.filter((s) => s.kelas === kelas);
      const kGrades = semesterGrades.filter((g) => g.kelas === kelas);
      const kktp = getKktpForKelas(settings, kelas);
      const { stats } = computeRecapForStudents(
        kStudents,
        kGrades,
        kktp,
        settings.predikatRules
      );

      return {
        kelas,
        label: `Kelas ${kelas}`,
        rataRata: stats.rataRataKelas,
        jumlahSiswa: stats.totalSiswa,
        ketuntasan: stats.persentaseKetuntasan,
      };
    });

    let totalDinilai = 0;
    let totalTuntas = 0;
    let totalBelumTuntas = 0;
    let sumNilai = 0;
    const predikatCounts: Record<'A' | 'B' | 'C' | 'D', number> = {
      A: 0,
      B: 0,
      C: 0,
      D: 0,
    };

    ([1, 2, 3, 4, 5, 6] as KelasNumber[]).forEach((kelas) => {
      const kStudents = students.filter((s) => s.kelas === kelas);
      const kGrades = semesterGrades.filter((g) => g.kelas === kelas);
      const kktp = getKktpForKelas(settings, kelas);
      const { rows, stats } = computeRecapForStudents(
        kStudents,
        kGrades,
        kktp,
        settings.predikatRules
      );
      totalDinilai += stats.sudahDinilai;
      totalTuntas += stats.jumlahTuntas;
      totalBelumTuntas += stats.jumlahBelumTuntas;
      rows.forEach((r) => {
        if (r.nilaiAkhir !== null) {
          sumNilai += r.nilaiAkhir;
          const kode = getPredikatKode(r.nilaiAkhir, settings.predikatRules);
          if (kode === 'A' || kode === 'B' || kode === 'C' || kode === 'D') {
            predikatCounts[kode] += 1;
          }
        }
      });
    });

    const jumlahL = students.filter((s) => s.jenisKelamin === 'L').length;
    const jumlahP = students.filter((s) => s.jenisKelamin === 'P').length;
    const persentaseKetuntasan =
      totalDinilai > 0 ? Math.round((totalTuntas / totalDinilai) * 1000) / 10 : 0;
    const rataRataSekolah =
      totalDinilai > 0 ? Math.round((sumNilai / totalDinilai) * 10) / 10 : 0;

    const kelasTerbaik = [...perKelas]
      .filter((k) => k.rataRata > 0)
      .sort((a, b) => b.rataRata - a.rataRata)[0];

    return {
      perKelas,
      totalSiswa: students.length,
      jumlahL,
      jumlahP,
      totalDinilai,
      totalTuntas,
      totalBelumTuntas,
      persentaseKetuntasan,
      rataRataSekolah,
      kelasTerbaik,
      predikatCounts,
      totalEntriNilaiSemester: semesterGrades.length,
    };
  }, [grades, students, settings, activeSemester, activeTa]);

  const semesterHistory = useMemo(
    () =>
      history
        .filter(
          (h) =>
            h.semester === activeSemester ||
            h.aktivitas.includes('Inisialisasi') ||
            h.aktivitas.includes('Identitas')
        )
        .slice(0, 6),
    [history, activeSemester]
  );

  // SVG circular gauge geometry for Ketuntasan
  const ringRadius = 24;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (dashboardMetrics.persentaseKetuntasan / 100) * ringCircumference;

  const malePct =
    dashboardMetrics.totalSiswa > 0
      ? Math.round((dashboardMetrics.jumlahL / dashboardMetrics.totalSiswa) * 100)
      : 50;

  return (
    <div className="space-y-6">
      {/* Hero Masthead: Deep Athletic Emerald & Slate Canvas + Creator Portrait on Top Right */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-900 p-6 sm:p-7 text-white shadow-sm">
        {/* Subtle Athletic Track Linework Motif (Clean Vector Geometry) */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -bottom-24 h-80 w-80 text-emerald-400/10"
          viewBox="0 0 240 240"
          fill="none"
        >
          <circle cx="120" cy="120" r="110" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="120" cy="120" r="88" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="120" cy="120" r="66" stroke="currentColor" strokeWidth="1.5" />
          <path d="M10 120H230" stroke="currentColor" strokeWidth="1" strokeDasharray="4 4" />
        </svg>

        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          {/* Left: School Identity, Headline & Primary Controls */}
          <div className="min-w-0 flex-1 space-y-4">
            <div className="flex items-start gap-3.5">
              {school.logoSekolah && (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/95 p-1.5 shadow-sm">
                  <img
                    src={school.logoSekolah}
                    alt="Logo Sekolah"
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
              )}
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-emerald-200">
                  <span className="font-semibold text-white">{school.namaSekolah}</span>
                  <span aria-hidden="true" className="text-emerald-400/60">·</span>
                  <span className="font-mono-num text-emerald-100/90">NPSN {school.npsn}</span>
                  <span aria-hidden="true" className="text-emerald-400/60">·</span>
                  <span className="text-amber-300 font-semibold">
                    Tahun Pelajaran {school.tahunPelajaran}
                  </span>
                </div>
                <div>
                  <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl text-balance">
                    E-MAPJOK
                  </h1>
                  <p className="mt-0.5 text-sm font-medium text-emerald-100 sm:text-base">
                    Elektronik Manajemen Asesmen PJOK
                  </p>
                </div>
                <p className="text-sm text-emerald-100/85">
                  Guru PJOK: <span className="font-semibold text-white">{school.namaGuruPjok}</span>
                  <span className="mx-2 text-emerald-400/50">·</span>
                  <span className="font-mono-num text-emerald-100/80">
                    NIP {school.nipGuru || '-'}
                  </span>
                  <span className="mx-2 text-emerald-400/50">·</span>
                  <span>
                    KKTP Default:{' '}
                    <strong className="font-mono-num text-amber-300">
                      {settings.kktpDefault}
                    </strong>
                  </span>
                </p>
              </div>
            </div>

            {/* Interactive Action Bar */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <div
                className="inline-flex items-center rounded-lg border border-white/15 bg-black/25 p-1 backdrop-blur-xs"
                role="group"
                aria-label="Pilih Semester Aktif"
              >
                {(['Ganjil', 'Genap'] as const).map((sem) => (
                  <button
                    key={sem}
                    type="button"
                    onClick={() => setActiveSemester(sem)}
                    className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      activeSemester === sem
                        ? 'bg-emerald-500 text-slate-950 shadow-sm'
                        : 'text-emerald-100 hover:text-white'
                    }`}
                  >
                    Semester {sem}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => onNavigate('input-nilai')}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap shrink-0 shadow-sm"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>Input Nilai PJOK</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('cetak-laporan')}
                className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/20 whitespace-nowrap shrink-0"
              >
                <Printer className="h-4 w-4" />
                <span>Cetak Laporan</span>
              </button>
            </div>
          </div>

          {/* Right Top: Creator Spotlight Card */}
          <div className="flex items-center gap-3.5 self-start rounded-xl border border-white/15 bg-white/10 p-3 backdrop-blur-sm shrink-0 lg:self-start">
            <img
              src="/assets/aistudio/unnamed_3acc9532.jpg"
              alt="Hairullah, S.Pd.M.Pd."
              className="h-20 w-16 shrink-0 rounded-lg border border-white/25 object-cover object-top bg-slate-800 shadow-md"
            />
            <div className="min-w-0 pr-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                Pembuat Aplikasi
              </div>
              <div className="font-display mt-0.5 text-base font-bold text-white whitespace-nowrap">
                Hairullah, S.Pd.M.Pd.
              </div>
              <div className="mt-0.5 text-xs text-emerald-100/80">
                Pengembang Sistem Penilaian PJOK SD
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4 Kartu Metrik Utama dengan Visualisasi Langsung */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Card 1: Seluruh Peserta Didik + Komposisi L/P */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>Seluruh Peserta Didik</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                <Users className="h-4 w-4" />
              </span>
            </div>
            <div className="font-mono-num mt-2 text-3xl font-bold tracking-tight text-slate-900">
              {dashboardMetrics.totalSiswa}
            </div>
          </div>

          <div className="mt-4 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-600">
              <span>
                Laki-laki: <strong className="font-mono-num text-blue-700">{dashboardMetrics.jumlahL}</strong>
              </span>
              <span>
                Perempuan: <strong className="font-mono-num text-emerald-700">{dashboardMetrics.jumlahP}</strong>
              </span>
            </div>
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-emerald-100">
              <div
                className="bg-blue-600 transition-all duration-300"
                style={{ width: `${malePct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Card 2: Persentase Ketuntasan dengan SVG Circular Gauge */}
        <div className="rounded-xl border border-emerald-200 bg-gradient-to-br from-emerald-50/70 via-white to-teal-50/50 p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-emerald-800">
                Persentase Ketuntasan
              </div>
              <div className="font-mono-num mt-2 text-3xl font-bold tracking-tight text-emerald-700">
                {dashboardMetrics.persentaseKetuntasan.toFixed(1)}%
              </div>
            </div>

            <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
              <svg className="h-16 w-16 -rotate-90" viewBox="0 0 60 60" aria-hidden="true">
                <circle
                  cx="30"
                  cy="30"
                  r={ringRadius}
                  stroke="#d1fae5"
                  strokeWidth="6"
                  fill="none"
                />
                <circle
                  cx="30"
                  cy="30"
                  r={ringRadius}
                  stroke="#059669"
                  strokeWidth="6"
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                />
              </svg>
              <CheckCircle2 className="absolute h-5 w-5 text-emerald-600" />
            </div>
          </div>

          <p className="mt-3 text-xs text-slate-600">
            <span className="font-mono-num font-bold text-emerald-700">
              {dashboardMetrics.totalTuntas}
            </span>{' '}
            dari{' '}
            <span className="font-mono-num font-bold text-slate-800">
              {dashboardMetrics.totalDinilai}
            </span>{' '}
            siswa tuntas ({activeSemester})
          </p>
        </div>

        {/* Card 3: Belum Mencapai KKTP */}
        <div
          className={`rounded-xl border p-5 flex flex-col justify-between ${
            dashboardMetrics.totalBelumTuntas > 0
              ? 'border-amber-200 bg-gradient-to-br from-amber-50/70 via-white to-orange-50/30'
              : 'border-slate-200 bg-white'
          }`}
        >
          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
              <span>Belum Mencapai KKTP</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                <AlertTriangle className="h-4 w-4" />
              </span>
            </div>
            <div className="font-mono-num mt-2 text-3xl font-bold tracking-tight text-slate-900">
              {dashboardMetrics.totalBelumTuntas}
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between text-xs">
            <span className="text-slate-600">Perlu pendampingan / remedial</span>
            <button
              type="button"
              onClick={() => onNavigate('rekapitulasi')}
              className="font-semibold text-amber-700 hover:text-amber-800 whitespace-nowrap"
            >
              Cek Rekap →
            </button>
          </div>
        </div>

        {/* Card 4: Rata-rata Nilai Sekolah & Bobot */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>Rata-rata Nilai Sekolah</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <Award className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-2 flex items-baseline gap-2.5">
              <span className="font-mono-num text-3xl font-bold tracking-tight text-blue-700">
                {dashboardMetrics.rataRataSekolah > 0
                  ? dashboardMetrics.rataRataSekolah.toFixed(1)
                  : '-'}
              </span>
              {dashboardMetrics.kelasTerbaik && (
                <span className="text-xs font-medium text-emerald-700">
                  Tertinggi: {dashboardMetrics.kelasTerbaik.label} (
                  <span className="font-mono-num font-semibold">
                    {dashboardMetrics.kelasTerbaik.rataRata.toFixed(1)}
                  </span>
                  )
                </span>
              )}
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
            <span>
              Bobot:{' '}
              <strong className="font-mono-num text-slate-700">
                {settings.bobot.pengetahuan}/{settings.bobot.keterampilan}/{settings.bobot.sas}%
              </strong>
            </span>
            <span className="font-mono-num">
              {dashboardMetrics.totalEntriNilaiSemester} entri
            </span>
          </div>
        </div>
      </section>

      {/* Grafik Utama & Rincian Kelas 1-6 dengan Progress Ketuntasan */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-2 flex flex-col justify-between">
          <div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  {chartMode === 'rataRata'
                    ? 'Grafik Rata-rata Nilai Setiap Kelas'
                    : 'Grafik Persentase Ketuntasan Setiap Kelas'}
                </h2>
                <p className="text-xs text-slate-500">
                  Semester {activeSemester} · Tahun Pelajaran {activeTa} · Klik batang grafik untuk membuka kelas
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                  <button
                    type="button"
                    onClick={() => setChartMode('rataRata')}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                      chartMode === 'rataRata'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Rata-rata
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMode('ketuntasan')}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                      chartMode === 'ketuntasan'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Ketuntasan
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate('rekapitulasi')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap ml-1"
                >
                  <span>Rekap</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <ClassAverageChart
              data={dashboardMetrics.perKelas}
              kktp={settings.kktpDefault}
              mode={chartMode}
              onSelectClass={(k) => onNavigate('peserta-didik', k)}
            />
          </div>

          {/* Distribusi Predikat Sekolah (Real Data) */}
          <div className="mt-5 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <span className="text-xs font-semibold text-slate-700">
                Sebaran Predikat Nilai Semester {activeSemester}
              </span>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                <span>
                  <strong className="font-mono-num text-emerald-700">A</strong>:{' '}
                  <span className="font-mono-num">{dashboardMetrics.predikatCounts.A}</span>
                </span>
                <span>
                  <strong className="font-mono-num text-blue-700">B</strong>:{' '}
                  <span className="font-mono-num">{dashboardMetrics.predikatCounts.B}</span>
                </span>
                <span>
                  <strong className="font-mono-num text-amber-700">C</strong>:{' '}
                  <span className="font-mono-num">{dashboardMetrics.predikatCounts.C}</span>
                </span>
                <span>
                  <strong className="font-mono-num text-rose-700">D</strong>:{' '}
                  <span className="font-mono-num">{dashboardMetrics.predikatCounts.D}</span>
                </span>
              </div>
            </div>

            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              {dashboardMetrics.totalDinilai > 0 && (
                <>
                  <div
                    className="bg-emerald-600 transition-all duration-300"
                    style={{
                      width: `${(dashboardMetrics.predikatCounts.A / dashboardMetrics.totalDinilai) * 100}%`,
                    }}
                    title={`Predikat A: ${dashboardMetrics.predikatCounts.A} siswa`}
                  />
                  <div
                    className="bg-blue-600 transition-all duration-300"
                    style={{
                      width: `${(dashboardMetrics.predikatCounts.B / dashboardMetrics.totalDinilai) * 100}%`,
                    }}
                    title={`Predikat B: ${dashboardMetrics.predikatCounts.B} siswa`}
                  />
                  <div
                    className="bg-amber-500 transition-all duration-300"
                    style={{
                      width: `${(dashboardMetrics.predikatCounts.C / dashboardMetrics.totalDinilai) * 100}%`,
                    }}
                    title={`Predikat C: ${dashboardMetrics.predikatCounts.C} siswa`}
                  />
                  <div
                    className="bg-rose-500 transition-all duration-300"
                    style={{
                      width: `${(dashboardMetrics.predikatCounts.D / dashboardMetrics.totalDinilai) * 100}%`,
                    }}
                    title={`Predikat D: ${dashboardMetrics.predikatCounts.D} siswa`}
                  />
                </>
              )}
            </div>
          </div>
        </div>

        {/* Rincian Peserta Didik & Ketuntasan Kelas 1 - 6 */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Peserta Didik Kelas 1–6
              </h2>
              <p className="text-xs text-slate-500">
                Distribusi siswa & ketuntasan per kelas
              </p>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <GraduationCap className="h-5 w-5" />
            </span>
          </div>

          <div className="space-y-3">
            {dashboardMetrics.perKelas.map((item) => {
              const cfg = settings.kelasConfigs[item.kelas];
              const pct = Math.min(100, Math.max(0, item.ketuntasan));
              return (
                <button
                  key={item.kelas}
                  type="button"
                  onClick={() => onNavigate('peserta-didik', item.kelas)}
                  className="group block w-full rounded-lg border border-slate-100 bg-slate-50/50 p-3 text-left transition-colors hover:border-emerald-200 hover:bg-emerald-50/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-800 group-hover:text-emerald-800">
                        {cfg?.namaKelas ?? item.label}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Fase {cfg?.fase} · KKTP{' '}
                        <span className="font-mono-num">{cfg?.kktp ?? settings.kktpDefault}</span>
                        {' · '}
                        <span className="font-mono-num">{item.jumlahSiswa} siswa</span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-mono-num text-sm font-bold text-slate-900">
                        {item.rataRata > 0 ? item.rataRata.toFixed(1) : '-'}
                      </div>
                      <div className="font-mono-num text-[11px] font-semibold text-emerald-700">
                        Tuntas {pct.toFixed(0)}%
                      </div>
                    </div>
                  </div>

                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        pct >= 75 ? 'bg-emerald-600' : 'bg-blue-600'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Ringkasan Aktivitas Input Nilai & Pintasan Kerja Guru */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                <History className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Ringkasan Aktivitas Input Nilai
                </h2>
                <p className="text-xs text-slate-500">
                  Catatan aktivitas terbaru pengelolaan data & penilaian PJOK
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('backup-restore')}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap"
            >
              Lihat Semua Riwayat
            </button>
          </div>

          {semesterHistory.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
              Belum ada aktivitas input nilai pada Semester {activeSemester}.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {semesterHistory.map((entry) => (
                <div
                  key={entry.id}
                  className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-800">
                      {entry.aktivitas}
                    </div>
                    <div className="text-xs text-slate-600">{entry.detail}</div>
                  </div>
                  <div className="font-mono-num text-xs text-slate-400 shrink-0">
                    {new Date(entry.timestamp).toLocaleString('id-ID', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Kolom Kanan Bawah: Pintasan Kerja Guru PJOK & Jam Digital */}
        <div className="flex flex-col gap-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="font-display text-base font-bold text-slate-900">Akses Cepat Guru</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Alur kerja penilaian PJOK semester berjalan
            </p>

            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                onClick={() => onNavigate('peserta-didik')}
                className="group flex w-full items-center justify-between rounded-xl border border-slate-200 p-3 text-left transition-colors hover:border-emerald-300 hover:bg-emerald-50/50"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                    <Users className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-slate-800">
                      Kelola & Impor Siswa
                    </span>
                    <span className="block truncate text-[11px] text-slate-500">
                      Tambah manual atau impor file Excel
                    </span>
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-700" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('input-nilai')}
                className="group flex w-full items-center justify-between rounded-xl border border-slate-200 p-3 text-left transition-colors hover:border-blue-300 hover:bg-blue-50/50"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
                    <ClipboardCheck className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-slate-800">
                      Input Nilai PJOK
                    </span>
                    <span className="block truncate text-[11px] text-slate-500">
                      Pengetahuan, Keterampilan & SAS
                    </span>
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-blue-700" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('rekapitulasi')}
                className="group flex w-full items-center justify-between rounded-xl border border-slate-200 p-3 text-left transition-colors hover:border-emerald-300 hover:bg-emerald-50/50"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-100 text-teal-700">
                    <BarChart3 className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-slate-800">
                      Rekapitulasi Nilai Kelas
                    </span>
                    <span className="block truncate text-[11px] text-slate-500">
                      Analisis nilai akhir & ketuntasan
                    </span>
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-teal-700" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('pengaturan')}
                className="group flex w-full items-center justify-between rounded-xl border border-slate-200 p-3 text-left transition-colors hover:border-amber-300 hover:bg-amber-50/50"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                    <SlidersHorizontal className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-slate-800">
                      Pengaturan Bobot & KKTP
                    </span>
                    <span className="block truncate text-[11px] text-slate-500">
                      Atur persentase bobot & predikat
                    </span>
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-amber-700" />
              </button>
            </div>
          </div>

          <DigitalClockCard />
        </div>
      </section>
    </div>
  );
};
