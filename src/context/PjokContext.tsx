import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { createInitialDatabase } from '../data/curriculum';
import { OperationType, firestoreDb, handleFirestoreError } from '../firebase';
import {
  AppDatabase,
  AssessmentSettings,
  GradeHistoryEntry,
  GradeRecord,
  KelasNumber,
  SchoolIdentity,
  SemesterType,
  Student,
} from '../types/pjok';
import {
  calculateNilaiAkhir,
  getKeteranganKetuntasan,
  getKktpForKelas,
  getPredikat,
} from '../utils/calculations';
import { useAuth } from './AuthContext';

const LEGACY_STORAGE_KEY = 'pjok_sd_db_v1';

export interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'info' | 'error';
}

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
}

interface PjokContextValue {
  db: AppDatabase;
  syncingCloud: boolean;
  toasts: ToastItem[];
  showToast: (message: string, type?: 'success' | 'info' | 'error') => void;
  dismissToast: (id: string) => void;
  confirmState: ConfirmOptions | null;
  requestConfirm: (options: ConfirmOptions) => void;
  closeConfirm: () => void;

  // School & Settings
  updateSchool: (school: SchoolIdentity) => void;
  setActiveSemester: (semester: SemesterType) => void;
  updateSettings: (settings: AssessmentSettings) => void;

  // Students
  addStudent: (student: Omit<Student, 'id'>) => void;
  updateStudent: (student: Student) => void;
  deleteStudent: (id: string) => void;
  importStudents: (students: Omit<Student, 'id'>[]) => void;

  // Grades
  upsertGrades: (
    records: GradeRecord[],
    actionLabel: string,
    detail: string,
    kelas?: KelasNumber
  ) => void;
  deleteGradeRecord: (gradeId: string) => void;
  clearGradesForScope: (scope: {
    kelas: KelasNumber;
    semester: SemesterType;
    tahunPelajaran: string;
  }) => void;
  setLockForScope: (
    scope: {
      kelas: KelasNumber;
      semester: SemesterType;
      tahunPelajaran: string;
    },
    locked: boolean
  ) => void;

  // Backup / Restore
  exportBackupData: () => string;
  restoreBackupData: (rawJson: string) => { ok: boolean; error?: string };
  resetAllData: () => void;
}

const PjokContext = createContext<PjokContextValue | null>(null);

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      if (value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Timestamp)) {
        result[key] = stripUndefined(value as Record<string, unknown>);
      } else {
        result[key] = value;
      }
    }
  }
  return result as T;
}

function sanitizeSchoolForFirestore(school: SchoolIdentity): SchoolIdentity {
  const semesterAktif: SemesterType = school.semesterAktif === 'Genap' ? 'Genap' : 'Ganjil';
  return stripUndefined({
    ...school,
    namaSekolah: (school.namaSekolah || 'SD Negeri').slice(0, 160),
    namaGuruPjok: (school.namaGuruPjok || 'Guru PJOK').slice(0, 120),
    tahunPelajaran: (school.tahunPelajaran || '2025/2026').slice(0, 30),
    semesterAktif,
  });
}

function toStudentPayload(student: Student, ownerId: string) {
  return {
    ownerId,
    nis: String(student.nis ?? '').slice(0, 40),
    nama: String(student.nama ?? 'Siswa').slice(0, 140) || 'Siswa',
    kelas: Number(student.kelas),
    jenisKelamin: student.jenisKelamin === 'P' ? 'P' : 'L',
    noAbsen: Math.max(1, Math.min(500, Math.round(Number(student.noAbsen) || 1))),
    updatedAt: serverTimestamp(),
  };
}

function toGradePayload(grade: GradeRecord, ownerId: string) {
  const base: Record<string, unknown> = {
    ownerId,
    studentId: grade.studentId,
    kelas: Number(grade.kelas),
    semester: grade.semester === 'Genap' ? 'Genap' : 'Ganjil',
    tahunPelajaran: String(grade.tahunPelajaran || '2025/2026').slice(0, 30),
    pengetahuan1: grade.pengetahuan1 ?? null,
    pengetahuan2: grade.pengetahuan2 ?? null,
    pengetahuan3: grade.pengetahuan3 ?? null,
    pengetahuan: grade.pengetahuan ?? null,
    keterampilan1: grade.keterampilan1 ?? null,
    keterampilan2: grade.keterampilan2 ?? null,
    keterampilan3: grade.keterampilan3 ?? null,
    keterampilan: grade.keterampilan ?? null,
    sasPengetahuan: grade.sasPengetahuan ?? null,
    sasKeterampilan: grade.sasKeterampilan ?? null,
    sas: grade.sas ?? null,
    nilaiAkhir: grade.nilaiAkhir ?? null,
    predikat: String(grade.predikat ?? '-').slice(0, 40),
    keterangan:
      grade.keterangan === 'Tuntas' || grade.keterangan === 'Belum Tuntas'
        ? grade.keterangan
        : '-',
    locked: Boolean(grade.locked),
    updatedAt: serverTimestamp(),
  };

  if (grade.elemen !== undefined) base.elemen = String(grade.elemen).slice(0, 120);
  if (grade.materi !== undefined) base.materi = String(grade.materi).slice(0, 200);
  if (grade.jenisPenilaian !== undefined) {
    base.jenisPenilaian = String(grade.jenisPenilaian).slice(0, 100);
  }

  return base;
}

