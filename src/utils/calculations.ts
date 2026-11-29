import {
  AssessmentSettings,
  GradeRecord,
  KelasNumber,
  PredikatRule,
  Student,
  WeightConfig,
} from '../types/pjok';

export function getFaseByKelas(kelas: KelasNumber): 'A' | 'B' | 'C' {
  if (kelas <= 2) return 'A';
  if (kelas <= 4) return 'B';
  return 'C';
}

export function validateScoreInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const parsed = Number(trimmed);
  if (Number.isNaN(parsed)) return null;
  if (parsed < 0) return 0;
  if (parsed > 100) return 100;
  return Math.round(parsed * 10) / 10;
}

export function calculateAspectAverage(
  ...values: Array<number | null | undefined>
): number | null {
  const nums = values.filter(
    (v): v is number => v !== null && v !== undefined && !Number.isNaN(v)
  );
  if (nums.length === 0) return null;
  const sum = nums.reduce((acc, n) => acc + n, 0);
  return Math.round((sum / nums.length) * 10) / 10;
}

export function calculateNilaiAkhir(
  pengetahuan: number | null,
  keterampilan: number | null,
  sas: number | null,
  bobot: WeightConfig
): number | null {
  const components: Array<{ value: number | null; weight: number }> = [
    { value: pengetahuan, weight: bobot.pengetahuan },
    { value: keterampilan, weight: bobot.keterampilan },
    { value: sas, weight: bobot.sas },
  ];

  const filledWeighted = components.filter(
    (c) => c.value !== null && c.weight > 0
  ) as Array<{ value: number; weight: number }>;

  if (filledWeighted.length === 0) return null;

  const totalWeight = filledWeighted.reduce((acc, c) => acc + c.weight, 0);
  if (totalWeight <= 0) return null;
  const weightedSum = filledWeighted.reduce(
    (acc, c) => acc + c.value * c.weight,
    0
  );
  return Math.round(weightedSum / totalWeight);
}

export function getPredikat(
  nilaiAkhir: number | null,
  rules: PredikatRule[]
): string {
  if (nilaiAkhir === null) return '-';
  const sorted = [...rules].sort((a, b) => b.min - a.min);
  for (const r of sorted) {
    if (nilaiAkhir >= r.min && nilaiAkhir <= r.max) {
      return `${r.kode} (${r.label})`;
    }
  }
  const lowest = sorted[sorted.length - 1];
  return lowest ? `${lowest.kode} (${lowest.label})` : '-';
}

export function getPredikatKode(
  nilaiAkhir: number | null,
  rules: PredikatRule[]
): string {
  if (nilaiAkhir === null) return '-';
  const sorted = [...rules].sort((a, b) => b.min - a.min);
  for (const r of sorted) {
    if (nilaiAkhir >= r.min && nilaiAkhir <= r.max) {
      return r.kode;
    }
  }
  return sorted[sorted.length - 1]?.kode ?? '-';
}

export function getKeteranganKetuntasan(
  nilaiAkhir: number | null,
  kktp: number
): 'Tuntas' | 'Belum Tuntas' | '-' {
  if (nilaiAkhir === null) return '-';
  return nilaiAkhir >= kktp ? 'Tuntas' : 'Belum Tuntas';
}

export function getKktpForKelas(
  settings: AssessmentSettings,
  kelas: KelasNumber
): number {
  return settings.kelasConfigs[kelas]?.kktp ?? settings.kktpDefault;
}

export interface StudentRecapRow {
  student: Student;
  pengetahuanAvg: number | null;
  keterampilanAvg: number | null;
  sasAvg: number | null;
  nilaiAkhir: number | null;
  predikat: string;
  keterangan: 'Tuntas' | 'Belum Tuntas' | '-';
  jumlahPenilaian: number;
}

export interface ClassRecapStats {
  totalSiswa: number;
  sudahDinilai: number;
  rataRataKelas: number;
  nilaiTertinggi: number;
  nilaiTerendah: number;
  jumlahTuntas: number;
  jumlahBelumTuntas: number;
  persentaseKetuntasan: number;
}

export function computeRecapForStudents(
  students: Student[],
  grades: GradeRecord[],
  kktp: number,
  predikatRules: PredikatRule[]
): { rows: StudentRecapRow[]; stats: ClassRecapStats } {
  const sortedStudents = [...students].sort((a, b) => a.noAbsen - b.noAbsen);

  const rows: StudentRecapRow[] = sortedStudents.map((student) => {
    const sGrades = grades.filter((g) => g.studentId === student.id && g.nilaiAkhir !== null);
    const avgOf = (vals: Array<number | null>): number | null => {
      const nums = vals.filter((v): v is number => v !== null);
      if (nums.length === 0) return null;
      return Math.round(nums.reduce((a, b) => a + b, 0) / nums.length);
    };

    const pengetahuanAvg = avgOf(sGrades.map((g) => g.pengetahuan));
    const keterampilanAvg = avgOf(sGrades.map((g) => g.keterampilan));
    const sasAvg = avgOf(sGrades.map((g) => g.sas));
    const nilaiAkhir = avgOf(sGrades.map((g) => g.nilaiAkhir));

    return {
      student,
      pengetahuanAvg,
      keterampilanAvg,
      sasAvg,
      nilaiAkhir,
      predikat: getPredikat(nilaiAkhir, predikatRules),
      keterangan: getKeteranganKetuntasan(nilaiAkhir, kktp),
      jumlahPenilaian: sGrades.length,
    };
  });

  const scoredRows = rows.filter((r) => r.nilaiAkhir !== null);
  const scores = scoredRows.map((r) => r.nilaiAkhir as number);

  const totalSiswa = rows.length;
  const sudahDinilai = scoredRows.length;
  const rataRataKelas =
    scores.length > 0
      ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10
      : 0;
  const nilaiTertinggi = scores.length > 0 ? Math.max(...scores) : 0;
  const nilaiTerendah = scores.length > 0 ? Math.min(...scores) : 0;
  const jumlahTuntas = scoredRows.filter((r) => r.keterangan === 'Tuntas').length;
  const jumlahBelumTuntas = scoredRows.filter((r) => r.keterangan === 'Belum Tuntas').length;
  const persentaseKetuntasan =
    sudahDinilai > 0 ? Math.round((jumlahTuntas / sudahDinilai) * 1000) / 10 : 0;

  return {
    rows,
    stats: {
      totalSiswa,
      sudahDinilai,
      rataRataKelas,
      nilaiTertinggi,
      nilaiTerendah,
      jumlahTuntas,
      jumlahBelumTuntas,
      persentaseKetuntasan,
    },
  };
}
