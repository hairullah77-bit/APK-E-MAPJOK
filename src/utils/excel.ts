import * as XLSX from 'xlsx';
import {
  GenderType,
  GradeRecord,
  KelasNumber,
  SchoolIdentity,
  Student,
} from '../types/pjok';
import { ClassRecapStats, StudentRecapRow } from './calculations';

export function downloadStudentExcelTemplate(): void {
  const wb = XLSX.utils.book_new();
  const sampleRows = [
    {
      'No Absen': 1,
      'NIS/NISN': '0012345601',
      'Nama Lengkap': 'Andi Pratama',
      Kelas: 1,
      'Jenis Kelamin (L/P)': 'L',
    },
    {
      'No Absen': 2,
      'NIS/NISN': '0012345602',
      'Nama Lengkap': 'Siti Nurhaliza',
      Kelas: 1,
      'Jenis Kelamin (L/P)': 'P',
    },
  ];
  const ws = XLSX.utils.json_to_sheet(sampleRows);
  ws['!cols'] = [
    { wch: 10 },
    { wch: 18 },
    { wch: 28 },
    { wch: 10 },
    { wch: 22 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Template_Siswa');

  const infoRows = [
    { Kolom: 'No Absen', Keterangan: 'Angka urut absen siswa (contoh: 1, 2, 3)' },
    { Kolom: 'NIS/NISN', Keterangan: 'Nomor Induk Siswa / NISN' },
    { Kolom: 'Nama Lengkap', Keterangan: 'Nama lengkap peserta didik' },
    { Kolom: 'Kelas', Keterangan: 'Angka kelas 1 sampai 6' },
    { Kolom: 'Jenis Kelamin (L/P)', Keterangan: 'Isi L untuk Laki-laki atau P untuk Perempuan' },
  ];
  const wsInfo = XLSX.utils.json_to_sheet(infoRows);
  wsInfo['!cols'] = [{ wch: 24 }, { wch: 52 }];
  XLSX.utils.book_append_sheet(wb, wsInfo, 'Petunjuk_Pengisian');

  XLSX.writeFile(wb, 'Template_Import_Peserta_Didik_PJOK.xlsx');
}

export interface ParsedStudentImportResult {
  students: Omit<Student, 'id'>[];
  errors: string[];
  sheetNames: string[];
  activeSheet: string;
  detectedColumns: string[];
}

export async function parseStudentsFromExcel(
  file: File,
  defaultKelas: KelasNumber = 1,
  preferredSheet?: string
): Promise<ParsedStudentImportResult> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheetNames = wb.SheetNames;

  if (sheetNames.length === 0) {
    return {
      students: [],
      errors: ['File Excel tidak memiliki sheet yang valid.'],
      sheetNames: [],
      activeSheet: '',
      detectedColumns: [],
    };
  }

  const activeSheet =
    preferredSheet && sheetNames.includes(preferredSheet) ? preferredSheet : sheetNames[0];
  const sheet = wb.Sheets[activeSheet];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });

  const nonEmptyRows = matrix
    .map((row, idx) => ({ row: Array.isArray(row) ? row : [], origRowNum: idx + 1 }))
    .filter(({ row }) => row.some((cell) => String(cell ?? '').trim() !== ''));

  if (nonEmptyRows.length === 0) {
    return {
      students: [],
      errors: ['Sheet Excel yang dipilih masih kosong.'],
      sheetNames,
      activeSheet,
      detectedColumns: [],
    };
  }

  const normText = (val: unknown) =>
    String(val ?? '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');

  const isNamaHeader = (norm: string) =>
    (norm.includes('nama') &&
      !norm.includes('kelas') &&
      !norm.includes('sekolah') &&
      !norm.includes('wali') &&
      !norm.includes('guru')) ||
    norm === 'pesertadidik' ||
    norm === 'siswa' ||
    norm === 'murid';

  const isNisHeader = (norm: string) =>
    norm.includes('nisn') ||
    norm === 'nis' ||
    norm.startsWith('nis') ||
    norm.includes('nipd') ||
    norm.includes('nomorinduk');

  const isKelasHeader = (norm: string) =>
    norm === 'kelas' ||
    norm === 'kls' ||
    norm.includes('rombel') ||
    norm.includes('tingkat');

  const isJkHeader = (norm: string) =>
    norm.includes('jeniskelamin') ||
    norm.includes('kelamin') ||
    norm === 'jk' ||
    norm === 'gender' ||
    norm === 'lp';

  const isAbsenHeader = (norm: string) =>
    norm.includes('noabsen') ||
    norm.includes('absen') ||
    norm.includes('nourut') ||
    norm === 'no';

  // Detect header row within first 15 non-empty rows
  let headerIdxInNonEmpty = -1;
  for (let i = 0; i < Math.min(15, nonEmptyRows.length); i++) {
    const norms = nonEmptyRows[i].row.map(normText);
    const hasNama = norms.some(isNamaHeader);
    const otherMatches = norms.filter(
      (n) => isNisHeader(n) || isKelasHeader(n) || isJkHeader(n) || isAbsenHeader(n)
    ).length;
    if (hasNama || otherMatches >= 2) {
      headerIdxInNonEmpty = i;
      break;
    }
  }

  const students: Omit<Student, 'id'>[] = [];
  const errors: string[] = [];
  const detectedColumns: string[] = [];

  if (headerIdxInNonEmpty !== -1) {
    const headerRow = nonEmptyRows[headerIdxInNonEmpty].row;
    const headerNorms = headerRow.map(normText);

    const namaIdx = headerNorms.findIndex(isNamaHeader);
    const nisIdx = headerNorms.findIndex(isNisHeader);
    const kelasIdx = headerNorms.findIndex(isKelasHeader);
    const jkIdx = headerNorms.findIndex(isJkHeader);
    const absenIdx = headerNorms.findIndex(isAbsenHeader);

    headerRow.forEach((cell) => {
      const text = String(cell ?? '').trim();
      if (text) detectedColumns.push(text);
    });

    if (namaIdx === -1) {
      return {
        students: [],
        errors: ['Kolom "Nama" / "Nama Lengkap" tidak ditemukan pada baris judul Excel.'],
        sheetNames,
        activeSheet,
        detectedColumns,
      };
    }

    const dataRows = nonEmptyRows.slice(headerIdxInNonEmpty + 1);
    dataRows.forEach(({ row, origRowNum }, seqIdx) => {
      const nama = String(row[namaIdx] ?? '').trim();
      if (!nama) return;
      const lowerNama = nama.toLowerCase();
      if (lowerNama === 'jumlah' || lowerNama === 'total' || lowerNama === 'rata-rata') {
        return;
      }

      const rawNis = nisIdx >= 0 ? String(row[nisIdx] ?? '').trim() : '';
      const rawKelas = kelasIdx >= 0 ? String(row[kelasIdx] ?? '').trim() : '';
      const rawJk = jkIdx >= 0 ? String(row[jkIdx] ?? '').trim().toUpperCase() : '';
      const rawAbsen = absenIdx >= 0 ? String(row[absenIdx] ?? '').trim() : '';

      let parsedKelas: number = defaultKelas;
      if (rawKelas) {
        const digits = rawKelas.replace(/[^0-9]/g, '');
        if (digits) {
          const num = Number(digits.charAt(0));
          if (num >= 1 && num <= 6) {
            parsedKelas = num;
          } else {
            errors.push(`Baris ${origRowNum} (${nama}): Kelas "${rawKelas}" di luar 1–6, memakai Kelas ${defaultKelas}.`);
          }
        }
      }

      let jk: GenderType = 'L';
      if (rawJk.startsWith('P') || rawJk.includes('PEREMPUAN') || rawJk === 'W') {
        jk = 'P';
      } else if (rawJk.startsWith('L') || rawJk.includes('LAKI')) {
        jk = 'L';
      } else if (rawJk !== '') {
        errors.push(`Baris ${origRowNum} (${nama}): Jenis kelamin "${rawJk}" disetel ke L.`);
      }

      const absenNum = Number(rawAbsen.replace(/[^0-9]/g, ''));
      const noAbsen = absenNum > 0 ? absenNum : seqIdx + 1;
      const nis = rawNis || `NIS-${parsedKelas}-${String(noAbsen).padStart(3, '0')}`;

      students.push({
        nis,
        nama,
        kelas: parsedKelas as KelasNumber,
        jenisKelamin: jk,
        noAbsen,
      });
    });
  } else {
    // Fallback: plain list of student names without header row
    const maxCols = nonEmptyRows.reduce((m, r) => Math.max(m, r.row.length), 0);
    let bestTextCol = 0;
    let bestScore = -1;

    for (let c = 0; c < maxCols; c++) {
      let textCount = 0;
      nonEmptyRows.forEach(({ row }) => {
        const val = String(row[c] ?? '').trim();
        if (val && /[a-zA-Z]{2,}/.test(val)) textCount += 1;
      });
      if (textCount > bestScore) {
        bestScore = textCount;
        bestTextCol = c;
      }
    }

    if (bestScore <= 0) {
      return {
        students: [],
        errors: ['Tidak ditemukan kolom berisi nama peserta didik pada file Excel.'],
        sheetNames,
        activeSheet,
        detectedColumns: [],
      };
    }

    detectedColumns.push(`Kolom ${bestTextCol + 1} (Daftar Nama Otomatis)`);

    nonEmptyRows.forEach(({ row }, seqIdx) => {
      const nama = String(row[bestTextCol] ?? '').trim();
      if (!nama || !/[a-zA-Z]{2,}/.test(nama)) return;
      const prevCell = bestTextCol > 0 ? String(row[bestTextCol - 1] ?? '').trim() : '';
      const absenGuess = /^\d{1,2}$/.test(prevCell) ? Number(prevCell) : seqIdx + 1;

      students.push({
        nis: `NIS-${defaultKelas}-${String(absenGuess).padStart(3, '0')}`,
        nama,
        kelas: defaultKelas,
        jenisKelamin: 'L',
        noAbsen: absenGuess,
      });
    });
  }

  return { students, errors, sheetNames, activeSheet, detectedColumns };
}

