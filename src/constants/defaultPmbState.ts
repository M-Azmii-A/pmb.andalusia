import type {
  AnnouncementItem,
  ApplicantRecord,
  DocumentItem,
  DocumentTemplate,
  FinanceItem,
  FinanceTemplate,
  PaymentAccount,
  SiteConfig,
  StudentData,
} from '../types/pmb.ts';

export const REQUIRED_STUDENT_FIELDS: (keyof StudentData)[] = [
  'fullName',
  'nik',
  'nisn',
  'birthPlace',
  'birthDate',
  'gender',
  'religion',
  'email',
  'phone',
  'city',
  'address',
  'schoolName',
  'gradYear',
  'track',
  'prodi',
  'parentName',
  'parentPhone',
];

export const DEFAULT_DOCUMENT_TEMPLATES: DocumentTemplate[] = [
  {
    id: 'ktp',
    name: 'Scan KTP / Kartu Pelajar',
    desc: 'Identitas diri asli yang masih berlaku dalam format JPG, PNG, atau PDF.',
    required: true,
  },
  {
    id: 'foto',
    name: 'Pas Foto Terbaru 3x4',
    desc: 'Latar belakang merah, pakaian formal rapi, posisi wajah menghadap kamera.',
    required: true,
  },
  {
    id: 'rapor',
    name: 'Scan Rapor Semester 1 - 5',
    desc: 'Gabungan nilai rapor semester 1 hingga 5 dalam satu berkas PDF atau gambar jelas.',
    required: true,
  },
  {
    id: 'ijazah',
    name: 'Ijazah / Surat Keterangan Lulus (SKL)',
    desc: 'Dokumen kelulusan resmi yang dilegalisir oleh sekolah asal.',
    required: true,
  },
  {
    id: 'kk',
    name: 'Scan Kartu Keluarga (KK)',
    desc: 'Digunakan untuk verifikasi susunan keluarga dan data orang tua/wali.',
    required: true,
  },
  {
    id: 'bebas_buta_warna',
    name: 'Surat Keterangan Sehat & Tidak Buta Warna',
    desc: 'Khusus pendaftar program studi kesehatan dari Puskesmas / Klinik / RS.',
    required: true,
  },
];

export const DEFAULT_FINANCE_TEMPLATES: FinanceTemplate[] = [
  {
    id: 'fin-pendaftaran',
    title: 'Biaya Formulir & Pendaftaran PMB',
    category: 'pendaftaran',
    description: 'Biaya administrasi pendaftaran mahasiswa baru STIKES Andalusia.',
    amount: 250000,
    dueDate: '30 Mei 2026',
    requiredForCard: true,
  },
  {
    id: 'fin-kesehatan',
    title: 'Biaya Tes Kesehatan & Psikotes',
    category: 'kesehatan',
    description:
      'Pemeriksaan kesehatan fisik, buta warna, dan psikotes calon tenaga kesehatan.',
    amount: 350000,
    dueDate: '30 Mei 2026',
    requiredForCard: true,
  },
  {
    id: 'fin-daftar-ulang',
    title: 'Biaya Daftar Ulang, Jas Almamater & Praktik',
    category: 'daftar_ulang',
    description: 'Dibayarkan setelah calon mahasiswa dinyatakan Lulus seleksi masuk.',
    amount: 4500000,
    dueDate: '25 Jun 2026',
    requiredForCard: false,
  },
];

export const DEFAULT_ANNOUNCEMENTS: AnnouncementItem[] = [
  {
    id: 'ann-1',
    date: '12 Mei 2026',
    category: 'Administrasi',
    title: 'Batas Unggah Berkas & Pembayaran Gelombang 1',
    description:
      'Calon mahasiswa wajib melengkapi data diri, berkas persyaratan, dan pelunasan biaya pendaftaran serta tes kesehatan paling lambat 30 Mei 2026.',
  },
  {
    id: 'ann-2',
    date: '02 Jun 2026',
    category: 'Administrasi',
    title: 'Pengumuman Kelulusan Seleksi Berkas & Kelayakan Tes',
    description:
      'Panitia menetapkan status kelulusan peserta untuk mengikuti tes masuk setelah seluruh biodata, berkas persyaratan, dan administrasi keuangan diverifikasi. Hanya peserta dengan status Lulus Seleksi Berkas yang berhak mengikuti tes dan mencetak Kartu Peserta.',
  },
  {
    id: 'ann-3',
    date: '05 Jun 2026',
    category: 'Jadwal Seleksi',
    title: 'Pelaksanaan Tes Seleksi Masuk & Tes Kesehatan',
    description:
      'Kartu peserta ujian resmi (PDF) otomatis terbuka bagi peserta yang dinyatakan lolos untuk mengikuti tes. Harap membawa kartu peserta tercetak dan identitas asli saat jadwal tes berlangsung.',
  },
  {
    id: 'ann-4',
    date: '15 Jun 2026',
    category: 'Kelulusan',
    title: 'Pengumuman Status Kelulusan Akhir STIKES Andalusia',
    description:
      'Hasil penetapan kelulusan akhir (Lulus / Tidak Lulus) oleh panitia seleksi diumumkan pada menu Pengumuman dan Progres Pendaftaran.',
  },
  {
    id: 'ann-5',
    date: '25 Jun 2026',
    category: 'Administrasi',
    title: 'Batas Akhir Daftar Ulang & Pengukuran Jas Almamater',
    description:
      'Peserta yang dinyatakan Lulus Seleksi Akhir diharapkan menyelesaikan pembayaran daftar ulang di menu Keuangan sebelum 25 Juni 2026.',
  },
];

