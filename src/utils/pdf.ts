import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  GradeRecord,
  KelasNumber,
  SchoolIdentity,
  Student,
} from '../types/pjok';
import { ClassRecapStats, StudentRecapRow } from './calculations';

export type PaperSize = 'A4' | 'F4';

function createPdfDoc(paper: PaperSize, orientation: 'portrait' | 'landscape' = 'portrait'): jsPDF {
  // F4 Indonesian Folio = 215 x 330 mm
  const format = paper === 'F4' ? [215, 330] : 'a4';
  return new jsPDF({
    orientation,
    unit: 'mm',
    format,
  });
}

function drawLogoInBox(
  doc: jsPDF,
  dataUrl: string | undefined,
  boxX: number,
  boxY: number,
  boxSize: number
): void {
  if (!dataUrl) return;
  try {
    const props = doc.getImageProperties(dataUrl);
    const ratio = props.width && props.height ? props.width / props.height : 1;
    const drawW = ratio >= 1 ? boxSize : boxSize * ratio;
    const drawH = ratio >= 1 ? boxSize / ratio : boxSize;
    const offsetX = boxX + (boxSize - drawW) / 2;
    const offsetY = boxY + (boxSize - drawH) / 2;
    doc.addImage(dataUrl, 'PNG', offsetX, offsetY, drawW, drawH);
  } catch {
    // Abaikan jika format logo tidak valid untuk PDF
  }
}

function drawSchoolHeader(doc: jsPDF, school: SchoolIdentity, title: string, subtitle: string): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const centerX = pageWidth / 2;

  drawLogoInBox(doc, school.logoKemendikbud, 14, 9.5, 15.5);
  drawLogoInBox(doc, school.logoSekolah, pageWidth - 29.5, 9.5, 15.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(school.namaSekolah.toUpperCase(), centerX, 14, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `${school.alamatSekolah}, ${school.kecamatan}, ${school.kabupaten}`,
    centerX,
    19.5,
    { align: 'center' }
  );
  doc.text(`NPSN: ${school.npsn}`, centerX, 24, { align: 'center' });

  // Double border kop surat
  doc.setLineWidth(0.7);
  doc.line(14, 27, pageWidth - 14, 27);
  doc.setLineWidth(0.25);
  doc.line(14, 28.2, pageWidth - 14, 28.2);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(title.toUpperCase(), centerX, 35, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(subtitle, centerX, 40, { align: 'center' });

  return 45;
}

function drawSignatureBlock(doc: jsPDF, school: SchoolIdentity, startY: number): void {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  let y = startY + 10;

  if (y + 38 > pageHeight - 10) {
    doc.addPage();
    y = 20;
  }

  const leftX = 24;
  const rightX = pageWidth - 78;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);

  doc.text('Mengetahui,', leftX, y);
  doc.text('Kepala Sekolah', leftX, y + 4.5);

  doc.text(`${school.kotaTandaTangan}, ${school.tanggalLaporan}`, rightX, y);
  doc.text('Guru Mata Pelajaran PJOK', rightX, y + 4.5);

  doc.setFont('helvetica', 'bold');
  doc.text(school.namaKepalaSekolah, leftX, y + 24);
  doc.text(school.namaGuruPjok, rightX, y + 24);

  doc.setFont('helvetica', 'normal');
  doc.text(`NIP. ${school.nipKepalaSekolah || '-'}`, leftX, y + 28.5);
  doc.text(`NIP. ${school.nipGuru || '-'}`, rightX, y + 28.5);
}

function getLastY(doc: jsPDF, fallback: number): number {
  const typed = doc as jsPDF & { lastAutoTable?: { finalY: number } };
  return typed.lastAutoTable?.finalY ?? fallback;
}

export function exportDaftarNilaiPDF(
  students: Student[],
  gradeMap: Record<string, GradeRecord | undefined>,
  meta: {
    kelas: KelasNumber;
    semester: string;
    tahunPelajaran: string;
  },
  school: SchoolIdentity,
  paper: PaperSize = 'A4'
): void {
  const doc = createPdfDoc(paper, 'landscape');
  const startY = drawSchoolHeader(
    doc,
    school,
    `Daftar Nilai PJOK Kelas ${meta.kelas}`,
    `Semester ${meta.semester} · Tahun Pelajaran ${meta.tahunPelajaran}`
  );

  const body = [...students]
    .sort((a, b) => a.noAbsen - b.noAbsen)
    .map((s, idx) => {
      const g = gradeMap[s.id];
      return [
        idx + 1,
        s.nis,
        s.nama,
        g?.pengetahuan1 ?? '-',
        g?.pengetahuan2 ?? '-',
        g?.pengetahuan3 ?? '-',
        g?.pengetahuan ?? '-',
        g?.keterampilan1 ?? '-',
        g?.keterampilan2 ?? '-',
        g?.keterampilan3 ?? '-',
        g?.keterampilan ?? '-',
        g?.sasPengetahuan ?? '-',
        g?.sasKeterampilan ?? '-',
        g?.sas ?? '-',
        g?.nilaiAkhir ?? '-',
        g?.predikat ?? '-',
        g?.keterangan ?? '-',
      ];
    });

  autoTable(doc, {
    startY: startY + 2,
    head: [
      [
        'No',
        'NIS/NISN',
        'Nama Peserta Didik',
        'P1',
        'P2',
        'P3',
        'R.P',
        'K1',
        'K2',
        'K3',
        'R.K',
        'SAS P',
        'SAS K',
        'R.SAS',
        'Akhir',
        'Predikat',
        'Ket.',
      ],
    ],
    body,
    styles: { fontSize: 7, cellPadding: 1.5, lineColor: [203, 213, 225], lineWidth: 0.2 },
    headStyles: { fillColor: [5, 150, 105], textColor: 255, fontStyle: 'bold' },
    columnStyles: {
      0: { halign: 'center', cellWidth: 8 },
      1: { cellWidth: 20 },
      6: { halign: 'right', fontStyle: 'bold' },
      10: { halign: 'right', fontStyle: 'bold' },
      13: { halign: 'right', fontStyle: 'bold' },
      14: { halign: 'right', fontStyle: 'bold' },
    },
    margin: { left: 10, right: 10 },
  });

  drawSignatureBlock(doc, school, getLastY(doc, 130));
  doc.save(`Daftar_Nilai_PJOK_Kelas_${meta.kelas}_${meta.semester}.pdf`);
}

