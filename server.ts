import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import nodemailer from 'nodemailer';
import {
  DEFAULT_APPLICANTS_SEED,
  DEFAULT_PAYMENT_ACCOUNTS,
  DEFAULT_SITE_CONFIG,
  createBaseDocuments,
  createBaseFinances,
} from './src/constants/defaultPmbState.ts';
import {
  ALL_ADMIN_PERMISSIONS,
  computeMetrics,
  formatFileSize,
  formatRupiah,
  formatTimestampNow,
  hasAdminPermission,
  isValidIndonesianPhone,
  normalizeIndonesianPhone,
} from './src/utils/metrics.ts';
import type {
  AdminAccountView,
  AdminPermission,
  AdminSmtpSettingsView,
  AnnouncementItem,
  ApplicantRecord,
  DocumentItem,
  DocumentTemplate,
  FileSelectionStatus,
  FinanceItem,
  FinanceTemplate,
  GraduationStatus,
  NotificationLogItem,
  OfflineCbtStatus,
  SiteConfig,
  StudentActivityEventType,
  StudentActivityLogItem,
  StudentData,
} from './src/types/pmb.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const DATA_DIR = path.resolve(__dirname, 'data');
const UPLOAD_DIR = path.resolve(DATA_DIR, 'uploads');
const STORE_PATH = path.resolve(DATA_DIR, 'pmb-store.json');

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const ENV_ADMIN_EMAIL = (
  process.env.ADMIN_EMAIL || 'admin@stikesandalusia.ac.id'
)
  .trim()
  .toLowerCase();
const ENV_ADMIN_PASSWORD = (process.env.ADMIN_PASSWORD || '').trim();
const ENV_SEED_STUDENT_PASSWORD = (
  process.env.SEED_STUDENT_PASSWORD || ''
).trim();

interface StoredAdminCredential {
  name: string;
  email: string;
  passwordHash: string;
}

interface StoredAdminAccount {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  permissions: AdminPermission[];
  createdAt: string;
  updatedAt?: string;
}

interface StoredApplicant extends ApplicantRecord {
  passwordHash: string | null;
}

interface StoredFileMeta {
  fileId: string;
  ownerApplicantId: string;
  assetKind?: 'applicant_file' | 'logo' | 'announcement_pdf' | 'login_bg';
  fileName: string;
  storedName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

interface StoredSmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
  updatedAt: string;
}

const CURRENT_SEED_VERSION = 4;

interface PmbStore {
  seedVersion?: number;
  lastRegSeq: number;
  adminCredential: StoredAdminCredential | null;
  adminAccounts?: StoredAdminAccount[];
  siteConfig: SiteConfig;
  applicants: StoredApplicant[];
  files: Record<string, StoredFileMeta>;
  notificationLogs?: NotificationLogItem[];
  studentActivityLogs?: StudentActivityLogItem[];
  smtpConfig?: StoredSmtpConfig | null;
}

interface AuthTokenPayload {
  sub: string;
  role: 'student' | 'admin';
  adminId?: string;
  name: string;
  email: string;
  exp: number;
}

interface ActiveAdminActor {
  id: string;
  name: string;
  email: string;
  isSuperAdmin: boolean;
  permissions: AdminPermission[];
}

type AuthenticatedRequest = Request & {
  auth?: AuthTokenPayload;
  adminActor?: ActiveAdminActor;
};

