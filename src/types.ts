import type { Timestamp } from 'firebase/firestore';

export type BgTheme = 'aurora' | 'senja' | 'botani' | 'zamrud';
export type BgSpeed = 'tenang' | 'aktif' | 'jeda';
export type AppTab =
  | 'beranda'
  | 'rpp'
  | 'mpi'
  | 'kelas'
  | 'absensi'
  | 'nilai'
  | 'jurnal'
  | 'jadwal'
  | 'pengaturan';

export type RppStatus = 'Draf' | 'Siap Mengajar' | 'Terlaksana';
export type SemesterType = 'Ganjil' | 'Genap';
export type SlideType = 'materi' | 'kuis' | 'flashcard' | 'benar_salah' | 'diskusi';
export type MpiThemeColor = 'teal' | 'indigo' | 'amber' | 'rose';
export type AttendanceStatus = 'Hadir' | 'Izin' | 'Sakit' | 'Alpha';
export type GradeCategory = 'Tugas' | 'Kuis' | 'UH' | 'UTS' | 'UAS' | 'Proyek';
export type JournalStatus = 'Terlaksana' | 'Tertunda';
export type DayName = 'Senin' | 'Selasa' | 'Rabu' | 'Kamis' | 'Jumat' | 'Sabtu';

export interface UserProfile {
  ownerId: string;
  displayName: string;
  email: string;
  schoolName: string;
  nip: string;
  mainSubject: string;
  academicYear: string;
  bgTheme: BgTheme;
  bgSpeed: BgSpeed;
  sampleLoaded: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ClassRoom {
  id: string;
  ownerId: string;
  name: string;
  subject: string;
  academicYear: string;
  room: string;
  description: string;
  studentCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Student {
  id: string;
  ownerId: string;
  classId: string;
  name: string;
  nis: string;
  gender: 'L' | 'P';
  parentPhone: string;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface RppDocument {
  id: string;
  ownerId: string;
  title: string;
  subject: string;
  className: string;
  classId: string;
  semester: SemesterType;
  academicYear: string;
  meetingCount: number;
  status: RppStatus;
  fileName: string;
  fileExt: string;
  fileType: string;
  fileSize: number;
  hasLocalFile: boolean;
  textPreview: string;
  objectives: string;
  notes: string;
  tags: string[];
  linkedMpiId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface MpiModule {
  id: string;
  ownerId: string;
  title: string;
  subject: string;
  className: string;
  classId: string;
  rppId: string;
  description: string;
  themeColor: MpiThemeColor;
  slideCount: number;
  presentationCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface MpiSlide {
  id: string;
  ownerId: string;
  mpiId: string;
  order: number;
  type: SlideType;
  title: string;
  content: string;
  callout: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  flashFront: string;
  flashBack: string;
  timerSec: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AttendanceRecord {
  id: string;
  ownerId: string;
  classId: string;
  className: string;
  date: string;
  studentId: string;
  studentName: string;
  status: AttendanceStatus;
  note: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface GradeEntry {
  id: string;
  ownerId: string;
  classId: string;
  className: string;
  studentId: string;
  studentName: string;
  subject: string;
  category: GradeCategory;
  title: string;
  score: number;
  kkm: number;
  date: string;
  note: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface JournalEntry {
  id: string;
  ownerId: string;
  date: string;
  classId: string;
  className: string;
  subject: string;
  topic: string;
  rppId: string;
  rppTitle: string;
  presentCount: number;
  absentCount: number;
  reflection: string;
  followUp: string;
  status: JournalStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ScheduleItem {
  id: string;
  ownerId: string;
  day: DayName;
  startTime: string;
  endTime: string;
  classId: string;
  className: string;
  subject: string;
  room: string;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}
