import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  FileDown,
  FileSpreadsheet,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { ImportStudentsExcelModal } from '../components/ImportStudentsExcelModal';
import { usePjok } from '../context/PjokContext';
import { GenderType, KelasNumber, Student } from '../types/pjok';
import {
  downloadStudentExcelTemplate,
  exportStudentsToExcel,
} from '../utils/excel';
import { exportStudentsPDF } from '../utils/pdf';

interface PesertaDidikViewProps {
  lockedKelas?: KelasNumber;
  initialKelas?: KelasNumber;
}

export const PesertaDidikView: React.FC<PesertaDidikViewProps> = ({
  lockedKelas,
  initialKelas,
}) => {
  const {
    db,
    addStudent,
    updateStudent,
    deleteStudent,
    importStudents,
    requestConfirm,
    showToast,
  } = usePjok();

  const [selectedKelas, setSelectedKelas] = useState<KelasNumber | 'all'>(
    lockedKelas ?? initialKelas ?? 1
  );

  useEffect(() => {
    if (!lockedKelas && initialKelas) {
      setSelectedKelas(initialKelas);
    }
  }, [lockedKelas, initialKelas]);

  const effectiveKelas: KelasNumber | 'all' = lockedKelas ?? selectedKelas;

  const [searchQuery, setSearchQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);

  const [formNis, setFormNis] = useState('');
  const [formNama, setFormNama] = useState('');
  const [formKelas, setFormKelas] = useState<KelasNumber>(lockedKelas ?? 1);
  const [formJk, setFormJk] = useState<GenderType>('L');
  const [formAbsen, setFormAbsen] = useState<number>(1);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return db.students
      .filter((s) => (effectiveKelas === 'all' ? true : s.kelas === effectiveKelas))
      .filter(
        (s) =>
          !q ||
          s.nama.toLowerCase().includes(q) ||
          s.nis.toLowerCase().includes(q)
      )
      .sort((a, b) => (a.kelas !== b.kelas ? a.kelas - b.kelas : a.noAbsen - b.noAbsen));
  }, [db.students, effectiveKelas, searchQuery]);

  const statsByClass = useMemo(() => {
    const laki = filteredStudents.filter((s) => s.jenisKelamin === 'L').length;
    const perempuan = filteredStudents.filter((s) => s.jenisKelamin === 'P').length;
    return { total: filteredStudents.length, laki, perempuan };
  }, [filteredStudents]);

  const openAddModal = () => {
    const targetK: KelasNumber = effectiveKelas === 'all' ? 1 : effectiveKelas;
    const maxAbsen = db.students
      .filter((s) => s.kelas === targetK)
      .reduce((max, s) => Math.max(max, s.noAbsen), 0);

    setEditingStudent(null);
    setFormNis('');
    setFormNama('');
    setFormKelas(targetK);
    setFormJk('L');
    setFormAbsen(maxAbsen + 1);
    setModalOpen(true);
  };

  const openEditModal = (s: Student) => {
    setEditingStudent(s);
    setFormNis(s.nis);
    setFormNama(s.nama);
    setFormKelas(s.kelas);
    setFormJk(s.jenisKelamin);
    setFormAbsen(s.noAbsen);
    setModalOpen(true);
  };

  const handleSaveStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formNama.trim() || !formNis.trim()) {
      showToast('NIS/NISN dan Nama Lengkap wajib diisi.', 'error');
      return;
    }

    if (editingStudent) {
      updateStudent({
        id: editingStudent.id,
        nis: formNis.trim(),
        nama: formNama.trim(),
        kelas: formKelas,
        jenisKelamin: formJk,
        noAbsen: Number(formAbsen) || 1,
      });
    } else {
      addStudent({
        nis: formNis.trim(),
        nama: formNama.trim(),
        kelas: formKelas,
        jenisKelamin: formJk,
        noAbsen: Number(formAbsen) || 1,
      });
    }
    setModalOpen(false);
  };

  const handleDeleteClick = (s: Student) => {
    requestConfirm({
      title: 'Hapus Peserta Didik?',
      message: `Data siswa "${s.nama}" (Kelas ${s.kelas}) beserta seluruh nilai terkait akan dihapus permanen.`,
      confirmLabel: 'Hapus Siswa',
      danger: true,
      onConfirm: () => deleteStudent(s.id),
    });
  };

  const activeLabel =
    effectiveKelas === 'all' ? 'Semua Kelas (1–6)' : `Kelas ${effectiveKelas}`;
  const kelasConfig =
    effectiveKelas !== 'all' ? db.settings.kelasConfigs[effectiveKelas] : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {lockedKelas ? `Daftar Peserta Didik Kelas ${lockedKelas}` : 'Data Peserta Didik'}
          </h1>
          <p className="text-sm text-slate-500">
            {kelasConfig
              ? `Fase ${kelasConfig.fase} · Wali Kelas: ${kelasConfig.waliKelas} · KKTP: ${kelasConfig.kktp}`
              : 'Kelola daftar peserta didik kelas 1 sampai kelas 6, impor Excel, dan ekspor laporan.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={downloadStudentExcelTemplate}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-blue-600" />
            <span>Unduh Template Excel</span>
          </button>

          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-100 whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Impor / Input Excel</span>
          </button>

          <button
            type="button"
            onClick={() => exportStudentsToExcel(filteredStudents, db.school, activeLabel)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
            <span>Unduh Excel</span>
          </button>

          <button
            type="button"
            onClick={() =>
              exportStudentsPDF(
                filteredStudents,
                activeLabel,
                db.school,
                db.settings.ukuranKertasDefault
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
          >
            <FileDown className="h-3.5 w-3.5 text-red-600" />
            <span>Ekspor PDF</span>
          </button>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah Siswa</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          {!lockedKelas && (
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setSelectedKelas('all')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  selectedKelas === 'all'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Semua
              </button>
              {([1, 2, 3, 4, 5, 6] as KelasNumber[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setSelectedKelas(k)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    selectedKelas === k
                      ? 'bg-white text-emerald-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Kelas {k}
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
            <span>
              Total: <strong className="font-mono-num text-slate-900">{statsByClass.total}</strong> siswa
            </span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>
              Laki-laki: <strong className="font-mono-num text-blue-700">{statsByClass.laki}</strong>
            </span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>
              Perempuan: <strong className="font-mono-num text-emerald-700">{statsByClass.perempuan}</strong>
            </span>
          </div>

          <div className="relative w-full md:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama atau NIS/NISN..."
              className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {filteredStudents.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 text-center">
            <Users className="h-10 w-10 text-slate-300" />
            <h3 className="mt-3 text-sm font-semibold text-slate-900">
              Belum ada data peserta didik
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Tambahkan peserta didik secara manual atau impor dari file Excel menggunakan template resmi.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setImportModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
              >
                <Upload className="h-4 w-4" />
                <span>Impor / Input dari Excel</span>
              </button>
              <button
                type="button"
                onClick={openAddModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Plus className="h-4 w-4" />
                <span>Tambah Peserta Didik</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3 text-center w-12">No</th>
                  <th className="px-4 py-3 text-center w-20">No. Absen</th>
                  <th className="px-4 py-3">NIS / NISN</th>
                  <th className="px-4 py-3">Nama Lengkap</th>
                  <th className="px-4 py-3 text-center">Kelas</th>
                  <th className="px-4 py-3">Jenis Kelamin</th>
                  <th className="px-4 py-3 text-right w-28">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.map((s, idx) => (
                  <tr key={s.id} className="transition-colors hover:bg-slate-50/80">
                    <td className="font-mono-num px-4 py-2.5 text-center text-xs text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="font-mono-num px-4 py-2.5 text-center font-medium text-slate-700">
                      {s.noAbsen}
                    </td>
                    <td className="font-mono-num px-4 py-2.5 text-xs text-slate-600">
                      {s.nis}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-900">
                      {s.nama}
                    </td>
                    <td className="px-4 py-2.5 text-center text-xs font-medium text-slate-700">
                      Kelas {s.kelas}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-600">
                      {s.jenisKelamin === 'L' ? 'Laki-laki' : 'Perempuan'}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(s)}
                          title="Edit peserta didik"
                          className="rounded-md p-1.5 text-blue-600 transition-colors hover:bg-blue-50"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteClick(s)}
                          title="Hapus peserta didik"
                          className="rounded-md p-1.5 text-red-600 transition-colors hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit Student Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editingStudent ? 'Edit Data Peserta Didik' : 'Tambah Peserta Didik'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveStudent} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kelas
                  </label>
                  <select
                    value={formKelas}
                    disabled={Boolean(lockedKelas && !editingStudent)}
                    onChange={(e) => setFormKelas(Number(e.target.value) as KelasNumber)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                  >
                    {([1, 2, 3, 4, 5, 6] as KelasNumber[]).map((k) => (
                      <option key={k} value={k}>
                        Kelas {k}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nomor Absen
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    required
                    value={formAbsen}
                    onChange={(e) => setFormAbsen(Number(e.target.value))}
                    className="font-mono-num w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  NIS / NISN
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: 0015234890"
                  value={formNis}
                  onChange={(e) => setFormNis(e.target.value)}
                  className="font-mono-num w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Lengkap Siswa
                </label>
                <input
                  type="text"
                  required
                  placeholder="Masukkan nama lengkap"
                  value={formNama}
                  onChange={(e) => setFormNama(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Jenis Kelamin
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setFormJk('L')}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                      formJk === 'L'
                        ? 'border-blue-600 bg-blue-50 text-blue-800'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Laki-laki (L)
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormJk('P')}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                      formJk === 'P'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Perempuan (P)
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  {editingStudent ? 'Simpan Perubahan' : 'Simpan Peserta Didik'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Excel Import & Paste Tool Modal */}
      <ImportStudentsExcelModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        defaultKelas={effectiveKelas === 'all' ? 1 : effectiveKelas}
        lockedKelas={lockedKelas}
        existingStudents={db.students}
        onConfirmImport={importStudents}
      />
    </div>
  );
};
