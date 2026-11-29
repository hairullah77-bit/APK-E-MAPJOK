import {
  AppDatabase,
  AssessmentSettings,
  GradeRecord,
  KelasNumber,
  MateriItem,
  SchoolIdentity,
  Student,
} from '../types/pjok';
import { calculateNilaiAkhir, getKeteranganKetuntasan, getPredikat } from '../utils/calculations';

export const DEFAULT_MATERI_LIST: MateriItem[] = [
  // Fase A (Kelas 1 - 2)
  {
    id: 'mat-a1',
    fase: 'A',
    elemen: 'Terampil Bergerak',
    namaMateri: 'Gerak Dasar Lokomotor (Jalan, Lari, Lompat)',
    tujuanPembelajaran: 'Mempraktikkan pola gerak dasar lokomotor secara terkendali sesuai irama dan ruang.',
  },
  {
    id: 'mat-a2',
    fase: 'A',
    elemen: 'Terampil Bergerak',
    namaMateri: 'Gerak Dasar Non-Lokomotor & Manipulatif',
    tujuanPembelajaran: 'Mempraktikkan gerak memutar, mengayun, melempar, dan menangkap bola kecil.',
  },
  {
    id: 'mat-a3',
    fase: 'A',
    elemen: 'Belajar Melalui Gerak',
    namaMateri: 'Permainan Sederhana & Aturan Bermain',
    tujuanPembelajaran: 'Mengikuti aturan permainan sederhana dengan jujur, tertib, dan bekerja sama.',
  },
  {
    id: 'mat-a4',
    fase: 'A',
    elemen: 'Bergaya Hidup Aktif',
    namaMateri: 'Aktivitas Kebugaran & Senam Irama Dasar',
    tujuanPembelajaran: 'Berpartisipasi aktif dalam gerak berirama dan latihan keseimbangan tubuh.',
  },
  {
    id: 'mat-a5',
    fase: 'A',
    elemen: 'Memilih Hidup yang Menyehatkan',
    namaMateri: 'Kebersihan Diri & Keselamatan Bermain',
    tujuanPembelajaran: 'Mengenal cara menjaga kebersihan diri dan keselamatan saat beraktivitas jasmani.',
  },

  // Fase B (Kelas 3 - 4)
  {
    id: 'mat-b1',
    fase: 'B',
    elemen: 'Terampil Bergerak',
    namaMateri: 'Kombinasi Gerak Dasar Permainan Bola Besar',
    tujuanPembelajaran: 'Mempraktikkan kombinasi gerak menendang, mengoper, dan menggiring bola dengan koordinasi baik.',
  },
  {
    id: 'mat-b2',
    fase: 'B',
    elemen: 'Terampil Bergerak',
    namaMateri: 'Atletik Dasar (Lari Jarak Pendek & Lompat Jauh)',
    tujuanPembelajaran: 'Menunjukkan teknik start, lari cepat, dan tolakan lompat dengan kelincahan dan keseimbangan.',
  },
  {
    id: 'mat-b3',
    fase: 'B',
    elemen: 'Belajar Melalui Gerak',
    namaMateri: 'Strategi Sederhana & Sportivitas Tim',
    tujuanPembelajaran: 'Menerapkan kerja sama tim, strategi dasar, dan sikap sportif dalam permainan beregu.',
  },
  {
    id: 'mat-b4',
    fase: 'B',
    elemen: 'Bergaya Hidup Aktif',
    namaMateri: 'Latihan Daya Tahan, Kekuatan, & Kelenturan',
    tujuanPembelajaran: 'Melakukan latihan kebugaran jasmani terukur secara rutin dan aman.',
  },
  {
    id: 'mat-b5',
    fase: 'B',
    elemen: 'Memilih Hidup yang Menyehatkan',
    namaMateri: 'Pola Makan Bergizi & Istirahat Sehat',
    tujuanPembelajaran: 'Menjelaskan manfaat gizi seimbang, air putih, dan istirahat cukup untuk tubuh aktif.',
  },

  // Fase C (Kelas 5 - 6)
  {
    id: 'mat-c1',
    fase: 'C',
    elemen: 'Terampil Bergerak',
    namaMateri: 'Permainan Invasi & Net (Sepak Bola / Bola Voli Mini)',
    tujuanPembelajaran: 'Menerapkan variasi dan kombinasi teknik passing, kontrol, dan servis dalam permainan.',
  },
  {
    id: 'mat-c2',
    fase: 'C',
    elemen: 'Terampil Bergerak',
    namaMateri: 'Senam Lantai & Aktivitas Gerak Berirama',
    tujuanPembelajaran: 'Merangkai gerakan keseimbangan, guling depan, dan gerak berirama dengan koordinasi mantap.',
  },
  {
    id: 'mat-c3',
    fase: 'C',
    elemen: 'Belajar Melalui Gerak',
    namaMateri: 'Kepemimpinan, Fair Play, & Evaluasi Taktik',
    tujuanPembelajaran: 'Mengevaluasi strategi permainan tim serta menunjukkan kepemimpinan dan fair play.',
  },
  {
    id: 'mat-c4',
    fase: 'C',
    elemen: 'Bergaya Hidup Aktif',
    namaMateri: 'Pengukuran Kebugaran Jasmani (TKJI SD)',
    tujuanPembelajaran: 'Mengukur dan mengevaluasi tingkat kebugaran jasmani melalui tes lari, gantung siku, dan baring duduk.',
  },
  {
    id: 'mat-c5',
    fase: 'C',
    elemen: 'Memilih Hidup yang Menyehatkan',
    namaMateri: 'Pencegahan Cedera & Pertolongan Pertama (P3K)',
    tujuanPembelajaran: 'Menerapkan prosedur pencegahan cedera olahraga dan penanganan awal cedera ringan.',
  },
];

