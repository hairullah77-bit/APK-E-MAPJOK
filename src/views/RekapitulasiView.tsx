import React, { useMemo, useState } from 'react';
import { FileDown, FileSpreadsheet, Search } from 'lucide-react';
import { usePjok } from '../context/PjokContext';
import { KelasNumber, SemesterType } from '../types/pjok';
import { computeRecapForStudents, getKktpForKelas } from '../utils/calculations';
import { exportRecapToExcel } from '../utils/excel';
import { exportRekapKelasPDF } from '../utils/pdf';

export const RekapitulasiView: React.FC = () => {
  const { db, setActiveSemester } = usePjok();
  const [kelas, setKelas] = useState<KelasNumber>(1);
  const [tahunPelajaran, setTahunPelajaran] = useState<string>(db.school.tahunPelajaran);
  const [searchQuery, setSearchQuery] = useState('');

  const semester: SemesterType = db.school.semesterAktif;
  const kktp = getKktpForKelas(db.settings, kelas);

  const classStudents = useMemo(
    () => db.students.filter((s) => s.kelas === kelas),
    [db.students, kelas]
  );

  const filteredGrades = useMemo(() => {
    return db.grades.filter((g) => {
      if (g.kelas !== kelas) return false;
      if (g.semester !== semester) return false;
      if (g.tahunPelajaran !== tahunPelajaran) return false;
      return true;
    });
  }, [db.grades, kelas, semester, tahunPelajaran]);

  const { rows, stats } = useMemo(
    () =>
      computeRecapForStudents(
        classStudents,
        filteredGrades,
        kktp,
        db.settings.predikatRules
      ),
    [classStudents, filteredGrades, kktp, db.settings.predikatRules]
  );

  const displayedRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.student.nama.toLowerCase().includes(q) ||
        r.student.nis.toLowerCase().includes(q)
    );
  }, [rows, searchQuery]);

  const filterLabel = `Semester ${semester} · TA ${tahunPelajaran}`;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Rekapitulasi Nilai PJOK Kelas {kelas}
          </h1>
          <p className="text-sm text-slate-500">
            Rekap nilai per kelas, per semester, dan per tahun pelajaran · KKTP:{' '}
            <strong className="font-mono-num text-slate-800">{kktp}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              exportRecapToExcel(
                rows,
                stats,
                { kelas, semester, tahunPelajaran, filterLabel },
                db.school
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            <span>Ekspor Excel</span>
          </button>

          <button
            type="button"
            onClick={() =>
              exportRekapKelasPDF(
                rows,
                stats,
                { kelas, semester, tahunPelajaran, filterLabel, kktp },
                db.school,
                db.settings.ukuranKertasDefault
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <FileDown className="h-4 w-4" />
            <span>Ekspor PDF Rekap</span>
          </button>
        </div>
      </div>

      {/* Class Selector Tabs (Rekap Kelas 1 - 6) */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-1.5 rounded-lg bg-slate-100 p-1">
          {([1, 2, 3, 4, 5, 6] as KelasNumber[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKelas(k)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                kelas === k
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Rekap Kelas {k}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Semester</label>
            <select
              value={semester}
              onChange={(e) => setActiveSemester(e.target.value as SemesterType)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-900"
            >
              <option value="Ganjil">Semester Ganjil</option>
              <option value="Genap">Semester Genap</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Tahun Pelajaran</label>
            <input
              type="text"
              value={tahunPelajaran}
              onChange={(e) => setTahunPelajaran(e.target.value)}
              className="font-mono-num w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Cari Siswa</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Nama / NIS..."
                className="w-full rounded-lg border border-slate-200 py-2 pl-8 pr-2.5 text-xs"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Statistik Ringkas */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-medium text-slate-500">Rata-rata Kelas</div>
          <div className="font-mono-num mt-1 text-2xl font-bold text-blue-700">
            {stats.rataRataKelas > 0 ? stats.rataRataKelas.toFixed(1) : '-'}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-medium text-slate-500">Nilai Tertinggi</div>
          <div className="font-mono-num mt-1 text-2xl font-bold text-emerald-700">
            {stats.sudahDinilai > 0 ? stats.nilaiTertinggi : '-'}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-medium text-slate-500">Nilai Terendah</div>
          <div className="font-mono-num mt-1 text-2xl font-bold text-slate-900">
            {stats.sudahDinilai > 0 ? stats.nilaiTerendah : '-'}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-medium text-slate-500">Siswa Tuntas</div>
          <div className="font-mono-num mt-1 text-2xl font-bold text-emerald-700">
            {stats.jumlahTuntas}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-medium text-slate-500">Belum Tuntas</div>
          <div className="font-mono-num mt-1 text-2xl font-bold text-red-600">
            {stats.jumlahBelumTuntas}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-medium text-slate-500">Ketuntasan</div>
          <div className="font-mono-num mt-1 text-2xl font-bold text-emerald-700">
            {stats.persentaseKetuntasan.toFixed(1)}%
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {displayedRows.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Tidak ada peserta didik pada Kelas {kelas}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-3 py-3 text-center w-11">No</th>
                  <th className="px-3 py-3">NIS / NISN</th>
                  <th className="px-3 py-3">Nama Peserta Didik</th>
                  <th className="px-2 py-3 text-center">L/P</th>
                  <th className="px-3 py-3 text-right">Pengetahuan</th>
                  <th className="px-3 py-3 text-right">Keterampilan</th>
                  <th className="px-3 py-3 text-right">Sumatif Akhir Semester</th>
                  <th className="px-3 py-3 text-right bg-emerald-50/70 text-emerald-900">
                    Nilai Akhir
                  </th>
                  <th className="px-3 py-3">Predikat</th>
                  <th className="px-3 py-3">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayedRows.map((r, idx) => (
                  <tr key={r.student.id} className="hover:bg-slate-50/80">
                    <td className="font-mono-num px-3 py-2.5 text-center text-xs text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="font-mono-num px-3 py-2.5 text-xs text-slate-500">
                      {r.student.nis}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-slate-900">
                      {r.student.nama}
                    </td>
                    <td className="px-2 py-2.5 text-center text-xs text-slate-600">
                      {r.student.jenisKelamin}
                    </td>
                    <td className="font-mono-num px-3 py-2.5 text-right text-slate-700">
                      {r.pengetahuanAvg ?? '-'}
                    </td>
                    <td className="font-mono-num px-3 py-2.5 text-right text-slate-700">
                      {r.keterampilanAvg ?? '-'}
                    </td>
                    <td className="font-mono-num px-3 py-2.5 text-right text-slate-700">
                      {r.sasAvg ?? '-'}
                    </td>
                    <td className="font-mono-num px-3 py-2.5 text-right font-bold text-emerald-800 bg-emerald-50/40">
                      {r.nilaiAkhir ?? '-'}
                    </td>
                    <td className="px-3 py-2.5 text-xs font-medium text-slate-700">
                      {r.predikat}
                    </td>
                    <td className="px-3 py-2.5 text-xs font-semibold">
                      {r.keterangan === 'Tuntas' ? (
                        <span className="text-emerald-700">Tuntas</span>
                      ) : r.keterangan === 'Belum Tuntas' ? (
                        <span className="text-red-600">Belum Tuntas</span>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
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