export function parseStudentsFromPastedText(
  rawText: string,
  defaultKelas: KelasNumber = 1,
  startAbsen = 1
): Omit<Student, 'id'>[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const result: Omit<Student, 'id'>[] = [];
  let seq = 0;

  lines.forEach((line) => {
    const parts = line.includes('\t')
      ? line.split('\t').map((p) => p.trim())
      : line.includes(';')
      ? line.split(';').map((p) => p.trim())
      : [line];

    // Skip obvious header line if pasted
    const joinedLower = parts.join(' ').toLowerCase();
    if (
      seq === 0 &&
      (joinedLower.includes('nama lengkap') ||
        joinedLower.includes('nama siswa') ||
        joinedLower === 'nama')
    ) {
      return;
    }

    let absen = startAbsen + seq;
    let nis = '';
    let nama = '';
    let kelas: KelasNumber = defaultKelas;
    let jk: GenderType = 'L';

    if (parts.length === 1) {
      nama = parts[0];
    } else if (parts.length === 2) {
      if (/^\d{1,2}$/.test(parts[0])) {
        absen = Number(parts[0]);
        nama = parts[1];
      } else if (/^\d{5,}$/.test(parts[0])) {
        nis = parts[0];
        nama = parts[1];
      } else if (['L', 'P', 'LAKI-LAKI', 'PEREMPUAN'].includes(parts[1].toUpperCase())) {
        nama = parts[0];
        jk = parts[1].toUpperCase().startsWith('P') ? 'P' : 'L';
      } else {
        nama = parts[0];
        nis = parts[1];
      }
    } else {
      // Multi-column tab-separated from Excel
      parts.forEach((cell) => {
        const up = cell.toUpperCase();
        if (!cell) return;
        if (!nama && /[a-zA-Z]{2,}/.test(cell) && !['L', 'P', 'LAKI-LAKI', 'PEREMPUAN'].includes(up) && !/^KELAS\s*[1-6]$/i.test(cell)) {
          nama = cell;
        } else if (up === 'L' || up === 'P' || up === 'LAKI-LAKI' || up === 'PEREMPUAN') {
          jk = up.startsWith('P') ? 'P' : 'L';
        } else if (/^\d{1,2}$/.test(cell)) {
          absen = Number(cell);
        } else if (/^KELAS\s*([1-6])$/i.test(cell)) {
          const m = cell.match(/([1-6])/);
          if (m) kelas = Number(m[1]) as KelasNumber;
        } else if (/^\d{4,}$/.test(cell) && !nis) {
          nis = cell;
        }
      });
    }

    if (!nama) return;
    seq += 1;
    result.push({
      nis: nis || `NIS-${kelas}-${String(absen).padStart(3, '0')}`,
      nama,
      kelas,
      jenisKelamin: jk,
      noAbsen: absen,
    });
  });

  return result;
}