export const DEFAULT_SCHOOL: SchoolIdentity = {
  namaSekolah: 'SD Negeri 01 Nusantara',
  npsn: '20104518',
  alamatSekolah: 'Jl. Merdeka Pendidikan No. 14',
  kecamatan: 'Kec. Sukamaju',
  kabupaten: 'Kab. Harapan Jaya',
  namaKepalaSekolah: 'Dra. Siti Aminah, M.Pd.',
  nipKepalaSekolah: '196805121992032004',
  namaGuruPjok: 'Ahmad Fauzi, S.Pd.',
  nipGuru: '199108172019031008',
  tahunPelajaran: '2025/2026',
  semesterAktif: 'Ganjil',
  kotaTandaTangan: 'Harapan Jaya',
  tanggalLaporan: '20 Desember 2025',
};

export const DEFAULT_SETTINGS: AssessmentSettings = {
  kktpDefault: 75,
  bobot: {
    pengetahuan: 25,
    keterampilan: 35,
    sas: 40,
  },
  predikatRules: [
    { kode: 'A', label: 'Sangat Baik', min: 90, max: 100 },
    { kode: 'B', label: 'Baik', min: 80, max: 89 },
    { kode: 'C', label: 'Cukup', min: 75, max: 79 },
    { kode: 'D', label: 'Perlu Bimbingan', min: 0, max: 74 },
  ],
  kelasConfigs: {
    1: { kelas: 1, namaKelas: 'Kelas 1', fase: 'A', waliKelas: 'Rina Marlina, S.Pd.', kktp: 75, aktif: true },
    2: { kelas: 2, namaKelas: 'Kelas 2', fase: 'A', waliKelas: 'Dedi Kurniawan, S.Pd.', kktp: 75, aktif: true },
    3: { kelas: 3, namaKelas: 'Kelas 3', fase: 'B', waliKelas: 'Sri Wahyuni, S.Pd.', kktp: 75, aktif: true },
    4: { kelas: 4, namaKelas: 'Kelas 4', fase: 'B', waliKelas: 'Hendra Wijaya, S.Pd.', kktp: 75, aktif: true },
    5: { kelas: 5, namaKelas: 'Kelas 5', fase: 'C', waliKelas: 'Novianti Putri, S.Pd.', kktp: 75, aktif: true },
    6: { kelas: 6, namaKelas: 'Kelas 6', fase: 'C', waliKelas: 'Bambang Sutrisno, S.Pd.', kktp: 75, aktif: true },
  },
  autoSaveInputNilai: true,
  ukuranKertasDefault: 'A4',
};

