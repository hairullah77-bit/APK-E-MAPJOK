import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ClipboardPaste,
  Download,
  FileSpreadsheet,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { GenderType, KelasNumber, Student } from '../types/pjok';
import {
  downloadStudentExcelTemplate,
  parseStudentsFromExcel,
  parseStudentsFromPastedText,
} from '../utils/excel';

interface ImportStudentsExcelModalProps {
  open: boolean;
  onClose: () => void;
  defaultKelas: KelasNumber;
  lockedKelas?: KelasNumber;
  existingStudents: Student[];
  onConfirmImport: (students: Omit<Student, 'id'>[]) => void;
}

interface PreviewRow extends Omit<Student, 'id'> {
  rowKey: string;
  selected: boolean;
}

type ImportMode = 'file' | 'paste';

export const ImportStudentsExcelModal: React.FC<ImportStudentsExcelModalProps> = ({
  open,
  onClose,
  defaultKelas,
  lockedKelas,
  existingStudents,
  onConfirmImport,
}) => {
  const [mode, setMode] = useState<ImportMode>('file');
  const [targetKelas, setTargetKelas] = useState<KelasNumber>(lockedKelas ?? defaultKelas);
  const [forceTargetKelas, setForceTargetKelas] = useState<boolean>(Boolean(lockedKelas));
  const [skipDuplicates, setSkipDuplicates] = useState<boolean>(true);
  const [dragActive, setDragActive] = useState(false);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [activeSheet, setActiveSheet] = useState<string>('');
  const [detectedColumns, setDetectedColumns] = useState<string[]>([]);
  const [parseErrors, setParseErrors] = useState<string[]>([]);

  const [pasteText, setPasteText] = useState('');
  const [previewRows, setPreviewRows] = useState<PreviewRow[]>([]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const existingNamesByKelas = useMemo(() => {
    const map = new Map<KelasNumber, Set<string>>();
    ([1, 2, 3, 4, 5, 6] as KelasNumber[]).forEach((k) => map.set(k, new Set()));
    existingStudents.forEach((s) => {
      map.get(s.kelas)?.add(s.nama.trim().toLowerCase());
    });
    return map;
  }, [existingStudents]);

  if (!open) return null;

  const toPreviewRows = (
    items: Omit<Student, 'id'>[],
    overrideKelas: boolean,
    kOverride: KelasNumber
  ): PreviewRow[] => {
    return items.map((item, idx) => {
      const kelasFinal = overrideKelas ? kOverride : item.kelas;
      const isDup =
        existingNamesByKelas.get(kelasFinal)?.has(item.nama.trim().toLowerCase()) ?? false;
      return {
        ...item,
        kelas: kelasFinal,
        rowKey: `imp-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        selected: !(skipDuplicates && isDup),
      };
    });
  };

  const processExcelFile = async (
    file: File,
    preferredSheet?: string,
    kelasFallback: KelasNumber = targetKelas,
    overrideAll: boolean = forceTargetKelas
  ) => {
    setSelectedFile(file);
    setParseErrors([]);
    try {
      const res = await parseStudentsFromExcel(file, kelasFallback, preferredSheet);
      setSheetNames(res.sheetNames);
      setActiveSheet(res.activeSheet);
      setDetectedColumns(res.detectedColumns);
      setParseErrors(res.errors);
      setPreviewRows(toPreviewRows(res.students, overrideAll, kelasFallback));
    } catch {
      setParseErrors([
        'Gagal membaca file Excel. Pastikan file berformat .xlsx, .xls, atau .csv yang valid.',
      ]);
      setPreviewRows([]);
    }
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processExcelFile(file);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processExcelFile(file);
    }
  };

  const handleSheetChange = (sheet: string) => {
    setActiveSheet(sheet);
    if (selectedFile) {
      void processExcelFile(selectedFile, sheet);
    }
  };

  const handleTargetKelasChange = (nextK: KelasNumber) => {
    setTargetKelas(nextK);
    if (selectedFile && mode === 'file') {
      void processExcelFile(selectedFile, activeSheet || undefined, nextK, forceTargetKelas);
    } else if (previewRows.length > 0 && forceTargetKelas) {
      setPreviewRows((prev) => prev.map((r) => ({ ...r, kelas: nextK })));
    }
  };

  const handleForceKelasToggle = (checked: boolean) => {
    setForceTargetKelas(checked);
    if (checked) {
      setPreviewRows((prev) => prev.map((r) => ({ ...r, kelas: targetKelas })));
    } else if (selectedFile && mode === 'file') {
      void processExcelFile(selectedFile, activeSheet || undefined, targetKelas, false);
    }
  };

  const handleParsePaste = () => {
    setParseErrors([]);
    const existingCount = existingStudents.filter((s) => s.kelas === targetKelas).length;
    const parsed = parseStudentsFromPastedText(pasteText, targetKelas, existingCount + 1);
    if (parsed.length === 0) {
      setParseErrors(['Belum ada nama siswa yang terbaca dari teks yang ditempel.']);
      setPreviewRows([]);
      return;
    }
    setDetectedColumns(['Tempel Langsung dari Excel']);
    setPreviewRows(toPreviewRows(parsed, forceTargetKelas, targetKelas));
  };

  const updateRowField = <K extends keyof PreviewRow>(
    rowKey: string,
    field: K,
    value: PreviewRow[K]
  ) => {
    setPreviewRows((prev) =>
      prev.map((r) => (r.rowKey === rowKey ? { ...r, [field]: value } : r))
    );
  };

  const removeRow = (rowKey: string) => {
    setPreviewRows((prev) => prev.filter((r) => r.rowKey !== rowKey));
  };

  const selectedCount = previewRows.filter((r) => r.selected && r.nama.trim() !== '').length;

  const toggleAllRows = (checked: boolean) => {
    setPreviewRows((prev) => prev.map((r) => ({ ...r, selected: checked })));
  };

  const handleSubmitImport = () => {
    const ready: Omit<Student, 'id'>[] = previewRows
      .filter((r) => r.selected && r.nama.trim() !== '')
      .map(({ nis, nama, kelas, jenisKelamin, noAbsen }) => ({
        nis: nis.trim() || `NIS-${kelas}-${String(noAbsen).padStart(3, '0')}`,
        nama: nama.trim(),
        kelas,
        jenisKelamin,
        noAbsen: Number(noAbsen) || 1,
      }));

    if (ready.length === 0) return;
    onConfirmImport(ready);
    setPreviewRows([]);
    setSelectedFile(null);
    setPasteText('');
    setParseErrors([]);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Alat Impor Data Peserta Didik (Excel)
              </h3>
              <p className="text-xs text-slate-500">
                Unggah file Excel (.xlsx/.xls/.csv) atau tempel langsung daftar nama siswa dari Microsoft Excel.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Mode Tabs & Template Download */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="inline-flex rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setMode('file')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  mode === 'file'
                    ? 'bg-white text-emerald-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Upload File Excel</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('paste')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  mode === 'paste'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ClipboardPaste className="h-3.5 w-3.5" />
                <span>Tempel Nama dari Excel</span>
              </button>
            </div>

            <button
              type="button"
              onClick={downloadStudentExcelTemplate}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5 text-blue-600" />
              <span>Unduh Template Excel (.xlsx)</span>
            </button>
          </div>

          {/* Target Class & Options Bar */}
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 md:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kelas Tujuan Default
              </label>
              <select
                value={targetKelas}
                disabled={Boolean(lockedKelas)}
                onChange={(e) => handleTargetKelasChange(Number(e.target.value) as KelasNumber)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-emerald-500 focus:outline-none disabled:bg-slate-100"
              >
                {([1, 2, 3, 4, 5, 6] as KelasNumber[]).map((k) => (
                  <option key={k} value={k}>
                    Kelas {k}
                  </option>
                ))}
              </select>
            </div>

            {mode === 'file' && sheetNames.length > 1 && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Pilih Sheet Excel
                </label>
                <select
                  value={activeSheet}
                  onChange={(e) => handleSheetChange(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-emerald-500 focus:outline-none"
                >
                  {sheetNames.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex flex-col justify-center gap-2 md:col-span-2">
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={forceTargetKelas}
                  disabled={Boolean(lockedKelas)}
                  onChange={(e) => handleForceKelasToggle(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span>
                  Terapkan <strong>Kelas {targetKelas}</strong> untuk seluruh siswa yang diimpor
                </span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={skipDuplicates}
                  onChange={(e) => setSkipDuplicates(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span>Otomatis batalkan centang siswa yang namanya sudah terdaftar di kelas</span>
              </label>
            </div>
          </div>

          {/* Input Source Area */}
          {mode === 'file' ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
                dragActive
                  ? 'border-emerald-500 bg-emerald-50/70'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFilePick}
                className="hidden"
              />
              <Upload className="mx-auto h-8 w-8 text-emerald-600" />
              <div className="mt-2 text-sm font-semibold text-slate-900">
                {selectedFile
                  ? `File dipilih: ${selectedFile.name}`
                  : 'Seret file Excel ke sini, atau klik tombol di bawah'}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Mendukung format <strong>.xlsx, .xls, .csv</strong>. Dapat membaca file Dapodik/template sekolah maupun daftar nama siswa sederhana (1 kolom nama saja).
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>{selectedFile ? 'Ganti File Excel' : 'Pilih File Excel'}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-600">
                Salin kolom nama siswa (atau baris tabel berisi No, NIS, Nama, L/P) dari Microsoft Excel lalu tempel di bawah ini:
              </div>
              <textarea
                rows={5}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder={'Contoh satu nama per baris:\nAhmad Dani\nBunga Citra\nChandra Wijaya\n\nAtau tempel langsung baris dari Excel (No [Tab] NIS [Tab] Nama [Tab] L/P)'}
                className="w-full rounded-lg border border-slate-200 p-3 font-mono-num text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleParsePaste}
                  disabled={!pasteText.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
                >
                  <ClipboardPaste className="h-3.5 w-3.5" />
                  <span>Proses & Pratinjau Daftar Nama</span>
                </button>
              </div>
            </div>
          )}

          {/* Warnings */}
          {parseErrors.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                <span>Catatan Pembacaan File:</span>
              </div>
              <ul className="mt-1 list-disc pl-6 space-y-0.5">
                {parseErrors.slice(0, 6).map((err, idx) => (
                  <li key={idx}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Editable Preview Table */}
          {previewRows.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-slate-600">
                  Terbaca <strong className="font-mono-num text-slate-900">{previewRows.length}</strong> baris ·{' '}
                  <strong className="font-mono-num text-emerald-700">{selectedCount}</strong> siap diimpor
                  {detectedColumns.length > 0 && (
                    <span className="ml-2 text-slate-400">
                      (Kolom: {detectedColumns.slice(0, 5).join(', ')})
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => toggleAllRows(true)}
                    className="font-semibold text-blue-600 hover:underline"
                  >
                    Pilih Semua
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={() => toggleAllRows(false)}
                    className="font-semibold text-slate-500 hover:underline"
                  >
                    Batal Semua
                  </button>
                </div>
              </div>

              <div className="max-h-72 overflow-auto rounded-xl border border-slate-200">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                    <tr>
                      <th className="px-2.5 py-2 text-center w-9">Pilih</th>
                      <th className="px-2 py-2 text-center w-16">Absen</th>
                      <th className="px-2 py-2 w-32">NIS / NISN</th>
                      <th className="px-2 py-2 min-w-[180px]">Nama Lengkap Siswa</th>
                      <th className="px-2 py-2 w-24">Kelas</th>
                      <th className="px-2 py-2 w-20 text-center">L / P</th>
                      <th className="px-2 py-2 text-center w-10">Hapus</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {previewRows.map((row) => {
                      const isDup =
                        existingNamesByKelas
                          .get(row.kelas)
                          ?.has(row.nama.trim().toLowerCase()) ?? false;

                      return (
                        <tr
                          key={row.rowKey}
                          className={row.selected ? 'bg-white' : 'bg-slate-50/70 opacity-65'}
                        >
                          <td className="px-2.5 py-1.5 text-center">
                            <input
                              type="checkbox"
                              checked={row.selected}
                              onChange={(e) =>
                                updateRowField(row.rowKey, 'selected', e.target.checked)
                              }
                              className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                            />
                          </td>
                          <td className="px-2 py-1.5">
                            <input
                              type="number"
                              min={1}
                              max={99}
                              value={row.noAbsen}
                              onChange={(e) =>
                                updateRowField(
                                  row.rowKey,
                                  'noAbsen',
                                  Number(e.target.value) || 1
                                )
                              }
                              className="font-mono-num w-14 rounded border border-slate-200 px-1.5 py-1 text-center text-xs"
                            />
                          </td>
                          <td className="px-2 py-1.5">
                            <input
                              type="text"
                              value={row.nis}
                              onChange={(e) =>
                                updateRowField(row.rowKey, 'nis', e.target.value)
                              }
                              className="font-mono-num w-full rounded border border-slate-200 px-2 py-1 text-xs"
                            />
                          </td>
                          <td className="px-2 py-1.5">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={row.nama}
                                onChange={(e) =>
                                  updateRowField(row.rowKey, 'nama', e.target.value)
                                }
                                className="w-full rounded border border-slate-200 px-2 py-1 text-xs font-medium text-slate-900"
                              />
                              {isDup && (
                                <span
                                  title="Nama siswa sudah ada di kelas ini"
                                  className="shrink-0 text-[10px] font-semibold text-amber-700"
                                >
                                  (Ada)
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-2 py-1.5">
                            <select
                              value={row.kelas}
                              disabled={Boolean(lockedKelas)}
                              onChange={(e) =>
                                updateRowField(
                                  row.rowKey,
                                  'kelas',
                                  Number(e.target.value) as KelasNumber
                                )
                              }
                              className="w-full rounded border border-slate-200 px-1.5 py-1 text-xs"
                            >
                              {([1, 2, 3, 4, 5, 6] as KelasNumber[]).map((k) => (
                                <option key={k} value={k}>
                                  Kls {k}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-2 py-1.5 text-center">
                            <select
                              value={row.jenisKelamin}
                              onChange={(e) =>
                                updateRowField(
                                  row.rowKey,
                                  'jenisKelamin',
                                  e.target.value as GenderType
                                )
                              }
                              className="rounded border border-slate-200 px-2 py-1 text-xs font-semibold"
                            >
                              <option value="L">L</option>
                              <option value="P">P</option>
                            </select>
                          </td>
                          <td className="px-2 py-1.5 text-center">
                            <button
                              type="button"
                              onClick={() => removeRow(row.rowKey)}
                              className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                              title="Hapus baris"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <div className="text-xs text-slate-500">
            Data yang diimpor dapat diedit kapan saja di halaman Data Peserta Didik.
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={selectedCount === 0}
              onClick={handleSubmitImport}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
            >
              <Check className="h-4 w-4" />
              <span>Impor {selectedCount} Peserta Didik</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
