import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Eraser,
  FileDown,
  FileSpreadsheet,
  Keyboard,
  Layers,
  Lock,
  Pencil,
  Save,
  Search,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { usePjok } from '../context/PjokContext';
import {
  GradeRecord,
  KelasNumber,
  SemesterType,
} from '../types/pjok';
import {
  calculateAspectAverage,
  calculateNilaiAkhir,
  getFaseByKelas,
  getKeteranganKetuntasan,
  getKktpForKelas,
  getPredikat,
  validateScoreInput,
} from '../utils/calculations';
import { exportGradesToExcel } from '../utils/excel';
import { exportDaftarNilaiPDF } from '../utils/pdf';

interface DraftScores {
  p1: string;
  p2: string;
  p3: string;
  k1: string;
  k2: string;
  k3: string;
  sasP: string;
  sasK: string;
}

const EMPTY_DRAFT: DraftScores = {
  p1: '',
  p2: '',
  p3: '',
  k1: '',
  k2: '',
  k3: '',
  sasP: '',
  sasK: '',
};

const INPUT_COLS: Array<{ key: keyof DraftScores; label: string }> = [
  { key: 'p1', label: 'P1' },
  { key: 'p2', label: 'P2' },
  { key: 'p3', label: 'P3' },
  { key: 'k1', label: 'K1' },
  { key: 'k2', label: 'K2' },
  { key: 'k3', label: 'K3' },
  { key: 'sasP', label: 'SAS Pengetahuan' },
  { key: 'sasK', label: 'SAS Keterampilan' },
];

type CopySourceKey = keyof DraftScores | 'avgP' | 'avgK' | 'avgSas';
type StatusFilter = 'all' | 'tuntas' | 'belum' | 'kosong';

const strOrEmpty = (val: number | null | undefined): string =>
  val !== null && val !== undefined ? String(val) : '';