export const DEFAULT_PAYMENT_ACCOUNTS: PaymentAccount[] = [
  {
    id: 'acc-bsi',
    bankName: 'Bank Syariah Indonesia (BSI)',
    accountNumber: '7189023456',
    accountHolder: 'PMB STIKES Andalusia',
    note: 'Transfer Bank / Virtual Account BSI',
  },
  {
    id: 'acc-mandiri',
    bankName: 'Bank Mandiri',
    accountNumber: '1300024589012',
    accountHolder: 'Yayasan Kesehatan Andalusia',
    note: 'Transfer Antar Bank / Livin Mandiri',
  },
  {
    id: 'acc-bni',
    bankName: 'Bank BNI',
    accountNumber: '0891234567',
    accountHolder: 'STIKES Andalusia',
    note: 'Transfer Bank / BNI Mobile',
  },
  {
    id: 'acc-qris',
    bankName: 'QRIS STIKES Andalusia',
    accountNumber: 'ID102003004005',
    accountHolder: 'PMB STIKES Andalusia',
    note: 'Scan QRIS semua e-wallet & m-banking',
  },
];

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  institutionShortName: 'STIKES Andalusia',
  institutionFullName: 'Sekolah Tinggi Ilmu Kesehatan Andalusia',
  academicYear: '2026/2027',
  whatsappContact: '0812-3456-7890',
  officeHours: 'Senin–Jumat · 08.00–16.00 WIB',
  deadlineDate: '30 Mei 2026',
  examDate: '05 Jun 2026',
  announcementDate: '15 Jun 2026',
  loginHeadline: 'Portal Penerimaan Mahasiswa Baru',
  loginDescription:
    'Sistem terpadu pendaftaran mahasiswa baru Sekolah Tinggi Ilmu Kesehatan Andalusia untuk pengelolaan biodata, dokumen persyaratan, administrasi keuangan, dan hasil seleksi.',
  heroTagline:
    'Membina tenaga kesehatan yang profesional, kompeten, dan berjiwa humanis',
  heroQuote:
    'Pendidikan kesehatan hari ini, untuk pengabdian masyarakat yang lebih baik.',
  loginBackgroundPreset: 'clean',
  loginFlowTitle: 'Alur Pendaftaran Calon Mahasiswa',
  loginFlowSteps: [
    'Buat akun atau aktivasi akun dengan Nomor Pendaftaran',
    'Isi formulir data diri, pilih prodi & unggah berkas',
    'Lakukan pembayaran & tunggu verifikasi panitia',
    'Lulus Seleksi Berkas · Cetak Kartu Peserta',
    'Ikuti Tes CBT (Offline) di kampus & pantau kelulusan akhir',
  ],
  loginScheduleTitle: 'Jadwal Penting Gelombang 1',
  loginDeadlineLabel: 'Batas Berkas & Pembayaran',
  loginExamLabel: 'Ujian CBT (Offline) & Tes Kesehatan',
  loginAnnouncementLabel: 'Pengumuman Kelulusan',
  prodiOptions: [
    'S1 Ilmu Keperawatan',
    'D3 Kebidanan',
    'S1 Farmasi',
    'S1 Kesehatan Masyarakat',
    'D3 Teknologi Laboratorium Medis',
    'S1 Administrasi Rumah Sakit',
  ],
  trackOptions: [
    'Gelombang 1 - Reguler',
    'Jalur Prestasi Akademik (PMDK)',
    'Jalur Beasiswa KIP-Kuliah',
    'Jalur Alih Jenjang / RPL',
  ],
  paymentMethods: DEFAULT_PAYMENT_ACCOUNTS.map((a) => a.bankName),
  paymentAccounts: DEFAULT_PAYMENT_ACCOUNTS,
  documentTemplates: DEFAULT_DOCUMENT_TEMPLATES,
  financeTemplates: DEFAULT_FINANCE_TEMPLATES,
  announcements: DEFAULT_ANNOUNCEMENTS,
};