function ensureStorageDirs() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasswordHash(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hexHash] = parts;
  if (!salt || !hexHash) return false;
  const expected = Buffer.from(hexHash, 'hex');
  const actual = crypto.scryptSync(password, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

function verifyTimingSafeString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function signAuthToken(payload: Omit<AuthTokenPayload, 'exp'>): string {
  const fullPayload: AuthTokenPayload = {
    ...payload,
    exp: Date.now() + 12 * 60 * 60 * 1000,
  };
  const encodedPayload = Buffer.from(JSON.stringify(fullPayload)).toString(
    'base64url'
  );
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${sig}`;
}

function verifyAuthToken(token: string): AuthTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, sig] = parts;
  if (!encodedPayload || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  if (!verifyTimingSafeString(sig, expectedSig)) return null;

  try {
    const decoded = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as AuthTokenPayload;
    if (!decoded || typeof decoded.exp !== 'number' || decoded.exp < Date.now()) {
      return null;
    }
    if (decoded.role !== 'admin' && decoded.role !== 'student') return null;
    return decoded;
  } catch {
    return null;
  }
}

function createInitialStore(): PmbStore {
  const seedHash =
    ENV_SEED_STUDENT_PASSWORD.length >= 6
      ? hashPassword(ENV_SEED_STUDENT_PASSWORD)
      : null;
  return {
    seedVersion: CURRENT_SEED_VERSION,
    lastRegSeq: 215,
    adminCredential: null,
    adminAccounts: [],
    siteConfig: structuredClone(DEFAULT_SITE_CONFIG),
    applicants: DEFAULT_APPLICANTS_SEED.map((item) => ({
      ...structuredClone(item),
      passwordHash: seedHash,
      hasPassword: Boolean(seedHash),
    })),
    files: {},
    notificationLogs: [],
    studentActivityLogs: [],
  };
}

function loadStore(): PmbStore {
  ensureStorageDirs();
  if (!fs.existsSync(STORE_PATH)) {
    const initial = createInitialStore();
    saveStore(initial);
    return initial;
  }

  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PmbStore>;
    const defaults = createInitialStore();
    let needsPersist = false;
    const seedPasswordHash =
      ENV_SEED_STUDENT_PASSWORD.length >= 6
        ? hashPassword(ENV_SEED_STUDENT_PASSWORD)
        : null;

    const existingFiles: Record<string, StoredFileMeta> =
      parsed.files && typeof parsed.files === 'object' ? { ...parsed.files } : {};

    let mergedApplicants: StoredApplicant[];
    let nextLastSeq =
      typeof parsed.lastRegSeq === 'number'
        ? parsed.lastRegSeq
        : defaults.lastRegSeq;

    let nextAnnouncements =
      Array.isArray(parsed.siteConfig?.announcements) &&
      parsed.siteConfig.announcements.length > 0
        ? parsed.siteConfig.announcements
        : defaults.siteConfig.announcements;

    if ((parsed.seedVersion ?? 1) < CURRENT_SEED_VERSION) {
      // Refresh seed students (`app-1`..`app-15`) and default announcements (`ann-1`..`ann-5`)
      // while preserving adminCredential, custom announcements, custom registered accounts, and public assets.
      const customApplicants: StoredApplicant[] = Array.isArray(parsed.applicants)
        ? parsed.applicants.filter(
            (a) => typeof a?.id === 'string' && !/^app-\d+$/.test(a.id)
          )
        : [];
      const keptApplicantIds = new Set(customApplicants.map((a) => a.id));
      for (const [fileId, meta] of Object.entries(existingFiles)) {
        const isPublicSystemAsset =
          meta.assetKind === 'logo' ||
          meta.assetKind === 'announcement_pdf' ||
          meta.assetKind === 'login_bg';
        if (!isPublicSystemAsset && !keptApplicantIds.has(meta.ownerApplicantId)) {
          delete existingFiles[fileId];
        }
      }
      const freshSeeds: StoredApplicant[] = DEFAULT_APPLICANTS_SEED.map((item) => ({
        ...structuredClone(item),
        passwordHash: seedPasswordHash,
        hasPassword: Boolean(seedPasswordHash),
      }));
      mergedApplicants = [...freshSeeds, ...customApplicants.map((a) => ({
        ...a,
        offlineCbtStatus: a.offlineCbtStatus ?? 'belum_tes',
      }))];
      nextLastSeq = Math.max(nextLastSeq, 215);

      const existingDefaultAnnMap = new Map<string, AnnouncementItem>();
      if (Array.isArray(parsed.siteConfig?.announcements)) {
        for (const ann of parsed.siteConfig.announcements) {
          if (typeof ann?.id === 'string' && /^ann-[1-5]$/.test(ann.id)) {
            existingDefaultAnnMap.set(ann.id, ann);
          }
        }
      }
      const refreshedDefaults = defaults.siteConfig.announcements.map((defAnn) => {
        const prev = existingDefaultAnnMap.get(defAnn.id);
        return prev?.pdfFileId
          ? {
              ...defAnn,
              pdfFileId: prev.pdfFileId,
              pdfFileName: prev.pdfFileName,
              pdfFileSize: prev.pdfFileSize,
            }
          : defAnn;
      });
      const customAnnouncements = Array.isArray(parsed.siteConfig?.announcements)
        ? parsed.siteConfig.announcements.filter(
            (ann) => typeof ann?.id === 'string' && !/^ann-[1-5]$/.test(ann.id)
          )
        : [];
      nextAnnouncements = [...refreshedDefaults, ...customAnnouncements];
      needsPersist = true;
    } else {
      const existingApps: StoredApplicant[] = Array.isArray(parsed.applicants)
        ? parsed.applicants.map((rawApp) => {
            const a = rawApp as StoredApplicant;
            const matchingSeed = DEFAULT_APPLICANTS_SEED.find(
              (s) => s.id === a.id
            );
            let nextPasswordHash = a.passwordHash ?? null;
            if (!nextPasswordHash && seedPasswordHash && matchingSeed) {
              nextPasswordHash = seedPasswordHash;
              needsPersist = true;
            }
            return {
              ...a,
              fileSelectionStatus: a.fileSelectionStatus ?? 'dalam_proses',
              offlineCbtStatus:
                a.offlineCbtStatus ?? matchingSeed?.offlineCbtStatus ?? 'belum_tes',
              passwordHash: nextPasswordHash,
              hasPassword: Boolean(nextPasswordHash),
            };
          })
        : defaults.applicants;
      mergedApplicants = existingApps;
    }

    const { examQuestions: _legacyExamQuestions, ...cleanParsedSiteConfig } =
      (parsed.siteConfig ?? {}) as Partial<SiteConfig> & {
        examQuestions?: unknown;
      };

    const loaded: PmbStore = {
      seedVersion: CURRENT_SEED_VERSION,
      lastRegSeq: nextLastSeq,
      adminCredential: parsed.adminCredential ?? null,
      adminAccounts: Array.isArray(parsed.adminAccounts)
        ? parsed.adminAccounts
        : [],
      siteConfig: {
        ...defaults.siteConfig,
        ...cleanParsedSiteConfig,
        loginFlowSteps:
          Array.isArray(cleanParsedSiteConfig.loginFlowSteps) &&
          cleanParsedSiteConfig.loginFlowSteps.length > 0
            ? cleanParsedSiteConfig.loginFlowSteps
            : defaults.siteConfig.loginFlowSteps,
        announcements: nextAnnouncements,
        paymentAccounts:
          cleanParsedSiteConfig.paymentAccounts &&
          cleanParsedSiteConfig.paymentAccounts.length > 0
            ? cleanParsedSiteConfig.paymentAccounts
            : DEFAULT_PAYMENT_ACCOUNTS,
      },
      applicants: mergedApplicants,
      files: existingFiles,
      notificationLogs: Array.isArray(parsed.notificationLogs)
        ? parsed.notificationLogs
        : [],
      studentActivityLogs: Array.isArray(parsed.studentActivityLogs)
        ? parsed.studentActivityLogs
        : [],
    };

    if (needsPersist) {
      saveStore(loaded);
    }
    return loaded;
  } catch {
    const fallback = createInitialStore();
    saveStore(fallback);
    return fallback;
  }
}

function saveStore(nextStore: PmbStore) {
  ensureStorageDirs();
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(nextStore, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

let store: PmbStore = loadStore();

function persistStore() {
  saveStore(store);
}

function sanitizeSiteConfigForPublic(config: SiteConfig): SiteConfig {
  return config;
}

function sanitizeApplicant(record: StoredApplicant): ApplicantRecord {
  const { passwordHash, ...rest } = record;
  return {
    ...rest,
    hasPassword: Boolean(passwordHash),
  };
}

function recordStudentActivity(entry: {
  applicantId: string;
  type: StudentActivityEventType;
  timestamp?: string;
  occurredAtIso?: string;
  entityId?: string;
  entityName?: string;
  amount?: number;
  detail?: string;
  deliveryMode?: 'smtp' | 'recorded';
}) {
  const item: StudentActivityLogItem = {
    id: `act-${crypto.randomUUID().slice(0, 8)}`,
    applicantId: entry.applicantId,
    type: entry.type,
    timestamp: entry.timestamp || formatTimestampNow(),
    occurredAtIso: entry.occurredAtIso || new Date().toISOString(),
    entityId: entry.entityId,
    entityName: entry.entityName,
    amount: entry.amount,
    detail: entry.detail,
    deliveryMode: entry.deliveryMode,
  };
  store.studentActivityLogs = [
    item,
    ...(store.studentActivityLogs ?? []),
  ].slice(0, 500);
}

function getStudentNotificationsPayload(applicantId: string) {
  return {
    notificationLogs: (store.notificationLogs ?? []).filter(
      (log) => log.applicantId === applicantId
    ),
    activityLogs: (store.studentActivityLogs ?? []).filter(
      (act) => act.applicantId === applicantId
    ),
  };
}

function nextRegistrationNumber(): string {
  const year = new Date().getFullYear();
  let seq = store.lastRegSeq + 1;
  while (
    store.applicants.some(
      (a) =>
        a.registrationNumber === `AND-${year}-${String(seq).padStart(5, '0')}`
    )
  ) {
    seq += 1;
  }
  store.lastRegSeq = seq;
  return `AND-${year}-${String(seq).padStart(5, '0')}`;
}

function detectFileSignature(
  buf: Buffer
): { ext: string; mimeType: string } | null {
  if (buf.length < 12) return null;
  // PDF: %PDF-
  if (
    buf[0] === 0x25 &&
    buf[1] === 0x50 &&
    buf[2] === 0x44 &&
    buf[3] === 0x46 &&
    buf[4] === 0x2d
  ) {
    return { ext: 'pdf', mimeType: 'application/pdf' };
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mimeType: 'image/jpeg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: 'png', mimeType: 'image/png' };
  }
  // WEBP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mimeType: 'image/webp' };
  }
  return null;
}

function saveUploadedBinary(
  ownerApplicantId: string,
  originalName: string,
  buf: Buffer,
  options:
    | boolean
    | {
        imageOnly?: boolean;
        pdfOnly?: boolean;
        assetKind?: StoredFileMeta['assetKind'];
      } = false
): StoredFileMeta | { error: string } {
  const opts =
    typeof options === 'boolean' ? { imageOnly: options } : options;
  const sig = detectFileSignature(buf);
  if (!sig) {
    return {
      error:
        'Format file tidak valid atau rusak. Hanya mendukung PDF, JPG, PNG, atau WEBP.',
    };
  }
  if (opts.imageOnly && !sig.mimeType.startsWith('image/')) {
    return { error: 'Berkas gambar harus berupa format JPG, PNG, atau WEBP.' };
  }
  if (opts.pdfOnly && sig.mimeType !== 'application/pdf') {
    return { error: 'Lampiran harus berupa berkas PDF yang valid (.pdf).' };
  }

  const fileId = crypto.randomUUID();
  const safeBaseName =
    path.basename(originalName || `berkas.${sig.ext}`).replace(/[^\w.\- ]+/g, '_') ||
    `berkas.${sig.ext}`;
  const storedName = `${fileId}.${sig.ext}`;
  const resolvedDest = path.resolve(UPLOAD_DIR, storedName);
  if (!resolvedDest.startsWith(`${UPLOAD_DIR}${path.sep}`)) {
    return { error: 'Lokasi penyimpanan file tidak valid.' };
  }

  fs.writeFileSync(resolvedDest, buf);

  const meta: StoredFileMeta = {
    fileId,
    ownerApplicantId,
    assetKind: opts.assetKind ?? 'applicant_file',
    fileName: safeBaseName,
    storedName,
    mimeType: sig.mimeType,
    sizeBytes: buf.length,
    createdAt: formatTimestampNow(),
  };
  store.files[fileId] = meta;
  return meta;
}

function stripHeaderCrLf(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

interface EffectiveSmtpConfig {
  source: 'admin' | 'env';
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}

function resolveEffectiveSmtpConfig(): EffectiveSmtpConfig | null {
  const adminSmtp = store.smtpConfig;
  if (
    adminSmtp &&
    adminSmtp.host.trim() &&
    adminSmtp.user.trim() &&
    adminSmtp.pass.trim()
  ) {
    return {
      source: 'admin',
      host: adminSmtp.host.trim(),
      port: Number(adminSmtp.port || 587),
      secure: Boolean(adminSmtp.secure),
      user: adminSmtp.user.trim(),
      pass: adminSmtp.pass,
      from: (adminSmtp.from || adminSmtp.user).trim(),
    };
  }

  const envHost = process.env.SMTP_HOST?.trim() || '';
  const envUser = process.env.SMTP_USER?.trim() || '';
  const envPass = process.env.SMTP_PASS?.trim() || '';
  if (envHost && envUser && envPass) {
    const parsedPort = Number(process.env.SMTP_PORT || 587);
    return {
      source: 'env',
      host: envHost,
      port: Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 587,
      secure: process.env.SMTP_SECURE === 'true',
      user: envUser,
      pass: envPass,
      from: (process.env.SMTP_FROM || envUser || ENV_ADMIN_EMAIL).trim(),
    };
  }

  return null;
}

function isSmtpConfigured(): boolean {
  return resolveEffectiveSmtpConfig() !== null;
}

function getAdminSmtpSettingsView(): AdminSmtpSettingsView {
  const effective = resolveEffectiveSmtpConfig();
  if (!effective) {
    return {
      source: 'none',
      configured: false,
      host: process.env.SMTP_HOST?.trim() || '',
      port: Number(process.env.SMTP_PORT || 587) || 587,
      secure: process.env.SMTP_SECURE === 'true',
      user: process.env.SMTP_USER?.trim() || '',
      from: process.env.SMTP_FROM?.trim() || '',
      hasPassword: false,
    };
  }
  return {
    source: effective.source,
    configured: true,
    host: effective.host,
    port: effective.port,
    secure: effective.secure,
    user: effective.user,
    from: effective.from,
    hasPassword: true,
  };
}

function removeStoredFile(fileId?: string) {
  if (!fileId) return;
  const meta = store.files[fileId];
  if (!meta) return;
  const resolvedPath = path.resolve(UPLOAD_DIR, meta.storedName);
  if (
    resolvedPath.startsWith(`${UPLOAD_DIR}${path.sep}`) &&
    fs.existsSync(resolvedPath)
  ) {
    try {
      fs.unlinkSync(resolvedPath);
    } catch {
      // Ignore deletion errors
    }
  }
  delete store.files[fileId];
}

const VALID_ADMIN_PERMISSIONS = new Set<AdminPermission>(ALL_ADMIN_PERMISSIONS);

function sanitizeAdminPermissions(input: unknown): AdminPermission[] {
  if (!Array.isArray(input)) return [];
  const unique = new Set<AdminPermission>();
  for (const item of input) {
    if (typeof item === 'string' && VALID_ADMIN_PERMISSIONS.has(item as AdminPermission)) {
      unique.add(item as AdminPermission);
    }
  }
  return Array.from(unique);
}

function sanitizeAdminAccount(account: StoredAdminAccount): AdminAccountView {
  return {
    id: account.id,
    name: account.name,
    email: account.email,
    permissions: sanitizeAdminPermissions(account.permissions),
    isPrimary: false,
    createdAt: account.createdAt,
    updatedAt: account.updatedAt,
  };
}

function resolveActiveAdmin(auth: AuthTokenPayload): ActiveAdminActor | null {
  if (auth.role !== 'admin') return null;
  const emailLower = (auth.email || '').trim().toLowerCase();

  if (
    ENV_ADMIN_PASSWORD.length > 0 &&
    (auth.adminId === 'env-admin' ||
      (!auth.adminId && emailLower === ENV_ADMIN_EMAIL))
  ) {
    return {
      id: 'env-admin',
      name: `Admin ${store.siteConfig.institutionShortName}`,
      email: ENV_ADMIN_EMAIL,
      isSuperAdmin: true,
      permissions: [...ALL_ADMIN_PERMISSIONS],
    };
  }

  if (
    store.adminCredential &&
    (auth.adminId === 'primary-admin' ||
      (!auth.adminId &&
        emailLower === store.adminCredential.email.toLowerCase()))
  ) {
    return {
      id: 'primary-admin',
      name: store.adminCredential.name,
      email: store.adminCredential.email,
      isSuperAdmin: true,
      permissions: [...ALL_ADMIN_PERMISSIONS],
    };
  }

  const subAdmin = (store.adminAccounts ?? []).find(
    (acct) =>
      (auth.adminId && acct.id === auth.adminId) ||
      acct.email.toLowerCase() === emailLower
  );
  if (!subAdmin) return null;

  return {
    id: subAdmin.id,
    name: subAdmin.name,
    email: subAdmin.email,
    isSuperAdmin: false,
    permissions: sanitizeAdminPermissions(subAdmin.permissions),
  };
}

function verifyAdminActorPassword(
  actor: ActiveAdminActor,
  password: string
): boolean {
  if (!password) return false;
  if (actor.id === 'env-admin') {
    return (
      ENV_ADMIN_PASSWORD.length > 0 &&
      verifyTimingSafeString(password, ENV_ADMIN_PASSWORD)
    );
  }
  if (actor.id === 'primary-admin') {
    return Boolean(
      store.adminCredential &&
        verifyPasswordHash(password, store.adminCredential.passwordHash)
    );
  }
  const acct = (store.adminAccounts ?? []).find((a) => a.id === actor.id);
  return Boolean(acct && verifyPasswordHash(password, acct.passwordHash));
}

function requireAuth(requiredRole?: 'admin' | 'student') {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';
    if (!token) {
      res.status(401).json({ error: 'Sesi otentikasi tidak ditemukan.' });
      return;
    }
    const payload = verifyAuthToken(token);
    if (!payload) {
      res.status(401).json({ error: 'Sesi login telah berakhir atau tidak valid.' });
      return;
    }
    if (requiredRole && payload.role !== requiredRole) {
      res.status(403).json({ error: 'Anda tidak memiliki izin mengakses fitur ini.' });
      return;
    }
    if (payload.role === 'admin') {
      const actor = resolveActiveAdmin(payload);
      if (!actor) {
        res.status(401).json({
          error: 'Akun admin tidak ditemukan atau akses telah dicabut.',
        });
        return;
      }
      req.adminActor = actor;
    }
    req.auth = payload;
    next();
  };
}

function requireAdminPermission(...required: AdminPermission[]) {
  const authGuard = requireAuth('admin');
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    authGuard(req, res, () => {
      const actor = req.adminActor;
      if (!actor) {
        res.status(401).json({ error: 'Sesi admin tidak valid.' });
        return;
      }
      if (!hasAdminPermission(actor.permissions, actor.isSuperAdmin, required)) {
        res.status(403).json({
          error: 'Akun admin Anda tidak memiliki hak akses untuk tindakan ini.',
        });
        return;
      }
      next();
    });
  };
}

function isAdminEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  if (ENV_ADMIN_PASSWORD && normalized === ENV_ADMIN_EMAIL) return true;
  if (store.adminCredential && normalized === store.adminCredential.email.toLowerCase()) {
    return true;
  }
  if (
    (store.adminAccounts ?? []).some(
      (acct) => acct.email.toLowerCase() === normalized
    )
  ) {
    return true;
  }
  return false;
}

function buildBlankStudentData(
  fullName: string,
  email: string,
  phone = '',
  schoolName = '',
  track = store.siteConfig.trackOptions[0] || 'Gelombang 1 - Reguler',
  prodi = ''
): StudentData {
  return {
    fullName,
    nik: '',
    nisn: '',
    birthPlace: '',
    birthDate: '',
    gender: '',
    religion: '',
    email,
    phone,
    city: '',
    address: '',
    schoolName,
    gradYear: String(new Date().getFullYear()),
    track,
    prodi,
    parentName: '',
    parentJob: '',
    parentPhone: '',
  };
}

function createApplicantRecord(payload: {
  registrationNumber?: string;
  fullName: string;
  email: string;
  phone?: string;
  schoolName?: string;
  prodi?: string;
  track?: string;
  password?: string;
}): StoredApplicant {
  const regNumber =
    payload.registrationNumber && payload.registrationNumber.trim().length > 0
      ? payload.registrationNumber.trim()
      : nextRegistrationNumber();
  const regSuffix = regNumber.slice(-5).replace(/\D/g, '') || '00100';

  const passwordHash =
    payload.password && payload.password.length >= 6
      ? hashPassword(payload.password)
      : null;

  return {
    id: `app-${crypto.randomUUID().slice(0, 8)}`,
    registrationNumber: regNumber,
    registeredAt: new Date().toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
    student: buildBlankStudentData(
      payload.fullName.trim(),
      payload.email.trim(),
      payload.phone?.trim() || '',
      payload.schoolName?.trim() || '',
      payload.track ?? (store.siteConfig.trackOptions[0] || ''),
      payload.prodi ?? ''
    ),
    documents: createBaseDocuments('empty', store.siteConfig.documentTemplates),
    finances: createBaseFinances(
      regSuffix,
      'empty',
      store.siteConfig.financeTemplates
    ),
    fileSelectionStatus: 'dalam_proses',
    offlineCbtStatus: 'belum_tes',
    graduationStatus: 'dalam_proses',
    emailVerified: true,
    hasPassword: Boolean(passwordHash),
    passwordHash,
  };
}

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    const isHttpsRequest =
      req.secure ||
      String(req.headers['x-forwarded-proto'] || '')
        .split(',')[0]
        .trim()
        .toLowerCase() === 'https';

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=(), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=()'
    );
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');

    if (IS_PROD) {
      res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    }

    if (IS_PROD && isHttpsRequest) {
      res.setHeader(
        'Strict-Transport-Security',
        'max-age=31536000; includeSubDomains'
      );
    }

    const cspDirectives = [
      "default-src 'self'",
      IS_PROD ? "script-src 'self'" : "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob:",
      "connect-src 'self' blob:",
      "frame-src 'self' blob:",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      IS_PROD
        ? "frame-ancestors 'self'"
        : "frame-ancestors 'self' https://aistudio.google.com https://*.google.com https://*.googleusercontent.com",
    ];
    if (IS_PROD && isHttpsRequest) {
      cspDirectives.push('upgrade-insecure-requests');
    }
    res.setHeader('Content-Security-Policy', cspDirectives.join('; '));

    next();
  });
  app.use(express.json({ limit: '2mb' }));

  const rawFileParser = express.raw({
    type: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
    limit: '5mb',
  });

  // -------------------------------------------------------------------------
  // Public & Auth Endpoints
  // -------------------------------------------------------------------------
  app.get('/api/auth/bootstrap', (_req, res) => {
    const adminEnvConfigured = ENV_ADMIN_PASSWORD.length > 0;
    const adminClaimRequired = !adminEnvConfigured && !store.adminCredential;
    res.json({
      adminClaimRequired,
      adminEnvConfigured,
      siteConfig: sanitizeSiteConfigForPublic(store.siteConfig),
    });
  });

  app.post('/api/auth/admin/claim', (req, res) => {
    if (ENV_ADMIN_PASSWORD.length > 0 || store.adminCredential !== null) {
      res.status(409).json({
        error: 'Akun Admin sudah dikonfigurasi. Silakan masuk melalui formulir login.',
      });
      return;
    }

    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Nama dan email Admin yang valid wajib diisi.' });
      return;
    }
    if (password.length < 8) {
      res
        .status(400)
        .json({ error: 'Kata sandi Admin minimal 8 karakter untuk keamanan portal.' });
      return;
    }

    store.adminCredential = {
      name,
      email,
      passwordHash: hashPassword(password),
    };
    persistStore();

    const token = signAuthToken({
      sub: 'admin',
      adminId: 'primary-admin',
      role: 'admin',
      name,
      email,
    });

    res.status(201).json({
      token,
      role: 'admin',
      adminId: 'primary-admin',
      adminName: name,
      adminEmail: email,
      isSuperAdmin: true,
      permissions: ALL_ADMIN_PERMISSIONS,
      siteConfig: store.siteConfig,
      applicants: store.applicants.map(sanitizeApplicant),
      notificationLogs: store.notificationLogs ?? [],
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const identifier = String(req.body?.identifier || '')
      .trim()
      .toLowerCase();
    const password = String(req.body?.password || '');

    if (!identifier || !password) {
      res.status(400).json({
        error: 'Harap masukkan Email / Nomor Pendaftaran dan Kata Sandi.',
      });
      return;
    }

    // 1. Check Environment-Configured Admin
    if (ENV_ADMIN_PASSWORD.length > 0 && identifier === ENV_ADMIN_EMAIL) {
      if (verifyTimingSafeString(password, ENV_ADMIN_PASSWORD)) {
        const adminName = `Admin ${store.siteConfig.institutionShortName}`;
        const token = signAuthToken({
          sub: 'admin',
          adminId: 'env-admin',
          role: 'admin',
          name: adminName,
          email: ENV_ADMIN_EMAIL,
        });
        res.json({
          token,
          role: 'admin',
          adminId: 'env-admin',
          adminName,
          adminEmail: ENV_ADMIN_EMAIL,
          isSuperAdmin: true,
          permissions: ALL_ADMIN_PERMISSIONS,
          siteConfig: store.siteConfig,
          applicants: store.applicants.map(sanitizeApplicant),
          notificationLogs: store.notificationLogs ?? [],
        });
        return;
      }
      res.status(401).json({
        error: 'Email / Nomor Pendaftaran atau Kata Sandi tidak valid.',
      });
      return;
    }

    // 2. Check Claimed Primary Admin Credential
    if (
      store.adminCredential &&
      identifier === store.adminCredential.email.toLowerCase()
    ) {
      if (verifyPasswordHash(password, store.adminCredential.passwordHash)) {
        const token = signAuthToken({
          sub: 'admin',
          adminId: 'primary-admin',
          role: 'admin',
          name: store.adminCredential.name,
          email: store.adminCredential.email,
        });
        res.json({
          token,
          role: 'admin',
          adminId: 'primary-admin',
          adminName: store.adminCredential.name,
          adminEmail: store.adminCredential.email,
          isSuperAdmin: true,
          permissions: ALL_ADMIN_PERMISSIONS,
          siteConfig: store.siteConfig,
          applicants: store.applicants.map(sanitizeApplicant),
          notificationLogs: store.notificationLogs ?? [],
        });
        return;
      }
      res.status(401).json({
        error: 'Email / Nomor Pendaftaran atau Kata Sandi tidak valid.',
      });
      return;
    }

    // 2b. Check Sub-Admin Accounts created by Admin
    const subAdmin = (store.adminAccounts ?? []).find(
      (acct) => acct.email.toLowerCase() === identifier
    );
    if (subAdmin) {
      if (verifyPasswordHash(password, subAdmin.passwordHash)) {
        const perms = sanitizeAdminPermissions(subAdmin.permissions);
        const token = signAuthToken({
          sub: subAdmin.id,
          adminId: subAdmin.id,
          role: 'admin',
          name: subAdmin.name,
          email: subAdmin.email,
        });
        res.json({
          token,
          role: 'admin',
          adminId: subAdmin.id,
          adminName: subAdmin.name,
          adminEmail: subAdmin.email,
          isSuperAdmin: false,
          permissions: perms,
          siteConfig: store.siteConfig,
          applicants: store.applicants.map(sanitizeApplicant),
          notificationLogs: store.notificationLogs ?? [],
        });
        return;
      }
      res.status(401).json({
        error: 'Email / Nomor Pendaftaran atau Kata Sandi tidak valid.',
      });
      return;
    }

    // 3. Check Applicant Login
    const found = store.applicants.find(
      (app) =>
        app.student.email.toLowerCase() === identifier ||
        app.registrationNumber.toLowerCase() === identifier
    );

    if (
      !found ||
      !found.passwordHash ||
      !verifyPasswordHash(password, found.passwordHash)
    ) {
      res.status(401).json({
        error: 'Email / Nomor Pendaftaran atau Kata Sandi tidak valid.',
      });
      return;
    }

    const token = signAuthToken({
      sub: found.id,
      role: 'student',
      name: found.student.fullName,
      email: found.student.email,
    });

    res.json({
      token,
      role: 'student',
      applicant: sanitizeApplicant(found),
      siteConfig: sanitizeSiteConfigForPublic(store.siteConfig),
      ...getStudentNotificationsPayload(found.id),
    });
  });

  app.post('/api/auth/register', (req, res) => {
    const fullName = String(req.body?.fullName || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!fullName) {
      res.status(400).json({ error: 'Nama lengkap wajib diisi.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Format email tidak valid.' });
      return;
    }
    if (
      isAdminEmail(email) ||
      store.applicants.some((a) => a.student.email.toLowerCase() === email)
    ) {
      res.status(409).json({
        error: 'Email tersebut sudah terdaftar. Silakan masuk melalui halaman Masuk.',
      });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Kata sandi minimal 6 karakter.' });
      return;
    }

    const created = createApplicantRecord({
      fullName,
      email,
      password,
      prodi: '',
      track: store.siteConfig.trackOptions[0] || 'Gelombang 1 - Reguler',
    });

    store.applicants.unshift(created);
    recordStudentActivity({
      applicantId: created.id,
      type: 'registration',
      timestamp: created.registeredAt,
      detail: created.registrationNumber,
    });
    persistStore();

    const token = signAuthToken({
      sub: created.id,
      role: 'student',
      name: created.student.fullName,
      email: created.student.email,
    });

    res.status(201).json({
      token,
      role: 'student',
      applicant: sanitizeApplicant(created),
      siteConfig: sanitizeSiteConfigForPublic(store.siteConfig),
      ...getStudentNotificationsPayload(created.id),
    });
  });

  app.get('/api/auth/me', requireAuth(), (req: AuthenticatedRequest, res) => {
    const auth = req.auth!;
    if (auth.role === 'admin') {
      const actor = req.adminActor!;
      res.json({
        role: 'admin',
        adminId: actor.id,
        adminName: actor.name,
        adminEmail: actor.email,
        isSuperAdmin: actor.isSuperAdmin,
        permissions: actor.permissions,
        siteConfig: store.siteConfig,
        applicants: store.applicants.map(sanitizeApplicant),
        notificationLogs: store.notificationLogs ?? [],
      });
      return;
    }

    const found = store.applicants.find((a) => a.id === auth.sub);
    if (!found) {
      res.status(404).json({ error: 'Akun pendaftar tidak ditemukan.' });
      return;
    }
    res.json({
      role: 'student',
      applicant: sanitizeApplicant(found),
      siteConfig: sanitizeSiteConfigForPublic(store.siteConfig),
      ...getStudentNotificationsPayload(found.id),
    });
  });

  // -------------------------------------------------------------------------
  // Protected File Serving (Admin or Owning Student)
  // -------------------------------------------------------------------------
  app.get('/api/files/:fileId', requireAuth(), (req: AuthenticatedRequest, res) => {
    const { fileId } = req.params;
    if (!/^[a-f0-9-]{36}$/i.test(fileId)) {
      res.status(400).json({ error: 'ID file tidak valid.' });
      return;
    }

    const meta = store.files[fileId];
    if (!meta) {
      res.status(404).json({ error: 'Berkas tidak ditemukan.' });
      return;
    }

    const auth = req.auth!;
    if (auth.role !== 'admin' && meta.ownerApplicantId !== auth.sub) {
      res.status(403).json({ error: 'Akses ditolak untuk berkas ini.' });
      return;
    }

    const resolvedPath = path.resolve(UPLOAD_DIR, meta.storedName);
    if (
      !resolvedPath.startsWith(`${UPLOAD_DIR}${path.sep}`) ||
      !fs.existsSync(resolvedPath)
    ) {
      res.status(404).json({ error: 'File fisik tidak ditemukan di penyimpanan.' });
      return;
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', meta.mimeType);
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${meta.fileName.replace(/"/g, '')}"`
    );
    res.sendFile(resolvedPath);
  });

  // Public Assets Only (Campus Logo & Official Announcement PDFs)
  app.get('/api/public/files/:fileId', (req, res) => {
    const { fileId } = req.params;
    if (!/^[a-f0-9-]{36}$/i.test(fileId)) {
      res.status(400).json({ error: 'ID file tidak valid.' });
      return;
    }

    const meta = store.files[fileId];
    if (
      !meta ||
      (meta.assetKind !== 'logo' &&
        meta.assetKind !== 'announcement_pdf' &&
        meta.assetKind !== 'login_bg')
    ) {
      res.status(404).json({ error: 'Berkas publik tidak ditemukan.' });
      return;
    }

    const resolvedPath = path.resolve(UPLOAD_DIR, meta.storedName);
    if (
      !resolvedPath.startsWith(`${UPLOAD_DIR}${path.sep}`) ||
      !fs.existsSync(resolvedPath)
    ) {
      res.status(404).json({ error: 'File fisik tidak ditemukan di penyimpanan.' });
      return;
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', meta.mimeType);
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${meta.fileName.replace(/"/g, '')}"`
    );
    res.sendFile(resolvedPath);
  });

  // -------------------------------------------------------------------------
  // Student Protected Routes
  // -------------------------------------------------------------------------
  app.get(
    '/api/student/notifications',
    requireAuth('student'),
    (req: AuthenticatedRequest, res) => {
      const found = store.applicants.find((a) => a.id === req.auth!.sub);
      if (!found) {
        res.status(404).json({ error: 'Data pendaftar tidak ditemukan.' });
        return;
      }
      res.json({
        applicant: sanitizeApplicant(found),
        ...getStudentNotificationsPayload(found.id),
      });
    }
  );

  app.put(
    '/api/student/profile',
    requireAuth('student'),
    (req: AuthenticatedRequest, res) => {
      const idx = store.applicants.findIndex((a) => a.id === req.auth!.sub);
      if (idx === -1) {
        res.status(404).json({ error: 'Data pendaftar tidak ditemukan.' });
        return;
      }

      const body = req.body as Partial<StudentData>;
      const fullName = String(body.fullName || '').trim();
      const nik = String(body.nik || '').trim();
      const nisn = String(body.nisn || '').trim();
      const birthPlace = String(body.birthPlace || '').trim();
      const birthDate = String(body.birthDate || '').trim();
      const gender = String(body.gender || '').trim();
      const religion = String(body.religion || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const phone = String(body.phone || '').trim();
      const city = String(body.city || '').trim();
      const address = String(body.address || '').trim();
      const schoolName = String(body.schoolName || '').trim();
      const gradYear = String(body.gradYear || '').trim();
      const track = String(body.track || '').trim();
      const prodi = String(body.prodi || '').trim();
      const parentName = String(body.parentName || '').trim();
      const parentJob = String(body.parentJob || '').trim();
      const parentPhone = String(body.parentPhone || '').trim();

      if (
        !fullName ||
        !/^\d{16}$/.test(nik) ||
        !/^\d{10}$/.test(nisn) ||
        !birthPlace ||
        !birthDate ||
        !gender ||
        !religion ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        !isValidIndonesianPhone(phone) ||
        !city ||
        !address ||
        !schoolName ||
        !gradYear ||
        !track ||
        !prodi ||
        !parentName ||
        !isValidIndonesianPhone(parentPhone)
      ) {
        res.status(400).json({
          error: 'Mohon lengkapi seluruh data wajib dengan format yang valid.',
        });
        return;
      }

      if (
        isAdminEmail(email) ||
        store.applicants.some(
          (a, i) => i !== idx && a.student.email.toLowerCase() === email
        )
      ) {
        res
          .status(409)
          .json({ error: 'Email tersebut sudah digunakan pendaftar lain.' });
        return;
      }

      const cleaned: StudentData = {
        fullName,
        nik,
        nisn,
        birthPlace,
        birthDate,
        gender,
        religion,
        email,
        phone: normalizeIndonesianPhone(phone),
        city,
        address,
        schoolName,
        gradYear,
        track,
        prodi,
        parentName,
        parentJob,
        parentPhone: normalizeIndonesianPhone(parentPhone),
      };

      store.applicants[idx] = {
        ...store.applicants[idx],
        student: cleaned,
      };
      recordStudentActivity({
        applicantId: req.auth!.sub,
        type: 'profile_updated',
        detail: cleaned.prodi || undefined,
      });
      persistStore();

      res.json({
        applicant: sanitizeApplicant(store.applicants[idx]),
        ...getStudentNotificationsPayload(req.auth!.sub),
      });
    }
  );

  app.post(
    '/api/student/photo',
    requireAuth('student'),
    rawFileParser,
    (req: AuthenticatedRequest, res) => {
      const idx = store.applicants.findIndex((a) => a.id === req.auth!.sub);
      if (idx === -1) {
        res.status(404).json({ error: 'Data pendaftar tidak ditemukan.' });
        return;
      }

      const buf = req.body as Buffer;
      if (!Buffer.isBuffer(buf) || buf.length === 0) {
        res.status(400).json({ error: 'Berkas foto tidak ditemukan.' });
        return;
      }

      const rawHeaderName = String(req.headers['x-file-name'] || 'pas_foto.jpg');
      const originalName = decodeURIComponent(rawHeaderName);
      const saved = saveUploadedBinary(req.auth!.sub, originalName, buf, true);
      if ('error' in saved) {
        res.status(400).json({ error: saved.error });
        return;
      }

      const appRecord = store.applicants[idx];
      if (appRecord.photoFileId && appRecord.photoFileId !== saved.fileId) {
        removeStoredFile(appRecord.photoFileId);
      }

      const nowStr = formatTimestampNow();
      store.applicants[idx] = {
        ...appRecord,
        photoFileId: saved.fileId,
        photoUrl: undefined,
        documents: appRecord.documents.map((doc) => {
          if (doc.id !== 'foto') return doc;
          if (doc.fileId && doc.fileId !== appRecord.photoFileId) {
            removeStoredFile(doc.fileId);
          }
          return {
            ...doc,
            status: doc.status === 'verified' ? 'verified' : 'pending',
            fileName: saved.fileName,
            fileSize: formatFileSize(saved.sizeBytes),
            fileType: saved.mimeType,
            fileId: saved.fileId,
            previewUrl: undefined,
            uploadedAt: nowStr,
          };
        }),
      };
      recordStudentActivity({
        applicantId: req.auth!.sub,
        type: 'document_uploaded',
        timestamp: nowStr,
        entityId: 'foto',
        entityName: 'Pas Foto Terbaru 3x4',
        detail: saved.fileName,
      });
      persistStore();

      res.json({
        applicant: sanitizeApplicant(store.applicants[idx]),
        ...getStudentNotificationsPayload(req.auth!.sub),
      });
    }
  );

  app.post(
    '/api/student/documents/:docId/upload',
    requireAuth('student'),
    rawFileParser,
    (req: AuthenticatedRequest, res) => {
      const idx = store.applicants.findIndex((a) => a.id === req.auth!.sub);
      if (idx === -1) {
        res.status(404).json({ error: 'Data pendaftar tidak ditemukan.' });
        return;
      }

      const docId = req.params.docId;
      const appRecord = store.applicants[idx];
      const existingDoc = appRecord.documents.find((d) => d.id === docId);
      if (!existingDoc) {
        res.status(404).json({ error: 'Jenis dokumen tidak ditemukan.' });
        return;
      }

      const buf = req.body as Buffer;
      if (!Buffer.isBuffer(buf) || buf.length === 0) {
        res.status(400).json({ error: 'Isi berkas kosong.' });
        return;
      }

      const rawHeaderName = String(req.headers['x-file-name'] || 'dokumen.pdf');
      const originalName = decodeURIComponent(rawHeaderName);
      const saved = saveUploadedBinary(req.auth!.sub, originalName, buf, false);
      if ('error' in saved) {
        res.status(400).json({ error: saved.error });
        return;
      }

      if (existingDoc.fileId) {
        removeStoredFile(existingDoc.fileId);
      }

      const nowStr = formatTimestampNow();
      const isFotoCard =
        docId === 'foto' && saved.mimeType.startsWith('image/');

      store.applicants[idx] = {
        ...appRecord,
        photoFileId: isFotoCard ? saved.fileId : appRecord.photoFileId,
        photoUrl: isFotoCard ? undefined : appRecord.photoUrl,
        documents: appRecord.documents.map((doc) =>
          doc.id === docId
            ? {
                ...doc,
                status: 'pending',
                fileName: saved.fileName,
                fileSize: formatFileSize(saved.sizeBytes),
                fileType: saved.mimeType,
                fileId: saved.fileId,
                previewUrl: undefined,
                uploadedAt: nowStr,
                verifiedAt: undefined,
              }
            : doc
        ),
      };
      recordStudentActivity({
        applicantId: req.auth!.sub,
        type: 'document_uploaded',
        timestamp: nowStr,
        entityId: existingDoc.id,
        entityName: existingDoc.name,
        detail: saved.fileName,
      });
      persistStore();

      res.json({
        applicant: sanitizeApplicant(store.applicants[idx]),
        ...getStudentNotificationsPayload(req.auth!.sub),
      });
    }
  );

  app.delete(
    '/api/student/documents/:docId',
    requireAuth('student'),
    (req: AuthenticatedRequest, res) => {
      const idx = store.applicants.findIndex((a) => a.id === req.auth!.sub);
      if (idx === -1) {
        res.status(404).json({ error: 'Data pendaftar tidak ditemukan.' });
        return;
      }

      const docId = req.params.docId;
      const appRecord = store.applicants[idx];
      const existingDoc = appRecord.documents.find((d) => d.id === docId);
      if (!existingDoc) {
        res.status(404).json({ error: 'Dokumen tidak ditemukan.' });
        return;
      }

      if (existingDoc.fileId) {
        removeStoredFile(existingDoc.fileId);
      }

      store.applicants[idx] = {
        ...appRecord,
        photoFileId: docId === 'foto' ? undefined : appRecord.photoFileId,
        photoUrl: docId === 'foto' ? undefined : appRecord.photoUrl,
        documents: appRecord.documents.map((doc) =>
          doc.id === docId
            ? {
                ...doc,
                status: 'unuploaded',
                fileName: '',
                fileSize: '',
                fileType: '',
                fileId: undefined,
                previewUrl: undefined,
                uploadedAt: undefined,
                verifiedAt: undefined,
              }
            : doc
        ),
      };
      persistStore();

      res.json({
        applicant: sanitizeApplicant(store.applicants[idx]),
        ...getStudentNotificationsPayload(req.auth!.sub),
      });
    }
  );

  app.patch(
    '/api/student/finances/:billId/details',
    requireAuth('student'),
    (req: AuthenticatedRequest, res) => {
      const idx = store.applicants.findIndex((a) => a.id === req.auth!.sub);
      if (idx === -1) {
        res.status(404).json({ error: 'Data pendaftar tidak ditemukan.' });
        return;
      }

      const billId = req.params.billId;
      const appRecord = store.applicants[idx];
      const existingBill = appRecord.finances.find((b) => b.id === billId);
      if (!existingBill) {
        res.status(404).json({ error: 'Tagihan tidak ditemukan.' });
        return;
      }

      if (existingBill.status === 'paid') {
        res.status(400).json({
          error:
            'Tagihan yang sudah diverifikasi Lunas tidak dapat diubah lagi oleh pendaftar.',
        });
        return;
      }

      const paymentMethod = String(req.body?.paymentMethod || '').trim();
      const senderAccount = String(req.body?.senderAccount || '').trim();
      const senderName = String(req.body?.senderName || '').trim();

      store.applicants[idx] = {
        ...appRecord,
        finances: appRecord.finances.map((bill) =>
          bill.id === billId
            ? {
                ...bill,
                paymentMethod: paymentMethod || bill.paymentMethod,
                senderAccount: senderAccount || undefined,
                senderName: senderName || undefined,
              }
            : bill
        ),
      };
      persistStore();

      res.json({ applicant: sanitizeApplicant(store.applicants[idx]) });
    }
  );

  app.post(
    '/api/student/finances/:billId/proof',
    requireAuth('student'),
    rawFileParser,
    (req: AuthenticatedRequest, res) => {
      const idx = store.applicants.findIndex((a) => a.id === req.auth!.sub);
      if (idx === -1) {
        res.status(404).json({ error: 'Data pendaftar tidak ditemukan.' });
        return;
      }

      const billId = req.params.billId;
      const appRecord = store.applicants[idx];
      const existingBill = appRecord.finances.find((b) => b.id === billId);
      if (!existingBill) {
        res.status(404).json({ error: 'Tagihan tidak ditemukan.' });
        return;
      }
      if (existingBill.status === 'paid') {
        res.status(400).json({
          error: 'Tagihan ini sudah berstatus Lunas dan tidak menerima unggahan baru.',
        });
        return;
      }
      if (
        existingBill.category === 'daftar_ulang' &&
        appRecord.graduationStatus !== 'lulus'
      ) {
        res.status(400).json({
          error: 'Tagihan daftar ulang hanya aktif setelah peserta dinyatakan Lulus.',
        });
        return;
      }

      const buf = req.body as Buffer;
      if (!Buffer.isBuffer(buf) || buf.length === 0) {
        res.status(400).json({ error: 'File bukti pembayaran kosong.' });
        return;
      }

      const rawHeaderName = String(req.headers['x-file-name'] || 'bukti_bayar.jpg');
      const originalName = decodeURIComponent(rawHeaderName);
      const saved = saveUploadedBinary(req.auth!.sub, originalName, buf, false);
      if ('error' in saved) {
        res.status(400).json({ error: saved.error });
        return;
      }

      if (existingBill.proofFileId) {
        removeStoredFile(existingBill.proofFileId);
      }

      const method = decodeURIComponent(
        String(req.headers['x-payment-method'] || '')
      ).trim();
      const senderAccount = decodeURIComponent(
        String(req.headers['x-sender-account'] || '')
      ).trim();
      const senderName = decodeURIComponent(
        String(req.headers['x-sender-name'] || '')
      ).trim();
      const nowStr = formatTimestampNow();

      store.applicants[idx] = {
        ...appRecord,
        finances: appRecord.finances.map((bill) =>
          bill.id === billId
            ? {
                ...bill,
                status: 'pending',
                paymentMethod: method || bill.paymentMethod,
                senderAccount: senderAccount || bill.senderAccount,
                senderName: senderName || bill.senderName,
                proofFileName: saved.fileName,
                proofFileSize: formatFileSize(saved.sizeBytes),
                proofFileType: saved.mimeType,
                proofFileId: saved.fileId,
                proofPreviewUrl: undefined,
                paidAt: nowStr,
                verifiedAt: undefined,
              }
            : bill
        ),
      };
      recordStudentActivity({
        applicantId: req.auth!.sub,
        type: 'payment_uploaded',
        timestamp: nowStr,
        entityId: existingBill.id,
        entityName: existingBill.title,
        amount: existingBill.amount,
        detail: method || existingBill.paymentMethod || undefined,
      });
      persistStore();

      res.json({
        applicant: sanitizeApplicant(store.applicants[idx]),
        ...getStudentNotificationsPayload(req.auth!.sub),
      });
    }
  );

  // -------------------------------------------------------------------------
  // Admin Protected Routes
  // -------------------------------------------------------------------------
  app.get('/api/admin/state', requireAuth('admin'), (_req, res) => {
    res.json({
      siteConfig: store.siteConfig,
      applicants: store.applicants.map(sanitizeApplicant),
      notificationLogs: store.notificationLogs ?? [],
    });
  });

  app.post(
    '/api/admin/applicants',
    requireAdminPermission('applicants'),
    (req, res) => {
    const fullName = String(req.body?.fullName || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const registrationNumber = req.body?.registrationNumber
      ? String(req.body.registrationNumber).trim()
      : undefined;
    const phone = String(req.body?.phone || '').trim();
    const schoolName = String(req.body?.schoolName || '').trim();
    const prodi = String(req.body?.prodi || '').trim();
    const track = String(req.body?.track || '').trim();

    if (!fullName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Nama lengkap dan email yang valid wajib diisi.' });
      return;
    }
    if (
      isAdminEmail(email) ||
      store.applicants.some((a) => a.student.email.toLowerCase() === email)
    ) {
      res.status(409).json({
        error: 'Email tersebut sudah terdaftar pada data pendaftar lain.',
      });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Kata sandi minimal 6 karakter.' });
      return;
    }
    if (
      registrationNumber &&
      store.applicants.some(
        (a) =>
          a.registrationNumber.toLowerCase() === registrationNumber.toLowerCase()
      )
    ) {
      res.status(409).json({
        error: 'Nomor pendaftaran tersebut sudah digunakan pendaftar lain.',
      });
      return;
    }

    const created = createApplicantRecord({
      registrationNumber,
      fullName,
      email,
      phone,
      schoolName,
      prodi,
      track,
      password,
    });
    store.applicants.unshift(created);
    recordStudentActivity({
      applicantId: created.id,
      type: 'registration',
      timestamp: created.registeredAt,
      detail: created.registrationNumber,
    });
    persistStore();

    res.status(201).json({ applicant: sanitizeApplicant(created) });
  });

  app.put(
    '/api/admin/applicants/:id',
    requireAdminPermission('applicants'),
    (req, res) => {
    const idx = store.applicants.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Pendaftar tidak ditemukan.' });
      return;
    }

    const existing = store.applicants[idx];
    const updatedPayload = req.body?.applicant as ApplicantRecord | undefined;
    const newPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!updatedPayload || !updatedPayload.student) {
      res.status(400).json({ error: 'Payload pembaruan tidak valid.' });
      return;
    }
    if (newPassword && newPassword.length < 6) {
      res.status(400).json({ error: 'Kata sandi baru minimal 6 karakter.' });
      return;
    }

    const nextEmail = updatedPayload.student.email.trim().toLowerCase();
    if (
      nextEmail &&
      (isAdminEmail(nextEmail) ||
        store.applicants.some(
          (a, i) => i !== idx && a.student.email.toLowerCase() === nextEmail
        ))
    ) {
      res
        .status(409)
        .json({ error: 'Email tersebut sudah digunakan pendaftar lain.' });
      return;
    }

    const nextPasswordHash = newPassword
      ? hashPassword(newPassword)
      : existing.passwordHash;

    const validFileStatuses: FileSelectionStatus[] = [
      'dalam_proses',
      'lulus_berkas',
      'tidak_lulus_berkas',
    ];
    const nextFileSelectionStatus: FileSelectionStatus = validFileStatuses.includes(
      updatedPayload.fileSelectionStatus
    )
      ? updatedPayload.fileSelectionStatus
      : existing.fileSelectionStatus ?? 'dalam_proses';

    const validCbtStatuses: OfflineCbtStatus[] = [
      'belum_tes',
      'lulus_tes',
      'tidak_lulus_tes',
    ];
    const requestedCbtStatus: OfflineCbtStatus = validCbtStatuses.includes(
      updatedPayload.offlineCbtStatus as OfflineCbtStatus
    )
      ? (updatedPayload.offlineCbtStatus as OfflineCbtStatus)
      : existing.offlineCbtStatus ?? 'belum_tes';

    const nextCbtStatus: OfflineCbtStatus =
      nextFileSelectionStatus === 'tidak_lulus_berkas'
        ? 'belum_tes'
        : requestedCbtStatus;

    store.applicants[idx] = {
      ...existing,
      registrationNumber:
        updatedPayload.registrationNumber.trim() || existing.registrationNumber,
      registeredAt: updatedPayload.registeredAt || existing.registeredAt,
      student: updatedPayload.student,
      documents: updatedPayload.documents,
      finances: updatedPayload.finances,
      fileSelectionStatus: nextFileSelectionStatus,
      fileSelectionNote:
        typeof updatedPayload.fileSelectionNote === 'string' &&
        updatedPayload.fileSelectionNote.trim()
          ? updatedPayload.fileSelectionNote.trim()
          : undefined,
      fileSelectionUpdatedAt:
        nextFileSelectionStatus !== existing.fileSelectionStatus
          ? formatTimestampNow()
          : existing.fileSelectionUpdatedAt,
      offlineCbtStatus: nextCbtStatus,
      offlineCbtNote:
        typeof updatedPayload.offlineCbtNote === 'string' &&
        updatedPayload.offlineCbtNote.trim()
          ? updatedPayload.offlineCbtNote.trim()
          : undefined,
      offlineCbtUpdatedAt:
        nextCbtStatus !== (existing.offlineCbtStatus ?? 'belum_tes')
          ? nextCbtStatus === 'belum_tes'
            ? undefined
            : formatTimestampNow()
          : existing.offlineCbtUpdatedAt,
      graduationStatus: updatedPayload.graduationStatus,
      adminNote: updatedPayload.adminNote,
      passwordHash: nextPasswordHash,
      hasPassword: Boolean(nextPasswordHash),
    };
    for (const nextDoc of updatedPayload.documents) {
      const prevDoc = existing.documents.find((d) => d.id === nextDoc.id);
      if (nextDoc.status === 'verified' && prevDoc?.status !== 'verified') {
        recordStudentActivity({
          applicantId: existing.id,
          type: 'document_verified',
          entityId: nextDoc.id,
          entityName: nextDoc.name,
          detail: nextDoc.fileName || undefined,
        });
      }
    }
    for (const nextBill of updatedPayload.finances) {
      const prevBill = existing.finances.find((b) => b.id === nextBill.id);
      if (nextBill.status === 'paid' && prevBill?.status !== 'paid') {
        recordStudentActivity({
          applicantId: existing.id,
          type: 'payment_received',
          entityId: nextBill.id,
          entityName: nextBill.title,
          amount: nextBill.amount,
          detail: nextBill.paymentMethod || undefined,
        });
      }
    }
    if (nextFileSelectionStatus !== existing.fileSelectionStatus) {
      recordStudentActivity({
        applicantId: existing.id,
        type:
          nextFileSelectionStatus === 'lulus_berkas'
            ? 'file_selection_passed'
            : nextFileSelectionStatus === 'tidak_lulus_berkas'
              ? 'file_selection_failed'
              : 'file_selection_reset',
        detail: store.applicants[idx].fileSelectionNote,
      });
    }
    if (
      nextCbtStatus !== (existing.offlineCbtStatus ?? 'belum_tes') &&
      nextCbtStatus !== 'belum_tes'
    ) {
      recordStudentActivity({
        applicantId: existing.id,
        type: nextCbtStatus === 'lulus_tes' ? 'cbt_passed' : 'cbt_failed',
        detail: store.applicants[idx].offlineCbtNote,
      });
    }
    if (
      updatedPayload.graduationStatus !== existing.graduationStatus &&
      updatedPayload.graduationStatus !== 'dalam_proses'
    ) {
      recordStudentActivity({
        applicantId: existing.id,
        type:
          updatedPayload.graduationStatus === 'lulus'
            ? 'graduation_passed'
            : 'graduation_failed',
        detail: store.applicants[idx].adminNote,
      });
    }

    persistStore();

    res.json({ applicant: sanitizeApplicant(store.applicants[idx]) });
  });

  app.delete(
    '/api/admin/applicants/:id',
    requireAdminPermission('applicants'),
    (req, res) => {
    const idx = store.applicants.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Pendaftar tidak ditemukan.' });
      return;
    }

    const target = store.applicants[idx];
    if (target.photoFileId) removeStoredFile(target.photoFileId);
    target.documents.forEach((d) => removeStoredFile(d.fileId));
    target.finances.forEach((f) => removeStoredFile(f.proofFileId));

    store.applicants.splice(idx, 1);
    store.studentActivityLogs = (store.studentActivityLogs ?? []).filter(
      (a) => a.applicantId !== target.id
    );
    store.notificationLogs = (store.notificationLogs ?? []).filter(
      (n) => n.applicantId !== target.id
    );
    persistStore();

    res.json({ deletedId: target.id });
  });

  app.post(
    '/api/admin/applicants/:id/documents/:docId/verify',
    requireAdminPermission('verification', 'applicants'),
    (req, res) => {
      const idx = store.applicants.findIndex((a) => a.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Pendaftar tidak ditemukan.' });
        return;
      }
      const nowStr = formatTimestampNow();
      const targetDoc = store.applicants[idx].documents.find(
        (d) => d.id === req.params.docId
      );
      store.applicants[idx] = {
        ...store.applicants[idx],
        documents: store.applicants[idx].documents.map((doc) =>
          doc.id === req.params.docId
            ? { ...doc, status: 'verified', verifiedAt: nowStr }
            : doc
        ),
      };
      if (targetDoc) {
        recordStudentActivity({
          applicantId: store.applicants[idx].id,
          type: 'document_verified',
          timestamp: nowStr,
          entityId: targetDoc.id,
          entityName: targetDoc.name,
          detail: targetDoc.fileName || undefined,
        });
      }
      persistStore();
      res.json({ applicant: sanitizeApplicant(store.applicants[idx]) });
    }
  );

  app.post(
    '/api/admin/applicants/:id/documents/verify-all',
    requireAdminPermission('verification', 'applicants'),
    (req, res) => {
      const idx = store.applicants.findIndex((a) => a.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Pendaftar tidak ditemukan.' });
        return;
      }
      const nowStr = formatTimestampNow();
      const pendingDocs = store.applicants[idx].documents.filter(
        (doc) => doc.status === 'pending'
      );
      store.applicants[idx] = {
        ...store.applicants[idx],
        documents: store.applicants[idx].documents.map((doc) =>
          doc.status === 'pending'
            ? { ...doc, status: 'verified', verifiedAt: nowStr }
            : doc
        ),
      };
      for (const doc of pendingDocs) {
        recordStudentActivity({
          applicantId: store.applicants[idx].id,
          type: 'document_verified',
          timestamp: nowStr,
          entityId: doc.id,
          entityName: doc.name,
          detail: doc.fileName || undefined,
        });
      }
      persistStore();
      res.json({ applicant: sanitizeApplicant(store.applicants[idx]) });
    }
  );

  app.post(
    '/api/admin/documents/verify-batch',
    requireAdminPermission('verification', 'applicants'),
    (req, res) => {
      const items = req.body?.items as
        | { applicantId: string; docId: string }[]
        | undefined;
      if (!Array.isArray(items) || items.length === 0) {
        res.status(400).json({ error: 'Daftar dokumen batch tidak valid.' });
        return;
      }

      const targetMap = new Map<string, Set<string>>();
      items.forEach(({ applicantId, docId }) => {
        if (!targetMap.has(applicantId)) targetMap.set(applicantId, new Set());
        targetMap.get(applicantId)!.add(docId);
      });

      const nowStr = formatTimestampNow();
      store.applicants = store.applicants.map((appRecord) => {
        const docSet = targetMap.get(appRecord.id);
        if (!docSet) return appRecord;
        const verifiedDocs = appRecord.documents.filter(
          (doc) => docSet.has(doc.id) && doc.status !== 'verified'
        );
        for (const doc of verifiedDocs) {
          recordStudentActivity({
            applicantId: appRecord.id,
            type: 'document_verified',
            timestamp: nowStr,
            entityId: doc.id,
            entityName: doc.name,
            detail: doc.fileName || undefined,
          });
        }
        return {
          ...appRecord,
          documents: appRecord.documents.map((doc) =>
            docSet.has(doc.id)
              ? { ...doc, status: 'verified', verifiedAt: nowStr }
              : doc
          ),
        };
      });
      persistStore();

      res.json({ applicants: store.applicants.map(sanitizeApplicant) });
    }
  );

  app.post(
    '/api/admin/applicants/:id/documents/:docId/reject',
    requireAdminPermission('verification', 'applicants'),
    (req, res) => {
      const idx = store.applicants.findIndex((a) => a.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Pendaftar tidak ditemukan.' });
        return;
      }

      const appRecord = store.applicants[idx];
      const existingDoc = appRecord.documents.find((d) => d.id === req.params.docId);
      if (existingDoc?.fileId) {
        removeStoredFile(existingDoc.fileId);
      }

      store.applicants[idx] = {
        ...appRecord,
        photoFileId:
          req.params.docId === 'foto' ? undefined : appRecord.photoFileId,
        photoUrl: req.params.docId === 'foto' ? undefined : appRecord.photoUrl,
        documents: appRecord.documents.map((doc) =>
          doc.id === req.params.docId
            ? {
                ...doc,
                status: 'unuploaded',
                fileName: '',
                fileSize: '',
                fileType: '',
                fileId: undefined,
                previewUrl: undefined,
                uploadedAt: undefined,
                verifiedAt: undefined,
              }
            : doc
        ),
      };
      if (existingDoc) {
        recordStudentActivity({
          applicantId: appRecord.id,
          type: 'document_rejected',
          entityId: existingDoc.id,
          entityName: existingDoc.name,
          detail: existingDoc.fileName || undefined,
        });
      }
      persistStore();
      res.json({ applicant: sanitizeApplicant(store.applicants[idx]) });
    }
  );

  app.post(
    '/api/admin/applicants/:id/finances/:billId/verify',
    requireAdminPermission('verification', 'applicants'),
    (req, res) => {
      const idx = store.applicants.findIndex((a) => a.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Pendaftar tidak ditemukan.' });
        return;
      }

      const nowStr = formatTimestampNow();
      const existingBill = store.applicants[idx].finances.find(
        (b) => b.id === req.params.billId
      );
      store.applicants[idx] = {
        ...store.applicants[idx],
        finances: store.applicants[idx].finances.map((bill) =>
          bill.id === req.params.billId
            ? {
                ...bill,
                status: 'paid',
                paymentMethod: bill.paymentMethod || 'Transfer Bank (Admin)',
                paidAt: bill.paidAt || nowStr,
                verifiedAt: nowStr,
              }
            : bill
        ),
      };
      if (existingBill) {
        recordStudentActivity({
          applicantId: store.applicants[idx].id,
          type: 'payment_received',
          timestamp: nowStr,
          entityId: existingBill.id,
          entityName: existingBill.title,
          amount: existingBill.amount,
          detail: existingBill.paymentMethod || 'Transfer Bank (Admin)',
        });
      }
      persistStore();
      res.json({ applicant: sanitizeApplicant(store.applicants[idx]) });
    }
  );

  app.post(
    '/api/admin/applicants/:id/finances/:billId/reject',
    requireAdminPermission('verification', 'applicants'),
    (req, res) => {
      const idx = store.applicants.findIndex((a) => a.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Pendaftar tidak ditemukan.' });
        return;
      }

      const appRecord = store.applicants[idx];
      const existingBill = appRecord.finances.find((b) => b.id === req.params.billId);
      if (existingBill?.proofFileId) {
        removeStoredFile(existingBill.proofFileId);
      }

      store.applicants[idx] = {
        ...appRecord,
        finances: appRecord.finances.map((bill) =>
          bill.id === req.params.billId
            ? {
                ...bill,
                status: 'unpaid',
                proofFileName: undefined,
                proofFileSize: undefined,
                proofFileType: undefined,
                proofFileId: undefined,
                proofPreviewUrl: undefined,
                paidAt: undefined,
                verifiedAt: undefined,
              }
            : bill
        ),
      };
      if (existingBill) {
        recordStudentActivity({
          applicantId: appRecord.id,
          type: 'payment_rejected',
          entityId: existingBill.id,
          entityName: existingBill.title,
          amount: existingBill.amount,
          detail: existingBill.proofFileName || undefined,
        });
      }
      persistStore();
      res.json({ applicant: sanitizeApplicant(store.applicants[idx]) });
    }
  );

  app.post(
    '/api/admin/applicants/:id/file-selection',
    requireAdminPermission('verification', 'applicants'),
    (req, res) => {
      const idx = store.applicants.findIndex((a) => a.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Pendaftar tidak ditemukan.' });
        return;
      }

      const status = req.body?.status as FileSelectionStatus;
      if (
        !['dalam_proses', 'lulus_berkas', 'tidak_lulus_berkas'].includes(status)
      ) {
        res.status(400).json({ error: 'Status seleksi berkas tidak valid.' });
        return;
      }

      const fileSelectionNote =
        typeof req.body?.fileSelectionNote === 'string' &&
        req.body.fileSelectionNote.trim()
          ? req.body.fileSelectionNote.trim()
          : undefined;

      const existing = store.applicants[idx];
      const updatedAt = status === 'dalam_proses' ? undefined : formatTimestampNow();
      store.applicants[idx] = {
        ...existing,
        fileSelectionStatus: status,
        fileSelectionNote,
        fileSelectionUpdatedAt: updatedAt,
        offlineCbtStatus:
          status === 'tidak_lulus_berkas'
            ? 'belum_tes'
            : existing.offlineCbtStatus ?? 'belum_tes',
        offlineCbtUpdatedAt:
          status === 'tidak_lulus_berkas'
            ? undefined
            : existing.offlineCbtUpdatedAt,
        graduationStatus:
          status === 'tidak_lulus_berkas'
            ? 'dalam_proses'
            : existing.graduationStatus,
      };
      recordStudentActivity({
        applicantId: existing.id,
        type:
          status === 'lulus_berkas'
            ? 'file_selection_passed'
            : status === 'tidak_lulus_berkas'
              ? 'file_selection_failed'
              : 'file_selection_reset',
        timestamp: updatedAt || formatTimestampNow(),
        detail: fileSelectionNote,
      });
      persistStore();
      res.json({ applicant: sanitizeApplicant(store.applicants[idx]) });
    }
  );

  app.post(
    '/api/admin/applicants/:id/cbt-offline',
    requireAdminPermission('applicants'),
    (req, res) => {
      const idx = store.applicants.findIndex((a) => a.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Pendaftar tidak ditemukan.' });
        return;
      }

      const status = req.body?.status as OfflineCbtStatus;
      if (!['belum_tes', 'lulus_tes', 'tidak_lulus_tes'].includes(status)) {
        res.status(400).json({ error: 'Status Tes CBT Offline tidak valid.' });
        return;
      }

      const existing = store.applicants[idx];
      if (status !== 'belum_tes' && existing.fileSelectionStatus !== 'lulus_berkas') {
        res.status(400).json({
          error:
            'Peserta harus dinyatakan Lulus Seleksi Berkas terlebih dahulu sebelum hasil tes CBT dicatat.',
        });
        return;
      }

      const offlineCbtNote =
        typeof req.body?.offlineCbtNote === 'string' &&
        req.body.offlineCbtNote.trim()
          ? req.body.offlineCbtNote.trim()
          : undefined;

      const cbtUpdatedAt = status === 'belum_tes' ? undefined : formatTimestampNow();
      store.applicants[idx] = {
        ...existing,
        offlineCbtStatus: status,
        offlineCbtNote,
        offlineCbtUpdatedAt: cbtUpdatedAt,
      };
      if (status !== 'belum_tes') {
        recordStudentActivity({
          applicantId: existing.id,
          type: status === 'lulus_tes' ? 'cbt_passed' : 'cbt_failed',
          timestamp: cbtUpdatedAt,
          detail: offlineCbtNote,
        });
      }
      persistStore();
      res.json({ applicant: sanitizeApplicant(store.applicants[idx]) });
    }
  );

  app.post(
    '/api/admin/applicants/:id/graduation',
    requireAdminPermission('applicants'),
    (req, res) => {
      const idx = store.applicants.findIndex((a) => a.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Pendaftar tidak ditemukan.' });
        return;
      }

      const status = req.body?.status as GraduationStatus;
      if (!['dalam_proses', 'lulus', 'tidak_lulus'].includes(status)) {
        res.status(400).json({ error: 'Status kelulusan tidak valid.' });
        return;
      }

      const existing = store.applicants[idx];
      if (status === 'lulus' && existing.fileSelectionStatus !== 'lulus_berkas') {
        res.status(400).json({
          error:
            'Pendaftar harus dinyatakan Lulus Seleksi Berkas terlebih dahulu sebelum ditetapkan Lulus Akhir.',
        });
        return;
      }

      const adminNote =
        typeof req.body?.adminNote === 'string' && req.body.adminNote.trim()
          ? req.body.adminNote.trim()
          : undefined;

      store.applicants[idx] = {
        ...existing,
        graduationStatus: status,
        adminNote,
      };
      if (status !== 'dalam_proses') {
        recordStudentActivity({
          applicantId: existing.id,
          type: status === 'lulus' ? 'graduation_passed' : 'graduation_failed',
          detail: adminNote || existing.student.prodi || undefined,
        });
      }
      persistStore();
      res.json({ applicant: sanitizeApplicant(store.applicants[idx]) });
    }
  );

  app.post(
    '/api/admin/announcements/pdf',
    requireAdminPermission('announcements'),
    rawFileParser,
    (req, res) => {
      const buf = req.body as Buffer;
      if (!Buffer.isBuffer(buf) || buf.length === 0) {
        res.status(400).json({ error: 'File PDF pengumuman tidak ditemukan.' });
        return;
      }
      const rawHeaderName = String(req.headers['x-file-name'] || 'pengumuman.pdf');
      const originalName = decodeURIComponent(rawHeaderName);
      const saved = saveUploadedBinary('system-announcement', originalName, buf, {
        pdfOnly: true,
        assetKind: 'announcement_pdf',
      });
      if ('error' in saved) {
        res.status(400).json({ error: saved.error });
        return;
      }
      persistStore();
      res.json({
        fileId: saved.fileId,
        fileName: saved.fileName,
        fileSize: formatFileSize(saved.sizeBytes),
      });
    }
  );

  app.put(
    '/api/admin/announcements',
    requireAdminPermission('announcements'),
    (req, res) => {
    const next = req.body?.announcements as AnnouncementItem[] | undefined;
    if (!Array.isArray(next)) {
      res.status(400).json({ error: 'Daftar pengumuman tidak valid.' });
      return;
    }
    const prevPdfIds = new Set(
      store.siteConfig.announcements.map((a) => a.pdfFileId).filter(Boolean)
    );
    const nextPdfIds = new Set(next.map((a) => a.pdfFileId).filter(Boolean));
    for (const oldPdfId of prevPdfIds) {
      if (oldPdfId && !nextPdfIds.has(oldPdfId)) {
        removeStoredFile(oldPdfId);
      }
    }
    store.siteConfig = {
      ...store.siteConfig,
      announcements: next,
    };
    persistStore();
    res.json({ siteConfig: store.siteConfig });
  });

  app.post(
    '/api/admin/logo',
    requireAdminPermission('settings'),
    rawFileParser,
    (req, res) => {
      const buf = req.body as Buffer;
      if (!Buffer.isBuffer(buf) || buf.length === 0) {
        res.status(400).json({ error: 'Berkas logo tidak ditemukan.' });
        return;
      }
      const rawHeaderName = String(req.headers['x-file-name'] || 'logo.png');
      const originalName = decodeURIComponent(rawHeaderName);
      const saved = saveUploadedBinary('system-logo', originalName, buf, {
        imageOnly: true,
        assetKind: 'logo',
      });
      if ('error' in saved) {
        res.status(400).json({ error: saved.error });
        return;
      }
      if (
        store.siteConfig.logoFileId &&
        store.siteConfig.logoFileId !== saved.fileId
      ) {
        removeStoredFile(store.siteConfig.logoFileId);
      }
      store.siteConfig = {
        ...store.siteConfig,
        logoFileId: saved.fileId,
      };
      persistStore();
      res.json({ siteConfig: store.siteConfig, fileId: saved.fileId });
    }
  );

  app.delete(
    '/api/admin/logo',
    requireAdminPermission('settings'),
    (_req, res) => {
    if (store.siteConfig.logoFileId) {
      removeStoredFile(store.siteConfig.logoFileId);
    }
    store.siteConfig = {
      ...store.siteConfig,
      logoFileId: undefined,
    };
    persistStore();
    res.json({ siteConfig: store.siteConfig });
  });

  app.post(
    '/api/admin/login-background',
    requireAdminPermission('settings'),
    rawFileParser,
    (req, res) => {
      const buf = req.body as Buffer;
      if (!Buffer.isBuffer(buf) || buf.length === 0) {
        res.status(400).json({ error: 'Berkas gambar latar tidak ditemukan.' });
        return;
      }
      const rawHeaderName = String(req.headers['x-file-name'] || 'login-bg.jpg');
      const originalName = decodeURIComponent(rawHeaderName);
      const saved = saveUploadedBinary('system-login-bg', originalName, buf, {
        imageOnly: true,
        assetKind: 'login_bg',
      });
      if ('error' in saved) {
        res.status(400).json({ error: saved.error });
        return;
      }
      if (
        store.siteConfig.loginBackgroundFileId &&
        store.siteConfig.loginBackgroundFileId !== saved.fileId
      ) {
        removeStoredFile(store.siteConfig.loginBackgroundFileId);
      }
      store.siteConfig = {
        ...store.siteConfig,
        loginBackgroundPreset: 'custom_image',
        loginBackgroundFileId: saved.fileId,
      };
      persistStore();
      res.json({ siteConfig: store.siteConfig, fileId: saved.fileId });
    }
  );

  app.delete(
    '/api/admin/login-background',
    requireAdminPermission('settings'),
    (_req, res) => {
    if (store.siteConfig.loginBackgroundFileId) {
      removeStoredFile(store.siteConfig.loginBackgroundFileId);
    }
    store.siteConfig = {
      ...store.siteConfig,
      loginBackgroundFileId: undefined,
      loginBackgroundPreset:
        store.siteConfig.loginBackgroundPreset === 'custom_image'
          ? 'clean'
          : store.siteConfig.loginBackgroundPreset ?? 'clean',
    };
    persistStore();
    res.json({ siteConfig: store.siteConfig });
  });

  app.get(
    '/api/admin/smtp',
    requireAdminPermission('settings'),
    (_req, res) => {
      res.json({ smtp: getAdminSmtpSettingsView() });
    }
  );

  app.put(
    '/api/admin/smtp',
    requireAdminPermission('settings'),
    (req, res) => {
      const host =
        typeof req.body?.host === 'string'
          ? stripHeaderCrLf(req.body.host).slice(0, 200)
          : '';
      const port = Number(req.body?.port || 587);
      const secure = Boolean(req.body?.secure);
      const user =
        typeof req.body?.user === 'string'
          ? stripHeaderCrLf(req.body.user).slice(0, 200)
          : '';
      const rawPass = typeof req.body?.pass === 'string' ? req.body.pass : '';
      const from =
        typeof req.body?.from === 'string'
          ? stripHeaderCrLf(req.body.from).slice(0, 200)
          : '';

      if (!host || !user) {
        res.status(400).json({ error: 'SMTP Host dan Email/Username wajib diisi.' });
        return;
      }
      if (!Number.isInteger(port) || port < 1 || port > 65535) {
        res.status(400).json({ error: 'Port SMTP harus antara 1 sampai 65535.' });
        return;
      }

      const existingEffective = resolveEffectiveSmtpConfig();
      const resolvedPass =
        rawPass.trim().length > 0
          ? rawPass
          : existingEffective && existingEffective.user === user
            ? existingEffective.pass
            : '';

      if (!resolvedPass) {
        res.status(400).json({
          error: 'Masukkan Password / App Password SMTP untuk menyimpan konfigurasi baru.',
        });
        return;
      }

      store.smtpConfig = {
        host,
        port,
        secure,
        user,
        pass: resolvedPass,
        from: from || user,
        updatedAt: formatTimestampNow(),
      };
      persistStore();
      res.json({ smtp: getAdminSmtpSettingsView() });
    }
  );

  app.delete(
    '/api/admin/smtp',
    requireAdminPermission('settings'),
    (_req, res) => {
      store.smtpConfig = null;
      persistStore();
      res.json({ smtp: getAdminSmtpSettingsView() });
    }
  );

  app.post(
    '/api/admin/smtp/test',
    requireAdminPermission('settings'),
    async (req, res) => {
    const existing = resolveEffectiveSmtpConfig();
    const host =
      typeof req.body?.host === 'string' && req.body.host.trim()
        ? stripHeaderCrLf(req.body.host)
        : existing?.host || '';
    const port = Number(req.body?.port || existing?.port || 587);
    const secure =
      typeof req.body?.secure === 'boolean'
        ? req.body.secure
        : (existing?.secure ?? false);
    const user =
      typeof req.body?.user === 'string' && req.body.user.trim()
        ? stripHeaderCrLf(req.body.user)
        : existing?.user || '';
    const rawPass = typeof req.body?.pass === 'string' ? req.body.pass : '';
    const pass =
      rawPass.trim().length > 0
        ? rawPass
        : existing && existing.user === user
          ? existing.pass
          : '';

    if (!host || !user || !pass) {
      res.status(400).json({
        error: 'Konfigurasi SMTP belum lengkap (Host, User, dan Password wajib terisi).',
      });
      return;
    }

    try {
      const transporter = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: { user, pass },
      });
      await transporter.verify();
      res.json({
        ok: true,
        message: 'Koneksi ke server SMTP berhasil diverifikasi.',
      });
    } catch (err) {
      res.status(400).json({
        error:
          err instanceof Error
            ? `Koneksi SMTP gagal: ${err.message}`
            : 'Koneksi ke server SMTP gagal.',
      });
    }
  });

  app.get(
    '/api/admin/notifications/logs',
    requireAdminPermission('verification', 'applicants'),
    (_req, res) => {
      res.json({
        smtpConfigured: isSmtpConfigured(),
        logs: store.notificationLogs ?? [],
      });
    }
  );

  app.post(
    '/api/admin/notifications/nudge',
    requireAdminPermission('verification', 'applicants'),
    async (req, res) => {
      const filter = (req.body?.filter || 'all') as
        | 'all'
        | 'pending_docs'
        | 'unpaid_bills';
      const requestedIds = Array.isArray(req.body?.applicantIds)
        ? new Set(req.body.applicantIds.map((x: unknown) => String(x)))
        : null;
      const customNote =
        typeof req.body?.customNote === 'string'
          ? stripHeaderCrLf(req.body.customNote).slice(0, 500)
          : '';

      const eligibleTargets = store.applicants.filter((appRecord) => {
        if (requestedIds && !requestedIds.has(appRecord.id)) return false;
        const missingOrPendingDocs = appRecord.documents.filter(
          (d) => d.required && d.status !== 'verified'
        );
        const unpaidOrPendingBills = appRecord.finances.filter(
          (b) => b.requiredForCard && b.status !== 'paid'
        );
        if (filter === 'pending_docs') return missingOrPendingDocs.length > 0;
        if (filter === 'unpaid_bills') return unpaidOrPendingBills.length > 0;
        return (
          missingOrPendingDocs.length > 0 || unpaidOrPendingBills.length > 0
        );
      });

      if (eligibleTargets.length === 0) {
        res.status(400).json({
          error:
            'Tidak ada pendaftar dengan berkas tertunda atau tagihan belum lunas pada pilihan tersebut.',
        });
        return;
      }

      const activeSmtp = resolveEffectiveSmtpConfig();
      const smtpConfigured = activeSmtp !== null;
      let transporter: ReturnType<typeof nodemailer.createTransport> | null = null;
      if (activeSmtp) {
        transporter = nodemailer.createTransport({
          host: activeSmtp.host,
          port: activeSmtp.port,
          secure: activeSmtp.secure,
          auth: {
            user: activeSmtp.user,
            pass: activeSmtp.pass,
          },
        });
      }

      const nowStr = formatTimestampNow();
      const newLogs: NotificationLogItem[] = [];
      const updatedMap = new Map<string, StoredApplicant>();
      const errors: { applicantId: string; email: string; message: string }[] = [];
      let sentCount = 0;

      for (const appRecord of eligibleTargets) {
        const missingDocs = appRecord.documents.filter(
          (d) => d.required && d.status !== 'verified'
        );
        const unpaidBills = appRecord.finances.filter(
          (b) => b.requiredForCard && b.status !== 'paid'
        );

        const reasonParts: string[] = [];
        if (missingDocs.length > 0) {
          reasonParts.push(`${missingDocs.length} dokumen belum lengkap/terverifikasi`);
        }
        if (unpaidBills.length > 0) {
          const totalUnpaid = unpaidBills.reduce((s, b) => s + b.amount, 0);
          reasonParts.push(
            `${unpaidBills.length} tagihan belum lunas (${formatRupiah(totalUnpaid)})`
          );
        }
        const reasonSummary = reasonParts.join(' & ');
        const subject = stripHeaderCrLf(
          `[Pengingat PMB ${store.siteConfig.institutionShortName}] Kelengkapan Berkas & Pembayaran (${appRecord.registrationNumber})`
        );

        const bodyLines = [
          `Yth. ${appRecord.student.fullName || 'Calon Mahasiswa'} (${appRecord.registrationNumber}),`,
          '',
          `Berikut pengingat kelengkapan pendaftaran PMB ${store.siteConfig.institutionShortName} (${store.siteConfig.academicYear}):`,
          ...(missingDocs.length > 0
            ? [
                '',
                'Dokumen yang masih perlu dilengkapi/diverifikasi:',
                ...missingDocs.map(
                  (d) =>
                    `- ${d.name} (${d.status === 'pending' ? 'Menunggu Verifikasi' : 'Belum Diunggah'})`
                ),
              ]
            : []),
          ...(unpaidBills.length > 0
            ? [
                '',
                'Tagihan wajib yang belum lunas:',
                ...unpaidBills.map(
                  (b) =>
                    `- ${b.title}: ${formatRupiah(b.amount)} (Status: ${b.status === 'pending' ? 'Menunggu Verifikasi' : 'Belum Dibayar'})`
                ),
              ]
            : []),
          ...(customNote ? ['', `Catatan Panitia: ${customNote}`] : []),
          '',
          `Batas akhir berkas & pembayaran: ${store.siteConfig.deadlineDate}.`,
          `Sekretariat PMB ${store.siteConfig.institutionShortName} · WhatsApp: ${store.siteConfig.whatsappContact}`,
        ];

        const cleanEmail = stripHeaderCrLf(appRecord.student.email);
        let deliveryMode: 'smtp' | 'recorded' = 'recorded';

        if (transporter && activeSmtp && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
          try {
            const fromAddress = stripHeaderCrLf(
              activeSmtp.from || activeSmtp.user || ENV_ADMIN_EMAIL
            );
            await transporter.sendMail({
              from: fromAddress,
              to: cleanEmail,
              subject,
              text: bodyLines.join('\n'),
            });
            deliveryMode = 'smtp';
            sentCount += 1;
          } catch (mailErr) {
            errors.push({
              applicantId: appRecord.id,
              email: cleanEmail,
              message:
                mailErr instanceof Error ? mailErr.message : 'SMTP send failed',
            });
          }
        }

        newLogs.push({
          id: `notif-${crypto.randomUUID().slice(0, 8)}`,
          sentAt: nowStr,
          applicantId: appRecord.id,
          recipientName: appRecord.student.fullName || appRecord.registrationNumber,
          recipientEmail: cleanEmail,
          registrationNumber: appRecord.registrationNumber,
          reason: reasonSummary,
          subject,
          deliveryMode,
        });

        recordStudentActivity({
          applicantId: appRecord.id,
          type: 'email_nudge',
          timestamp: nowStr,
          detail: reasonSummary,
          deliveryMode,
        });

        updatedMap.set(appRecord.id, {
          ...appRecord,
          lastNudgeSentAt: nowStr,
        });
      }

      store.applicants = store.applicants.map(
        (a) => updatedMap.get(a.id) ?? a
      );
      store.notificationLogs = [
        ...newLogs,
        ...(store.notificationLogs ?? []),
      ].slice(0, 150);
      persistStore();

      res.json({
        smtpConfigured,
        sentCount: smtpConfigured ? sentCount : newLogs.length,
        loggedCount: newLogs.length,
        logs: store.notificationLogs,
        updatedApplicants: Array.from(updatedMap.values()).map(sanitizeApplicant),
        errors: errors.length > 0 ? errors : undefined,
      });
    }
  );

  const MASTER_CONFIG_KEYS = new Set<keyof SiteConfig>([
    'prodiOptions',
    'trackOptions',
    'paymentMethods',
    'paymentAccounts',
    'documentTemplates',
    'financeTemplates',
  ]);

  app.put(
    '/api/admin/config',
    requireAuth('admin'),
    (req: AuthenticatedRequest, res) => {
      const partial = req.body as Partial<SiteConfig> | undefined;
      if (!partial || typeof partial !== 'object') {
        res.status(400).json({ error: 'Konfigurasi tidak valid.' });
        return;
      }

      const actor = req.adminActor!;
      const changedMasterFields = (Object.keys(partial) as (keyof SiteConfig)[]).filter(
        (key) =>
          MASTER_CONFIG_KEYS.has(key) &&
          JSON.stringify(partial[key]) !== JSON.stringify(store.siteConfig[key])
      );
      const changedAnnouncementFields =
        'announcements' in partial &&
        JSON.stringify(partial.announcements) !==
          JSON.stringify(store.siteConfig.announcements);
      const changedSettingsFields = (Object.keys(partial) as (keyof SiteConfig)[]).filter(
        (key) =>
          !MASTER_CONFIG_KEYS.has(key) &&
          key !== 'announcements' &&
          JSON.stringify(partial[key]) !== JSON.stringify(store.siteConfig[key])
      );

      if (
        changedMasterFields.length > 0 &&
        !hasAdminPermission(actor.permissions, actor.isSuperAdmin, 'master')
      ) {
        res.status(403).json({
          error: 'Akun admin Anda tidak memiliki hak akses mengubah Konfigurasi Master.',
        });
        return;
      }
      if (
        changedAnnouncementFields &&
        !hasAdminPermission(
          actor.permissions,
          actor.isSuperAdmin,
          'announcements'
        )
      ) {
        res.status(403).json({
          error: 'Akun admin Anda tidak memiliki hak akses mengubah Pengumuman.',
        });
        return;
      }
      if (
        changedSettingsFields.length > 0 &&
        !hasAdminPermission(actor.permissions, actor.isSuperAdmin, 'settings')
      ) {
        res.status(403).json({
          error: 'Akun admin Anda tidak memiliki hak akses mengubah Pengaturan Sistem.',
        });
        return;
      }

      store.siteConfig = {
        ...store.siteConfig,
        ...partial,
      };
      persistStore();
      res.json({ siteConfig: store.siteConfig });
    }
  );

  app.post(
    '/api/admin/templates/sync',
    requireAdminPermission('master'),
    (req, res) => {
      const docTemplates =
        (req.body?.documentTemplates as DocumentTemplate[] | undefined) ??
        store.siteConfig.documentTemplates;
      const finTemplates =
        (req.body?.financeTemplates as FinanceTemplate[] | undefined) ??
        store.siteConfig.financeTemplates;

      store.applicants = store.applicants.map((appRecord) => {
        const regSuffix = appRecord.registrationNumber.slice(-5) || '00100';

        const syncedDocs: DocumentItem[] = docTemplates.map((tpl) => {
          const existing = appRecord.documents.find((d) => d.id === tpl.id);
          if (existing) {
            return {
              ...existing,
              name: tpl.name,
              desc: tpl.desc,
              required: tpl.required,
            };
          }
          return {
            id: tpl.id,
            name: tpl.name,
            desc: tpl.desc,
            required: tpl.required,
            status: 'unuploaded',
            fileName: '',
            fileSize: '',
            fileType: '',
          };
        });
        const customDocs = appRecord.documents.filter((d) =>
          d.id.startsWith('custom-doc-')
        );

        const syncedFinances: FinanceItem[] = finTemplates.map((tpl, idx) => {
          const existing = appRecord.finances.find((f) => f.id === tpl.id);
          if (existing) {
            return {
              ...existing,
              title: tpl.title,
              category: tpl.category,
              description: tpl.description,
              amount: tpl.amount,
              dueDate: tpl.dueDate,
              requiredForCard: tpl.requiredForCard,
            };
          }
          return {
            id: tpl.id,
            title: tpl.title,
            category: tpl.category,
            description: tpl.description,
            amount: tpl.amount,
            dueDate: tpl.dueDate,
            requiredForCard: tpl.requiredForCard,
            status: 'unpaid',
            virtualAccount: `88420${idx + 1}${regSuffix}`,
          };
        });
        const customFinances = appRecord.finances.filter((f) =>
          f.id.startsWith('custom-fin-')
        );

        return {
          ...appRecord,
          documents: [...syncedDocs, ...customDocs],
          finances: [...syncedFinances, ...customFinances],
        };
      });

      persistStore();
      res.json({ applicants: store.applicants.map(sanitizeApplicant) });
    }
  );

  // Admin Account Management Routes
  app.get(
    '/api/admin/accounts',
    requireAdminPermission('manage_admins'),
    (_req, res) => {
      const accounts: AdminAccountView[] = [];
      if (ENV_ADMIN_PASSWORD.length > 0) {
        accounts.push({
          id: 'env-admin',
          name: `Admin ${store.siteConfig.institutionShortName}`,
          email: ENV_ADMIN_EMAIL,
          permissions: [...ALL_ADMIN_PERMISSIONS],
          isPrimary: true,
          createdAt: 'Sistem (ENV)',
        });
      } else if (store.adminCredential) {
        accounts.push({
          id: 'primary-admin',
          name: store.adminCredential.name,
          email: store.adminCredential.email,
          permissions: [...ALL_ADMIN_PERMISSIONS],
          isPrimary: true,
          createdAt: 'Admin Utama',
        });
      }
      for (const acct of store.adminAccounts ?? []) {
        accounts.push(sanitizeAdminAccount(acct));
      }
      res.json({ accounts });
    }
  );

  app.post(
    '/api/admin/accounts',
    requireAdminPermission('manage_admins'),
    (req, res) => {
      const name = String(req.body?.name || '').trim();
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');
      const permissions = sanitizeAdminPermissions(req.body?.permissions);

      if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res
          .status(400)
          .json({ error: 'Nama lengkap dan alamat email Admin yang valid wajib diisi.' });
        return;
      }
      if (password.length < 8) {
        res
          .status(400)
          .json({ error: 'Kata sandi akun Admin minimal 8 karakter.' });
        return;
      }
      if (permissions.length === 0) {
        res
          .status(400)
          .json({ error: 'Pilih minimal satu hak akses untuk akun Admin baru.' });
        return;
      }
      if (
        isAdminEmail(email) ||
        store.applicants.some((a) => a.student.email.toLowerCase() === email)
      ) {
        res.status(409).json({
          error: 'Email tersebut sudah terdaftar di sistem PMB.',
        });
        return;
      }

      const created: StoredAdminAccount = {
        id: `adm-${crypto.randomUUID().slice(0, 8)}`,
        name,
        email,
        passwordHash: hashPassword(password),
        permissions,
        createdAt: formatTimestampNow(),
      };
      store.adminAccounts = [created, ...(store.adminAccounts ?? [])];
      persistStore();
      res.status(201).json({ account: sanitizeAdminAccount(created) });
    }
  );

  app.put(
    '/api/admin/accounts/:id',
    requireAdminPermission('manage_admins'),
    (req: AuthenticatedRequest, res) => {
      const targetId = req.params.id;
      if (targetId === 'env-admin' || targetId === 'primary-admin') {
        res.status(400).json({
          error: 'Akun Super Admin utama tidak dapat diubah melalui daftar admin tambahan.',
        });
        return;
      }

      const list = store.adminAccounts ?? [];
      const idx = list.findIndex((a) => a.id === targetId);
      if (idx === -1) {
        res.status(404).json({ error: 'Akun admin tidak ditemukan.' });
        return;
      }

      const name = String(req.body?.name || '').trim();
      const email = String(req.body?.email || '').trim().toLowerCase();
      const newPassword =
        typeof req.body?.password === 'string' ? req.body.password : '';
      const permissions = sanitizeAdminPermissions(req.body?.permissions);

      if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res
          .status(400)
          .json({ error: 'Nama dan alamat email Admin yang valid wajib diisi.' });
        return;
      }
      if (newPassword && newPassword.length < 8) {
        res
          .status(400)
          .json({ error: 'Kata sandi baru Admin minimal 8 karakter.' });
        return;
      }
      if (permissions.length === 0) {
        res
          .status(400)
          .json({ error: 'Pilih minimal satu hak akses untuk akun Admin.' });
        return;
      }
      if (
        req.adminActor?.id === targetId &&
        !permissions.includes('manage_admins')
      ) {
        res.status(400).json({
          error: 'Anda tidak dapat mencabut izin Kelola Akun Admin dari akun Anda sendiri.',
        });
        return;
      }

      const primaryConflict =
        (ENV_ADMIN_PASSWORD && email === ENV_ADMIN_EMAIL) ||
        (store.adminCredential &&
          email === store.adminCredential.email.toLowerCase());
      const otherAdminConflict = list.some(
        (a, i) => i !== idx && a.email.toLowerCase() === email
      );
      const studentConflict = store.applicants.some(
        (a) => a.student.email.toLowerCase() === email
      );
      if (primaryConflict || otherAdminConflict || studentConflict) {
        res.status(409).json({
          error: 'Email tersebut sudah digunakan oleh akun lain.',
        });
        return;
      }

      const existing = list[idx];
      const updated: StoredAdminAccount = {
        ...existing,
        name,
        email,
        permissions,
        passwordHash: newPassword
          ? hashPassword(newPassword)
          : existing.passwordHash,
        updatedAt: formatTimestampNow(),
      };
      list[idx] = updated;
      store.adminAccounts = list;
      persistStore();
      res.json({ account: sanitizeAdminAccount(updated) });
    }
  );

  app.delete(
    '/api/admin/accounts/:id',
    requireAdminPermission('manage_admins'),
    (req: AuthenticatedRequest, res) => {
      const targetId = req.params.id;
      if (targetId === 'env-admin' || targetId === 'primary-admin') {
        res
          .status(400)
          .json({ error: 'Akun Super Admin utama tidak dapat dihapus.' });
        return;
      }
      if (req.adminActor?.id === targetId) {
        res.status(400).json({
          error: 'Anda tidak dapat menghapus akun Admin yang sedang digunakan.',
        });
        return;
      }

      const list = store.adminAccounts ?? [];
      const idx = list.findIndex((a) => a.id === targetId);
      if (idx === -1) {
        res.status(404).json({ error: 'Akun admin tidak ditemukan.' });
        return;
      }

      list.splice(idx, 1);
      store.adminAccounts = list;
      persistStore();
      res.json({ deletedId: targetId });
    }
  );

  // Verified Full Student-Data Deletion (Reset)
  app.post(
    '/api/admin/reset-demo',
    requireAdminPermission('reset_data'),
    (req: AuthenticatedRequest, res) => {
      const confirmText = String(req.body?.confirmText || '')
        .trim()
        .toUpperCase();
      const password = String(req.body?.password || '');

      if (confirmText !== 'HAPUS DATA') {
        res.status(400).json({
          error: 'Verifikasi gagal: ketik "HAPUS DATA" dengan benar.',
        });
        return;
      }

      const actor = req.adminActor!;
      if (!verifyAdminActorPassword(actor, password)) {
        res.status(401).json({
          error: 'Verifikasi kata sandi Admin salah. Data siswa tidak dihapus.',
        });
        return;
      }

      for (const [fileId, meta] of Object.entries(store.files)) {
        const isPublicSystemAsset =
          meta.assetKind === 'logo' ||
          meta.assetKind === 'announcement_pdf' ||
          meta.assetKind === 'login_bg';
        if (!isPublicSystemAsset) {
          removeStoredFile(fileId);
        }
      }

      store.applicants = [];
      store.lastRegSeq = 0;
      store.notificationLogs = [];
      store.studentActivityLogs = [];
      persistStore();

      res.json({
        siteConfig: store.siteConfig,
        applicants: [],
      });
    }
  );

  // Error handler for raw payload size / syntax issues
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    const status =
      (err as { status?: number }).status === 413 ? 413 : 400;
    res.status(status).json({
      error:
        status === 413
          ? 'Ukuran berkas melebihi batas maksimal 5 MB.'
          : err.message || 'Permintaan tidak valid.',
    });
  });

  // -------------------------------------------------------------------------
  // Security Disclosure File (/.well-known/security.txt)
  // -------------------------------------------------------------------------
  app.get('/.well-known/security.txt', (_req, res) => {
    const securityTxtPath = path.resolve(
      __dirname,
      IS_PROD ? 'dist/.well-known/security.txt' : 'public/.well-known/security.txt'
    );
    const customContact = (process.env.SECURITY_CONTACT || '').trim();
    if (customContact) {
      const normalizedContact =
        customContact.startsWith('mailto:') || customContact.startsWith('https://')
          ? customContact
          : `mailto:${customContact}`;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.send(
        `Contact: ${normalizedContact}\nExpires: 2027-12-05T00:00:00.000Z\nPreferred-Languages: id, en\n`
      );
      return;
    }
    if (fs.existsSync(securityTxtPath)) {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.sendFile(securityTxtPath);
      return;
    }
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(
      `Contact: mailto:${ENV_ADMIN_EMAIL}\nExpires: 2027-12-05T00:00:00.000Z\nPreferred-Languages: id, en\n`
    );
  });

  // -------------------------------------------------------------------------
  // Vite Middleware (Dev) or Static Assets + SPA Fallback (Prod)
  // -------------------------------------------------------------------------
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    // Serve a zero-WebSocket /@vite/client shim when HMR is disabled so Vite CSS
    // and React dev transforms work without throwing unhandled WebSocket rejections
    // behind reverse proxies.
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.send(`
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if (typeof document !== 'undefined') {
  document.querySelectorAll('style[data-vite-dev-id]').forEach((el) => {
    sheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
}
let lastInsertedStyle;
export function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement('afterend', style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll(\`link[rel="stylesheet"][data-vite-dev-id="\${CSS.escape(id)}"]\`).forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== '.' && url[0] !== '/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return \`\${pathname}?\${queryToInject}\${search ? '&' + search.slice(1) : ''}\${hash || ''}\`;
}
export class ErrorOverlay {}
`);
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PMB Server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start PMB server:', err);
  process.exit(1);
});