export function exportStudentsToExcel(
  students: Student[],
  school: SchoolIdentity,
  kelasLabel: string
): void {
  const wb = XLSX.utils.book_new();
  const data = [...students]
    .sort((a, b) => (a.kelas !== b.kelas ? a.kelas - b.kelas : a.noAbsen - b.noAbsen))
    .map((s, idx) => ({
      No: idx + 1,
      'No Absen': s.noAbsen,
      'NIS/NISN': s.nis,
      'Nama Lengkap': s.nama,
      Kelas: `Kelas ${s.kelas}`,
      'Jenis Kelamin': s.jenisKelamin === 'L' ? 'Laki-laki' : 'Perempuan',
    }));

  const ws = XLSX.utils.json_to_sheet(data);
  ws['!cols'] = [{ wch: 6 }, { wch: 10 }, { wch: 16 }, { wch: 30 }, { wch: 10 }, { wch: 14 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Peserta_Didik');

  const meta = [
    { Keterangan: 'Sekolah', Nilai: school.namaSekolah },
    { Keterangan: 'NPSN', Nilai: school.npsn },
    { Keterangan: 'Tahun Pelajaran', Nilai: school.tahunPelajaran },
    { Keterangan: 'Filter Kelas', Nilai: kelasLabel },
  ];
  const wsMeta = XLSX.utils.json_to_sheet(meta);
  XLSX.utils.book_append_sheet(wb, wsMeta, 'Info_Sekolah');

  XLSX.writeFile(wb, `Data_Peserta_Didik_${kelasLabel.replace(/\s+/g, '_')}.xlsx`);
}

export function exportGradesToExcel(
  students: Student[],
  gradeMap: Record<string, GradeRecord | undefined>,
  meta: {
    kelas: KelasNumber;
    semester: string;
    tahunPelajaran: string;
  },
  school: SchoolIdentity
): void {
  const wb = XLSX.utils.book_new();
  const rows = [...students]
    .sort((a, b) => a.noAbsen - b.noAbsen)
    .map((s, idx) => {
      const g = gradeMap[s.id];
      return {
        No: idx + 1,
        'No Absen': s.noAbsen,
        'NIS/NISN': s.nis,
        'Nama Peserta Didik': s.nama,
        P1: g?.pengetahuan1 ?? '',
        P2: g?.pengetahuan2 ?? '',
        P3: g?.pengetahuan3 ?? '',
        'Rata2 Pengetahuan': g?.pengetahuan ?? '',
        K1: g?.keterampilan1 ?? '',
        K2: g?.keterampilan2 ?? '',
        K3: g?.keterampilan3 ?? '',
        'Rata2 Keterampilan': g?.keterampilan ?? '',
        'SAS Pengetahuan': g?.sasPengetahuan ?? '',
        'SAS Keterampilan': g?.sasKeterampilan ?? '',
        'Rata2 SAS': g?.sas ?? '',
        'Nilai Akhir': g?.nilaiAkhir ?? '',
        Predikat: g?.predikat ?? '-',
        Keterangan: g?.keterangan ?? '-',
      };
    });

  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 5 },
    { wch: 9 },
    { wch: 15 },
    { wch: 26 },
    { wch: 7 },
    { wch: 7 },
    { wch: 7 },
    { wch: 16 },
    { wch: 7 },
    { wch: 7 },
    { wch: 7 },
    { wch: 16 },
    { wch: 15 },
    { wch: 15 },
    { wch: 12 },
    { wch: 12 },
    { wch: 18 },
    { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, `Nilai_Kelas_${meta.kelas}`);

  const info = [
    { Atribut: 'Nama Sekolah', Isi: school.namaSekolah },
    { Atribut: 'Guru PJOK', Isi: school.namaGuruPjok },
    { Atribut: 'Kelas', Isi: `Kelas ${meta.kelas}` },
    { Atribut: 'Semester', Isi: meta.semester },
    { Atribut: 'Tahun Pelajaran', Isi: meta.tahunPelajaran },
  ];
  const wsInfo = XLSX.utils.json_to_sheet(info);
  wsInfo['!cols'] = [{ wch: 20 }, { wch: 48 }];
  XLSX.utils.book_append_sheet(wb, wsInfo, 'Identitas_Penilaian');

  XLSX.writeFile(
    wb,
    `Daftar_Nilai_PJOK_Kelas_${meta.kelas}_${meta.semester}_${meta.tahunPelajaran.replace('/', '-')}.xlsx`
  );
}

export function exportRecapToExcel(
  recapRows: StudentRecapRow[],
  stats: ClassRecapStats,
  meta: {
    kelas: KelasNumber;
    semester: string;
    tahunPelajaran: string;
    filterLabel: string;
  },
  school: SchoolIdentity
): void {
  const wb = XLSX.utils.book_new();
  const rows = recapRows.map((r, idx) => ({
    No: idx + 1,
    'NIS/NISN': r.student.nis,
    'Nama Peserta Didik': r.student.nama,
    'L/P': r.student.jenisKelamin,
    'Rata-rata Pengetahuan': r.pengetahuanAvg ?? '-',
    'Rata-rata Keterampilan': r.keterampilanAvg ?? '-',
    'Rata-rata SAS': r.sasAvg ?? '-',
    'Nilai Akhir': r.nilaiAkhir ?? '-',
    Predikat: r.predikat,
    Keterangan: r.keterangan,
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 5 },
    { wch: 16 },
    { wch: 28 },
    { wch: 6 },
    { wch: 20 },
    { wch: 20 },
    { wch: 16 },
    { wch: 12 },
    { wch: 18 },
    { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, `Rekap_Kelas_${meta.kelas}`);

  const summary = [
    { Statistik: 'Sekolah', Nilai: school.namaSekolah },
    { Statistik: 'Kelas', Nilai: `Kelas ${meta.kelas}` },
    { Statistik: 'Semester / Tahun Pelajaran', Nilai: `${meta.semester} / ${meta.tahunPelajaran}` },
    { Statistik: 'Cakupan Filter', Nilai: meta.filterLabel },
    { Statistik: 'Jumlah Siswa', Nilai: stats.totalSiswa },
    { Statistik: 'Rata-rata Nilai Kelas', Nilai: stats.rataRataKelas },
    { Statistik: 'Nilai Tertinggi', Nilai: stats.nilaiTertinggi },
    { Statistik: 'Nilai Terendah', Nilai: stats.nilaiTerendah },
    { Statistik: 'Siswa Tuntas', Nilai: stats.jumlahTuntas },
    { Statistik: 'Siswa Belum Tuntas', Nilai: stats.jumlahBelumTuntas },
    { Statistik: 'Persentase Ketuntasan', Nilai: `${stats.persentaseKetuntasan}%` },
  ];
  const wsSummary = XLSX.utils.json_to_sheet(summary);
  wsSummary['!cols'] = [{ wch: 28 }, { wch: 36 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan_Statistik');

  XLSX.writeFile(
    wb,
    `Rekap_Nilai_PJOK_Kelas_${meta.kelas}_${meta.semester}_${meta.tahunPelajaran.replace('/', '-')}.xlsx`
  );
}
