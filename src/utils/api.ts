import { useEffect, useState } from 'react';
import type {
  AdminAccountView,
  AdminPermission,
  AdminSmtpSettingsView,
  AdminSmtpUpdatePayload,
  AnnouncementItem,
  ApplicantRecord,
  AuthBootstrapPayload,
  DocumentTemplate,
  FileSelectionStatus,
  FinanceTemplate,
  GraduationStatus,
  NotificationLogItem,
  OfflineCbtStatus,
  SiteConfig,
  StudentActivityLogItem,
  StudentData,
} from '../types/pmb';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function requestJson<T>(
  url: string,
  options: {
    method?: string;
    token?: string;
    body?: unknown;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(url, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new ApiError(
      data.error || `Permintaan gagal (${res.status})`,
      res.status
    );
  }
  return data;
}

async function uploadRawFile<T>(
  url: string,
  token: string,
  file: File,
  extraHeaders: Record<string, string> = {}
): Promise<T> {
  const contentType = file.type || 'application/octet-stream';
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': contentType,
      'X-File-Name': encodeURIComponent(file.name),
      ...extraHeaders,
    },
    body: file,
  });

  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new ApiError(
      data.error || `Gagal mengunggah berkas (${res.status})`,
      res.status
    );
  }
  return data;
}