function toHistoryPayload(entry: GradeHistoryEntry, ownerId: string) {
  const payload: Record<string, unknown> = {
    ownerId,
    timestamp: String(entry.timestamp || new Date().toISOString()).slice(0, 60),
    aktivitas: String(entry.aktivitas || 'Aktivitas').slice(0, 120),
    detail: String(entry.detail ?? '').slice(0, 300),
    semester: entry.semester === 'Genap' ? 'Genap' : 'Ganjil',
    tahunPelajaran: String(entry.tahunPelajaran || '2025/2026').slice(0, 30),
    createdAt: serverTimestamp(),
  };
  if (entry.kelas !== undefined && entry.kelas !== null) {
    payload.kelas = Number(entry.kelas);
  }
  return payload;
}

function timestampToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function migrateDatabase(parsed: AppDatabase): AppDatabase {
  if ((parsed.version ?? 1) < 3) {
    const nextBobot = { pengetahuan: 25, keterampilan: 35, sas: 40 };

    const nextSettings: AssessmentSettings = {
      ...parsed.settings,
      bobot: nextBobot,
    };

    const nextGrades: GradeRecord[] = (parsed.grades ?? []).map((rawGrade) => {
      const legacy = rawGrade as GradeRecord & {
        tugas?: number | null;
        sumatif?: number | null;
      };
      const sasP =
        legacy.sasPengetahuan !== undefined ? legacy.sasPengetahuan : legacy.tugas ?? null;
      const sasK =
        legacy.sasKeterampilan !== undefined ? legacy.sasKeterampilan : legacy.sumatif ?? null;
      const sasNums = [sasP, sasK].filter(
        (v): v is number => v !== null && v !== undefined && !Number.isNaN(v)
      );
      const sas =
        legacy.sas !== undefined
          ? legacy.sas
          : sasNums.length > 0
          ? Math.round((sasNums.reduce((a, b) => a + b, 0) / sasNums.length) * 10) / 10
          : null;

      const migrated: GradeRecord = {
        id: legacy.id,
        studentId: legacy.studentId,
        kelas: legacy.kelas,
        semester: legacy.semester,
        tahunPelajaran: legacy.tahunPelajaran,
        elemen: legacy.elemen,
        materi: legacy.materi,
        jenisPenilaian: legacy.jenisPenilaian,
        pengetahuan1:
          legacy.pengetahuan1 !== undefined ? legacy.pengetahuan1 : legacy.pengetahuan,
        pengetahuan2: legacy.pengetahuan2 ?? null,
        pengetahuan3: legacy.pengetahuan3 ?? null,
        pengetahuan: legacy.pengetahuan,
        keterampilan1:
          legacy.keterampilan1 !== undefined ? legacy.keterampilan1 : legacy.keterampilan,
        keterampilan2: legacy.keterampilan2 ?? null,
        keterampilan3: legacy.keterampilan3 ?? null,
        keterampilan: legacy.keterampilan,
        sasPengetahuan: sasP,
        sasKeterampilan: sasK,
        sas,
        nilaiAkhir: legacy.nilaiAkhir,
        predikat: legacy.predikat,
        keterangan: legacy.keterangan,
        locked: legacy.locked,
        updatedAt: legacy.updatedAt,
      };
      if (migrated.locked) return migrated;

      const kktp = getKktpForKelas(nextSettings, migrated.kelas);
      const nilaiAkhir = calculateNilaiAkhir(
        migrated.pengetahuan,
        migrated.keterampilan,
        migrated.sas,
        nextSettings.bobot
      );
      return {
        ...migrated,
        nilaiAkhir,
        predikat: getPredikat(nilaiAkhir, nextSettings.predikatRules),
        keterangan: getKeteranganKetuntasan(nilaiAkhir, kktp),
      };
    });

    return {
      ...parsed,
      version: 3,
      settings: nextSettings,
      grades: nextGrades,
    };
  }

  return parsed;
}

function loadLocalCache(uid?: string): AppDatabase {
  try {
    const key = uid ? `${LEGACY_STORAGE_KEY}_${uid}` : LEGACY_STORAGE_KEY;
    const raw = localStorage.getItem(key) ?? (uid ? localStorage.getItem(LEGACY_STORAGE_KEY) : null);
    if (!raw) return createInitialDatabase();
    const parsed = JSON.parse(raw) as AppDatabase;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !parsed.school ||
      !Array.isArray(parsed.students)
    ) {
      return createInitialDatabase();
    }
    return migrateDatabase(parsed);
  } catch {
    return createInitialDatabase();
  }
}

async function commitBatchOps(
  ops: Array<(batch: ReturnType<typeof writeBatch>) => void>,
  path: string
) {
  const CHUNK_SIZE = 400;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const chunk = ops.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(firestoreDb);
    chunk.forEach((fn) => fn(batch));
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }
}

