import React, { useMemo, useState } from 'react';
import { FileDown, FileSpreadsheet, Printer } from 'lucide-react';
import { usePjok } from '../context/PjokContext';
import { KelasNumber, SemesterType } from '../types/pjok';
import {
  computeRecapForStudents,
  getKktpForKelas,
} from '../utils/calculations';
import {
  exportGradesToExcel,
  exportRecapToExcel,
  exportStudentsToExcel,
} from '../utils/excel';
import {
  exportDaftarNilaiPDF,
  exportRekapKelasPDF,
  exportStudentsPDF,
  PaperSize,
} from '../utils/pdf';

type ReportKind =
  | 'rekap-kelas'
  | 'daftar-nilai'
  | 'data-siswa';

export const CetakLaporanView: React.FC = () => {
  const { db, setActiveSemester } = usePjok();
  const [reportType, setReportType] = useState<ReportKind>('rekap-kelas');
  const [kelas, setKelas] = useState<KelasNumber>(1);
  const [paperSize, setPaperSize] = useState<PaperSize>(db.settings.ukuranKertasDefault);

  const semester: SemesterType = db.school.semesterAktif;
  const tahunPelajaran = db.school.tahunPelajaran;
  const kktp = getKktpForKelas(db.settings, kelas);

  const classStudents = useMemo(
    () =>
      db.students
        .filter((s) => s.kelas === kelas)
        .sort((a, b) => a.noAbsen - b.noAbsen),
    [db.students, kelas]
  );

  const classGrades = useMemo(
    () =>
      db.grades.filter(
        (g) =>
          g.kelas === kelas &&
          g.semester === semester &&
          g.tahunPelajaran === tahunPelajaran
      ),
    [db.grades, kelas, semester, tahunPelajaran]
  );

  const { rows: recapRows, stats: recapStats } = useMemo(
    () =>
      computeRecapForStudents(
        classStudents,
        classGrades,
        kktp,
        db.settings.predikatRules
      ),
    [classStudents, classGrades, kktp, db.settings.predikatRules]
  );

  const gradeMapLatest = useMemo(() => {
    const map: Record<string, (typeof classGrades)[number] | undefined> = {};
    classGrades.forEach((g) => {
      if (!map[g.studentId]) map[g.studentId] = g;
    });
    return map;
  }, [classGrades]);

  const handleExportPdf = () => {
    if (reportType === 'rekap-kelas') {
      exportRekapKelasPDF(
        recapRows,
        recapStats,
        { kelas, semester, tahunPelajaran, filterLabel: `Semester ${semester} · TA ${tahunPelajaran}`, kktp },
        db.school,
        paperSize
      );
    } else if (reportType === 'daftar-nilai') {
      exportDaftarNilaiPDF(
        classStudents,
        gradeMapLatest,
        {
          kelas,
          semester,
          tahunPelajaran,
        },
        db.school,
        paperSize
      );
    } else if (reportType === 'data-siswa') {
      exportStudentsPDF(classStudents, `Kelas ${kelas}`, db.school, paperSize);
    }
  };

  const handleExportExcel = () => {
    if (reportType === 'data-siswa') {
      exportStudentsToExcel(classStudents, db.school, `Kelas ${kelas}`);
    } else if (reportType === 'daftar-nilai') {
      exportGradesToExcel(
        classStudents,
        gradeMapLatest,
        {
          kelas,
          semester,
          tahunPelajaran,
        },
        db.school
      );
    } else {
      exportRecapToExcel(
        recapRows,
        recapStats,
        { kelas, semester, tahunPelajaran, filterLabel: `Semester ${semester} · TA ${tahunPelajaran}` },
        db.school
      );
    }
  };

  const reportTitles: Record<ReportKind, string> = {
    'rekap-kelas': `Rekapitulasi Nilai PJOK Kelas ${kelas}`,
    'daftar-nilai': `Daftar Nilai PJOK Kelas ${kelas}`,
    'data-siswa': `Daftar Peserta Didik Kelas ${kelas}`,
  };

  return (
    <div className="space-y-6">
      {/* Control Panel (hidden on print) */}
      <div className="no-print space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Cetak Laporan & Ekspor</h1>
            <p className="text-sm text-slate-500">
              Format laporan resmi kertas A4 atau F4 lengkap dengan kop sekolah dan tanda tangan Kepala Sekolah & Guru PJOK.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              <span>Ekspor ke Excel (.xlsx)</span>
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <FileDown className="h-4 w-4" />
              <span>Ekspor ke PDF ({paperSize})</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <Printer className="h-4 w-4" />
              <span>Cetak Laporan</span>
            </button>
          </div>
        </div>

        {/* Report Type Quick Buttons */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'daftar-nilai', label: 'Cetak Daftar Nilai' },
                { id: 'rekap-kelas', label: 'Cetak Rekap Nilai Kelas' },
                { id: 'data-siswa', label: 'Unduh / Cetak Peserta Didik' },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setReportType(btn.id)}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                  reportType === btn.id
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Pilih Kelas</label>
              <select
                value={kelas}
                onChange={(e) => setKelas(Number(e.target.value) as KelasNumber)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium"
              >
                {([1, 2, 3, 4, 5, 6] as KelasNumber[]).map((k) => (
                  <option key={k} value={k}>
                    Kelas {k}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Semester</label>
              <select
                value={semester}
                onChange={(e) => setActiveSemester(e.target.value as SemesterType)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium"
              >
                <option value="Ganjil">Semester Ganjil</option>
                <option value="Genap">Semester Genap</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Ukuran Kertas</label>
              <select
                value={paperSize}
                onChange={(e) => setPaperSize(e.target.value as PaperSize)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium"
              >
                <option value="A4">Kertas A4 (210 × 297 mm)</option>
                <option value="F4">Kertas F4 / Folio (215 × 330 mm)</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Printable Preview Sheet */}
      <div
        className={`print-sheet mx-auto rounded-xl border border-slate-200 bg-white p-6 sm:p-10 shadow-sm ${
          paperSize === 'F4' ? 'max-w-[900px]' : 'max-w-[820px]'
        }`}
      >
        {/* Kop Sekolah */}
        <div className="flex items-center justify-between gap-4 border-b-4 border-double border-slate-900 pb-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center">
            {db.school.logoKemendikbud ? (
              <img
                src={db.school.logoKemendikbud}
                alt="Logo Kemendikbud"
                className="max-h-full max-w-full object-contain"
              />
            ) : null}
          </div>
          <div className="flex-1 text-center min-w-0">
            <h2 className="text-lg font-bold uppercase tracking-wide text-slate-900">
              {db.school.namaSekolah}
            </h2>
            <p className="mt-0.5 text-xs text-slate-700">
              {db.school.alamatSekolah}, {db.school.kecamatan}, {db.school.kabupaten}
            </p>
            <p className="font-mono-num text-xs text-slate-600">NPSN: {db.school.npsn}</p>
          </div>
          <div className="flex h-16 w-16 shrink-0 items-center justify-center">
            {db.school.logoSekolah ? (
              <img
                src={db.school.logoSekolah}
                alt="Logo Sekolah"
                className="max-h-full max-w-full object-contain"
              />
            ) : null}
          </div>
        </div>

        <div className="mt-5 text-center">
          <h3 className="text-sm font-bold uppercase text-slate-900">
            {reportTitles[reportType]}
          </h3>
          <p className="mt-0.5 text-xs text-slate-600">
            Semester {semester} · Tahun Pelajaran {tahunPelajaran} · Kertas {paperSize}
          </p>
        </div>

        {/* Report Body */}
        <div className="mt-5 overflow-x-auto">
          {reportType === 'rekap-kelas' && (
            <>
              <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700">
                <span>KKTP: <strong className="font-mono-num">{kktp}</strong></span>
                <span>Rata-rata: <strong className="font-mono-num">{recapStats.rataRataKelas}</strong></span>
                <span>Tuntas: <strong className="font-mono-num">{recapStats.jumlahTuntas}/{recapStats.sudahDinilai} ({recapStats.persentaseKetuntasan}%)</strong></span>
              </div>
              <table className="w-full border-collapse border border-slate-400 text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-900">
                    <th className="border border-slate-400 px-2 py-1.5 text-center">No</th>
                    <th className="border border-slate-400 px-2 py-1.5">NIS/NISN</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-left">Nama Peserta Didik</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-right">Peng.</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-right">Prak.</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-right">SAS</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-right">Akhir</th>
                    <th className="border border-slate-400 px-2 py-1.5">Predikat</th>
                    <th className="border border-slate-400 px-2 py-1.5">Keterangan</th>
                  </tr>
                </thead>
                <tbody>
                  {recapRows.map((r, i) => (
                    <tr key={r.student.id}>
                      <td className="font-mono-num border border-slate-400 px-2 py-1.5 text-center">{i + 1}</td>
                      <td className="font-mono-num border border-slate-400 px-2 py-1.5">{r.student.nis}</td>
                      <td className="border border-slate-400 px-2 py-1.5">{r.student.nama}</td>
                      <td className="font-mono-num border border-slate-400 px-2 py-1.5 text-right">{r.pengetahuanAvg ?? '-'}</td>
                      <td className="font-mono-num border border-slate-400 px-2 py-1.5 text-right">{r.keterampilanAvg ?? '-'}</td>
                      <td className="font-mono-num border border-slate-400 px-2 py-1.5 text-right">{r.sasAvg ?? '-'}</td>
                      <td className="font-mono-num border border-slate-400 px-2 py-1.5 text-right font-bold">{r.nilaiAkhir ?? '-'}</td>
                      <td className="border border-slate-400 px-2 py-1.5">{r.predikat}</td>
                      <td className="border border-slate-400 px-2 py-1.5">{r.keterangan}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}

          {reportType === 'daftar-nilai' && (
            <table className="w-full border-collapse border border-slate-400 text-[11px]">
              <thead>
                <tr className="bg-slate-100">
                  <th rowSpan={2} className="border border-slate-400 px-1.5 py-1 text-center">No</th>
                  <th rowSpan={2} className="border border-slate-400 px-2 py-1 text-left">Nama Peserta Didik</th>
                  <th colSpan={4} className="border border-slate-400 px-1 py-1 text-center">Pengetahuan</th>
                  <th colSpan={4} className="border border-slate-400 px-1 py-1 text-center">Keterampilan</th>
                  <th colSpan={3} className="border border-slate-400 px-1 py-1 text-center">Sumatif Akhir Semester</th>
                  <th rowSpan={2} className="border border-slate-400 px-1.5 py-1 text-right">Akhir</th>
                  <th rowSpan={2} className="border border-slate-400 px-1.5 py-1">Ket.</th>
                </tr>
                <tr className="bg-slate-50">
                  <th className="border border-slate-400 px-1 py-0.5 text-right">P1</th>
                  <th className="border border-slate-400 px-1 py-0.5 text-right">P2</th>
                  <th className="border border-slate-400 px-1 py-0.5 text-right">P3</th>
                  <th className="border border-slate-400 px-1 py-0.5 text-right">Rata</th>
                  <th className="border border-slate-400 px-1 py-0.5 text-right">K1</th>
                  <th className="border border-slate-400 px-1 py-0.5 text-right">K2</th>
                  <th className="border border-slate-400 px-1 py-0.5 text-right">K3</th>
                  <th className="border border-slate-400 px-1 py-0.5 text-right">Rata</th>
                  <th className="border border-slate-400 px-1 py-0.5 text-right">Peng.</th>
                  <th className="border border-slate-400 px-1 py-0.5 text-right">Ket.</th>
                  <th className="border border-slate-400 px-1 py-0.5 text-right">Rata</th>
                </tr>
              </thead>
              <tbody>
                {classStudents.map((s, i) => {
                  const g = gradeMapLatest[s.id];
                  return (
                    <tr key={s.id}>
                      <td className="font-mono-num border border-slate-400 px-1.5 py-1 text-center">{i + 1}</td>
                      <td className="border border-slate-400 px-2 py-1">{s.nama}</td>
                      <td className="font-mono-num border border-slate-400 px-1 py-1 text-right">{g?.pengetahuan1 ?? '-'}</td>
                      <td className="font-mono-num border border-slate-400 px-1 py-1 text-right">{g?.pengetahuan2 ?? '-'}</td>
                      <td className="font-mono-num border border-slate-400 px-1 py-1 text-right">{g?.pengetahuan3 ?? '-'}</td>
                      <td className="font-mono-num border border-slate-400 px-1 py-1 text-right font-semibold">{g?.pengetahuan ?? '-'}</td>
                      <td className="font-mono-num border border-slate-400 px-1 py-1 text-right">{g?.keterampilan1 ?? '-'}</td>
                      <td className="font-mono-num border border-slate-400 px-1 py-1 text-right">{g?.keterampilan2 ?? '-'}</td>
                      <td className="font-mono-num border border-slate-400 px-1 py-1 text-right">{g?.keterampilan3 ?? '-'}</td>
                      <td className="font-mono-num border border-slate-400 px-1 py-1 text-right font-semibold">{g?.keterampilan ?? '-'}</td>
                      <td className="font-mono-num border border-slate-400 px-1 py-1 text-right">{g?.sasPengetahuan ?? '-'}</td>
                      <td className="font-mono-num border border-slate-400 px-1 py-1 text-right">{g?.sasKeterampilan ?? '-'}</td>
                      <td className="font-mono-num border border-slate-400 px-1 py-1 text-right font-semibold">{g?.sas ?? '-'}</td>
                      <td className="font-mono-num border border-slate-400 px-1.5 py-1 text-right font-bold">{g?.nilaiAkhir ?? '-'}</td>
                      <td className="border border-slate-400 px-1.5 py-1">{g?.keterangan ?? '-'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {reportType === 'data-siswa' && (
            <table className="w-full border-collapse border border-slate-400 text-xs">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-400 px-2 py-1.5 text-center">No</th>
                  <th className="border border-slate-400 px-2 py-1.5 text-center">Absen</th>
                  <th className="border border-slate-400 px-2 py-1.5">NIS/NISN</th>
                  <th className="border border-slate-400 px-2 py-1.5 text-left">Nama Lengkap</th>
                  <th className="border border-slate-400 px-2 py-1.5 text-center">Jenis Kelamin</th>
                </tr>
              </thead>
              <tbody>
                {classStudents.map((s, i) => (
                  <tr key={s.id}>
                    <td className="font-mono-num border border-slate-400 px-2 py-1.5 text-center">{i + 1}</td>
                    <td className="font-mono-num border border-slate-400 px-2 py-1.5 text-center">{s.noAbsen}</td>
                    <td className="font-mono-num border border-slate-400 px-2 py-1.5">{s.nis}</td>
                    <td className="border border-slate-400 px-2 py-1.5">{s.nama}</td>
                    <td className="border border-slate-400 px-2 py-1.5 text-center">
                      {s.jenisKelamin === 'L' ? 'Laki-laki' : 'Perempuan'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Signature Block */}
        <div className="mt-10 grid grid-cols-2 gap-8 text-xs text-slate-800">
          <div>
            <div>Mengetahui,</div>
            <div>Kepala Sekolah</div>
            <div className="mt-16 font-bold underline">{db.school.namaKepalaSekolah}</div>
            <div className="font-mono-num">NIP. {db.school.nipKepalaSekolah || '-'}</div>
          </div>
          <div className="pl-6 sm:pl-16">
            <div>
              {db.school.kotaTandaTangan}, {db.school.tanggalLaporan}
            </div>
            <div>Guru Mata Pelajaran PJOK</div>
            <div className="mt-16 font-bold underline">{db.school.namaGuruPjok}</div>
            <div className="font-mono-num">NIP. {db.school.nipGuru || '-'}</div>
          </div>
        </div>
      </div>
    </div>
  );
};