export const InputNilaiView: React.FC = () => {
  const {
    db,
    setActiveSemester,
    upsertGrades,
    deleteGradeRecord,
    clearGradesForScope,
    setLockForScope,
    updateSettings,
    requestConfirm,
    showToast,
  } = usePjok();

  const [kelas, setKelas] = useState<KelasNumber>(1);
  const [tahunPelajaran, setTahunPelajaran] = useState<string>(db.school.tahunPelajaran);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [editMode, setEditMode] = useState(true);

  const semester: SemesterType = db.school.semesterAktif;
  const kktp = getKktpForKelas(db.settings, kelas);
  const fase = getFaseByKelas(kelas);

  const allClassStudents = useMemo(
    () =>
      db.students
        .filter((s) => s.kelas === kelas)
        .sort((a, b) => a.noAbsen - b.noAbsen),
    [db.students, kelas]
  );

  const scopeGradesMap = useMemo(() => {
    const map: Record<string, GradeRecord | undefined> = {};
    db.grades.forEach((g) => {
      if (
        g.kelas === kelas &&
        g.semester === semester &&
        g.tahunPelajaran === tahunPelajaran
      ) {
        const existing = map[g.studentId];
        if (!existing || g.updatedAt >= existing.updatedAt) {
          map[g.studentId] = g;
        }
      }
    });
    return map;
  }, [db.grades, kelas, semester, tahunPelajaran]);

  const isScopeLocked = useMemo(() => {
    const recs = Object.values(scopeGradesMap).filter(Boolean) as GradeRecord[];
    return recs.length > 0 && recs.every((r) => r.locked);
  }, [scopeGradesMap]);

  const [drafts, setDrafts] = useState<Record<string, DraftScores>>({});
  const [hasUnsaved, setHasUnsaved] = useState(false);

  // Sync drafts when scope changes
  useEffect(() => {
    const next: Record<string, DraftScores> = {};
    allClassStudents.forEach((s) => {
      const g = scopeGradesMap[s.id];
      next[s.id] = {
        p1: g?.pengetahuan1 !== undefined ? strOrEmpty(g.pengetahuan1) : strOrEmpty(g?.pengetahuan),
        p2: strOrEmpty(g?.pengetahuan2),
        p3: strOrEmpty(g?.pengetahuan3),
        k1: g?.keterampilan1 !== undefined ? strOrEmpty(g.keterampilan1) : strOrEmpty(g?.keterampilan),
        k2: strOrEmpty(g?.keterampilan2),
        k3: strOrEmpty(g?.keterampilan3),
        sasP: strOrEmpty(g?.sasPengetahuan),
        sasK: strOrEmpty(g?.sasKeterampilan),
      };
    });
    setDrafts(next);
    setHasUnsaved(false);
  }, [allClassStudents, scopeGradesMap]);

  // Bulk & Copy Modals
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkForm, setBulkForm] = useState<DraftScores>({ ...EMPTY_DRAFT });
  const [copyModalOpen, setCopyModalOpen] = useState(false);
  const [copySourceCol, setCopySourceCol] = useState<CopySourceKey>('avgK');
  const [copyTargetCol, setCopyTargetCol] = useState<keyof DraftScores>('sasK');

  const computeRowMetrics = (d: DraftScores) => {
    const p1 = validateScoreInput(d.p1);
    const p2 = validateScoreInput(d.p2);
    const p3 = validateScoreInput(d.p3);
    const pengetahuan = calculateAspectAverage(p1, p2, p3);

    const k1 = validateScoreInput(d.k1);
    const k2 = validateScoreInput(d.k2);
    const k3 = validateScoreInput(d.k3);
    const keterampilan = calculateAspectAverage(k1, k2, k3);

    const sasPengetahuan = validateScoreInput(d.sasP);
    const sasKeterampilan = validateScoreInput(d.sasK);
    const sas = calculateAspectAverage(sasPengetahuan, sasKeterampilan);

    const nilaiAkhir = calculateNilaiAkhir(
      pengetahuan,
      keterampilan,
      sas,
      db.settings.bobot
    );
    const predikat = getPredikat(nilaiAkhir, db.settings.predikatRules);
    const keterangan = getKeteranganKetuntasan(nilaiAkhir, kktp);

    return {
      p1,
      p2,
      p3,
      pengetahuan,
      k1,
      k2,
      k3,
      keterampilan,
      sasPengetahuan,
      sasKeterampilan,
      sas,
      nilaiAkhir,
      predikat,
      keterangan,
    };
  };

  // Live class telemetry computed directly from active drafts
  const liveTelemetry = useMemo(() => {
    let filledCount = 0;
    let tuntasCount = 0;
    let belumCount = 0;
    let sumAkhir = 0;

    allClassStudents.forEach((s) => {
      const d = drafts[s.id] ?? EMPTY_DRAFT;
      const m = computeRowMetrics(d);
      if (m.nilaiAkhir !== null) {
        filledCount += 1;
        sumAkhir += m.nilaiAkhir;
        if (m.keterangan === 'Tuntas') tuntasCount += 1;
        else if (m.keterangan === 'Belum Tuntas') belumCount += 1;
      }
    });

    const avg = filledCount > 0 ? Math.round((sumAkhir / filledCount) * 10) / 10 : 0;
    const tuntasPct =
      filledCount > 0 ? Math.round((tuntasCount / filledCount) * 1000) / 10 : 0;

    return {
      total: allClassStudents.length,
      filledCount,
      tuntasCount,
      belumCount,
      kosongCount: Math.max(0, allClassStudents.length - filledCount),
      avg,
      tuntasPct,
    };
  }, [allClassStudents, drafts, db.settings, kktp]);

  const visibleStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allClassStudents
      .filter((s) => !q || s.nama.toLowerCase().includes(q) || s.nis.toLowerCase().includes(q))
      .filter((s) => {
        if (statusFilter === 'all') return true;
        const m = computeRowMetrics(drafts[s.id] ?? EMPTY_DRAFT);
        if (statusFilter === 'tuntas') return m.keterangan === 'Tuntas';
        if (statusFilter === 'belum') return m.keterangan === 'Belum Tuntas';
        return m.nilaiAkhir === null;
      });
  }, [allClassStudents, searchQuery, statusFilter, drafts, db.settings, kktp]);

  const buildGradeRecord = (
    studentId: string,
    d: DraftScores,
    existing?: GradeRecord
  ): GradeRecord => {
    const m = computeRowMetrics(d);

    const deterministicId =
      existing?.id ??
      `grd-${kelas}-${semester}-${tahunPelajaran.replace(/\W/g, '')}-${studentId}`;

    return {
      id: deterministicId,
      studentId,
      kelas,
      semester,
      tahunPelajaran,
      ...(existing?.elemen ? { elemen: existing.elemen } : {}),
      ...(existing?.materi ? { materi: existing.materi } : {}),
      pengetahuan1: m.p1,
      pengetahuan2: m.p2,
      pengetahuan3: m.p3,
      pengetahuan: m.pengetahuan,
      keterampilan1: m.k1,
      keterampilan2: m.k2,
      keterampilan3: m.k3,
      keterampilan: m.keterampilan,
      sasPengetahuan: m.sasPengetahuan,
      sasKeterampilan: m.sasKeterampilan,
      sas: m.sas,
      nilaiAkhir: m.nilaiAkhir,
      predikat: m.predikat,
      keterangan: m.keterangan,
      locked: existing?.locked ?? false,
      updatedAt: new Date().toISOString(),
    };
  };

  const handleCellChange = (
    studentId: string,
    field: keyof DraftScores,
    rawVal: string
  ) => {
    if (isScopeLocked || !editMode) return;

    if (rawVal.trim() !== '') {
      const num = Number(rawVal);
      if (Number.isNaN(num)) return;
      if (num < 0 || num > 100) {
        showToast('Nilai harus berada pada rentang 0–100.', 'error');
        return;
      }
    }

    const updatedDraft: DraftScores = {
      ...(drafts[studentId] ?? EMPTY_DRAFT),
      [field]: rawVal,
    };

    setDrafts((prev) => ({
      ...prev,
      [studentId]: updatedDraft,
    }));

    if (db.settings.autoSaveInputNilai) {
      const rec = buildGradeRecord(studentId, updatedDraft, scopeGradesMap[studentId]);
      upsertGrades(
        [rec],
        'Simpan Otomatis Nilai',
        `Kelas ${kelas} · Semester ${semester}`,
        kelas
      );
      setHasUnsaved(false);
    } else {
      setHasUnsaved(true);
    }
  };

  const handleSaveAll = () => {
    if (isScopeLocked) {
      showToast(
        'Nilai sedang dikunci. Buka kunci terlebih dahulu untuk menyimpan perubahan.',
        'error'
      );
      return;
    }
    const recordsToSave: GradeRecord[] = [];
    allClassStudents.forEach((s) => {
      const d = drafts[s.id];
      if (!d) return;
      const existing = scopeGradesMap[s.id];
      const hasAnyValue = Object.values(d).some((val) => val.trim() !== '');
      if (hasAnyValue || existing) {
        recordsToSave.push(buildGradeRecord(s.id, d, existing));
      }
    });

    if (recordsToSave.length === 0) {
      showToast('Belum ada nilai yang diisi untuk disimpan.', 'info');
      return;
    }

    upsertGrades(
      recordsToSave,
      'Simpan Nilai PJOK',
      `Menyimpan ${recordsToSave.length} nilai Kelas ${kelas} · Semester ${semester}`,
      kelas
    );
    setHasUnsaved(false);
    showToast(`${recordsToSave.length} data nilai Kelas ${kelas} berhasil disimpan.`);
  };

  const handleApplyBulk = (e: React.FormEvent) => {
    e.preventDefault();
    if (isScopeLocked) return;

    const updatedDrafts = { ...drafts };
    const records: GradeRecord[] = [];

    visibleStudents.forEach((s) => {
      const cur = updatedDrafts[s.id] ?? { ...EMPTY_DRAFT };
      const next: DraftScores = {
        p1: bulkForm.p1.trim() !== '' ? bulkForm.p1.trim() : cur.p1,
        p2: bulkForm.p2.trim() !== '' ? bulkForm.p2.trim() : cur.p2,
        p3: bulkForm.p3.trim() !== '' ? bulkForm.p3.trim() : cur.p3,
        k1: bulkForm.k1.trim() !== '' ? bulkForm.k1.trim() : cur.k1,
        k2: bulkForm.k2.trim() !== '' ? bulkForm.k2.trim() : cur.k2,
        k3: bulkForm.k3.trim() !== '' ? bulkForm.k3.trim() : cur.k3,
        sasP: bulkForm.sasP.trim() !== '' ? bulkForm.sasP.trim() : cur.sasP,
        sasK: bulkForm.sasK.trim() !== '' ? bulkForm.sasK.trim() : cur.sasK,
      };
      updatedDrafts[s.id] = next;
      records.push(buildGradeRecord(s.id, next, scopeGradesMap[s.id]));
    });

    setDrafts(updatedDrafts);
    upsertGrades(
      records,
      'Input Massal Nilai',
      `Input massal untuk ${records.length} siswa Kelas ${kelas}`,
      kelas
    );
    setBulkModalOpen(false);
    setHasUnsaved(false);
    showToast(`Nilai massal berhasil diterapkan ke ${records.length} siswa.`);
  };

  const handleCopyColumn = (e: React.FormEvent) => {
    e.preventDefault();
    if (isScopeLocked) return;
    const updatedDrafts = { ...drafts };
    const records: GradeRecord[] = [];

    visibleStudents.forEach((s) => {
      const cur = updatedDrafts[s.id] ?? { ...EMPTY_DRAFT };
      const metrics = computeRowMetrics(cur);
      let sourceVal = '';
      if (copySourceCol === 'avgP') {
        sourceVal = metrics.pengetahuan !== null ? String(metrics.pengetahuan) : '';
      } else if (copySourceCol === 'avgK') {
        sourceVal = metrics.keterampilan !== null ? String(metrics.keterampilan) : '';
      } else if (copySourceCol === 'avgSas') {
        sourceVal = metrics.sas !== null ? String(metrics.sas) : '';
      } else {
        sourceVal = cur[copySourceCol];
      }

      if (sourceVal !== '') {
        const next = { ...cur, [copyTargetCol]: sourceVal };
        updatedDrafts[s.id] = next;
        records.push(buildGradeRecord(s.id, next, scopeGradesMap[s.id]));
      }
    });

    setDrafts(updatedDrafts);
    if (records.length > 0) {
      upsertGrades(
        records,
        'Salin Kolom Nilai',
        `Menyalin nilai ${copySourceCol} ke ${copyTargetCol} (${records.length} siswa Kelas ${kelas})`,
        kelas
      );
    }
    setCopyModalOpen(false);
    setHasUnsaved(false);
    showToast('Berhasil menyalin nilai ke kolom tujuan.');
  };

  const handleClearScope = () => {
    if (isScopeLocked) {
      showToast('Buka kunci nilai terlebih dahulu sebelum mengosongkan tabel.', 'error');
      return;
    }
    requestConfirm({
      title: 'Kosongkan Nilai di Tabel Ini?',
      message: `Seluruh nilai pada Kelas ${kelas} Semester ${semester} (${tahunPelajaran}) akan dikosongkan.`,
      confirmLabel: 'Kosongkan Nilai',
      danger: true,
      onConfirm: () => {
        clearGradesForScope({
          kelas,
          semester,
          tahunPelajaran,
        });
      },
    });
  };

  const handleDeleteRow = (studentId: string, studentName: string) => {
    const existing = scopeGradesMap[studentId];
    if (existing?.locked) {
      showToast('Baris nilai sedang dikunci.', 'error');
      return;
    }
    requestConfirm({
      title: 'Hapus Nilai Siswa?',
      message: `Hapus seluruh komponen nilai untuk ${studentName} pada semester ini?`,
      confirmLabel: 'Hapus Nilai',
      danger: true,
      onConfirm: () => {
        if (existing) deleteGradeRecord(existing.id);
        setDrafts((prev) => ({
          ...prev,
          [studentId]: { ...EMPTY_DRAFT },
        }));
      },
    });
  };

  const toggleAutoSave = () => {
    updateSettings({
      ...db.settings,
      autoSaveInputNilai: !db.settings.autoSaveInputNilai,
    });
  };

  const handleKeyNav = (
    e: React.KeyboardEvent<HTMLInputElement>,
    rowIndex: number,
    colIndex: number
  ) => {
    const totalCols = INPUT_COLS.length;
    let nextRow = rowIndex;
    let nextCol = colIndex;
    if (e.key === 'ArrowDown' || e.key === 'Enter') {
      e.preventDefault();
      nextRow = Math.min(visibleStudents.length - 1, rowIndex + 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      nextRow = Math.max(0, rowIndex - 1);
    } else if (
      e.key === 'ArrowRight' &&
      e.currentTarget.selectionStart === e.currentTarget.value.length
    ) {
      nextCol = Math.min(totalCols - 1, colIndex + 1);
    } else if (e.key === 'ArrowLeft' && e.currentTarget.selectionStart === 0) {
      nextCol = Math.max(0, colIndex - 1);
    } else {
      return;
    }

    const nextEl = document.querySelector<HTMLInputElement>(
      `input[data-cell="${nextRow}-${nextCol}"]`
    );
    nextEl?.focus();
    nextEl?.select();
  };

  const disabledInput = isScopeLocked || !editMode;

  return (
    <div className="space-y-5">
      {/* Executive Grading Console Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-emerald-950 to-slate-900 p-5 sm:p-6 text-white shadow-sm">
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-12 h-56 w-56 text-emerald-400/10"
          viewBox="0 0 200 200"
          fill="none"
        >
          <rect x="20" y="20" width="160" height="160" rx="24" stroke="currentColor" strokeWidth="1.5" />
          <rect x="44" y="44" width="112" height="112" rx="16" stroke="currentColor" strokeWidth="1.5" />
          <path d="M20 100H180M100 20V180" stroke="currentColor" strokeWidth="1" strokeDasharray="4 4" />
        </svg>

        <div className="relative z-10 flex flex-col gap-5">
          {/* Top Row: Title & Primary Save/Edit/Lock Actions */}
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-emerald-300">
                <span>Lembar Penilaian Digital PJOK</span>
                <span aria-hidden="true" className="text-emerald-500/60">·</span>
                <span className="text-white/90">Fase {fase}</span>
                <span aria-hidden="true" className="text-emerald-500/60">·</span>
                <span>
                  KKTP Kelas {kelas}:{' '}
                  <strong className="font-mono-num text-amber-300">{kktp}</strong>
                </span>
              </div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-white">
                Input Nilai Peserta Didik Kelas {kelas}
              </h1>
              <p className="text-xs text-slate-300">
                Pengetahuan ({db.settings.bobot.pengetahuan}%) · Keterampilan ({db.settings.bobot.keterampilan}%) · Sumatif Akhir Semester ({db.settings.bobot.sas}%)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleAutoSave}
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  db.settings.autoSaveInputNilai
                    ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                    : 'border-white/15 bg-white/10 text-slate-200 hover:bg-white/15'
                }`}
              >
                <span>
                  Simpan Otomatis: {db.settings.autoSaveInputNilai ? 'Aktif' : 'Nonaktif'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setEditMode((prev) => !prev)}
                disabled={isScopeLocked}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  editMode && !isScopeLocked
                    ? 'border-sky-400/50 bg-sky-500/20 text-sky-100 hover:bg-sky-500/30'
                    : 'border-white/15 bg-white/10 text-slate-200 hover:bg-white/15'
                } disabled:opacity-45`}
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>{editMode ? 'Mode Edit Aktif' : 'Aktifkan Edit'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setLockForScope({ kelas, semester, tahunPelajaran }, !isScopeLocked)
                }
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  isScopeLocked
                    ? 'border-amber-400 bg-amber-400/25 text-amber-200 hover:bg-amber-400/35'
                    : 'border-white/15 bg-white/10 text-slate-200 hover:bg-white/15'
                }`}
              >
                {isScopeLocked ? (
                  <Unlock className="h-3.5 w-3.5" />
                ) : (
                  <Lock className="h-3.5 w-3.5" />
                )}
                <span>{isScopeLocked ? 'Buka Kunci Nilai' : 'Kunci Nilai'}</span>
              </button>

              <button
                type="button"
                onClick={handleSaveAll}
                disabled={isScopeLocked}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-300 disabled:opacity-50 whitespace-nowrap shrink-0 shadow-sm"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{hasUnsaved ? 'Simpan Perubahan*' : 'Simpan Nilai'}</span>
              </button>
            </div>
          </div>

          {/* Bottom Row: Instant Class Tabs 1-6 + Semester Toggle + Tahun Pelajaran */}
          <div className="flex flex-col gap-3 border-t border-white/10 pt-4 lg:flex-row lg:items-center lg:justify-between">
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="tablist"
              aria-label="Pilih Kelas"
            >
              {([1, 2, 3, 4, 5, 6] as KelasNumber[]).map((k) => {
                const isSelected = kelas === k;
                return (
                  <button
                    key={k}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setKelas(k)}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-emerald-500 text-slate-950 shadow-sm'
                        : 'bg-white/10 text-slate-200 hover:bg-white/15 hover:text-white'
                    }`}
                  >
                    Kelas {k}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <div
                className="inline-flex items-center rounded-lg border border-white/15 bg-black/25 p-0.5"
                role="group"
                aria-label="Semester"
              >
                {(['Ganjil', 'Genap'] as const).map((sem) => (
                  <button
                    key={sem}
                    type="button"
                    onClick={() => setActiveSemester(sem)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      semester === sem
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {sem}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-black/25 px-2.5 py-1">
                <span className="text-[11px] font-medium text-slate-300 whitespace-nowrap">
                  TA
                </span>
                <input
                  type="text"
                  value={tahunPelajaran}
                  onChange={(e) => setTahunPelajaran(e.target.value)}
                  aria-label="Tahun Pelajaran"
                  className="font-mono-num w-24 bg-transparent text-xs font-semibold text-white focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Telemetry Bar (Computed Real-Time as Teacher Types) */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
          <div className="text-[11px] font-semibold text-slate-500">Progres Pengisian</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="font-mono-num text-xl font-bold text-slate-900">
              {liveTelemetry.filledCount}
            </span>
            <span className="font-mono-num text-xs text-slate-400">
              / {liveTelemetry.total} siswa
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-blue-600 transition-all duration-200"
              style={{
                width: `${
                  liveTelemetry.total > 0
                    ? (liveTelemetry.filledCount / liveTelemetry.total) * 100
                    : 0
                }%`,
              }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
          <div className="text-[11px] font-semibold text-slate-500">Rata-rata Kelas {kelas}</div>
          <div className="font-mono-num mt-1 text-xl font-bold text-blue-700">
            {liveTelemetry.avg > 0 ? liveTelemetry.avg.toFixed(1) : '-'}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Batas KKTP:{' '}
            <strong className="font-mono-num text-slate-700">{kktp}</strong>
          </div>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 px-4 py-3.5">
          <div className="text-[11px] font-semibold text-emerald-800">Tuntas Belajar</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono-num text-xl font-bold text-emerald-700">
              {liveTelemetry.tuntasPct.toFixed(1)}%
            </span>
            <span className="font-mono-num text-xs font-medium text-emerald-700/80">
              ({liveTelemetry.tuntasCount} siswa)
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-600">
            Belum tuntas:{' '}
            <strong className="font-mono-num text-rose-600">
              {liveTelemetry.belumCount}
            </strong>{' '}
            siswa
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
          <div className="text-[11px] font-semibold text-slate-500">Rumus Nilai Akhir</div>
          <div className="font-mono-num mt-1.5 text-xs font-bold text-slate-800">
            {db.settings.bobot.pengetahuan}% P + {db.settings.bobot.keterampilan}% K +{' '}
            {db.settings.bobot.sas}% SAS
          </div>
          <div className="mt-1.5 text-[11px] text-slate-500">
            {editMode && !isScopeLocked ? 'Siap input langsung' : 'Mode baca / terkunci'}
          </div>
        </div>
      </section>

      {/* Unified Spreadsheet Toolbar */}
      <section className="rounded-xl border border-slate-200 bg-white p-3.5 sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Search + Status Filter Tabs */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama / NIS siswa..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50/70 py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              {(
                [
                  { id: 'all', label: `Semua (${liveTelemetry.total})` },
                  { id: 'tuntas', label: `Tuntas (${liveTelemetry.tuntasCount})` },
                  { id: 'belum', label: `Remedial (${liveTelemetry.belumCount})` },
                  { id: 'kosong', label: `Kosong (${liveTelemetry.kosongCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    statusFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Batch Tools & Exports */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isScopeLocked}
              onClick={() => setBulkModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50/50 disabled:opacity-45 whitespace-nowrap"
            >
              <Layers className="h-3.5 w-3.5 text-blue-600" />
              <span>Input Massal</span>
            </button>

            <button
              type="button"
              disabled={isScopeLocked}
              onClick={() => setCopyModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50/50 disabled:opacity-45 whitespace-nowrap"
            >
              <Copy className="h-3.5 w-3.5 text-blue-600" />
              <span>Salin Nilai</span>
            </button>

            <button
              type="button"
              disabled={isScopeLocked}
              onClick={handleClearScope}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 transition-colors hover:border-rose-200 hover:bg-rose-50 disabled:opacity-45 whitespace-nowrap"
            >
              <Eraser className="h-3.5 w-3.5" />
              <span>Kosongkan</span>
            </button>

            <div className="h-5 w-px bg-slate-200 hidden sm:block" aria-hidden="true" />

            <button
              type="button"
              onClick={() =>
                exportGradesToExcel(
                  allClassStudents,
                  scopeGradesMap,
                  { kelas, semester, tahunPelajaran },
                  db.school
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-1.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 whitespace-nowrap"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
              <span>Ekspor Excel</span>
            </button>

            <button
              type="button"
              onClick={() =>
                exportDaftarNilaiPDF(
                  allClassStudents,
                  scopeGradesMap,
                  { kelas, semester, tahunPelajaran },
                  db.school,
                  db.settings.ukuranKertasDefault
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              <FileDown className="h-3.5 w-3.5 text-rose-600" />
              <span>PDF</span>
            </button>
          </div>
        </div>
      </section>

      {/* Lock Banner */}
      {isScopeLocked && (
        <div className="flex items-center justify-between rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950">
          <div className="flex items-center gap-2 font-medium">
            <Lock className="h-4 w-4 text-amber-700 shrink-0" />
            <span>
              Nilai Kelas {kelas} Semester {semester} sedang dikunci untuk finalisasi. Klik tombol{' '}
              <strong>Buka Kunci Nilai</strong> di bagian kanan atas apabila perlu melakukan revisi.
            </span>
          </div>
        </div>
      )}

      {/* High-Precision Spreadsheet Grid */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        {visibleStudents.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-700">
              Tidak ada peserta didik pada Kelas {kelas} yang sesuai filter.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Coba hapus kata kunci pencarian atau pilih filter &ldquo;Semua&rdquo;.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-bold text-slate-800">
                  <th
                    rowSpan={2}
                    className="sticky left-0 z-20 w-11 border-r border-slate-200 bg-slate-100 px-2.5 py-2.5 text-center"
                  >
                    No
                  </th>
                  <th
                    rowSpan={2}
                    className="sticky left-11 z-20 min-w-[175px] border-r border-slate-200 bg-slate-100 px-3 py-2.5"
                  >
                    Nama Peserta Didik
                  </th>
                  <th
                    rowSpan={2}
                    className="w-28 border-r border-slate-200 bg-slate-50 px-2.5 py-2.5 text-slate-600"
                  >
                    NIS / NISN
                  </th>
                  <th
                    colSpan={4}
                    className="border-r border-t-2 border-t-blue-600 border-r-slate-200 bg-blue-50/80 px-2 py-2 text-center text-blue-950"
                  >
                    Pengetahuan ({db.settings.bobot.pengetahuan}%)
                  </th>
                  <th
                    colSpan={4}
                    className="border-r border-t-2 border-t-emerald-600 border-r-slate-200 bg-emerald-50/80 px-2 py-2 text-center text-emerald-950"
                  >
                    Keterampilan / Praktik ({db.settings.bobot.keterampilan}%)
                  </th>
                  <th
                    colSpan={3}
                    className="border-r border-t-2 border-t-indigo-600 border-r-slate-200 bg-indigo-50/70 px-2 py-2 text-center text-indigo-950"
                  >
                    Sumatif Akhir Semester ({db.settings.bobot.sas}%)
                  </th>
                  <th
                    rowSpan={2}
                    className="w-16 border-r border-t-2 border-t-amber-500 border-r-slate-200 bg-amber-50/80 px-2.5 py-2 text-center text-amber-950"
                  >
                    Nilai Akhir
                  </th>
                  <th
                    rowSpan={2}
                    className="min-w-[115px] border-r border-slate-200 bg-slate-50 px-2.5 py-2"
                  >
                    Predikat
                  </th>
                  <th
                    rowSpan={2}
                    className="w-28 border-r border-slate-200 bg-slate-50 px-2.5 py-2"
                  >
                    Keterangan
                  </th>
                  <th rowSpan={2} className="w-12 bg-slate-50 px-2 py-2 text-center">
                    Hapus
                  </th>
                </tr>

                <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="w-14 bg-blue-50/40 px-1.5 py-1.5 text-center">P1</th>
                  <th className="w-14 bg-blue-50/40 px-1.5 py-1.5 text-center">P2</th>
                  <th className="w-14 bg-blue-50/40 px-1.5 py-1.5 text-center">P3</th>
                  <th className="w-14 border-r border-slate-200 bg-blue-100/60 px-2 py-1.5 text-center text-blue-900">
                    Rata2
                  </th>

                  <th className="w-14 bg-emerald-50/40 px-1.5 py-1.5 text-center">K1</th>
                  <th className="w-14 bg-emerald-50/40 px-1.5 py-1.5 text-center">K2</th>
                  <th className="w-14 bg-emerald-50/40 px-1.5 py-1.5 text-center">K3</th>
                  <th className="w-14 border-r border-slate-200 bg-emerald-100/60 px-2 py-1.5 text-center text-emerald-900">
                    Rata2
                  </th>

                  <th className="w-20 bg-indigo-50/40 px-1.5 py-1.5 text-center">Pengetahuan</th>
                  <th className="w-20 bg-indigo-50/40 px-1.5 py-1.5 text-center">Keterampilan</th>
                  <th className="w-14 border-r border-slate-200 bg-indigo-100/60 px-2 py-1.5 text-center text-indigo-900">
                    Rata2
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {visibleStudents.map((s, rowIdx) => {
                  const d = drafts[s.id] ?? EMPTY_DRAFT;
                  const m = computeRowMetrics(d);

                  const renderCell = (
                    colKey: keyof DraftScores,
                    colIdx: number,
                    focusRingClass: string,
                    widthClass = 'w-14'
                  ) => (
                    <td key={colKey} className="px-1 py-1.5 text-center">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="0.5"
                        disabled={disabledInput}
                        data-cell={`${rowIdx}-${colIdx}`}
                        value={d[colKey]}
                        placeholder="·"
                        onChange={(e) => handleCellChange(s.id, colKey, e.target.value)}
                        onKeyDown={(e) => handleKeyNav(e, rowIdx, colIdx)}
                        className={`no-spinner font-mono-num ${widthClass} rounded-md border border-slate-200/90 bg-white px-1.5 py-1.5 text-right text-xs font-medium text-slate-900 placeholder:text-center placeholder:text-slate-300 transition-colors focus:outline-none ${focusRingClass} disabled:bg-slate-50 disabled:text-slate-400`}
                      />
                    </td>
                  );

                  return (
                    <tr
                      key={s.id}
                      className="group transition-colors hover:bg-emerald-50/25"
                    >
                      <td className="sticky left-0 z-10 font-mono-num border-r border-slate-200 bg-white px-2.5 py-2 text-center text-slate-500 group-hover:bg-emerald-50/40">
                        {rowIdx + 1}
                      </td>
                      <td className="sticky left-11 z-10 border-r border-slate-200 bg-white px-3 py-2 font-semibold text-slate-900 whitespace-nowrap group-hover:bg-emerald-50/40">
                        {s.nama}
                      </td>
                      <td className="font-mono-num border-r border-slate-100 px-2.5 py-2 text-slate-500 whitespace-nowrap">
                        {s.nis}
                      </td>

                      {/* Pengetahuan P1, P2, P3 + Rata2 */}
                      {renderCell('p1', 0, 'focus:border-blue-500 focus:bg-blue-50/40 focus:ring-2 focus:ring-blue-500/15')}
                      {renderCell('p2', 1, 'focus:border-blue-500 focus:bg-blue-50/40 focus:ring-2 focus:ring-blue-500/15')}
                      {renderCell('p3', 2, 'focus:border-blue-500 focus:bg-blue-50/40 focus:ring-2 focus:ring-blue-500/15')}
                      <td className="font-mono-num border-r border-slate-200 bg-blue-50/35 px-2 py-2 text-right font-bold text-blue-900">
                        {m.pengetahuan !== null ? m.pengetahuan : '-'}
                      </td>

                      {/* Keterampilan K1, K2, K3 + Rata2 */}
                      {renderCell('k1', 3, 'focus:border-emerald-500 focus:bg-emerald-50/40 focus:ring-2 focus:ring-emerald-500/15')}
                      {renderCell('k2', 4, 'focus:border-emerald-500 focus:bg-emerald-50/40 focus:ring-2 focus:ring-emerald-500/15')}
                      {renderCell('k3', 5, 'focus:border-emerald-500 focus:bg-emerald-50/40 focus:ring-2 focus:ring-emerald-500/15')}
                      <td className="font-mono-num border-r border-slate-200 bg-emerald-50/35 px-2 py-2 text-right font-bold text-emerald-900">
                        {m.keterampilan !== null ? m.keterampilan : '-'}
                      </td>

                      {/* Sumatif Akhir Semester */}
                      {renderCell('sasP', 6, 'focus:border-indigo-500 focus:bg-indigo-50/40 focus:ring-2 focus:ring-indigo-500/15', 'w-16')}
                      {renderCell('sasK', 7, 'focus:border-indigo-500 focus:bg-indigo-50/40 focus:ring-2 focus:ring-indigo-500/15', 'w-16')}
                      <td className="font-mono-num border-r border-slate-200 bg-indigo-50/35 px-2 py-2 text-right font-bold text-indigo-900">
                        {m.sas !== null ? m.sas : '-'}
                      </td>

                      {/* Nilai Akhir */}
                      <td
                        className={`font-mono-num border-r border-slate-200 px-2.5 py-2 text-center text-sm font-extrabold ${
                          m.nilaiAkhir === null
                            ? 'bg-slate-50/50 text-slate-400'
                            : m.keterangan === 'Tuntas'
                            ? 'bg-emerald-50/70 text-emerald-800'
                            : 'bg-rose-50/70 text-rose-700'
                        }`}
                      >
                        {m.nilaiAkhir !== null ? m.nilaiAkhir : '-'}
                      </td>

                      {/* Predikat */}
                      <td className="border-r border-slate-100 px-2.5 py-2 text-xs font-medium text-slate-700 whitespace-nowrap">
                        {m.predikat}
                      </td>

                      {/* Keterangan */}
                      <td className="border-r border-slate-100 px-2.5 py-2 text-xs font-semibold whitespace-nowrap">
                        {m.keterangan === 'Tuntas' ? (
                          <span className="inline-flex items-center gap-1.5 text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                            <span>Tuntas</span>
                          </span>
                        ) : m.keterangan === 'Belum Tuntas' ? (
                          <span className="inline-flex items-center gap-1.5 text-rose-600">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                            <span>Belum Tuntas</span>
                          </span>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>

                      {/* Hapus */}
                      <td className="px-2 py-2 text-center">
                        <button
                          type="button"
                          disabled={isScopeLocked}
                          onClick={() => handleDeleteRow(s.id, s.nama)}
                          title="Hapus nilai siswa"
                          className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Spreadsheet Footer Shortcut Hint */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/80 px-4 py-2.5 text-[11px] text-slate-500">
          <div className="flex items-center gap-2">
            <Keyboard className="h-3.5 w-3.5 text-slate-400" />
            <span>
              Navigasi cepat: tekan tombol panah (<strong className="font-mono-num">↑ ↓ ← →</strong>) atau <strong className="font-mono-num">Enter</strong> untuk berpindah sel nilai (0–100).
            </span>
          </div>
          <div className="font-mono-num text-slate-600">
            Menampilkan {visibleStudents.length} dari {allClassStudents.length} siswa
          </div>
        </div>
      </section>

      {/* Modal Input Massal */}
      {bulkModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between bg-slate-900 px-6 py-4 text-white">
              <div>
                <h3 className="font-display text-base font-bold">
                  Input Massal Nilai Kelas {kelas}
                </h3>
                <p className="text-xs text-slate-300">
                  Terapkan nilai serentak ke {visibleStudents.length} siswa yang ditampilkan
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBulkModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleApplyBulk} className="p-6 space-y-4">
              <p className="text-xs text-slate-500">
                Isi kolom nilai (0–100) yang ingin diterapkan. Kolom yang dibiarkan kosong tidak akan menimpa nilai siswa yang sudah ada.
              </p>

              <div>
                <div className="text-xs font-bold text-blue-900 mb-1.5">Pengetahuan (P1–P3)</div>
                <div className="grid grid-cols-3 gap-2.5">
                  {(['p1', 'p2', 'p3'] as const).map((k, idx) => (
                    <input
                      key={k}
                      type="number"
                      min={0}
                      max={100}
                      value={bulkForm[k]}
                      onChange={(e) => setBulkForm((p) => ({ ...p, [k]: e.target.value }))}
                      placeholder={`P${idx + 1}`}
                      className="no-spinner font-mono-num w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-bold text-emerald-900 mb-1.5">
                  Keterampilan / Praktik (K1–K3)
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {(['k1', 'k2', 'k3'] as const).map((k, idx) => (
                    <input
                      key={k}
                      type="number"
                      min={0}
                      max={100}
                      value={bulkForm[k]}
                      onChange={(e) => setBulkForm((p) => ({ ...p, [k]: e.target.value }))}
                      placeholder={`K${idx + 1}`}
                      className="no-spinner font-mono-num w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-bold text-indigo-900 mb-1.5">
                  Sumatif Akhir Semester
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={bulkForm.sasP}
                    onChange={(e) => setBulkForm((p) => ({ ...p, sasP: e.target.value }))}
                    placeholder="SAS Pengetahuan"
                    className="no-spinner font-mono-num w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  />
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={bulkForm.sasK}
                    onChange={(e) => setBulkForm((p) => ({ ...p, sasK: e.target.value }))}
                    placeholder="SAS Keterampilan"
                    className="no-spinner font-mono-num w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setBulkModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  Terapkan ke Semua Siswa
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Salin Nilai */}
      {copyModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between bg-slate-900 px-5 py-4 text-white">
              <h3 className="font-display text-base font-bold">Salin Kolom Nilai</h3>
              <button
                type="button"
                onClick={() => setCopyModalOpen(false)}
                className="rounded-lg p-1 text-slate-300 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCopyColumn} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Salin Dari Kolom
                </label>
                <select
                  value={copySourceCol}
                  onChange={(e) => setCopySourceCol(e.target.value as CopySourceKey)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                >
                  <option value="avgP">Rata-rata Pengetahuan</option>
                  <option value="avgK">Rata-rata Keterampilan / Praktik</option>
                  <option value="avgSas">Rata-rata Sumatif Akhir Semester</option>
                  <option value="p1">Pengetahuan P1</option>
                  <option value="p2">Pengetahuan P2</option>
                  <option value="p3">Pengetahuan P3</option>
                  <option value="k1">Keterampilan K1</option>
                  <option value="k2">Keterampilan K2</option>
                  <option value="k3">Keterampilan K3</option>
                  <option value="sasP">SAS Pengetahuan</option>
                  <option value="sasK">SAS Keterampilan</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ke Kolom Tujuan
                </label>
                <select
                  value={copyTargetCol}
                  onChange={(e) => setCopyTargetCol(e.target.value as keyof DraftScores)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                >
                  <option value="sasP">SAS Pengetahuan</option>
                  <option value="sasK">SAS Keterampilan</option>
                  <option value="p1">Pengetahuan P1</option>
                  <option value="p2">Pengetahuan P2</option>
                  <option value="p3">Pengetahuan P3</option>
                  <option value="k1">Keterampilan K1</option>
                  <option value="k2">Keterampilan K2</option>
                  <option value="k3">Keterampilan K3</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setCopyModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Salin Sekarang
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