const SEED_STUDENT_NAMES: Record<KelasNumber, Array<{ nama: string; jk: 'L' | 'P' }>> = {
  1: [
    { nama: 'Aditya Pratama', jk: 'L' },
    { nama: 'Aisyah Azzahra', jk: 'P' },
    { nama: 'Bagas Saputra', jk: 'L' },
    { nama: 'Citra Lestari', jk: 'P' },
    { nama: 'Dimas Nugroho', jk: 'L' },
    { nama: 'Elena Kusuma', jk: 'P' },
  ],
  2: [
    { nama: 'Fajar Ramadhan', jk: 'L' },
    { nama: 'Gita Permata', jk: 'P' },
    { nama: 'Hafiz Alfarizi', jk: 'L' },
    { nama: 'Indah Puspita', jk: 'P' },
    { nama: 'Kevin Sanjaya', jk: 'L' },
    { nama: 'Laila Rahmawati', jk: 'P' },
  ],
  3: [
    { nama: 'Maulana Malik', jk: 'L' },
    { nama: 'Nadia Safira', jk: 'P' },
    { nama: 'Oki Setiawan', jk: 'L' },
    { nama: 'Putri Handayani', jk: 'P' },
    { nama: 'Rafi Akbar', jk: 'L' },
    { nama: 'Salsa Bila', jk: 'P' },
  ],
  4: [
    { nama: 'Taufik Hidayat', jk: 'L' },
    { nama: 'Umi Kalsum', jk: 'P' },
    { nama: 'Vino Bastian', jk: 'L' },
    { nama: 'Wulan Dari', jk: 'P' },
    { nama: 'Yoga Mahendra', jk: 'L' },
    { nama: 'Zahra Amalia', jk: 'P' },
  ],
  5: [
    { nama: 'Arif Budiman', jk: 'L' },
    { nama: 'Bella Oktavia', jk: 'P' },
    { nama: 'Candra Wijaya', jk: 'L' },
    { nama: 'Dewi Sartika', jk: 'P' },
    { nama: 'Eko Prasetyo', jk: 'L' },
    { nama: 'Fitriani Nur', jk: 'P' },
  ],
  6: [
    { nama: 'Galih Perkasa', jk: 'L' },
    { nama: 'Hana Pertiwi', jk: 'P' },
    { nama: 'Ilham Maulana', jk: 'L' },
    { nama: 'Jihan Nabila', jk: 'P' },
    { nama: 'Kurnia Sandi', jk: 'L' },
    { nama: 'Maya Anggraini', jk: 'P' },
  ],
};

export function createInitialDatabase(): AppDatabase {
  const students: Student[] = [];
  const grades: GradeRecord[] = [];
  const sampleScores: Array<[number, number, number]> = [
    [84, 90, 86],
    [88, 92, 88],
    [72, 74, 70],
    [80, 85, 82],
    [90, 94, 90],
    [68, 72, 74],
  ];

  ([1, 2, 3, 4, 5, 6] as KelasNumber[]).forEach((kelas) => {
    const list = SEED_STUDENT_NAMES[kelas];

    list.forEach((item, idx) => {
      const studentId = `std-k${kelas}-${idx + 1}`;
      const nis = `00${2026 - kelas}${kelas}${String(idx + 1).padStart(3, '0')}`;
      students.push({
        id: studentId,
        nis,
        nama: item.nama,
        kelas,
        jenisKelamin: item.jk,
        noAbsen: idx + 1,
      });

      const [baseP, baseK, baseT] = sampleScores[(idx + kelas) % sampleScores.length];
      const p1 = Math.min(98, baseP + (kelas % 3));
      const p2 = Math.min(98, p1 + 2);
      const p3 = Math.max(60, p1 - 2);
      const p = Math.round(((p1 + p2 + p3) / 3) * 10) / 10;

      const k1 = Math.min(98, baseK + ((kelas + 1) % 3));
      const k2 = Math.min(98, k1 + 1);
      const k3 = Math.max(60, k1 - 1);
      const k = Math.round(((k1 + k2 + k3) / 3) * 10) / 10;

      const sasP = Math.min(96, baseT);
      const sasK = Math.min(96, baseK);
      const sas = Math.round(((sasP + sasK) / 2) * 10) / 10;

      const nilaiAkhir = calculateNilaiAkhir(p, k, sas, DEFAULT_SETTINGS.bobot);
      const predikat = getPredikat(nilaiAkhir, DEFAULT_SETTINGS.predikatRules);
      const keterangan = getKeteranganKetuntasan(nilaiAkhir, 75);

      grades.push({
        id: `grd-k${kelas}-${idx + 1}`,
        studentId,
        kelas,
        semester: 'Ganjil',
        tahunPelajaran: DEFAULT_SCHOOL.tahunPelajaran,
        pengetahuan1: p1,
        pengetahuan2: p2,
        pengetahuan3: p3,
        pengetahuan: p,
        keterampilan1: k1,
        keterampilan2: k2,
        keterampilan3: k3,
        keterampilan: k,
        sasPengetahuan: sasP,
        sasKeterampilan: sasK,
        sas,
        nilaiAkhir,
        predikat,
        keterangan,
        locked: false,
        updatedAt: '2026-02-10T09:00:00.000Z',
      });
    });
  });

  return {
    version: 3,
    school: DEFAULT_SCHOOL,
    settings: DEFAULT_SETTINGS,
    materiList: DEFAULT_MATERI_LIST,
    students,
    grades,
    history: [
      {
        id: 'hist-init-1',
        timestamp: new Date().toISOString(),
        aktivitas: 'Inisialisasi Data Awal',
        detail: 'Data awal peserta didik Kelas 1–6 dan nilai Semester Ganjil berhasil dimuat.',
        semester: 'Ganjil',
        tahunPelajaran: DEFAULT_SCHOOL.tahunPelajaran,
      },
    ],
  };
}