export function createBaseDocuments(
  statusPreset: 'empty' | 'partial' | 'pending_all' | 'verified_all',
  templates: DocumentTemplate[] = DEFAULT_DOCUMENT_TEMPLATES
): DocumentItem[] {
  const isEmpty = statusPreset === 'empty';
  return templates.map((tpl, index) => {
    let status: DocumentItem['status'] = 'unuploaded';
    let fileName = '';
    let fileSize = '';
    let fileType = '';
    let uploadedAt: string | undefined;
    let verifiedAt: string | undefined;

    if (!isEmpty) {
      if (statusPreset === 'verified_all') {
        status = 'verified';
        fileName = `${tpl.id}_berkas.pdf`;
        fileSize = '1.15 MB';
        fileType = 'application/pdf';
        uploadedAt = '10 Mei 2026, 09:14';
        verifiedAt = '12 Mei 2026, 09:30';
      } else if (statusPreset === 'pending_all') {
        status = index === 0 ? 'verified' : 'pending';
        fileName = `${tpl.id}_berkas.pdf`;
        fileSize = '1.05 MB';
        fileType = 'application/pdf';
        uploadedAt = '11 Mei 2026, 16:05';
        verifiedAt = index === 0 ? '11 Mei 2026, 17:00' : undefined;
      } else if (statusPreset === 'partial') {
        if (index === 0) {
          status = 'verified';
          fileName = 'ktp_peserta.jpg';
          fileSize = '1.24 MB';
          fileType = 'image/jpeg';
          uploadedAt = '10 Mei 2026, 09:14';
          verifiedAt = '10 Mei 2026, 14:20';
        } else if (index === 1) {
          status = 'pending';
          fileName = 'pas_foto_3x4.png';
          fileSize = '840 KB';
          fileType = 'image/png';
          uploadedAt = '11 Mei 2026, 16:05';
        }
      }
    }

    return {
      id: tpl.id,
      name: tpl.name,
      desc: tpl.desc,
      required: tpl.required,
      status,
      fileName,
      fileSize,
      fileType,
      uploadedAt,
      verifiedAt,
    };
  });
}

export function createBaseFinances(
  regSuffix: string,
  preset: 'empty' | 'partial' | 'pending_all' | 'paid_all' | 'paid_with_reg',
  templates: FinanceTemplate[] = DEFAULT_FINANCE_TEMPLATES
): FinanceItem[] {
  const isEmpty = preset === 'empty';
  return templates.map((tpl, idx) => {
    const vaPrefix = `88420${idx + 1}`;
    let status: FinanceItem['status'] = 'unpaid';
    let paymentMethod: string | undefined;
    let proofFileName: string | undefined;
    let proofFileSize: string | undefined;
    let proofFileType: string | undefined;
    let paidAt: string | undefined;
    let verifiedAt: string | undefined;

    if (!isEmpty) {
      if (tpl.category === 'pendaftaran') {
        status = 'paid';
        paymentMethod = 'Bank Syariah Indonesia (BSI)';
        proofFileName = 'bukti_bayar_formulir.jpg';
        proofFileSize = '420 KB';
        proofFileType = 'image/jpeg';
        paidAt = '10 Mei 2026, 08:45';
        verifiedAt = '10 Mei 2026, 10:15';
      } else if (tpl.category === 'kesehatan') {
        if (preset === 'paid_all' || preset === 'paid_with_reg') {
          status = 'paid';
          paymentMethod = 'Bank Mandiri';
          proofFileName = 'bukti_tes_kesehatan.jpg';
          proofFileSize = '510 KB';
          proofFileType = 'image/jpeg';
          paidAt = '11 Mei 2026, 14:10';
          verifiedAt = '12 Mei 2026, 10:00';
        } else if (preset === 'pending_all') {
          status = 'pending';
          paymentMethod = 'Bank Mandiri';
          proofFileName = 'bukti_tes_kesehatan.jpg';
          proofFileSize = '510 KB';
          proofFileType = 'image/jpeg';
          paidAt = '11 Mei 2026, 14:10';
        }
      } else if (tpl.category === 'daftar_ulang' && preset === 'paid_with_reg') {
        status = 'paid';
        paymentMethod = 'Bank BNI';
        proofFileName = 'bukti_daftar_ulang.pdf';
        proofFileSize = '780 KB';
        proofFileType = 'application/pdf';
        paidAt = '16 Jun 2026, 11:20';
        verifiedAt = '16 Jun 2026, 13:05';
      }
    }

    return {
      id: tpl.id,
      title: tpl.title,
      category: tpl.category,
      description: tpl.description,
      amount: tpl.amount,
      dueDate: tpl.dueDate,
      requiredForCard: tpl.requiredForCard,
      status,
      paymentMethod,
      virtualAccount: `${vaPrefix}${regSuffix}`,
      proofFileName,
      proofFileSize,
      proofFileType,
      paidAt,
      verifiedAt,
    };
  });
}

