import { REQUIRED_STUDENT_FIELDS } from '../constants/defaultPmbState.ts';
import type {
  AdminPermission,
  AdmissionMetrics,
  ApplicantRecord,
  FileSelectionStatus,
  Language,
  OfflineCbtStatus,
} from '../types/pmb.ts';

export const ALL_ADMIN_PERMISSIONS: AdminPermission[] = [
  'applicants',
  'verification',
  'announcements',
  'master',
  'settings',
  'manage_admins',
  'reset_data',
];

export function hasAdminPermission(
  permissions: AdminPermission[] | undefined,
  isSuperAdmin: boolean | undefined,
  required: AdminPermission | AdminPermission[]
): boolean {
  if (isSuperAdmin) return true;
  if (!Array.isArray(permissions)) return false;
  const list = Array.isArray(required) ? required : [required];
  return list.some((perm) => permissions.includes(perm));
}

export function computeMetrics(applicant: ApplicantRecord): AdmissionMetrics {
  const totalFields = REQUIRED_STUDENT_FIELDS.length;
  const filledFields = REQUIRED_STUDENT_FIELDS.filter((key) => {
    const val = applicant.student[key];
    return typeof val === 'string' && val.trim().length > 0;
  }).length;
  const dataPct = Math.round((filledFields / totalFields) * 100);

  const requiredDocs = applicant.documents.filter((doc) => doc.required);
  const totalDocs = requiredDocs.length;
  const uploadedDocs = requiredDocs.filter((doc) => doc.status !== 'unuploaded').length;
  const verifiedDocs = requiredDocs.filter((doc) => doc.status === 'verified').length;
  const docPct = totalDocs > 0 ? Math.round((uploadedDocs / totalDocs) * 100) : 100;

  const requiredBills = applicant.finances.filter((bill) => bill.requiredForCard);
  const requiredBillsCount = requiredBills.length;
  const paidRequiredBillsCount = requiredBills.filter((b) => b.status === 'paid').length;
  const pendingRequiredBillsCount = requiredBills.filter(
    (b) => b.status === 'pending'
  ).length;
  const totalRequiredAmount = requiredBills.reduce((acc, b) => acc + b.amount, 0);
  const paidRequiredAmount = requiredBills
    .filter((b) => b.status === 'paid')
    .reduce((acc, b) => acc + b.amount, 0);
  const financePct =
    requiredBillsCount > 0
      ? Math.round((paidRequiredBillsCount / requiredBillsCount) * 100)
      : 100;

  const overallPct = Math.round(dataPct * 0.35 + docPct * 0.35 + financePct * 0.3);

  const isDataComplete = filledFields === totalFields;
  const isProdiSelected =
    typeof applicant.student.prodi === 'string' &&
    applicant.student.prodi.trim().length > 0;
  const isDocsUploaded = uploadedDocs === totalDocs;
  const isDocsVerified = verifiedDocs === totalDocs;
  const isFinanceCleared = paidRequiredBillsCount === requiredBillsCount;
  const isAllRequirementsComplete =
    isDataComplete && isDocsVerified && isFinanceCleared;

  const fileSelectionStatus: FileSelectionStatus =
    applicant.fileSelectionStatus ?? 'dalam_proses';
  const isFileSelectionPassed = fileSelectionStatus === 'lulus_berkas';
  const isFileSelectionFailed = fileSelectionStatus === 'tidak_lulus_berkas';
  const isCardUnlocked = isAllRequirementsComplete && isFileSelectionPassed;

  const offlineCbtStatus: OfflineCbtStatus =
    applicant.offlineCbtStatus ?? 'belum_tes';

  let currentStep = 2;
  if (!isDataComplete || !isDocsVerified) {
    currentStep = 2;
  } else if (!isFinanceCleared) {
    currentStep = 3;
  } else if (!isFileSelectionPassed) {
    currentStep = 4;
  } else if (
    offlineCbtStatus === 'belum_tes' &&
    applicant.graduationStatus === 'dalam_proses'
  ) {
    currentStep = 5;
  } else {
    currentStep = 6;
  }

  return {
    filledFields,
    totalFields,
    dataPct,
    uploadedDocs,
    verifiedDocs,
    totalDocs,
    docPct,
    requiredBillsCount,
    paidRequiredBillsCount,
    pendingRequiredBillsCount,
    totalRequiredAmount,
    paidRequiredAmount,
    financePct,
    overallPct,
    currentStep,
    isDataComplete,
    isProdiSelected,
    isDocsUploaded,
    isDocsVerified,
    isFinanceCleared,
    isAllRequirementsComplete,
    isFileSelectionPassed,
    isFileSelectionFailed,
    isCardUnlocked,
  };
}