export async function fetchProtectedFileBlobUrl(
  token: string,
  fileId: string
): Promise<string> {
  const res = await fetch(`/api/files/${encodeURIComponent(fileId)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new ApiError('Gagal memuat berkas dari server.', res.status);
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export function getPublicFileUrl(fileId: string): string {
  return `/api/public/files/${encodeURIComponent(fileId)}`;
}

export async function fetchPublicFileDataUrl(
  fileId: string | undefined
): Promise<string | undefined> {
  if (!fileId) return undefined;
  try {
    const res = await fetch(getPublicFileUrl(fileId));
    if (!res.ok) return undefined;
    const blob = await res.blob();
    return await new Promise<string | undefined>((resolve) => {
      const reader = new FileReader();
      reader.onload = () =>
        resolve(typeof reader.result === 'string' ? reader.result : undefined);
      reader.onerror = () => resolve(undefined);
      reader.readAsDataURL(blob);
    });
  } catch {
    return undefined;
  }
}

export async function fetchProtectedFileDataUrl(
  token: string,
  fileId: string
): Promise<string | undefined> {
  try {
    const res = await fetch(`/api/files/${encodeURIComponent(fileId)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return undefined;
    const blob = await res.blob();
    return await new Promise<string | undefined>((resolve) => {
      const reader = new FileReader();
      reader.onload = () =>
        resolve(typeof reader.result === 'string' ? reader.result : undefined);
      reader.onerror = () => resolve(undefined);
      reader.readAsDataURL(blob);
    });
  } catch {
    return undefined;
  }
}

export function useProtectedFileUrl(
  token: string | undefined,
  fileId: string | undefined,
  fallbackUrl?: string
): { url: string | undefined; loading: boolean } {
  const [objectUrl, setObjectUrl] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!token || !fileId) {
      setObjectUrl(undefined);
      setLoading(false);
      return;
    }

    let cancelled = false;
    let createdUrl: string | undefined;
    setLoading(true);

    fetchProtectedFileBlobUrl(token, fileId)
      .then((url) => {
        if (cancelled) {
          URL.revokeObjectURL(url);
          return;
        }
        createdUrl = url;
        setObjectUrl(url);
      })
      .catch(() => {
        if (!cancelled) setObjectUrl(undefined);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [token, fileId]);

  return {
    url: objectUrl ?? fallbackUrl,
    loading,
  };
}

export const pmbApi = {
  getBootstrap: () => requestJson<AuthBootstrapPayload>('/api/auth/bootstrap'),

  claimAdmin: (payload: { name: string; email: string; password: string }) =>
    requestJson<{
      token: string;
      role: 'admin';
      adminId: string;
      adminName: string;
      adminEmail: string;
      isSuperAdmin: boolean;
      permissions: AdminPermission[];
      siteConfig: SiteConfig;
      applicants: ApplicantRecord[];
      notificationLogs?: NotificationLogItem[];
    }>('/api/auth/admin/claim', { method: 'POST', body: payload }),

  login: (identifier: string, password: string) =>
    requestJson<
      | {
          token: string;
          role: 'admin';
          adminId: string;
          adminName: string;
          adminEmail: string;
          isSuperAdmin: boolean;
          permissions: AdminPermission[];
          siteConfig: SiteConfig;
          applicants: ApplicantRecord[];
          notificationLogs?: NotificationLogItem[];
        }
      | {
          token: string;
          role: 'student';
          applicant: ApplicantRecord;
          siteConfig: SiteConfig;
          notificationLogs?: NotificationLogItem[];
          activityLogs?: StudentActivityLogItem[];
        }
    >('/api/auth/login', { method: 'POST', body: { identifier, password } }),

  registerStudent: (payload: {
    fullName: string;
    email: string;
    password: string;
  }) =>
    requestJson<{
      token: string;
      role: 'student';
      applicant: ApplicantRecord;
      siteConfig: SiteConfig;
      notificationLogs?: NotificationLogItem[];
      activityLogs?: StudentActivityLogItem[];
    }>('/api/auth/register', { method: 'POST', body: payload }),

  getStudentNotifications: (token: string) =>
    requestJson<{
      applicant: ApplicantRecord;
      notificationLogs: NotificationLogItem[];
      activityLogs: StudentActivityLogItem[];
    }>('/api/student/notifications', { token }),

  updateStudentProfile: (token: string, student: StudentData) =>
    requestJson<{
      applicant: ApplicantRecord;
      notificationLogs?: NotificationLogItem[];
      activityLogs?: StudentActivityLogItem[];
    }>('/api/student/profile', {
      method: 'PUT',
      token,
      body: student,
    }),

  uploadStudentPhoto: (token: string, file: File) =>
    uploadRawFile<{
      applicant: ApplicantRecord;
      notificationLogs?: NotificationLogItem[];
      activityLogs?: StudentActivityLogItem[];
    }>('/api/student/photo', token, file),

  uploadStudentDocument: (token: string, docId: string, file: File) =>
    uploadRawFile<{
      applicant: ApplicantRecord;
      notificationLogs?: NotificationLogItem[];
      activityLogs?: StudentActivityLogItem[];
    }>(
      `/api/student/documents/${encodeURIComponent(docId)}/upload`,
      token,
      file
    ),

  removeStudentDocument: (token: string, docId: string) =>
    requestJson<{
      applicant: ApplicantRecord;
      notificationLogs?: NotificationLogItem[];
      activityLogs?: StudentActivityLogItem[];
    }>(`/api/student/documents/${encodeURIComponent(docId)}`, {
      method: 'DELETE',
      token,
    }),

  updateStudentFinanceDetails: (
    token: string,
    billId: string,
    payload: {
      paymentMethod: string;
      senderAccount: string;
      senderName: string;
    }
  ) =>
    requestJson<{ applicant: ApplicantRecord }>(
      `/api/student/finances/${encodeURIComponent(billId)}/details`,
      { method: 'PATCH', token, body: payload }
    ),

  uploadStudentFinanceProof: (
    token: string,
    billId: string,
    file: File,
    meta: {
      paymentMethod: string;
      senderAccount?: string;
      senderName?: string;
    }
  ) =>
    uploadRawFile<{
      applicant: ApplicantRecord;
      notificationLogs?: NotificationLogItem[];
      activityLogs?: StudentActivityLogItem[];
    }>(
      `/api/student/finances/${encodeURIComponent(billId)}/proof`,
      token,
      file,
      {
        'X-Payment-Method': encodeURIComponent(meta.paymentMethod),
        'X-Sender-Account': encodeURIComponent(meta.senderAccount || ''),
        'X-Sender-Name': encodeURIComponent(meta.senderName || ''),
      }
    ),

  // Admin endpoints
  adminCreateApplicant: (
    token: string,
    payload: {
      registrationNumber?: string;
      password: string;
      fullName: string;
      email: string;
      phone: string;
      schoolName: string;
      prodi: string;
      track: string;
    }
  ) =>
    requestJson<{ applicant: ApplicantRecord }>('/api/admin/applicants', {
      method: 'POST',
      token,
      body: payload,
    }),

  adminUpdateApplicant: (
    token: string,
    applicant: ApplicantRecord,
    newPassword?: string
  ) =>
    requestJson<{ applicant: ApplicantRecord }>(
      `/api/admin/applicants/${encodeURIComponent(applicant.id)}`,
      {
        method: 'PUT',
        token,
        body: { applicant, newPassword: newPassword || undefined },
      }
    ),

  adminDeleteApplicant: (token: string, applicantId: string) =>
    requestJson<{ deletedId: string }>(
      `/api/admin/applicants/${encodeURIComponent(applicantId)}`,
      { method: 'DELETE', token }
    ),

  adminVerifyDoc: (token: string, applicantId: string, docId: string) =>
    requestJson<{ applicant: ApplicantRecord }>(
      `/api/admin/applicants/${encodeURIComponent(applicantId)}/documents/${encodeURIComponent(docId)}/verify`,
      { method: 'POST', token }
    ),

  adminVerifyAllDocs: (token: string, applicantId: string) =>
    requestJson<{ applicant: ApplicantRecord }>(
      `/api/admin/applicants/${encodeURIComponent(applicantId)}/documents/verify-all`,
      { method: 'POST', token }
    ),

  adminVerifyBatchDocs: (
    token: string,
    items: { applicantId: string; docId: string }[]
  ) =>
    requestJson<{ applicants: ApplicantRecord[] }>(
      '/api/admin/documents/verify-batch',
      { method: 'POST', token, body: { items } }
    ),

  adminRejectDoc: (token: string, applicantId: string, docId: string) =>
    requestJson<{ applicant: ApplicantRecord }>(
      `/api/admin/applicants/${encodeURIComponent(applicantId)}/documents/${encodeURIComponent(docId)}/reject`,
      { method: 'POST', token }
    ),

  adminVerifyBill: (token: string, applicantId: string, billId: string) =>
    requestJson<{ applicant: ApplicantRecord }>(
      `/api/admin/applicants/${encodeURIComponent(applicantId)}/finances/${encodeURIComponent(billId)}/verify`,
      { method: 'POST', token }
    ),

  adminRejectBill: (token: string, applicantId: string, billId: string) =>
    requestJson<{ applicant: ApplicantRecord }>(
      `/api/admin/applicants/${encodeURIComponent(applicantId)}/finances/${encodeURIComponent(billId)}/reject`,
      { method: 'POST', token }
    ),

  adminSetFileSelection: (
    token: string,
    applicantId: string,
    payload: {
      status: FileSelectionStatus;
      fileSelectionNote?: string;
    }
  ) =>
    requestJson<{ applicant: ApplicantRecord }>(
      `/api/admin/applicants/${encodeURIComponent(applicantId)}/file-selection`,
      { method: 'POST', token, body: payload }
    ),

  adminSetOfflineCbt: (
    token: string,
    applicantId: string,
    payload: {
      status: OfflineCbtStatus;
      offlineCbtNote?: string;
    }
  ) =>
    requestJson<{ applicant: ApplicantRecord }>(
      `/api/admin/applicants/${encodeURIComponent(applicantId)}/cbt-offline`,
      { method: 'POST', token, body: payload }
    ),

  adminSetGraduation: (
    token: string,
    applicantId: string,
    payload: {
      status: GraduationStatus;
      adminNote?: string;
    }
  ) =>
    requestJson<{ applicant: ApplicantRecord }>(
      `/api/admin/applicants/${encodeURIComponent(applicantId)}/graduation`,
      { method: 'POST', token, body: payload }
    ),

  adminUpdateAnnouncements: (
    token: string,
    announcements: AnnouncementItem[]
  ) =>
    requestJson<{ siteConfig: SiteConfig }>('/api/admin/announcements', {
      method: 'PUT',
      token,
      body: { announcements },
    }),

  uploadAnnouncementPdf: (token: string, file: File) =>
    uploadRawFile<{
      fileId: string;
      fileName: string;
      fileSize: string;
    }>('/api/admin/announcements/pdf', token, file),

  uploadAdminLogo: (token: string, file: File) =>
    uploadRawFile<{ siteConfig: SiteConfig; fileId: string }>(
      '/api/admin/logo',
      token,
      file
    ),

  deleteAdminLogo: (token: string) =>
    requestJson<{ siteConfig: SiteConfig }>('/api/admin/logo', {
      method: 'DELETE',
      token,
    }),

  uploadAdminLoginBackground: (token: string, file: File) =>
    uploadRawFile<{ siteConfig: SiteConfig; fileId: string }>(
      '/api/admin/login-background',
      token,
      file
    ),

  deleteAdminLoginBackground: (token: string) =>
    requestJson<{ siteConfig: SiteConfig }>('/api/admin/login-background', {
      method: 'DELETE',
      token,
    }),

  adminGetNotificationLogs: (token: string) =>
    requestJson<{ smtpConfigured: boolean; logs: NotificationLogItem[] }>(
      '/api/admin/notifications/logs',
      { token }
    ),

  adminSendNudgeEmails: (
    token: string,
    payload: {
      applicantIds?: string[];
      filter?: 'all' | 'pending_docs' | 'unpaid_bills';
      customNote?: string;
    }
  ) =>
    requestJson<{
      smtpConfigured: boolean;
      sentCount: number;
      loggedCount: number;
      logs: NotificationLogItem[];
      updatedApplicants: ApplicantRecord[];
      errors?: { applicantId: string; email: string; message: string }[];
    }>('/api/admin/notifications/nudge', {
      method: 'POST',
      token,
      body: payload,
    }),

  adminGetSmtp: (token: string) =>
    requestJson<{ smtp: AdminSmtpSettingsView }>('/api/admin/smtp', { token }),

  adminUpdateSmtp: (token: string, payload: AdminSmtpUpdatePayload) =>
    requestJson<{ smtp: AdminSmtpSettingsView }>('/api/admin/smtp', {
      method: 'PUT',
      token,
      body: payload,
    }),

  adminResetSmtp: (token: string) =>
    requestJson<{ smtp: AdminSmtpSettingsView }>('/api/admin/smtp', {
      method: 'DELETE',
      token,
    }),

  adminTestSmtp: (token: string, payload?: Partial<AdminSmtpUpdatePayload>) =>
    requestJson<{ ok: boolean; message: string }>('/api/admin/smtp/test', {
      method: 'POST',
      token,
      body: payload ?? {},
    }),

  adminUpdateConfig: (token: string, partial: Partial<SiteConfig>) =>
    requestJson<{ siteConfig: SiteConfig }>('/api/admin/config', {
      method: 'PUT',
      token,
      body: partial,
    }),

  adminSyncTemplates: (
    token: string,
    documentTemplates: DocumentTemplate[],
    financeTemplates: FinanceTemplate[]
  ) =>
    requestJson<{ applicants: ApplicantRecord[] }>(
      '/api/admin/templates/sync',
      {
        method: 'POST',
        token,
        body: { documentTemplates, financeTemplates },
      }
    ),

  adminGetAccounts: (token: string) =>
    requestJson<{ accounts: AdminAccountView[] }>('/api/admin/accounts', {
      token,
    }),

  adminCreateAccount: (
    token: string,
    payload: {
      name: string;
      email: string;
      password: string;
      permissions: AdminPermission[];
    }
  ) =>
    requestJson<{ account: AdminAccountView }>('/api/admin/accounts', {
      method: 'POST',
      token,
      body: payload,
    }),

  adminUpdateAccount: (
    token: string,
    accountId: string,
    payload: {
      name: string;
      email: string;
      password?: string;
      permissions: AdminPermission[];
    }
  ) =>
    requestJson<{ account: AdminAccountView }>(
      `/api/admin/accounts/${encodeURIComponent(accountId)}`,
      {
        method: 'PUT',
        token,
        body: payload,
      }
    ),

  adminDeleteAccount: (token: string, accountId: string) =>
    requestJson<{ deletedId: string }>(
      `/api/admin/accounts/${encodeURIComponent(accountId)}`,
      { method: 'DELETE', token }
    ),

  adminResetDemo: (
    token: string,
    payload: { password: string; confirmText: string }
  ) =>
    requestJson<{ siteConfig: SiteConfig; applicants: ApplicantRecord[] }>(
      '/api/admin/reset-demo',
      { method: 'POST', token, body: payload }
    ),
};