export const PjokProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { userAccount } = useAuth();
  const uid = userAccount?.uid ?? null;

  const [db, setDb] = useState<AppDatabase>(() => createInitialDatabase());
  const dbRef = useRef<AppDatabase>(db);
  dbRef.current = db;
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmOptions | null>(null);
  const [fatalError, setFatalError] = useState<Error | null>(null);
  const loadedUidRef = useRef<string | null>(null);

  if (fatalError) {
    throw fatalError;
  }

  const showToast = useCallback((message: string, type: 'success' | 'info' | 'error' = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const requestConfirm = useCallback((options: ConfirmOptions) => {
    setConfirmState(options);
  }, []);

  const closeConfirm = useCallback(() => {
    setConfirmState(null);
  }, []);

  // Save per-user cache locally
  useEffect(() => {
    if (!uid) return;
    try {
      localStorage.setItem(`${LEGACY_STORAGE_KEY}_${uid}`, JSON.stringify(db));
    } catch (e) {
      console.error('Gagal menyimpan cache lokal:', e);
    }
  }, [db, uid]);

  const seedFullWorkspaceToFirestore = useCallback(
    async (targetUid: string, sourceDb: AppDatabase) => {
      const workspacePath = `workspaces/${targetUid}`;
      const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

      ops.push((batch) => {
        batch.set(doc(firestoreDb, 'workspaces', targetUid), {
          ownerId: targetUid,
          version: sourceDb.version || 3,
          school: sanitizeSchoolForFirestore(sourceDb.school),
          settings: stripUndefined(sourceDb.settings as unknown as Record<string, unknown>),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      sourceDb.students.forEach((s) => {
        ops.push((batch) => {
          batch.set(
            doc(firestoreDb, 'workspaces', targetUid, 'students', s.id),
            toStudentPayload(s, targetUid)
          );
        });
      });

      sourceDb.grades.forEach((g) => {
        ops.push((batch) => {
          batch.set(
            doc(firestoreDb, 'workspaces', targetUid, 'grades', g.id),
            toGradePayload(g, targetUid)
          );
        });
      });

      sourceDb.history.slice(0, 60).forEach((h) => {
        ops.push((batch) => {
          batch.set(
            doc(firestoreDb, 'workspaces', targetUid, 'history', h.id),
            toHistoryPayload(h, targetUid)
          );
        });
      });

      await commitBatchOps(ops, workspacePath);
    },
    []
  );

  // Hydrate workspace from Firestore when registered user logs in
  useEffect(() => {
    if (!uid || !userAccount) {
      loadedUidRef.current = null;
      setDb(createInitialDatabase());
      return;
    }

    if (loadedUidRef.current === uid) return;
    loadedUidRef.current = uid;

    let cancelled = false;
    const loadWorkspace = async () => {
      setSyncingCloud(true);
      const localFallback = loadLocalCache(uid);
      setDb(localFallback);

      const workspacePath = `workspaces/${uid}`;
      try {
        const wsSnap = await getDoc(doc(firestoreDb, 'workspaces', uid));
        if (cancelled) return;

        if (!wsSnap.exists()) {
          const initialDb: AppDatabase = {
            ...localFallback,
            school: {
              ...localFallback.school,
              namaSekolah: userAccount.namaSekolah || localFallback.school.namaSekolah,
              namaGuruPjok: userAccount.namaLengkap || localFallback.school.namaGuruPjok,
              nipGuru: userAccount.nip || localFallback.school.nipGuru,
              kotaTandaTangan: userAccount.kota || localFallback.school.kotaTandaTangan,
            },
          };
          await seedFullWorkspaceToFirestore(uid, initialDb);
          if (!cancelled) {
            setDb(initialDb);
          }
          return;
        }

        const wsData = wsSnap.data();
        const [studentsSnap, gradesSnap, historySnap] = await Promise.all([
          getDocs(
            query(
              collection(firestoreDb, 'workspaces', uid, 'students'),
              where('ownerId', '==', uid)
            )
          ),
          getDocs(
            query(
              collection(firestoreDb, 'workspaces', uid, 'grades'),
              where('ownerId', '==', uid)
            )
          ),
          getDocs(
            query(
              collection(firestoreDb, 'workspaces', uid, 'history'),
              where('ownerId', '==', uid)
            )
          ),
        ]);

        if (cancelled) return;

        const students: Student[] = studentsSnap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            nis: String(data.nis ?? ''),
            nama: String(data.nama ?? ''),
            kelas: Number(data.kelas) as KelasNumber,
            jenisKelamin: data.jenisKelamin === 'P' ? 'P' : 'L',
            noAbsen: Number(data.noAbsen ?? 1),
          };
        });

        const grades: GradeRecord[] = gradesSnap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            studentId: String(data.studentId ?? ''),
            kelas: Number(data.kelas) as KelasNumber,
            semester: data.semester === 'Genap' ? 'Genap' : 'Ganjil',
            tahunPelajaran: String(data.tahunPelajaran ?? ''),
            elemen: typeof data.elemen === 'string' ? data.elemen : undefined,
            materi: typeof data.materi === 'string' ? data.materi : undefined,
            jenisPenilaian:
              typeof data.jenisPenilaian === 'string' ? data.jenisPenilaian : undefined,
            pengetahuan1: (data.pengetahuan1 as number | null | undefined) ?? null,
            pengetahuan2: (data.pengetahuan2 as number | null | undefined) ?? null,
            pengetahuan3: (data.pengetahuan3 as number | null | undefined) ?? null,
            pengetahuan: (data.pengetahuan as number | null | undefined) ?? null,
            keterampilan1: (data.keterampilan1 as number | null | undefined) ?? null,
            keterampilan2: (data.keterampilan2 as number | null | undefined) ?? null,
            keterampilan3: (data.keterampilan3 as number | null | undefined) ?? null,
            keterampilan: (data.keterampilan as number | null | undefined) ?? null,
            sasPengetahuan: (data.sasPengetahuan as number | null | undefined) ?? null,
            sasKeterampilan: (data.sasKeterampilan as number | null | undefined) ?? null,
            sas: (data.sas as number | null | undefined) ?? null,
            nilaiAkhir: (data.nilaiAkhir as number | null | undefined) ?? null,
            predikat: String(data.predikat ?? '-'),
            keterangan:
              data.keterangan === 'Tuntas' || data.keterangan === 'Belum Tuntas'
                ? data.keterangan
                : '-',
            locked: Boolean(data.locked),
            updatedAt: timestampToIso(data.updatedAt),
          };
        });

        const history: GradeHistoryEntry[] = historySnap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              timestamp: String(data.timestamp ?? ''),
              aktivitas: String(data.aktivitas ?? ''),
              detail: String(data.detail ?? ''),
              kelas: data.kelas ? (Number(data.kelas) as KelasNumber) : undefined,
              semester: data.semester === 'Genap' ? 'Genap' : ('Ganjil' as SemesterType),
              tahunPelajaran: String(data.tahunPelajaran ?? ''),
            };
          })
          .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
          .slice(0, 120);

        const base = createInitialDatabase();
        const hydrated = migrateDatabase({
          ...base,
          version: Number(wsData.version ?? 3),
          school: (wsData.school as SchoolIdentity) ?? base.school,
          settings: (wsData.settings as AssessmentSettings) ?? base.settings,
          students,
          grades,
          history,
        });

        setDb(hydrated);
      } catch (err) {
        if (!cancelled) {
          try {
            handleFirestoreError(err, OperationType.GET, workspacePath);
          } catch (wrapped) {
            setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
          }
        }
      } finally {
        if (!cancelled) {
          setSyncingCloud(false);
        }
      }
    };

    void loadWorkspace();
    return () => {
      cancelled = true;
    };
  }, [uid, userAccount, seedFullWorkspaceToFirestore]);

  const createHistoryEntry = (
    aktivitas: string,
    detail: string,
    kelas?: KelasNumber
  ): GradeHistoryEntry => ({
    id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    aktivitas,
    detail,
    kelas,
    semester: dbRef.current.school.semesterAktif,
    tahunPelajaran: dbRef.current.school.tahunPelajaran,
  });

  const persistHistoryEntry = useCallback(
    async (entry: GradeHistoryEntry) => {
      if (!uid) return;
      const path = `workspaces/${uid}/history/${entry.id}`;
      try {
        await setDoc(
          doc(firestoreDb, 'workspaces', uid, 'history', entry.id),
          toHistoryPayload(entry, uid)
        );
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.CREATE, path);
        } catch (wrapped) {
          setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    },
    [uid]
  );

  const updateSchool = useCallback(
    (school: SchoolIdentity) => {
      const entry = createHistoryEntry(
        'Pembaruan Identitas Sekolah',
        `${school.namaSekolah} · TA ${school.tahunPelajaran}`
      );
      setDb((prev) => ({
        ...prev,
        school,
        history: [entry, ...prev.history].slice(0, 120),
      }));

      if (uid) {
        void (async () => {
          const path = `workspaces/${uid}`;
          try {
            await updateDoc(doc(firestoreDb, 'workspaces', uid), {
              school: sanitizeSchoolForFirestore(school),
              updatedAt: serverTimestamp(),
            });
            await persistHistoryEntry(entry);
          } catch (err) {
            try {
              handleFirestoreError(err, OperationType.UPDATE, path);
            } catch (wrapped) {
              setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
            }
          }
        })();
      }
      showToast('Identitas sekolah berhasil disimpan.');
    },
    [uid, persistHistoryEntry, showToast]
  );

  const setActiveSemester = useCallback(
    (semester: SemesterType) => {
      const nextSchool: SchoolIdentity = { ...dbRef.current.school, semesterAktif: semester };
      setDb((prev) => ({
        ...prev,
        school: { ...prev.school, semesterAktif: semester },
      }));

      if (uid) {
        void (async () => {
          const path = `workspaces/${uid}`;
          try {
            await updateDoc(doc(firestoreDb, 'workspaces', uid), {
              school: sanitizeSchoolForFirestore(nextSchool),
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            try {
              handleFirestoreError(err, OperationType.UPDATE, path);
            } catch (wrapped) {
              setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
            }
          }
        })();
      }
      showToast(`Semester aktif diubah ke Semester ${semester}.`, 'info');
    },
    [uid, showToast]
  );

  const updateSettings = useCallback(
    (settings: AssessmentSettings) => {
      const entry = createHistoryEntry(
        'Pembaruan Pengaturan Penilaian',
        `Bobot ${settings.bobot.pengetahuan}/${settings.bobot.keterampilan}/${settings.bobot.sas}% · KKTP Default ${settings.kktpDefault}`
      );
      const updatedGradesToSync: GradeRecord[] = [];
      dbRef.current.grades.forEach((g) => {
        if (g.locked) return;
        const kktp = getKktpForKelas(settings, g.kelas);
        const nilaiAkhir = calculateNilaiAkhir(
          g.pengetahuan,
          g.keterampilan,
          g.sas,
          settings.bobot
        );
        updatedGradesToSync.push({
          ...g,
          nilaiAkhir,
          predikat: getPredikat(nilaiAkhir, settings.predikatRules),
          keterangan: getKeteranganKetuntasan(nilaiAkhir, kktp),
        });
      });

      setDb((prev) => {
        const updatedGrades = prev.grades.map((g) => {
          if (g.locked) return g;
          const kktp = getKktpForKelas(settings, g.kelas);
          const nilaiAkhir = calculateNilaiAkhir(
            g.pengetahuan,
            g.keterampilan,
            g.sas,
            settings.bobot
          );
          return {
            ...g,
            nilaiAkhir,
            predikat: getPredikat(nilaiAkhir, settings.predikatRules),
            keterangan: getKeteranganKetuntasan(nilaiAkhir, kktp),
          };
        });

        return {
          ...prev,
          settings,
          grades: updatedGrades,
          history: [entry, ...prev.history].slice(0, 120),
        };
      });

      if (uid) {
        void (async () => {
          const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [
            (batch) => {
              batch.update(doc(firestoreDb, 'workspaces', uid), {
                settings: stripUndefined(settings as unknown as Record<string, unknown>),
                updatedAt: serverTimestamp(),
              });
            },
          ];
          updatedGradesToSync.forEach((g) => {
            ops.push((batch) => {
              batch.set(
                doc(firestoreDb, 'workspaces', uid, 'grades', g.id),
                toGradePayload(g, uid)
              );
            });
          });
          ops.push((batch) => {
            batch.set(
              doc(firestoreDb, 'workspaces', uid, 'history', entry.id),
              toHistoryPayload(entry, uid)
            );
          });
          try {
            await commitBatchOps(ops, `workspaces/${uid}`);
          } catch (wrapped) {
            setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
          }
        })();
      }
      showToast('Pengaturan penilaian & bobot berhasil disimpan.');
    },
    [uid, showToast]
  );

  const addStudent = useCallback(
    (student: Omit<Student, 'id'>) => {
      const newStudent: Student = {
        ...student,
        id: `std-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      };
      const entry = createHistoryEntry(
        'Tambah Peserta Didik',
        `${student.nama} (Kelas ${student.kelas})`,
        student.kelas
      );

      setDb((prev) => ({
        ...prev,
        students: [...prev.students, newStudent],
        history: [entry, ...prev.history].slice(0, 120),
      }));

      if (uid) {
        void (async () => {
          const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [
            (batch) =>
              batch.set(
                doc(firestoreDb, 'workspaces', uid, 'students', newStudent.id),
                toStudentPayload(newStudent, uid)
              ),
            (batch) =>
              batch.set(
                doc(firestoreDb, 'workspaces', uid, 'history', entry.id),
                toHistoryPayload(entry, uid)
              ),
          ];
          try {
            await commitBatchOps(ops, `workspaces/${uid}/students/${newStudent.id}`);
          } catch (wrapped) {
            setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
          }
        })();
      }
      showToast('Peserta didik berhasil ditambahkan.');
    },
    [uid, showToast]
  );

  const updateStudent = useCallback(
    (student: Student) => {
      const entry = createHistoryEntry(
        'Edit Peserta Didik',
        `${student.nama} (Kelas ${student.kelas})`,
        student.kelas
      );
      setDb((prev) => ({
        ...prev,
        students: prev.students.map((s) => (s.id === student.id ? student : s)),
        history: [entry, ...prev.history].slice(0, 120),
      }));

      if (uid) {
        void (async () => {
          const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [
            (batch) =>
              batch.update(
                doc(firestoreDb, 'workspaces', uid, 'students', student.id),
                toStudentPayload(student, uid)
              ),
            (batch) =>
              batch.set(
                doc(firestoreDb, 'workspaces', uid, 'history', entry.id),
                toHistoryPayload(entry, uid)
              ),
          ];
          try {
            await commitBatchOps(ops, `workspaces/${uid}/students/${student.id}`);
          } catch (wrapped) {
            setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
          }
        })();
      }
      showToast('Data peserta didik berhasil diperbarui.');
    },
    [uid, showToast]
  );

  const deleteStudent = useCallback(
    (id: string) => {
      const target = dbRef.current.students.find((s) => s.id === id);
      const deletedGradeIds = dbRef.current.grades
        .filter((g) => g.studentId === id && !g.locked)
        .map((g) => g.id);
      const entry = createHistoryEntry(
        'Hapus Peserta Didik',
        target ? `${target.nama} (Kelas ${target.kelas})` : '1 peserta didik dihapus',
        target?.kelas
      );

      setDb((prev) => ({
        ...prev,
        students: prev.students.filter((s) => s.id !== id),
        grades: prev.grades.filter((g) => g.studentId !== id),
        ...(prev.practiceRecords
          ? { practiceRecords: prev.practiceRecords.filter((p) => p.studentId !== id) }
          : {}),
        ...(prev.descriptions
          ? { descriptions: prev.descriptions.filter((d) => d.studentId !== id) }
          : {}),
        history: [entry, ...prev.history].slice(0, 120),
      }));

      if (uid) {
        void (async () => {
          const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [
            (batch) => batch.delete(doc(firestoreDb, 'workspaces', uid, 'students', id)),
          ];
          deletedGradeIds.forEach((gid) => {
            ops.push((batch) =>
              batch.delete(doc(firestoreDb, 'workspaces', uid, 'grades', gid))
            );
          });
          ops.push((batch) =>
            batch.set(
              doc(firestoreDb, 'workspaces', uid, 'history', entry.id),
              toHistoryPayload(entry, uid)
            )
          );
          try {
            await commitBatchOps(ops, `workspaces/${uid}/students/${id}`);
          } catch (wrapped) {
            setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
          }
        })();
      }
      showToast('Peserta didik dan data nilainya telah dihapus.', 'info');
    },
    [uid, showToast]
  );

  const importStudents = useCallback(
    (incoming: Omit<Student, 'id'>[]) => {
      const created: Student[] = incoming.map((s, idx) => ({
        ...s,
        id: `std-imp-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      }));
      const entry = createHistoryEntry(
        'Impor Data Excel Siswa',
        `${created.length} peserta didik berhasil diimpor.`
      );

      setDb((prev) => ({
        ...prev,
        students: [...prev.students, ...created],
        history: [entry, ...prev.history].slice(0, 120),
      }));

      if (uid) {
        void (async () => {
          const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = created.map(
            (s) => (batch) =>
              batch.set(
                doc(firestoreDb, 'workspaces', uid, 'students', s.id),
                toStudentPayload(s, uid)
              )
          );
          ops.push((batch) =>
            batch.set(
              doc(firestoreDb, 'workspaces', uid, 'history', entry.id),
              toHistoryPayload(entry, uid)
            )
          );
          try {
            await commitBatchOps(ops, `workspaces/${uid}/students`);
          } catch (wrapped) {
            setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
          }
        })();
      }
      showToast(`${incoming.length} peserta didik berhasil diimpor dari Excel.`);
    },
    [uid, showToast]
  );

  const upsertGrades = useCallback(
    (records: GradeRecord[], actionLabel: string, detail: string, kelas?: KelasNumber) => {
      const entry = createHistoryEntry(actionLabel, detail, kelas);
      setDb((prev) => {
        const map = new Map(prev.grades.map((g) => [g.id, g]));
        for (const rec of records) {
          map.set(rec.id, rec);
        }
        return {
          ...prev,
          grades: Array.from(map.values()),
          history: [entry, ...prev.history].slice(0, 120),
        };
      });

      if (uid && records.length > 0) {
        void (async () => {
          const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = records
            .filter((rec) => !rec.locked)
            .map((rec) => (batch) =>
              batch.set(
                doc(firestoreDb, 'workspaces', uid, 'grades', rec.id),
                toGradePayload(rec, uid)
              )
            );
          ops.push((batch) =>
            batch.set(
              doc(firestoreDb, 'workspaces', uid, 'history', entry.id),
              toHistoryPayload(entry, uid)
            )
          );
          try {
            await commitBatchOps(ops, `workspaces/${uid}/grades`);
          } catch (wrapped) {
            setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
          }
        })();
      }
    },
    [uid]
  );

  const deleteGradeRecord = useCallback(
    (gradeId: string) => {
      const target = dbRef.current.grades.find((g) => g.id === gradeId);
      if (target?.locked) {
        showToast('Nilai sudah dikunci. Buka kunci terlebih dahulu untuk menghapus.', 'error');
        return;
      }
      const entry = createHistoryEntry(
        'Hapus Baris Nilai',
        `Menghapus 1 data nilai (${gradeId}).`
      );

      setDb((prev) => ({
        ...prev,
        grades: prev.grades.filter((g) => g.id !== gradeId),
        history: [entry, ...prev.history].slice(0, 120),
      }));

      if (uid) {
        void (async () => {
          const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [
            (batch) => batch.delete(doc(firestoreDb, 'workspaces', uid, 'grades', gradeId)),
            (batch) =>
              batch.set(
                doc(firestoreDb, 'workspaces', uid, 'history', entry.id),
                toHistoryPayload(entry, uid)
              ),
          ];
          try {
            await commitBatchOps(ops, `workspaces/${uid}/grades/${gradeId}`);
          } catch (wrapped) {
            setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
          }
        })();
      }
      showToast('Data nilai siswa dihapus.', 'info');
    },
    [uid, showToast]
  );

  const clearGradesForScope = useCallback(
    (scope: {
      kelas: KelasNumber;
      semester: SemesterType;
      tahunPelajaran: string;
    }) => {
      const idsToDelete = dbRef.current.grades
        .filter(
          (g) =>
            g.kelas === scope.kelas &&
            g.semester === scope.semester &&
            g.tahunPelajaran === scope.tahunPelajaran &&
            !g.locked
        )
        .map((g) => g.id);
      const entry = createHistoryEntry(
        'Kosongkan Nilai Tabel',
        `Kelas ${scope.kelas} · Semester ${scope.semester} (${scope.tahunPelajaran})`,
        scope.kelas
      );

      setDb((prev) => ({
        ...prev,
        grades: prev.grades.filter(
          (g) =>
            !(
              g.kelas === scope.kelas &&
              g.semester === scope.semester &&
              g.tahunPelajaran === scope.tahunPelajaran &&
              !g.locked
            )
        ),
        history: [entry, ...prev.history].slice(0, 120),
      }));

      if (uid) {
        void (async () => {
          const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = idsToDelete.map(
            (gid) => (batch) =>
              batch.delete(doc(firestoreDb, 'workspaces', uid, 'grades', gid))
          );
          ops.push((batch) =>
            batch.set(
              doc(firestoreDb, 'workspaces', uid, 'history', entry.id),
              toHistoryPayload(entry, uid)
            )
          );
          try {
            await commitBatchOps(ops, `workspaces/${uid}/grades`);
          } catch (wrapped) {
            setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
          }
        })();
      }
      showToast('Nilai yang belum dikunci berhasil dikosongkan.', 'info');
    },
    [uid, showToast]
  );

  const setLockForScope = useCallback(
    (
      scope: {
        kelas: KelasNumber;
        semester: SemesterType;
        tahunPelajaran: string;
      },
      locked: boolean
    ) => {
      const idsToToggle = dbRef.current.grades
        .filter(
          (g) =>
            g.kelas === scope.kelas &&
            g.semester === scope.semester &&
            g.tahunPelajaran === scope.tahunPelajaran &&
            g.locked !== locked
        )
        .map((g) => g.id);
      const entry = createHistoryEntry(
        locked ? 'Kunci Nilai (Finalisasi)' : 'Buka Kunci Nilai',
        `Kelas ${scope.kelas} · Semester ${scope.semester} (${scope.tahunPelajaran})`,
        scope.kelas
      );

      setDb((prev) => ({
        ...prev,
        grades: prev.grades.map((g) => {
          if (
            g.kelas === scope.kelas &&
            g.semester === scope.semester &&
            g.tahunPelajaran === scope.tahunPelajaran
          ) {
            return { ...g, locked };
          }
          return g;
        }),
        history: [entry, ...prev.history].slice(0, 120),
      }));

      if (uid) {
        void (async () => {
          const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = idsToToggle.map(
            (gid) => (batch) =>
              batch.update(doc(firestoreDb, 'workspaces', uid, 'grades', gid), {
                locked,
                updatedAt: serverTimestamp(),
              })
          );
          ops.push((batch) =>
            batch.set(
              doc(firestoreDb, 'workspaces', uid, 'history', entry.id),
              toHistoryPayload(entry, uid)
            )
          );
          try {
            await commitBatchOps(ops, `workspaces/${uid}/grades`);
          } catch (wrapped) {
            setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
          }
        })();
      }
      showToast(
        locked
          ? 'Nilai berhasil dikunci untuk finalisasi.'
          : 'Kunci nilai dibuka kembali oleh guru.',
        'info'
      );
    },
    [uid, showToast]
  );

  const replaceWorkspaceInFirestore = useCallback(
    async (targetUid: string, nextDb: AppDatabase) => {
      const workspacePath = `workspaces/${targetUid}`;
      const [studentsSnap, gradesSnap, historySnap] = await Promise.all([
        getDocs(
          query(
            collection(firestoreDb, 'workspaces', targetUid, 'students'),
            where('ownerId', '==', targetUid)
          )
        ),
        getDocs(
          query(
            collection(firestoreDb, 'workspaces', targetUid, 'grades'),
            where('ownerId', '==', targetUid)
          )
        ),
        getDocs(
          query(
            collection(firestoreDb, 'workspaces', targetUid, 'history'),
            where('ownerId', '==', targetUid)
          )
        ),
      ]);

      // Unlock any locked grades before deletion so rules allow delete
      const unlockOps: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
      gradesSnap.docs.forEach((d) => {
        if (d.data().locked === true) {
          unlockOps.push((batch) =>
            batch.update(d.ref, { locked: false, updatedAt: serverTimestamp() })
          );
        }
      });
      if (unlockOps.length > 0) {
        await commitBatchOps(unlockOps, workspacePath);
      }

      const deleteOps: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
      studentsSnap.docs.forEach((d) => deleteOps.push((batch) => batch.delete(d.ref)));
      gradesSnap.docs.forEach((d) => deleteOps.push((batch) => batch.delete(d.ref)));
      historySnap.docs.forEach((d) => deleteOps.push((batch) => batch.delete(d.ref)));
      if (deleteOps.length > 0) {
        await commitBatchOps(deleteOps, workspacePath);
      }

      const writeOps: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
      writeOps.push((batch) =>
        batch.update(doc(firestoreDb, 'workspaces', targetUid), {
          version: nextDb.version || 3,
          school: sanitizeSchoolForFirestore(nextDb.school),
          settings: stripUndefined(nextDb.settings as unknown as Record<string, unknown>),
          updatedAt: serverTimestamp(),
        })
      );
      nextDb.students.forEach((s) =>
        writeOps.push((batch) =>
          batch.set(
            doc(firestoreDb, 'workspaces', targetUid, 'students', s.id),
            toStudentPayload(s, targetUid)
          )
        )
      );
      nextDb.grades.forEach((g) =>
        writeOps.push((batch) =>
          batch.set(
            doc(firestoreDb, 'workspaces', targetUid, 'grades', g.id),
            toGradePayload(g, targetUid)
          )
        )
      );
      nextDb.history.slice(0, 60).forEach((h) =>
        writeOps.push((batch) =>
          batch.set(
            doc(firestoreDb, 'workspaces', targetUid, 'history', h.id),
            toHistoryPayload(h, targetUid)
          )
        )
      );

      await commitBatchOps(writeOps, workspacePath);
    },
    []
  );

  const exportBackupData = useCallback(() => {
    return JSON.stringify(db, null, 2);
  }, [db]);

  const restoreBackupData = useCallback(
    (rawJson: string): { ok: boolean; error?: string } => {
      try {
        const parsed = JSON.parse(rawJson) as AppDatabase;
        if (
          !parsed ||
          !parsed.school ||
          !parsed.settings ||
          !Array.isArray(parsed.students) ||
          !Array.isArray(parsed.grades)
        ) {
          return { ok: false, error: 'Struktur file backup JSON tidak valid.' };
        }
        const normalized = migrateDatabase(parsed);
        const restored: AppDatabase = {
          ...normalized,
          history: [
            {
              id: `hist-restore-${Date.now()}`,
              timestamp: new Date().toISOString(),
              aktivitas: 'Restore Backup Data',
              detail: `Memulihkan ${normalized.students.length} siswa dan ${normalized.grades.length} data nilai.`,
              semester: normalized.school.semesterAktif,
              tahunPelajaran: normalized.school.tahunPelajaran,
            },
            ...(normalized.history ?? []),
          ].slice(0, 120),
        };
        setDb(restored);
        if (uid) {
          void replaceWorkspaceInFirestore(uid, restored).catch((wrapped) => {
            setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
          });
        }
        showToast('Backup data berhasil dipulihkan!');
        return { ok: true };
      } catch {
        return { ok: false, error: 'File tidak dapat dibaca sebagai JSON yang valid.' };
      }
    },
    [uid, replaceWorkspaceInFirestore, showToast]
  );

  const resetAllData = useCallback(() => {
    const fresh = createInitialDatabase();
    const customized: AppDatabase = userAccount
      ? {
          ...fresh,
          school: {
            ...fresh.school,
            namaSekolah: userAccount.namaSekolah || fresh.school.namaSekolah,
            namaGuruPjok: userAccount.namaLengkap || fresh.school.namaGuruPjok,
            nipGuru: userAccount.nip || fresh.school.nipGuru,
            kotaTandaTangan: userAccount.kota || fresh.school.kotaTandaTangan,
          },
        }
      : fresh;

    setDb(customized);
    if (uid) {
      void replaceWorkspaceInFirestore(uid, customized).catch((wrapped) => {
        setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      });
    }
    showToast('Seluruh data dikembalikan ke data awal bawaan.', 'info');
  }, [uid, userAccount, replaceWorkspaceInFirestore, showToast]);

  return (
    <PjokContext.Provider
      value={{
        db,
        syncingCloud,
        toasts,
        showToast,
        dismissToast,
        confirmState,
        requestConfirm,
        closeConfirm,
        updateSchool,
        setActiveSemester,
        updateSettings,
        addStudent,
        updateStudent,
        deleteStudent,
        importStudents,
        upsertGrades,
        deleteGradeRecord,
        clearGradesForScope,
        setLockForScope,
        exportBackupData,
        restoreBackupData,
        resetAllData,
      }}
    >
      {children}
    </PjokContext.Provider>
  );
};

export function usePjok(): PjokContextValue {
  const ctx = useContext(PjokContext);
  if (!ctx) throw new Error('usePjok harus digunakan di dalam PjokProvider');
  return ctx;
}