export function getGraduationYearOptions(
  referenceYear: number = new Date().getFullYear(),
  currentValue?: string
): string[] {
  const years: string[] = [];
  for (let y = referenceYear; y >= referenceYear - 6; y--) {
    years.push(String(y));
  }
  if (currentValue && !years.includes(currentValue)) {
    years.unshift(currentValue);
  }
  return years;
}

export function normalizeIndonesianPhone(raw: string): string {
  const digits = raw.replace(/[\s()-]/g, '');
  if (digits.startsWith('+62')) {
    return `0${digits.slice(3)}`;
  }
  if (digits.startsWith('62')) {
    return `0${digits.slice(2)}`;
  }
  return digits;
}

export function isValidIndonesianPhone(raw: string): boolean {
  const normalized = normalizeIndonesianPhone(raw);
  return /^08\d{8,12}$/.test(normalized);
}

const INDONESIAN_MONTHS: Record<string, number> = {
  jan: 0,
  januari: 0,
  feb: 1,
  februari: 1,
  mar: 2,
  maret: 2,
  apr: 3,
  april: 3,
  mei: 4,
  may: 4,
  jun: 5,
  juni: 5,
  jul: 6,
  juli: 6,
  agu: 7,
  ags: 7,
  agustus: 7,
  aug: 7,
  sep: 8,
  september: 8,
  okt: 9,
  oktober: 9,
  oct: 9,
  nov: 10,
  november: 10,
  des: 11,
  desember: 11,
  dec: 11,
};

export function parseIndonesianDate(raw: string): Date | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const parsed = new Date(`${trimmed}T23:59:59`);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  const parts = trimmed.toLowerCase().split(/\s+/);
  if (parts.length === 3) {
    const day = Number(parts[0]);
    const month = INDONESIAN_MONTHS[parts[1]];
    const year = Number(parts[2]);
    if (
      Number.isInteger(day) &&
      day >= 1 &&
      day <= 31 &&
      month !== undefined &&
      Number.isInteger(year) &&
      year >= 2000
    ) {
      return new Date(year, month, day, 23, 59, 59);
    }
  }
  return null;
}

export function parseIndonesianTimestamp(raw?: string): number {
  if (!raw || typeof raw !== 'string') return 0;
  const trimmed = raw.trim();
  if (!trimmed) return 0;

  if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) {
    const isoMs = Date.parse(trimmed);
    if (!Number.isNaN(isoMs)) return isoMs;
  }

  const [datePartRaw, timePartRaw] = trimmed.split(',').map((s) => s.trim());
  const dateParts = datePartRaw.toLowerCase().split(/\s+/);
  if (dateParts.length === 3) {
    const day = Number(dateParts[0]);
    const month = INDONESIAN_MONTHS[dateParts[1]];
    const year = Number(dateParts[2]);
    if (
      Number.isInteger(day) &&
      day >= 1 &&
      day <= 31 &&
      month !== undefined &&
      Number.isInteger(year) &&
      year >= 2000
    ) {
      let hours = 0;
      let minutes = 0;
      if (timePartRaw) {
        const timeMatch = timePartRaw.match(/^(\d{1,2})[:.](\d{2})/);
        if (timeMatch) {
          hours = Math.min(23, Math.max(0, Number(timeMatch[1])));
          minutes = Math.min(59, Math.max(0, Number(timeMatch[2])));
        }
      }
      return new Date(year, month, day, hours, minutes, 0).getTime();
    }
  }

  const fallbackDate = parseIndonesianDate(trimmed);
  return fallbackDate ? fallbackDate.getTime() : 0;
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function formatTimestampNow(): string {
  const now = new Date();
  const datePart = now.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timePart = now.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return `${datePart}, ${timePart}`;
}

