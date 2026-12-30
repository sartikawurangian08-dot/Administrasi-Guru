import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { makeId, todayIso } from './utils';

/**
 * Explicitly user-triggered sample data loader (guarded to run once, <= 10 primary docs).
 * Never called automatically on mount or empty snapshot.
 */
export async function loadSampleTeacherData(uid: string, academicYear: string): Promise<void> {
  const classId = makeId('cls');
  const rppId = makeId('rpp');
  const mpiId = makeId('mpi');
  const today = todayIso();

  // 1. Create parent class FIRST so Master Gate exists() passes for subcollection writes
  await setDoc(doc(db, 'classes', classId), {
    ownerId: uid,
    name: 'VIII-A',
    subject: 'IPA Terpadu',
    academicYear: academicYear || '2026/2027',
    room: 'Lab IPA 1',
    description: 'Kelas contoh untuk mencoba fitur MPI, absensi, nilai, dan jurnal mengajar.',
    studentCount: 5,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 2. Create 5 sample students inside class subcollection
  const students = [
    { name: 'Alya Putri Pratama', nis: '202601', gender: 'P' as const },
    { name: 'Bima Saputra Wijaya', nis: '202602', gender: 'L' as const },
    { name: 'Citra Rahmawati', nis: '202603', gender: 'P' as const },
    { name: 'Dimas Aditya Kusuma', nis: '202604', gender: 'L' as const },
    { name: 'Eka Nurul Hidayah', nis: '202605', gender: 'P' as const },
  ];

  const createdStudents: { id: string; name: string }[] = [];
  for (const s of students) {
    const sid = makeId('stu');
    createdStudents.push({ id: sid, name: s.name });
    await setDoc(doc(db, 'classes', classId, 'students', sid), {
      ownerId: uid,
      classId,
      name: s.name,
      nis: s.nis,
      gender: s.gender,
      parentPhone: '',
      notes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // 3. Create sample RPP document (metadata + readable text preview)
  await setDoc(doc(db, 'rppDocuments', rppId), {
    ownerId: uid,
    title: 'Modul Ajar: Sistem Pernapasan Manusia',
    subject: 'IPA Terpadu',
    className: 'VIII-A',
    classId,
    semester: 'Ganjil',
    academicYear: academicYear || '2026/2027',
    meetingCount: 2,
    status: 'Siap Mengajar',
    fileName: 'Modul_Ajar_Pernapasan_VIIIA.docx',
    fileExt: 'docx',
    fileType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    fileSize: 0,
    hasLocalFile: false,
    textPreview:
      'MODUL AJAR IPA FASE D\n\nTopik: Sistem Pernapasan Manusia\nAlokasi Waktu: 2 x 40 menit\n\nTujuan Pembelajaran:\n1. Peserta didik mampu mengidentifikasi organ-organ sistem pernapasan manusia.\n2. Peserta didik dapat membedakan mekanisme pernapasan dada dan pernapasan perut.\n3. Peserta didik menyajikan upaya menjaga kesehatan organ pernapasan.\n\nLangkah Pembelajaran:\n- Pendahuluan: Apersepsi aktivitas tarik napas dalam dan pertanyaan pemantik.\n- Kegiatan Inti: Presentasi MPI interaktif, diskusi kelompok, dan kuis cepat.\n- Penutup: Refleksi peserta didik dan umpan balik penguatan.',
    objectives:
      'Mengidentifikasi organ pernapasan, menjelaskan mekanisme pernapasan dada dan perut, serta menerapkan pola hidup sehat.',
    notes: 'Contoh modul ajar. Unggah file Word/PDF asli Anda kapan saja untuk mengganti atau menambah.',
    tags: ['IPA', 'Fase D', 'Pernapasan'],
    linkedMpiId: mpiId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 4. Create parent MPI module FIRST so slide subcollection Master Gate passes
  await setDoc(doc(db, 'mpiModules', mpiId), {
    ownerId: uid,
    title: 'Sistem Pernapasan Manusia',
    subject: 'IPA Terpadu',
    className: 'VIII-A',
    classId,
    rppId,
    description: 'Media presentasi interaktif lengkap dengan materi inti, kuis kelas, flashcard istilah, dan diskusi kelompok.',
    themeColor: 'teal',
    slideCount: 5,
    presentationCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 5. Add 5 interactive slides (all 5 slide types!)
  const slides = [
    {
      order: 0,
      type: 'materi' as const,
      title: 'Organ Utama Sistem Pernapasan',
      content:
        'Rongga hidung menyaring, menghangatkan, dan melembapkan udara yang masuk.\nFaring dan laring mengarahkan udara menuju trakea.\nTrakea bercabang menjadi bronkus lalu bronkiolus di dalam paru-paru.\nAlveolus menjadi tempat pertukaran gas oksigen (O2) dan karbon dioksida (CO2).',
      callout: 'Poin Kunci: Dinding alveolus sangat tipis dan kaya kapiler darah sehingga difusi gas berlangsung cepat.',
      options: [] as string[],
      correctAnswer: '',
      explanation: '',
      flashFront: '',
      flashBack: '',
      timerSec: 0,
    },
    {
      order: 1,
      type: 'kuis' as const,
      title: 'Kuis Cepat: Di manakah pertukaran gas O2 dan CO2 terjadi?',
      content: 'Pilih satu jawaban terbaik bersama seluruh kelas.',
      callout: '',
      options: ['Trakea', 'Bronkus', 'Alveolus', 'Laring'],
      correctAnswer: 'Alveolus',
      explanation: 'Alveolus adalah kantung udara tipis di paru-paru yang dikelilingi pembuluh kapiler untuk pertukaran O2 dan CO2.',
      flashFront: '',
      flashBack: '',
      timerSec: 0,
    },
    {
      order: 2,
      type: 'flashcard' as const,
      title: 'Kartu Konsep: Diafragma',
      content: 'Klik kartu di tengah layar untuk membuka penjelasan konsep.',
      callout: '',
      options: [] as string[],
      correctAnswer: '',
      explanation: '',
      flashFront: 'Apa peran otot diafragma saat kita menarik napas (inspirasi)?',
      flashBack: 'Diafragma berkontraksi dan bergerak mendatar ke bawah sehingga volume rongga dada membesar dan udara masuk ke paru-paru.',
      timerSec: 0,
    },
    {
      order: 3,
      type: 'benar_salah' as const,
      title: 'Cek Pemahaman: Pernapasan Dada',
      content: 'Pernyataan: Pada pernapasan dada, otot utama yang bekerja adalah otot antartulang rusuk.',
      callout: '',
      options: ['Benar', 'Salah'],
      correctAnswer: 'Benar',
      explanation: 'Benar! Kontraksi otot antartulang rusuk mengangkat tulang rusuk sehingga rongga dada mengembang.',
      flashFront: '',
      flashBack: '',
      timerSec: 0,
    },
    {
      order: 4,
      type: 'diskusi' as const,
      title: 'Diskusi Kelompok: Menjaga Kesehatan Paru-Paru',
      content:
        'Bersama teman sebangku, tuliskan 3 kebiasaan sehari-hari yang dapat menjaga kesehatan sistem pernapasan di lingkungan sekolah dan rumah.',
      callout: 'Gunakan pengacak nama siswa di bagian bawah layar untuk memilih kelompok penyaji!',
      options: [] as string[],
      correctAnswer: '',
      explanation: '',
      flashFront: '',
      flashBack: '',
      timerSec: 180,
    },
  ];

  for (const sl of slides) {
    await setDoc(doc(db, 'mpiModules', mpiId, 'slides', makeId('sld')), {
      ownerId: uid,
      mpiId,
      ...sl,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // 6. Add 2 sample grades
  await setDoc(doc(db, 'grades', makeId('grd')), {
    ownerId: uid,
    classId,
    className: 'VIII-A',
    studentId: createdStudents[0].id,
    studentName: createdStudents[0].name,
    subject: 'IPA Terpadu',
    category: 'Kuis',
    title: 'Kuis Sistem Pernapasan',
    score: 88,
    kkm: 75,
    date: today,
    note: 'Memahami struktur organ dengan sangat baik.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 7. Add 1 sample schedule item
  await setDoc(doc(db, 'schedules', makeId('sch')), {
    ownerId: uid,
    day: 'Senin',
    startTime: '07:30',
    endTime: '09:00',
    classId,
    className: 'VIII-A',
    subject: 'IPA Terpadu',
    room: 'Lab IPA 1',
    notes: 'Siapkan proyektor untuk presentasi MPI Sistem Pernapasan.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 8. Mark sampleLoaded in user profile
  await setDoc(
    doc(db, 'users', uid),
    {
      sampleLoaded: true,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}
