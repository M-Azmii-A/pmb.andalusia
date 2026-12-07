export type Language = 'id' | 'en' | 'zh';

export type UserRole = 'student' | 'admin';

export type TabId =
  | 'dashboard'
  | 'datadiri'
  | 'dokumen'
  | 'keuangan'
  | 'progres'
  | 'cetakkartu'
  | 'pengumuman';

export type AdminTabId =
  | 'home'
  | 'applicants'
  | 'verification'
  | 'announcements'
  | 'master'
  | 'admins'
  | 'settings';

export type AdminPermission =
  | 'applicants'
  | 'verification'
  | 'announcements'
  | 'master'
  | 'settings'
  | 'manage_admins'
  | 'reset_data';

export interface AdminAccountView {
  id: string;
  name: string;
  email: string;
  permissions: AdminPermission[];
  isPrimary?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export type DocumentStatus = 'unuploaded' | 'pending' | 'verified';

export type PaymentStatus = 'unpaid' | 'pending' | 'paid';

export type FileSelectionStatus =
  | 'dalam_proses'
  | 'lulus_berkas'
  | 'tidak_lulus_berkas';

export type OfflineCbtStatus = 'belum_tes' | 'lulus_tes' | 'tidak_lulus_tes';

export type GraduationStatus = 'dalam_proses' | 'lulus' | 'tidak_lulus';

export interface NotificationLogItem {
  id: string;
  sentAt: string;
  applicantId: string;
  recipientName: string;
  recipientEmail: string;
  registrationNumber: string;
  reason: string;
  subject: string;
  deliveryMode: 'smtp' | 'recorded';
}

export type StudentActivityEventType =
  | 'document_verified'
  | 'document_uploaded'
  | 'document_rejected'
  | 'payment_received'
  | 'payment_uploaded'
  | 'payment_rejected'
  | 'file_selection_passed'
  | 'file_selection_failed'
  | 'file_selection_reset'
  | 'cbt_passed'
  | 'cbt_failed'
  | 'graduation_passed'
  | 'graduation_failed'
  | 'email_nudge'
  | 'profile_updated'
  | 'registration';

export interface StudentActivityLogItem {
  id: string;
  applicantId: string;
  type: StudentActivityEventType;
  timestamp: string;
  occurredAtIso?: string;
  entityId?: string;
  entityName?: string;
  amount?: number;
  detail?: string;
  deliveryMode?: 'smtp' | 'recorded';
}

export interface AdminSmtpSettingsView {
  source: 'admin' | 'env' | 'none';
  configured: boolean;
  host: string;
  port: number;
  secure: boolean;
  user: string;
  from: string;
  hasPassword: boolean;
}

export interface AdminSmtpUpdatePayload {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass?: string;
  from?: string;
}

export interface StudentData {
  fullName: string;
  nik: string;
  nisn: string;
  birthPlace: string;
  birthDate: string;
  gender: string;
  religion: string;
  email: string;
  phone: string;
  city: string;
  address: string;
  schoolName: string;
  gradYear: string;
  track: string;
  prodi: string;
  parentName: string;
  parentJob: string;
  parentPhone: string;
}

export interface DocumentTemplate {
  id: string;
  name: string;
  desc: string;
  required: boolean;
}

export interface DocumentItem {
  id: string;
  name: string;
  desc: string;
  required: boolean;
  status: DocumentStatus;
  fileName: string;
  fileSize: string;
  fileType: string;
  fileId?: string;
  previewUrl?: string;
  uploadedAt?: string;
  verifiedAt?: string;
}

export interface FinanceTemplate {
  id: string;
  title: string;
  category: 'pendaftaran' | 'kesehatan' | 'daftar_ulang';
  description: string;
  amount: number;
  dueDate: string;
  requiredForCard: boolean;
}

export interface FinanceItem {
  id: string;
  title: string;
  category: 'pendaftaran' | 'kesehatan' | 'daftar_ulang';
  description: string;
  amount: number;
  dueDate: string;
  requiredForCard: boolean;
  status: PaymentStatus;
  paymentMethod?: string;
  virtualAccount: string;
  senderAccount?: string;
  senderName?: string;
  proofFileName?: string;
  proofFileSize?: string;
  proofFileType?: string;
  proofFileId?: string;
  proofPreviewUrl?: string;
  paidAt?: string;
  verifiedAt?: string;
}

export interface PaymentAccount {
  id: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  note?: string;
}

export interface ApplicantRecord {
  id: string;
  registrationNumber: string;
  registeredAt: string;
  student: StudentData;
  documents: DocumentItem[];
  finances: FinanceItem[];
  fileSelectionStatus: FileSelectionStatus;
  fileSelectionNote?: string;
  fileSelectionUpdatedAt?: string;
  offlineCbtStatus?: OfflineCbtStatus;
  offlineCbtNote?: string;
  offlineCbtUpdatedAt?: string;
  graduationStatus: GraduationStatus;
  adminNote?: string;
  lastNudgeSentAt?: string;
  emailVerified?: boolean;
  photoFileId?: string;
  photoUrl?: string;
  hasPassword?: boolean;
}

export interface AnnouncementItem {
  id: string;
  date: string;
  category?: string;
  title: string;
  description: string;
  pdfFileId?: string;
  pdfFileName?: string;
  pdfFileSize?: string;
}

export type LoginBackgroundPreset =
  | 'clean'
  | 'architectural_grid'
  | 'campus_courtyard'
  | 'campus_atrium'
  | 'custom_image';

export interface SiteConfig {
  institutionShortName: string;
  institutionFullName: string;
  academicYear: string;
  whatsappContact: string;
  officeHours: string;
  deadlineDate: string;
  examDate: string;
  announcementDate: string;
  loginHeadline: string;
  loginDescription: string;
  heroTagline: string;
  heroQuote: string;
  logoFileId?: string;
  loginBackgroundPreset?: LoginBackgroundPreset;
  loginBackgroundFileId?: string;
  loginFlowTitle?: string;
  loginFlowSteps?: string[];
  loginScheduleTitle?: string;
  loginDeadlineLabel?: string;
  loginExamLabel?: string;
  loginAnnouncementLabel?: string;
  prodiOptions: string[];
  trackOptions: string[];
  paymentMethods: string[];
  paymentAccounts: PaymentAccount[];
  documentTemplates: DocumentTemplate[];
  financeTemplates: FinanceTemplate[];
  announcements: AnnouncementItem[];
}

export type AuthSession =
  | { role: 'student'; applicantId: string; token: string }
  | {
      role: 'admin';
      adminId: string;
      adminName: string;
      adminEmail: string;
      isSuperAdmin: boolean;
      permissions: AdminPermission[];
      token: string;
    };

export interface AuthBootstrapPayload {
  adminClaimRequired: boolean;
  adminEnvConfigured: boolean;
  siteConfig: SiteConfig;
}

export interface PmbAppState {
  authSession: AuthSession | null;
  siteConfig: SiteConfig;
  applicants: ApplicantRecord[];
}

export interface AdmissionMetrics {
  filledFields: number;
  totalFields: number;
  dataPct: number;
  uploadedDocs: number;
  verifiedDocs: number;
  totalDocs: number;
  docPct: number;
  requiredBillsCount: number;
  paidRequiredBillsCount: number;
  pendingRequiredBillsCount: number;
  totalRequiredAmount: number;
  paidRequiredAmount: number;
  financePct: number;
  overallPct: number;
  currentStep: number;
  isDataComplete: boolean;
  isProdiSelected: boolean;
  isDocsUploaded: boolean;
  isDocsVerified: boolean;
  isFinanceCleared: boolean;
  isAllRequirementsComplete: boolean;
  isFileSelectionPassed: boolean;
  isFileSelectionFailed: boolean;
  isCardUnlocked: boolean;
}