export function getFileSelectionLabel(
  status?: FileSelectionStatus,
  lang: Language = 'id'
): string {
  if (lang === 'en') {
    if (status === 'lulus_berkas') return 'Passed Document Screening';
    if (status === 'tidak_lulus_berkas') return 'Failed Document Screening';
    return 'Awaiting Document Screening';
  }
  if (lang === 'zh') {
    if (status === 'lulus_berkas') return '材料初审通过';
    if (status === 'tidak_lulus_berkas') return '材料初审未通过';
    return '等待材料初审';
  }
  if (status === 'lulus_berkas') return 'Lulus Seleksi Berkas';
  if (status === 'tidak_lulus_berkas') return 'Tidak Lulus Seleksi Berkas';
  return 'Menunggu Seleksi Berkas';
}

export function getOfflineCbtLabel(
  status?: OfflineCbtStatus,
  lang: Language = 'id'
): string {
  if (lang === 'en') {
    if (status === 'lulus_tes') return 'Tested · Passed Offline CBT';
    if (status === 'tidak_lulus_tes') return 'Tested · Did Not Pass CBT';
    return 'Not Yet Tested (Offline)';
  }
  if (lang === 'zh') {
    if (status === 'lulus_tes') return '已参加线下机考 · 通过';
    if (status === 'tidak_lulus_tes') return '已参加线下机考 · 未通过';
    return '尚未参加线下测试';
  }
  if (status === 'lulus_tes') return 'Sudah Tes · Lulus Tes CBT';
  if (status === 'tidak_lulus_tes') return 'Sudah Tes · Tidak Lulus Tes CBT';
  return 'Belum Mengikuti Tes (Offline)';
}

export function getGraduationLabel(
  status: ApplicantRecord['graduationStatus'],
  lang: Language = 'id'
): string {
  if (lang === 'en') {
    if (status === 'lulus') return 'Accepted';
    if (status === 'tidak_lulus') return 'Not Accepted';
    return 'In Progress';
  }
  if (lang === 'zh') {
    if (status === 'lulus') return '正式录取';
    if (status === 'tidak_lulus') return '未获录取';
    return '审核中';
  }
  if (status === 'lulus') return 'Lulus Seleksi';
  if (status === 'tidak_lulus') return 'Tidak Lulus';
  return 'Dalam Proses';
}

export function getApplicantPhotoFileId(applicant: ApplicantRecord): string | undefined {
  if (applicant.photoFileId && applicant.photoFileId.trim().length > 0) {
    return applicant.photoFileId;
  }
  const fotoDoc = applicant.documents.find(
    (d) =>
      d.id === 'foto' &&
      Boolean(d.fileId) &&
      d.fileType.startsWith('image/')
  );
  return fotoDoc?.fileId;
}

export function getApplicantPhotoUrl(applicant: ApplicantRecord): string | undefined {
  if (applicant.photoUrl && applicant.photoUrl.trim().length > 0) {
    return applicant.photoUrl;
  }
  const fotoDoc = applicant.documents.find(
    (d) =>
      d.id === 'foto' &&
      Boolean(d.previewUrl) &&
      d.fileType.startsWith('image/')
  );
  return fotoDoc?.previewUrl;
}

export function compressImageToDataUrl(
  file: File,
  maxSizePx = 480
): Promise<string | undefined> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve(undefined);
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : undefined;
      if (!rawUrl) {
        resolve(undefined);
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(rawUrl);
      img.onload = () => {
        try {
          const scale = Math.min(1, maxSizePx / Math.max(img.width, img.height));
          const targetW = Math.max(1, Math.round(img.width * scale));
          const targetH = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(rawUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, targetW, targetH);
          resolve(canvas.toDataURL('image/jpeg', 0.85));
        } catch {
          resolve(rawUrl);
        }
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}