export const DEFAULT_APPLICANTS_SEED: ApplicantRecord[] = [
  {
    id: 'app-1',
    registrationNumber: 'AND-2026-00201',
    registeredAt: '18 Mei 2026',
    student: {
      fullName: 'Keisha Azzahra',
      nik: '3273085207060011',
      nisn: '0064123890',
      birthPlace: 'Bandung',
      birthDate: '2006-07-12',
      gender: 'Perempuan',
      religion: 'Islam',
      email: 'keisha.azzahra@email.com',
      phone: '081288112201',
      city: 'Kota Bandung, Jawa Barat',
      address: 'Jl. Setiabudi No. 42, Kec. Cidadap',
      schoolName: 'SMAN 15 Bandung',
      gradYear: '2026',
      track: 'Gelombang 1 - Reguler',
      prodi: 'S1 Ilmu Keperawatan',
      parentName: '',
      parentJob: '',
      parentPhone: '',
    },
    documents: createBaseDocuments('partial'),
    finances: createBaseFinances('00201', 'partial'),
    fileSelectionStatus: 'dalam_proses',
    offlineCbtStatus: 'belum_tes',
    graduationStatus: 'dalam_proses',
    emailVerified: true,
    hasPassword: false,
  },
  {
    id: 'app-2',
    registrationNumber: 'AND-2026-00202',
    registeredAt: '17 Mei 2026',
    student: {
      fullName: 'Tari Wulandari',
      nik: '3277024904060008',
      nisn: '0065234901',
      birthPlace: 'Cimahi',
      birthDate: '2006-04-09',
      gender: 'Perempuan',
      religion: 'Islam',
      email: 'tari.wulandari@email.com',
      phone: '081388223302',
      city: 'Kota Cimahi, Jawa Barat',
      address: 'Jl. Amir Machmud No. 115, Cimahi Utara',
      schoolName: 'SMK Kesehatan Bakti Nusantara',
      gradYear: '2026',
      track: 'Jalur Prestasi Akademik (PMDK)',
      prodi: 'D3 Kebidanan',
      parentName: 'Gunawan Wibisono',
      parentJob: 'Wiraswasta',
      parentPhone: '081288223399',
    },
    documents: createBaseDocuments('verified_all'),
    finances: createBaseFinances('00202', 'paid_with_reg'),
    fileSelectionStatus: 'lulus_berkas',
    fileSelectionNote:
      'Berkas lengkap, nilai rapor & surat keterangan sehat memenuhi syarat untuk mengikuti tes Jalur PMDK D3 Kebidanan.',
    fileSelectionUpdatedAt: '19 Mei 2026, 09:30',
    offlineCbtStatus: 'lulus_tes',
    offlineCbtNote: 'Mengikuti Tes CBT Offline sesi pagi dan memenuhi ambang batas nilai.',
    offlineCbtUpdatedAt: '05 Jun 2026, 13:00',
    graduationStatus: 'lulus',
    adminNote: 'Lulus peringkat terbaik Jalur Prestasi Akademik D3 Kebidanan.',
    emailVerified: true,
    hasPassword: false,
  },
  {
    id: 'app-3',
    registrationNumber: 'AND-2026-00203',
    registeredAt: '19 Mei 2026',
    student: {
      fullName: 'Reza Mahendra Putra',
      nik: '3205011410050003',
      nisn: '0056345012',
      birthPlace: 'Garut',
      birthDate: '2005-10-14',
      gender: 'Laki-laki',
      religion: 'Islam',
      email: 'reza.mahendra@email.com',
      phone: '085288334403',
      city: 'Kab. Garut, Jawa Barat',
      address: 'Jl. Pembangunan No. 64, Tarogong Kaler',
      schoolName: 'SMAN 1 Garut',
      gradYear: '2025',
      track: 'Gelombang 1 - Reguler',
      prodi: 'S1 Farmasi',
      parentName: 'Iwan Setiabudi',
      parentJob: 'Pegawai Negeri Sipil',
      parentPhone: '081388334499',
    },
    documents: createBaseDocuments('pending_all'),
    finances: createBaseFinances('00203', 'pending_all'),
    fileSelectionStatus: 'dalam_proses',
    offlineCbtStatus: 'belum_tes',
    graduationStatus: 'dalam_proses',
    emailVerified: true,
    hasPassword: false,
  },
  {
    id: 'app-4',
    registrationNumber: 'AND-2026-00204',
    registeredAt: '16 Mei 2026',
    student: {
      fullName: 'Clarissa Stefani Halim',
      nik: '3278035802060005',
      nisn: '0067456123',
      birthPlace: 'Tasikmalaya',
      birthDate: '2006-02-18',
      gender: 'Perempuan',
      religion: 'Kristen Protestan',
      email: 'clarissa.halim@email.com',
      phone: '082188445504',
      city: 'Kota Tasikmalaya, Jawa Barat',
      address: 'Jl. HZ Mustofa No. 81, Cihideung',
      schoolName: 'SMAK BPK Penabur Tasikmalaya',
      gradYear: '2026',
      track: 'Gelombang 1 - Reguler',
      prodi: 'D3 Teknologi Laboratorium Medis',
      parentName: 'Hendra Halim',
      parentJob: 'Pengusaha',
      parentPhone: '081288445599',
    },
    documents: createBaseDocuments('verified_all'),
    finances: createBaseFinances('00204', 'paid_all'),
    fileSelectionStatus: 'lulus_berkas',
    fileSelectionNote: 'Lulus verifikasi berkas administrasi dan lolos untuk mengikuti tes Gelombang 1.',
    fileSelectionUpdatedAt: '18 Mei 2026, 11:15',
    offlineCbtStatus: 'tidak_lulus_tes',
    offlineCbtNote: 'Telah mengikuti tes CBT offline di kampus; skor belum memenuhi passing grade prodi.',
    offlineCbtUpdatedAt: '05 Jun 2026, 15:20',
    graduationStatus: 'tidak_lulus',
    adminNote:
      'Hasil evaluasi tes seleksi masuk belum memenuhi batas kelulusan minimal pada Gelombang 1.',
    emailVerified: true,
    hasPassword: false,
  },
  {
    id: 'app-5',
    registrationNumber: 'AND-2026-00205',
    registeredAt: '19 Mei 2026',
    student: {
      fullName: 'Bintang Pratama',
      nik: '3211182106060007',
      nisn: '0068567234',
      birthPlace: 'Sumedang',
      birthDate: '2006-06-21',
      gender: 'Laki-laki',
      religion: 'Islam',
      email: 'bintang.pratama@email.com',
      phone: '087888556605',
      city: 'Kab. Sumedang, Jawa Barat',
      address: 'Jl. Prabu Geusan Ulun No. 29, Sumedang Selatan',
      schoolName: 'SMAN 2 Sumedang',
      gradYear: '2026',
      track: 'Jalur Beasiswa KIP-Kuliah',
      prodi: 'S1 Kesehatan Masyarakat',
      parentName: 'Suherman',
      parentJob: 'Wiraswasta',
      parentPhone: '085388556699',
    },
    documents: createBaseDocuments('verified_all'),
    finances: createBaseFinances('00205', 'paid_all'),
    fileSelectionStatus: 'lulus_berkas',
    fileSelectionNote:
      'Berkas KIP-Kuliah lengkap dan dinyatakan lolos untuk mengikuti tes. Silakan cetak Kartu Peserta.',
    fileSelectionUpdatedAt: '20 Mei 2026, 09:00',
    offlineCbtStatus: 'lulus_tes',
    offlineCbtNote: 'Sudah mengikuti Tes CBT Offline di ruang CBT 1 dengan hasil lulus tes.',
    offlineCbtUpdatedAt: '05 Jun 2026, 11:45',
    graduationStatus: 'dalam_proses',
    emailVerified: true,
    hasPassword: false,
  },
  {
    id: 'app-6',
    registrationNumber: 'AND-2026-00206',
    registeredAt: '18 Mei 2026',
    student: {
      fullName: 'Hana Salsabila',
      nik: '3275046608060009',
      nisn: '0069678345',
      birthPlace: 'Bekasi',
      birthDate: '2006-08-26',
      gender: 'Perempuan',
      religion: 'Islam',
      email: 'hana.salsabila@email.com',
      phone: '081288667706',
      city: 'Kota Bekasi, Jawa Barat',
      address: 'Jl. Cut Meutia No. 54, Bekasi Timur',
      schoolName: 'SMAN 1 Bekasi',
      gradYear: '2026',
      track: 'Gelombang 1 - Reguler',
      prodi: 'S1 Administrasi Rumah Sakit',
      parentName: 'Rahmat Hidayat',
      parentJob: 'Karyawan BUMN',
      parentPhone: '081288667799',
    },
    documents: createBaseDocuments('verified_all'),
    finances: createBaseFinances('00206', 'paid_with_reg'),
    fileSelectionStatus: 'lulus_berkas',
    fileSelectionNote: 'Lulus Seleksi Berkas administrasi dan lolos untuk tes.',
    fileSelectionUpdatedAt: '20 Mei 2026, 10:20',
    offlineCbtStatus: 'lulus_tes',
    offlineCbtUpdatedAt: '05 Jun 2026, 14:10',
    graduationStatus: 'lulus',
    adminNote: 'Lulus seleksi Gelombang 1 S1 Administrasi Rumah Sakit.',
    emailVerified: true,
    hasPassword: false,
  },
  {
    id: 'app-7',
    registrationNumber: 'AND-2026-00207',
    registeredAt: '20 Mei 2026',
    student: {
      fullName: 'Ilham Kurniawan',
      nik: '3271030903060004',
      nisn: '0061789456',
      birthPlace: 'Bogor',
      birthDate: '2006-03-09',
      gender: 'Laki-laki',
      religion: 'Islam',
      email: 'ilham.kurniawan@email.com',
      phone: '081388778807',
      city: 'Kota Bogor, Jawa Barat',
      address: 'Jl. Sholeh Iskandar No. 72, Tanah Sareal',
      schoolName: 'SMAN 5 Bogor',
      gradYear: '2026',
      track: 'Jalur Prestasi Akademik (PMDK)',
      prodi: 'S1 Ilmu Keperawatan',
      parentName: 'Darmawan Kurnia',
      parentJob: 'Dosen',
      parentPhone: '081388778899',
    },
    documents: createBaseDocuments('verified_all'),
    finances: createBaseFinances('00207', 'paid_all'),
    fileSelectionStatus: 'dalam_proses',
    offlineCbtStatus: 'belum_tes',
    graduationStatus: 'dalam_proses',
    emailVerified: true,
    hasPassword: false,
  },
  {
    id: 'app-8',
    registrationNumber: 'AND-2026-00208',
    registeredAt: '20 Mei 2026',
    student: {
      fullName: 'Larasati Widyaningrum',
      nik: '3274055111050002',
      nisn: '0052890567',
      birthPlace: 'Cirebon',
      birthDate: '2005-11-11',
      gender: 'Perempuan',
      religion: 'Islam',
      email: 'larasati.widya@email.com',
      phone: '085288889908',
      city: 'Kota Cirebon, Jawa Barat',
      address: 'Jl. Dr. Cipto Mangunkusumo No. 38, Kesambi',
      schoolName: 'SMK Kesehatan Bhakti Kencana',
      gradYear: '2025',
      track: 'Jalur Beasiswa KIP-Kuliah',
      prodi: 'D3 Teknologi Laboratorium Medis',
      parentName: 'Slamet Widodo',
      parentJob: 'Karyawan Swasta',
      parentPhone: '085288889999',
    },
    documents: createBaseDocuments('verified_all'),
    finances: createBaseFinances('00208', 'paid_all'),
    fileSelectionStatus: 'lulus_berkas',
    fileSelectionNote:
      'Lulus Seleksi Berkas Jalur KIP-Kuliah dan berhak mengikuti jadwal tes masuk.',
    fileSelectionUpdatedAt: '21 Mei 2026, 08:45',
    offlineCbtStatus: 'belum_tes',
    graduationStatus: 'dalam_proses',
    emailVerified: true,
    hasPassword: false,
  },
  {
    id: 'app-9',
    registrationNumber: 'AND-2026-00209',
    registeredAt: '21 Mei 2026',
    student: {
      fullName: 'Kevin Nathanael',
      nik: '3273091605060006',
      nisn: '0063901678',
      birthPlace: 'Bandung',
      birthDate: '2006-05-16',
      gender: 'Laki-laki',
      religion: 'Katolik',
      email: 'kevin.nathanael@email.com',
      phone: '082188990009',
      city: 'Kota Bandung, Jawa Barat',
      address: 'Jl. Riau (LLRE Martadinata) No. 95, Bandung Wetan',
      schoolName: 'SMA Santa Angela Bandung',
      gradYear: '2026',
      track: 'Gelombang 1 - Reguler',
      prodi: 'S1 Farmasi',
      parentName: 'Daniel Nathanael',
      parentJob: 'Apoteker',
      parentPhone: '082188990099',
    },
    documents: createBaseDocuments('verified_all'),
    finances: createBaseFinances('00209', 'paid_with_reg'),
    fileSelectionStatus: 'lulus_berkas',
    fileSelectionNote: 'Lulus Seleksi Berkas administrasi.',
    fileSelectionUpdatedAt: '21 Mei 2026, 13:40',
    offlineCbtStatus: 'lulus_tes',
    offlineCbtUpdatedAt: '05 Jun 2026, 13:30',
    graduationStatus: 'lulus',
    adminNote: 'Diterima S1 Farmasi, silakan menyelesaikan registrasi ulang sesuai jadwal.',
    emailVerified: true,
    hasPassword: false,
  },
  {
    id: 'app-10',
    registrationNumber: 'AND-2026-00210',
    registeredAt: '21 Mei 2026',
    student: {
      fullName: 'Naufal Hakim',
      nik: '3276022409030001',
      nisn: '0034012789',
      birthPlace: 'Depok',
      birthDate: '2003-09-24',
      gender: 'Laki-laki',
      religion: 'Islam',
      email: 'naufal.hakim@email.com',
      phone: '087889001110',
      city: 'Kota Depok, Jawa Barat',
      address: 'Jl. Juanda No. 120, Sukmajaya',
      schoolName: 'SMK Kesehatan Pelita Ilmu',
      gradYear: '2024',
      track: 'Jalur Alih Jenjang / RPL',
      prodi: 'S1 Administrasi Rumah Sakit',
      parentName: 'Zainal Hakim',
      parentJob: 'Tenaga Kesehatan',
      parentPhone: '087889001199',
    },
    documents: createBaseDocuments('verified_all'),
    finances: createBaseFinances('00210', 'paid_all'),
    fileSelectionStatus: 'tidak_lulus_berkas',
    fileSelectionNote:
      'Berkas transkrip & sertifikat RPL tidak memenuhi persyaratan konversi SKS program studi.',
    fileSelectionUpdatedAt: '22 Mei 2026, 10:15',
    offlineCbtStatus: 'belum_tes',
    graduationStatus: 'dalam_proses',
    emailVerified: true,
    hasPassword: false,
  },
  {
    id: 'app-11',
    registrationNumber: 'AND-2026-00211',
    registeredAt: '22 Mei 2026',
    student: {
      fullName: 'Cindy Permata Hati',
      nik: '3213034507060003',
      nisn: '0065123891',
      birthPlace: 'Subang',
      birthDate: '2006-07-05',
      gender: 'Perempuan',
      religion: 'Buddha',
      email: 'cindy.permata@email.com',
      phone: '081289112211',
      city: 'Kab. Subang, Jawa Barat',
      address: 'Jl. Ahmad Yani No. 31, Subang',
      schoolName: 'SMAN 2 Subang',
      gradYear: '2026',
      track: 'Gelombang 1 - Reguler',
      prodi: 'S1 Kesehatan Masyarakat',
      parentName: 'Hendy Wijaya',
      parentJob: 'Wiraswasta',
      parentPhone: '081289112299',
    },
    documents: createBaseDocuments('verified_all'),
    finances: createBaseFinances('00211', 'paid_all'),
    fileSelectionStatus: 'lulus_berkas',
    fileSelectionNote: 'Lulus Seleksi Berkas administrasi.',
    fileSelectionUpdatedAt: '22 Mei 2026, 14:10',
    offlineCbtStatus: 'lulus_tes',
    offlineCbtUpdatedAt: '05 Jun 2026, 14:00',
    graduationStatus: 'lulus',
    adminNote: 'Lulus seleksi S1 Kesehatan Masyarakat Gelombang 1.',
    emailVerified: true,
    hasPassword: false,
  },
  {
    id: 'app-12',
    registrationNumber: 'AND-2026-00212',
    registeredAt: '22 Mei 2026',
    student: {
      fullName: 'Yoga Aditya Permana',
      nik: '3215011203060004',
      nisn: '0066234902',
      birthPlace: 'Karawang',
      birthDate: '2006-03-12',
      gender: 'Laki-laki',
      religion: 'Islam',
      email: 'yoga.aditya@email.com',
      phone: '085689223312',
      city: 'Kab. Karawang, Jawa Barat',
      address: 'Jl. Galuh Mas Raya No. 18, Telukjambe Timur',
      schoolName: 'SMAN 1 Karawang',
      gradYear: '2026',
      track: 'Gelombang 1 - Reguler',
      prodi: 'S1 Ilmu Keperawatan',
      parentName: 'Bambang Permana',
      parentJob: 'Teknisi Industri',
      parentPhone: '085689223399',
    },
    documents: createBaseDocuments('verified_all'),
    finances: createBaseFinances('00212', 'paid_all'),
    fileSelectionStatus: 'lulus_berkas',
    fileSelectionNote: 'Lulus Seleksi Berkas administrasi dan dinyatakan lolos untuk tes.',
    fileSelectionUpdatedAt: '22 Mei 2026, 15:00',
    offlineCbtStatus: 'tidak_lulus_tes',
    offlineCbtUpdatedAt: '05 Jun 2026, 15:40',
    graduationStatus: 'tidak_lulus',
    adminNote: 'Hasil evaluasi seleksi belum memenuhi passing grade program studi S1 Ilmu Keperawatan.',
    emailVerified: true,
    hasPassword: false,
  },
  {
    id: 'app-13',
    registrationNumber: 'AND-2026-00213',
    registeredAt: '23 Mei 2026',
    student: {
      fullName: 'Melati Kusuma',
      nik: '3214015912050005',
      nisn: '0057345013',
      birthPlace: 'Purwakarta',
      birthDate: '2005-12-19',
      gender: 'Perempuan',
      religion: 'Islam',
      email: 'melati.kusuma@email.com',
      phone: '081989334413',
      city: 'Kab. Purwakarta, Jawa Barat',
      address: 'Jl. Basuki Rahmat No. 25, Purwakarta',
      schoolName: 'SMAN 1 Purwakarta',
      gradYear: '2025',
      track: 'Jalur Prestasi Akademik (PMDK)',
      prodi: 'S1 Farmasi',
      parentName: 'Kusuma Jaya',
      parentJob: 'ASN Guru',
      parentPhone: '081989334499',
    },
    documents: createBaseDocuments('pending_all'),
    finances: createBaseFinances('00213', 'partial'),
    fileSelectionStatus: 'dalam_proses',
    offlineCbtStatus: 'belum_tes',
    graduationStatus: 'dalam_proses',
    emailVerified: true,
    hasPassword: false,
  },
  {
    id: 'app-14',
    registrationNumber: 'AND-2026-00214',
    registeredAt: '23 Mei 2026',
    student: {
      fullName: 'Darmawan Susilo',
      nik: '3272022708020002',
      nisn: '0028456124',
      birthPlace: 'Sukabumi',
      birthDate: '2002-08-27',
      gender: 'Laki-laki',
      religion: 'Hindu',
      email: 'darmawan.susilo@email.com',
      phone: '083889445514',
      city: 'Kota Sukabumi, Jawa Barat',
      address: 'Jl. R. Syamsudin SH No. 40, Cikole',
      schoolName: 'SMAN 3 Sukabumi',
      gradYear: '2023',
      track: 'Jalur Alih Jenjang / RPL',
      prodi: 'S1 Administrasi Rumah Sakit',
      parentName: 'Putu Susilo',
      parentJob: 'Tenaga Kesehatan',
      parentPhone: '083889445599',
    },
    documents: createBaseDocuments('verified_all'),
    finances: createBaseFinances('00214', 'paid_all'),
    fileSelectionStatus: 'lulus_berkas',
    fileSelectionNote:
      'Lulus Seleksi Berkas Jalur Alih Jenjang dan dinyatakan lolos untuk mengikuti tes.',
    fileSelectionUpdatedAt: '24 Mei 2026, 09:45',
    offlineCbtStatus: 'belum_tes',
    graduationStatus: 'dalam_proses',
    emailVerified: true,
    hasPassword: false,
  },
  {
    id: 'app-15',
    registrationNumber: 'AND-2026-00215',
    registeredAt: '24 Mei 2026',
    student: {
      fullName: 'Sekar Ayu Ningtyas',
      nik: '3210076504060006',
      nisn: '0069567235',
      birthPlace: 'Majalengka',
      birthDate: '2006-04-25',
      gender: 'Perempuan',
      religion: 'Islam',
      email: 'sekar.ningtyas@email.com',
      phone: '085389556615',
      city: 'Kab. Majalengka, Jawa Barat',
      address: 'Jl. Pemuda No. 17, Majalengka Kulon',
      schoolName: 'SMAN 2 Majalengka',
      gradYear: '2026',
      track: 'Jalur Beasiswa KIP-Kuliah',
      prodi: 'D3 Kebidanan',
      parentName: '',
      parentJob: '',
      parentPhone: '',
    },
    documents: createBaseDocuments('empty'),
    finances: createBaseFinances('00215', 'empty'),
    fileSelectionStatus: 'dalam_proses',
    offlineCbtStatus: 'belum_tes',
    graduationStatus: 'dalam_proses',
    emailVerified: true,
    hasPassword: false,
  },
];