export function exportRekapKelasPDF(
  recapRows: StudentRecapRow[],
  stats: ClassRecapStats,
  meta: {
    kelas: KelasNumber;
    semester: string;
    tahunPelajaran: string;
    filterLabel: string;
    kktp: number;
  },
  school: SchoolIdentity,
  paper: PaperSize = 'A4'
): void {
  const doc = createPdfDoc(paper, 'portrait');
  const startY = drawSchoolHeader(
    doc,
    school,
    `Rekapitulasi Nilai PJOK Kelas ${meta.kelas}`,
    `Semester ${meta.semester} · Tahun Pelajaran ${meta.tahunPelajaran} · KKTP: ${meta.kktp}`
  );

  doc.setFontSize(8.5);
  doc.text(`Cakupan: ${meta.filterLabel}`, 14, startY);
  doc.text(
    `Rata-rata: ${stats.rataRataKelas} | Tertinggi: ${stats.nilaiTertinggi} | Terendah: ${stats.nilaiTerendah} | Tuntas: ${stats.jumlahTuntas}/${stats.sudahDinilai} (${stats.persentaseKetuntasan}%)`,
    14,
    startY + 4.5
  );

  const body = recapRows.map((r, idx) => [
    idx + 1,
    r.student.nis,
    r.student.nama,
    r.student.jenisKelamin,
    r.pengetahuanAvg ?? '-',
    r.keterampilanAvg ?? '-',
    r.sasAvg ?? '-',
    r.nilaiAkhir ?? '-',
    r.predikat,
    r.keterangan,
  ]);

  autoTable(doc, {
    startY: startY + 8,
    head: [
      ['No', 'NIS/NISN', 'Nama Peserta Didik', 'L/P', 'Peng.', 'Prak.', 'SAS', 'Akhir', 'Predikat', 'Keterangan'],
    ],
    body,
    styles: { fontSize: 8, cellPadding: 2, lineColor: [203, 213, 225], lineWidth: 0.2 },
    headStyles: { fillColor: [29, 78, 216], textColor: 255, fontStyle: 'bold' },
    columnStyles: {
      0: { halign: 'center', cellWidth: 9 },
      1: { cellWidth: 22 },
      3: { halign: 'center', cellWidth: 9 },
      4: { halign: 'right', cellWidth: 13 },
      5: { halign: 'right', cellWidth: 13 },
      6: { halign: 'right', cellWidth: 13 },
      7: { halign: 'right', cellWidth: 13, fontStyle: 'bold' },
      8: { cellWidth: 25 },
      9: { cellWidth: 22 },
    },
    margin: { left: 14, right: 14 },
  });

  drawSignatureBlock(doc, school, getLastY(doc, 120));
  doc.save(`Rekap_Nilai_PJOK_Kelas_${meta.kelas}_${meta.semester}.pdf`);
}

export function exportStudentsPDF(
  students: Student[],
  kelasLabel: string,
  school: SchoolIdentity,
  paper: PaperSize = 'A4'
): void {
  const doc = createPdfDoc(paper, 'portrait');
  const startY = drawSchoolHeader(
    doc,
    school,
    `Daftar Peserta Didik - ${kelasLabel}`,
    `Tahun Pelajaran ${school.tahunPelajaran} · Semester ${school.semesterAktif}`
  );

  const body = [...students]
    .sort((a, b) => (a.kelas !== b.kelas ? a.kelas - b.kelas : a.noAbsen - b.noAbsen))
    .map((s, idx) => [
      idx + 1,
      s.noAbsen,
      s.nis,
      s.nama,
      `Kelas ${s.kelas}`,
      s.jenisKelamin === 'L' ? 'Laki-laki' : 'Perempuan',
    ]);

  autoTable(doc, {
    startY,
    head: [['No', 'Absen', 'NIS/NISN', 'Nama Lengkap', 'Kelas', 'Jenis Kelamin']],
    body,
    styles: { fontSize: 8.5, cellPadding: 2.2, lineColor: [203, 213, 225], lineWidth: 0.2 },
    headStyles: { fillColor: [29, 78, 216], textColor: 255, fontStyle: 'bold' },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { halign: 'center', cellWidth: 14 },
      2: { cellWidth: 28 },
      4: { halign: 'center', cellWidth: 20 },
      5: { cellWidth: 28 },
    },
    margin: { left: 14, right: 14 },
  });

  drawSignatureBlock(doc, school, getLastY(doc, 130));
  doc.save(`Daftar_Peserta_Didik_${kelasLabel.replace(/\s+/g, '_')}.pdf`);
}
