export type KelasNumber = 1 | 2 | 3 | 4 | 5 | 6;

export type SemesterType = 'Ganjil' | 'Genap';

export type GenderType = 'L' | 'P';

export type FaseType = 'A' | 'B' | 'C';

export type ElemenPJOK = string;

export type MenuId =
  | 'dashboard'
  | 'identitas'
  | 'peserta-didik'
  | 'input-nilai'
  | 'rekapitulasi'
  | 'cetak-laporan'
  | 'pengaturan'
  | 'backup-restore'
  | 'akun';

export interface UserAccount {
  uid: string;
  email: string;
  namaLengkap: string;
  nip: string;
  namaSekolah: string;
  kota: string;
  role: 'guru';
  registered: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface SchoolIdentity {
  namaSekolah: string;
  npsn: string;
  alamatSekolah: string;
  kecamatan: string;
  kabupaten: string;
  namaKepalaSekolah: string;
  nipKepalaSekolah: string;
  namaGuruPjok: string;
  nipGuru: string;
  tahunPelajaran: string;
  semesterAktif: SemesterType;
  kotaTandaTangan: string;
  tanggalLaporan: string;
  logoKemendikbud?: string;
  logoSekolah?: string;
}

export interface WeightConfig {
  pengetahuan: number;
  keterampilan: number;
  sas: number;
}

export interface PredikatRule {
  kode: 'A' | 'B' | 'C' | 'D';
  label: string;
  min: number;
  max: number;
}

export interface ClassConfig {
  kelas: KelasNumber;
  namaKelas: string;
  fase: FaseType;
  waliKelas: string;
  kktp: number;
  aktif: boolean;
}

export interface MateriItem {
  id: string;
  fase: FaseType;
  elemen: ElemenPJOK;
  namaMateri: string;
  tujuanPembelajaran: string;
}

export interface AssessmentSettings {
  kktpDefault: number;
  bobot: WeightConfig;
  predikatRules: PredikatRule[];
  kelasConfigs: Record<KelasNumber, ClassConfig>;
  autoSaveInputNilai: boolean;
  ukuranKertasDefault: 'A4' | 'F4';
}

export interface Student {
  id: string;
  nis: string;
  nama: string;
  kelas: KelasNumber;
  jenisKelamin: GenderType;
  noAbsen: number;
}

export interface GradeRecord {
  id: string;
  studentId: string;
  kelas: KelasNumber;
  semester: SemesterType;
  tahunPelajaran: string;
  elemen?: string;
  materi?: string;
  jenisPenilaian?: string;
  pengetahuan1?: number | null;
  pengetahuan2?: number | null;
  pengetahuan3?: number | null;
  pengetahuan: number | null;
  keterampilan1?: number | null;
  keterampilan2?: number | null;
  keterampilan3?: number | null;
  keterampilan: number | null;
  sasPengetahuan?: number | null;
  sasKeterampilan?: number | null;
  sas: number | null;
  nilaiAkhir: number | null;
  predikat: string;
  keterangan: 'Tuntas' | 'Belum Tuntas' | '-';
  locked: boolean;
  updatedAt: string;
}

export interface RubricAspect {
  id: string;
  namaAspek: string;
  deskripsi4: string;
  deskripsi3: string;
  deskripsi2: string;
  deskripsi1: string;
}

export interface RubricTemplate {
  id: string;
  namaRubrik: string;
  fase: FaseType | 'Semua';
  elemen?: string;
  materi?: string;
  aspects: RubricAspect[];
  updatedAt: string;
}

export interface PracticeRecord {
  id: string;
  studentId: string;
  kelas: KelasNumber;
  semester: SemesterType;
  tahunPelajaran: string;
  rubricId: string;
  materi?: string;
  scores: Record<string, 1 | 2 | 3 | 4>;
  nilaiAkhir: number;
  deskripsiPengamatan: string;
  locked: boolean;
  updatedAt: string;
}

export interface CompetencyDescription {
  id: string;
  studentId: string;
  kelas: KelasNumber;
  semester: SemesterType;
  tahunPelajaran: string;
  capaianBaik: string;
  perluDitingkatkan: string;
  rataRata: number | null;
  updatedAt: string;
}

export interface GradeHistoryEntry {
  id: string;
  timestamp: string;
  aktivitas: string;
  detail: string;
  kelas?: KelasNumber;
  semester: SemesterType;
  tahunPelajaran: string;
}

export interface AppDatabase {
  version: number;
  school: SchoolIdentity;
  settings: AssessmentSettings;
  materiList?: MateriItem[];
  students: Student[];
  grades: GradeRecord[];
  rubrics?: RubricTemplate[];
  practiceRecords?: PracticeRecord[];
  descriptions?: CompetencyDescription[];
  history: GradeHistoryEntry[];
}
