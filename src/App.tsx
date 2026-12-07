/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { DEFAULT_SITE_CONFIG } from './constants/defaultPmbState';
import {
  computeMetrics,
  getApplicantPhotoFileId,
  getFileSelectionLabel,
  getGraduationLabel,
  getOfflineCbtLabel,
  hasAdminPermission,
} from './utils/metrics';
import {
  fetchProtectedFileDataUrl,
  fetchPublicFileDataUrl,
  pmbApi,
} from './utils/api';
import {
  ParsedRoute,
  VerificationFocus,
  parsePathname,
  routeToPath,
} from './utils/routing';
import {
  AdminPermission,
  AdminTabId,
  AnnouncementItem,
  ApplicantRecord,
  AuthSession,
  DocumentItem,
  DocumentTemplate,
  FileSelectionStatus,
  FinanceItem,
  FinanceTemplate,
  GraduationStatus,
  NotificationLogItem,
  OfflineCbtStatus,
  SiteConfig,
  StudentActivityLogItem,
  StudentData,
  TabId,
} from './types/pmb';
import { useLanguage } from './i18n/LanguageContext';
import {
  translateDocumentField,
  translateFinanceField,
} from './i18n/domainLabels';
import { LoginPortal } from './components/LoginPortal';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { DashboardView } from './components/DashboardView';
import { ProgresView } from './components/ProgresView';
import { DokumenView } from './components/DokumenView';
import { KeuanganView } from './components/KeuanganView';
import { DataDiriView } from './components/DataDiriView';
import { CetakKartuView } from './components/CetakKartuView';
import { PengumumanView } from './components/PengumumanView';
import {
  AnnouncementDetailModal,
  ConfirmResetModal,
  DocumentPreviewModal,
  PreviewPayload,
  UnsavedChangesModal,
} from './components/Modals';
import { useSmoothScroll } from './components/motion/SmoothScrollProvider';
import type { AddApplicantPayload } from './components/admin/AdminAddApplicantModal';

const AdminHomeView = lazy(() =>
  import('./components/AdminHomeView').then((m) => ({
    default: m.AdminHomeView,
  }))
);
const AdminDashboardView = lazy(() =>
  import('./components/AdminDashboardView').then((m) => ({
    default: m.AdminDashboardView,
  }))
);
const AdminVerificationTab = lazy(() =>
  import('./components/admin/AdminVerificationTab').then((m) => ({
    default: m.AdminVerificationTab,
  }))
);
const AdminAnnouncementsTab = lazy(() =>
  import('./components/admin/AdminAnnouncementsTab').then((m) => ({
    default: m.AdminAnnouncementsTab,
  }))
);
const AdminMasterConfigTab = lazy(() =>
  import('./components/admin/AdminMasterConfigTab').then((m) => ({
    default: m.AdminMasterConfigTab,
  }))
);
const AdminSettingsTab = lazy(() =>
  import('./components/admin/AdminSettingsTab').then((m) => ({
    default: m.AdminSettingsTab,
  }))
);
const AdminAccountsTab = lazy(() =>
  import('./components/admin/AdminAccountsTab').then((m) => ({
    default: m.AdminAccountsTab,
  }))
);
const AdminEmailNudgeModal = lazy(() =>
  import('./components/admin/AdminEmailNudgeModal').then((m) => ({
    default: m.AdminEmailNudgeModal,
  }))
);

function canAccessAdminTab(
  tab: AdminTabId,
  session: AuthSession | null
): boolean {
  if (!session || session.role !== 'admin') return false;
  if (tab === 'home') return true;
  const requiredByTab: Record<Exclude<AdminTabId, 'home'>, AdminPermission> = {
    applicants: 'applicants',
    verification: 'verification',
    announcements: 'announcements',
    master: 'master',
    admins: 'manage_admins',
    settings: 'settings',
  };
  return hasAdminPermission(
    session.permissions,
    session.isSuperAdmin,
    requiredByTab[tab]
  );
}

type ToastKind = 'success' | 'error';

type PendingNavigation =
  | { type: 'student_tab'; tab: TabId }
  | { type: 'logout' };

function LazyFallback() {
  const { t } = useLanguage();
  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 flex items-center justify-center gap-2.5 text-xs text-slate-500 dark:text-slate-400">
      <Loader2 className="w-4 h-4 animate-spin text-teal-600" aria-hidden="true" />
      <span>{t.common.loadingModule}</span>
    </div>
  );
}

export default function App() {
  const { lang, t } = useLanguage();
  const { scrollToTop, refreshScroll } = useSmoothScroll();
  const [bootstrapping, setBootstrapping] = useState(true);
  const [adminClaimRequired, setAdminClaimRequired] = useState(false);
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);
  const [authSession, setAuthSession] = useState<AuthSession | null>(null);
  const [applicants, setApplicants] = useState<ApplicantRecord[]>([]);

  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [activeAdminTab, setActiveAdminTab] = useState<AdminTabId>('home');
  const [adminVerificationFocus, setAdminVerificationFocus] =
    useState<VerificationFocus>('all');
  const [focusedApplicantId, setFocusedApplicantId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [previewPayload, setPreviewPayload] = useState<PreviewPayload | null>(null);
  const [selectedAnnouncement, setSelectedAnnouncement] =
    useState<AnnouncementItem | null>(null);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [nudgeModalOpen, setNudgeModalOpen] = useState(false);
  const [notificationLogs, setNotificationLogs] = useState<NotificationLogItem[]>([]);
  const [studentActivityLogs, setStudentActivityLogs] = useState<StudentActivityLogItem[]>([]);
  const [isDataDiriDirty, setIsDataDiriDirty] = useState(false);
  const [pendingNav, setPendingNav] = useState<PendingNavigation | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    kind: ToastKind;
  } | null>(null);

  const showToast = useCallback((message: string, kind: ToastKind = 'success') => {
    setToast({ message, kind });
  }, []);

  const syncUrl = useCallback((route: ParsedRoute, replace = false) => {
    const targetPath = routeToPath(route);
    if (window.location.pathname !== targetPath) {
      if (replace) {
        window.history.replaceState(null, '', targetPath);
      } else {
        window.history.pushState(null, '', targetPath);
      }
    }
  }, []);

  // Bootstrap site configuration & admin setup requirement from server
  useEffect(() => {
    let active = true;
    pmbApi
      .getBootstrap()
      .then((res) => {
        if (!active) return;
        setSiteConfig(res.siteConfig);
        setAdminClaimRequired(res.adminClaimRequired);
      })
      .catch(() => {
        if (!active) return;
        showToast(t.toasts.bootstrapFail, 'error');
      })
      .finally(() => {
        if (active) setBootstrapping(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showToast]);

  // Toast auto-dismiss
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Warn browser tab close if student has unsaved Data Diri edits
  useEffect(() => {
    if (!isDataDiriDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDataDiriDirty]);

  // Sync URL & dynamic document.title with active auth role & view
  useEffect(() => {
    if (bootstrapping) return;

    if (!authSession) {
      document.title = `${t.routing.loginTitle} — ${siteConfig.institutionShortName}`;
      syncUrl({ kind: 'login' }, true);
      return;
    }

    if (authSession.role === 'admin') {
      document.title = `${t.routing.adminTitles[activeAdminTab]} — ${siteConfig.institutionShortName}`;
      syncUrl(
        {
          kind: 'admin',
          tab: activeAdminTab,
          verificationFocus: adminVerificationFocus,
        },
        false
      );
      return;
    }

    document.title = `${t.routing.studentTitles[activeTab]} — ${siteConfig.institutionShortName}`;
    syncUrl({ kind: 'student', tab: activeTab }, false);
  }, [
    bootstrapping,
    authSession,
    activeTab,
    activeAdminTab,
    adminVerificationFocus,
    siteConfig.institutionShortName,
    syncUrl,
    t,
  ]);

  // Smooth scroll to top & refresh ScrollTrigger triggers when switching views
  useEffect(() => {
    if (bootstrapping) return;
    scrollToTop(true);
    const rafId = window.requestAnimationFrame(() => {
      refreshScroll();
    });
    const timerId = window.setTimeout(() => {
      refreshScroll();
    }, 180);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
    };
  }, [bootstrapping, authSession?.role, activeTab, activeAdminTab, scrollToTop, refreshScroll]);

  // Handle browser Back / Forward navigation
  useEffect(() => {
    const handlePopState = () => {
      if (!authSession) {
        syncUrl({ kind: 'login' }, true);
        return;
      }

      const parsed = parsePathname(window.location.pathname);
      if (authSession.role === 'admin') {
        if (parsed.kind === 'admin') {
          if (canAccessAdminTab(parsed.tab, authSession)) {
            setActiveAdminTab(parsed.tab);
            setAdminVerificationFocus(parsed.verificationFocus);
          } else {
            setActiveAdminTab('home');
            setAdminVerificationFocus('all');
            syncUrl(
              { kind: 'admin', tab: 'home', verificationFocus: 'all' },
              true
            );
          }
        } else {
          syncUrl(
            {
              kind: 'admin',
              tab: activeAdminTab,
              verificationFocus: adminVerificationFocus,
            },
            true
          );
        }
        return;
      }

      if (parsed.kind === 'student') {
        if (
          activeTab === 'datadiri' &&
          parsed.tab !== 'datadiri' &&
          isDataDiriDirty
        ) {
          setPendingNav({ type: 'student_tab', tab: parsed.tab });
          syncUrl({ kind: 'student', tab: 'datadiri' }, true);
          return;
        }
        setActiveTab(parsed.tab);
      } else {
        syncUrl({ kind: 'student', tab: activeTab }, true);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [
    authSession,
    activeTab,
    activeAdminTab,
    adminVerificationFocus,
    isDataDiriDirty,
    syncUrl,
  ]);

  const loggedInStudent = useMemo(() => {
    if (authSession?.role !== 'student') return null;
    return applicants.find((a) => a.id === authSession.applicantId) ?? null;
  }, [authSession, applicants]);

  // Refresh student activity & notification history whenever opening the student dashboard
  useEffect(() => {
    if (authSession?.role !== 'student' || activeTab !== 'dashboard') return;
    let active = true;
    pmbApi
      .getStudentNotifications(authSession.token)
      .then((res) => {
        if (!active) return;
        setApplicants((prev) => {
          const exists = prev.some((a) => a.id === res.applicant.id);
          if (!exists) return [res.applicant];
          return prev.map((a) => (a.id === res.applicant.id ? res.applicant : a));
        });
        setNotificationLogs(res.notificationLogs ?? []);
        setStudentActivityLogs(res.activityLogs ?? []);
      })
      .catch(() => {
        // Non-blocking refresh; keep existing session data
      });
    return () => {
      active = false;
    };
  }, [authSession, activeTab]);

  const studentMetrics = useMemo(
    () => (loggedInStudent ? computeMetrics(loggedInStudent) : undefined),
    [loggedInStudent]
  );

  const pendingDocsCount = useMemo(
    () =>
      applicants.reduce(
        (sum, app) =>
          sum + app.documents.filter((d) => d.status === 'pending').length,
        0
      ),
    [applicants]
  );

  const pendingBillsCount = useMemo(
    () =>
      applicants.reduce(
        (sum, app) =>
          sum + app.finances.filter((f) => f.status === 'pending').length,
        0
      ),
    [applicants]
  );

  // Guard against accessing an admin tab without permission
  useEffect(() => {
    if (
      authSession?.role === 'admin' &&
      !canAccessAdminTab(activeAdminTab, authSession)
    ) {
      setActiveAdminTab('home');
      setAdminVerificationFocus('all');
    }
  }, [authSession, activeAdminTab]);

  const pendingVerificationCount = pendingDocsCount + pendingBillsCount;

  const replaceApplicantInState = (updated: ApplicantRecord) => {
    setApplicants((prev) => {
      const exists = prev.some((a) => a.id === updated.id);
      if (!exists) return [updated, ...prev];
      return prev.map((a) => (a.id === updated.id ? updated : a));
    });
  };

  // Safe Student Navigation respecting unsaved Data Diri edits
  const navigateStudentTab = (nextTab: TabId) => {
    if (activeTab === 'datadiri' && nextTab !== 'datadiri' && isDataDiriDirty) {
      setPendingNav({ type: 'student_tab', tab: nextTab });
      return;
    }
    setActiveTab(nextTab);
    setMobileMenuOpen(false);
  };

  const performLogout = () => {
    setAuthSession(null);
    setApplicants([]);
    setNotificationLogs([]);
    setStudentActivityLogs([]);
    setNudgeModalOpen(false);
    setPreviewPayload(null);
    setSelectedAnnouncement(null);
    setMobileMenuOpen(false);
    setIsDataDiriDirty(false);
    setActiveTab('dashboard');
    setActiveAdminTab('home');
    setAdminVerificationFocus('all');
    setFocusedApplicantId(null);
    pmbApi
      .getBootstrap()
      .then((res) => {
        setSiteConfig(res.siteConfig);
        setAdminClaimRequired(res.adminClaimRequired);
      })
      .catch(() => {
        // Ignore refresh error on logout
      });
    showToast(t.toasts.loggedOut);
  };

  const handleRequestLogout = () => {
    if (
      authSession?.role === 'student' &&
      activeTab === 'datadiri' &&
      isDataDiriDirty
    ) {
      setPendingNav({ type: 'logout' });
      return;
    }
    performLogout();
  };

  // Auth Handlers
  const handleLogin = async (identifier: string, password: string) => {
    const res = await pmbApi.login(identifier, password);
    setSiteConfig(res.siteConfig);
    setMobileMenuOpen(false);
    setIsDataDiriDirty(false);

    if (res.role === 'admin') {
      setAuthSession({
        role: 'admin',
        adminId: res.adminId,
        adminName: res.adminName,
        adminEmail: res.adminEmail,
        isSuperAdmin: res.isSuperAdmin,
        permissions: res.permissions,
        token: res.token,
      });
      setApplicants(res.applicants);
      setNotificationLogs(res.notificationLogs ?? []);
      setActiveAdminTab('home');
      setAdminVerificationFocus('all');
      showToast(t.toasts.loginAdmin(res.adminName));
      return;
    }

    setAuthSession({
      role: 'student',
      applicantId: res.applicant.id,
      token: res.token,
    });
    setApplicants([res.applicant]);
    setNotificationLogs(res.notificationLogs ?? []);
    setStudentActivityLogs(res.activityLogs ?? []);
    setActiveTab('dashboard');
    showToast(t.toasts.loginStudent(res.applicant.student.fullName));
  };

  const handleRegister = async (payload: {
    fullName: string;
    email: string;
    password: string;
  }) => {
    const res = await pmbApi.registerStudent(payload);
    setSiteConfig(res.siteConfig);
    setAuthSession({
      role: 'student',
      applicantId: res.applicant.id,
      token: res.token,
    });
    setApplicants([res.applicant]);
    setNotificationLogs(res.notificationLogs ?? []);
    setStudentActivityLogs(res.activityLogs ?? []);
    setActiveTab('dashboard');
    setMobileMenuOpen(false);
    showToast(t.toasts.registerSuccess(res.applicant.registrationNumber));
  };

  const handleClaimAdmin = async (payload: {
    name: string;
    email: string;
    password: string;
  }) => {
    const res = await pmbApi.claimAdmin(payload);
    setAdminClaimRequired(false);
    setSiteConfig(res.siteConfig);
    setAuthSession({
      role: 'admin',
      adminId: res.adminId,
      adminName: res.adminName,
      adminEmail: res.adminEmail,
      isSuperAdmin: res.isSuperAdmin,
      permissions: res.permissions,
      token: res.token,
    });
    setApplicants(res.applicants);
    setNotificationLogs(res.notificationLogs ?? []);
    setActiveAdminTab('home');
    setAdminVerificationFocus('all');
    setMobileMenuOpen(false);
    showToast(t.toasts.claimAdminSuccess(res.adminName));
  };

  const syncStudentLogsFromMutation = (res: {
    notificationLogs?: NotificationLogItem[];
    activityLogs?: StudentActivityLogItem[];
  }) => {
    if (res.notificationLogs) setNotificationLogs(res.notificationLogs);
    if (res.activityLogs) setStudentActivityLogs(res.activityLogs);
  };

  // Student Portal Handlers
  const handleSaveStudent = async (updated: StudentData) => {
    if (!authSession || authSession.role !== 'student') return;
    try {
      const res = await pmbApi.updateStudentProfile(authSession.token, updated);
      replaceApplicantInState(res.applicant);
      syncStudentLogsFromMutation(res);
      setIsDataDiriDirty(false);
      showToast(t.toasts.saveStudentSuccess(siteConfig.institutionShortName));
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.toasts.saveStudentError,
        'error'
      );
    }
  };

  const handleUploadDocFile = async (docId: string, file: File) => {
    if (!authSession || authSession.role !== 'student' || !loggedInStudent) return;
    try {
      const res = await pmbApi.uploadStudentDocument(
        authSession.token,
        docId,
        file
      );
      replaceApplicantInState(res.applicant);
      syncStudentLogsFromMutation(res);
      const targetDoc = res.applicant.documents.find((d) => d.id === docId);
      const localizedName = targetDoc
        ? translateDocumentField(targetDoc.id, 'name', targetDoc.name, lang)
        : file.name;
      showToast(t.toasts.uploadDocSuccess(localizedName));
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.toasts.uploadDocError,
        'error'
      );
    }
  };

  const handleUploadCardPhoto = async (file: File) => {
    if (!authSession || authSession.role !== 'student') return;
    if (!file.type.startsWith('image/')) {
      showToast(t.toasts.photoFormatError, 'error');
      return;
    }
    try {
      const res = await pmbApi.uploadStudentPhoto(authSession.token, file);
      replaceApplicantInState(res.applicant);
      syncStudentLogsFromMutation(res);
      showToast(t.toasts.uploadPhotoSuccess);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.toasts.uploadPhotoError,
        'error'
      );
    }
  };

  const handleRemoveDoc = async (docId: string) => {
    if (!authSession || authSession.role !== 'student') return;
    try {
      const res = await pmbApi.removeStudentDocument(authSession.token, docId);
      replaceApplicantInState(res.applicant);
      syncStudentLogsFromMutation(res);
      showToast(t.toasts.removeDocSuccess);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.toasts.removeDocError,
        'error'
      );
    }
  };

  const handlePreviewDoc = (doc: DocumentItem, customTitle?: string) => {
    const localizedTitle = translateDocumentField(doc.id, 'name', doc.name, lang);
    setPreviewPayload({
      title: customTitle ?? localizedTitle,
      fileName: doc.fileName,
      fileSize: doc.fileSize,
      fileType: doc.fileType,
      fileId: doc.fileId,
      previewUrl: doc.previewUrl,
      statusKind:
        doc.status === 'verified'
          ? 'success'
          : doc.status === 'pending'
            ? 'warning'
            : 'danger',
      statusLabel:
        doc.status === 'verified'
          ? t.statusLabels.docVerified
          : doc.status === 'pending'
            ? t.statusLabels.docPending
            : t.statusLabels.docUnuploaded,
    });
  };

  // Student Finance Handlers
  const handleUploadPaymentProof = async (
    billId: string,
    method: string,
    file: File,
    senderAccount?: string,
    senderName?: string
  ) => {
    if (!authSession || authSession.role !== 'student') return;
    try {
      const res = await pmbApi.uploadStudentFinanceProof(
        authSession.token,
        billId,
        file,
        {
          paymentMethod: method,
          senderAccount,
          senderName,
        }
      );
      replaceApplicantInState(res.applicant);
      syncStudentLogsFromMutation(res);
      showToast(t.toasts.uploadProofSuccess);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.toasts.uploadProofError,
        'error'
      );
    }
  };

  const handleUpdatePaymentDetails = async (
    billId: string,
    method: string,
    senderAccount: string,
    senderName: string
  ) => {
    if (!authSession || authSession.role !== 'student') return;
    try {
      const res = await pmbApi.updateStudentFinanceDetails(
        authSession.token,
        billId,
        {
          paymentMethod: method,
          senderAccount,
          senderName,
        }
      );
      replaceApplicantInState(res.applicant);
      showToast(t.toasts.savePayDetailsSuccess);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.toasts.savePayDetailsError,
        'error'
      );
    }
  };

  const handlePreviewPaymentProof = (
    bill: FinanceItem,
    customTitle?: string
  ) => {
    const localizedBillTitle = translateFinanceField(
      bill.id,
      'title',
      bill.title,
      lang
    );
    setPreviewPayload({
      title: customTitle ?? localizedBillTitle,
      fileName: bill.proofFileName || 'bukti_transfer.jpg',
      fileSize: bill.proofFileSize || '',
      fileType: bill.proofFileType || 'image/jpeg',
      fileId: bill.proofFileId,
      previewUrl: bill.proofPreviewUrl,
      statusKind: bill.status === 'paid' ? 'success' : 'warning',
      statusLabel:
        bill.status === 'paid' ? t.statusLabels.billPaid : t.statusLabels.billPending,
    });
  };

  const handleDownloadActiveCardPdf = async () => {
    if (!loggedInStudent || !studentMetrics || !authSession) return;
    if (!studentMetrics.isAllRequirementsComplete) {
      navigateStudentTab('cetakkartu');
      showToast(t.toasts.cardReqIncomplete, 'error');
      return;
    }
    if (!studentMetrics.isCardUnlocked) {
      navigateStudentTab('cetakkartu');
      showToast(
        studentMetrics.isFileSelectionFailed
          ? t.toasts.cardFileFailed
          : t.toasts.cardFileWaiting,
        'error'
      );
      return;
    }
    try {
      const photoFileId = getApplicantPhotoFileId(loggedInStudent);
      const [photoDataUrl, logoDataUrl] = await Promise.all([
        photoFileId
          ? fetchProtectedFileDataUrl(authSession.token, photoFileId)
          : Promise.resolve(undefined),
        siteConfig.logoFileId
          ? fetchPublicFileDataUrl(siteConfig.logoFileId)
          : Promise.resolve(undefined),
      ]);
      const { downloadApplicantCardPdf } = await import('./utils/pdfExport');
      downloadApplicantCardPdf(
        loggedInStudent,
        siteConfig,
        photoDataUrl,
        lang,
        logoDataUrl
      );
      showToast(t.toasts.cardPdfDownloaded(siteConfig.institutionShortName));
    } catch {
      showToast(t.toasts.cardPdfError, 'error');
    }
  };

  // Admin Handlers: Applicants CRUD & Quick Actions
  const handleAdminAddApplicant = async (payload: AddApplicantPayload) => {
    if (!authSession || authSession.role !== 'admin') return;
    const res = await pmbApi.adminCreateApplicant(authSession.token, payload);
    setApplicants((prev) => [res.applicant, ...prev]);
    showToast(
      t.toasts.adminAddApplicant(
        res.applicant.student.fullName,
        res.applicant.registrationNumber
      )
    );
  };

  const handleAdminUpdateApplicantFull = async (
    updated: ApplicantRecord,
    newPassword?: string
  ) => {
    if (!authSession || authSession.role !== 'admin') return;
    const res = await pmbApi.adminUpdateApplicant(
      authSession.token,
      updated,
      newPassword
    );
    replaceApplicantInState(res.applicant);
    showToast(t.toasts.adminUpdateApplicant(res.applicant.student.fullName));
  };

  const handleAdminDeleteApplicant = async (applicantId: string) => {
    if (!authSession || authSession.role !== 'admin') return;
    const target = applicants.find((a) => a.id === applicantId);
    try {
      await pmbApi.adminDeleteApplicant(authSession.token, applicantId);
      setApplicants((prev) => prev.filter((a) => a.id !== applicantId));
      showToast(
        t.toasts.adminDeleteApplicant(target?.student.fullName ?? applicantId)
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.toasts.adminDeleteError,
        'error'
      );
    }
  };

  const handleAdminVerifySingleDoc = async (
    applicantId: string,
    docId: string
  ) => {
    if (!authSession || authSession.role !== 'admin') return;
    try {
      const res = await pmbApi.adminVerifyDoc(
        authSession.token,
        applicantId,
        docId
      );
      replaceApplicantInState(res.applicant);
      showToast(t.toasts.adminVerifyDocSuccess);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.toasts.adminVerifyDocError,
        'error'
      );
    }
  };

  const handleAdminVerifyAllDocs = async (applicantId: string) => {
    if (!authSession || authSession.role !== 'admin') return;
    const target = applicants.find((a) => a.id === applicantId);
    const pendingCount =
      target?.documents.filter((d) => d.status === 'pending').length ?? 0;
    if (pendingCount === 0) {
      showToast(t.toasts.adminNoPendingDocs);
      return;
    }

    try {
      const res = await pmbApi.adminVerifyAllDocs(authSession.token, applicantId);
      replaceApplicantInState(res.applicant);
      showToast(t.toasts.adminVerifyAllDocsSuccess(pendingCount));
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.toasts.adminVerifyAllDocsError,
        'error'
      );
    }
  };

  const handleAdminVerifyManyDocs = async (
    items: { applicantId: string; docId: string }[],
    sectionLabel: string
  ) => {
    if (!authSession || authSession.role !== 'admin' || items.length === 0) return;
    try {
      const res = await pmbApi.adminVerifyBatchDocs(authSession.token, items);
      setApplicants(res.applicants);
      showToast(t.toasts.adminVerifyBatchSuccess(items.length, sectionLabel));
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.toasts.adminVerifyBatchError,
        'error'
      );
    }
  };

  const handleAdminVerifyFinanceBill = async (
    applicantId: string,
    billId: string
  ) => {
    if (!authSession || authSession.role !== 'admin') return;
    try {
      const res = await pmbApi.adminVerifyBill(
        authSession.token,
        applicantId,
        billId
      );
      replaceApplicantInState(res.applicant);
      showToast(t.toasts.adminVerifyBillSuccess);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.toasts.adminVerifyBillError,
        'error'
      );
    }
  };

  const handleAdminRejectDoc = async (applicantId: string, docId: string) => {
    if (!authSession || authSession.role !== 'admin') return;
    try {
      const res = await pmbApi.adminRejectDoc(
        authSession.token,
        applicantId,
        docId
      );
      replaceApplicantInState(res.applicant);
      showToast(t.toasts.adminRejectDocSuccess);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.toasts.adminRejectDocError,
        'error'
      );
    }
  };

  const handleAdminRejectFinanceBill = async (
    applicantId: string,
    billId: string
  ) => {
    if (!authSession || authSession.role !== 'admin') return;
    try {
      const res = await pmbApi.adminRejectBill(
        authSession.token,
        applicantId,
        billId
      );
      replaceApplicantInState(res.applicant);
      showToast(t.toasts.adminRejectBillSuccess);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.toasts.adminRejectBillError,
        'error'
      );
    }
  };

  const handleAdminSetFileSelection = async (
    applicantId: string,
    status: FileSelectionStatus,
    fileSelectionNote?: string
  ) => {
    if (!authSession || authSession.role !== 'admin') return;
    try {
      const res = await pmbApi.adminSetFileSelection(
        authSession.token,
        applicantId,
        {
          status,
          fileSelectionNote,
        }
      );
      replaceApplicantInState(res.applicant);
      showToast(
        t.toasts.adminFileSelectionUpdated(getFileSelectionLabel(status, lang))
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.toasts.adminFileSelectionError,
        'error'
      );
    }
  };

  const handleAdminSetOfflineCbt = async (
    applicantId: string,
    status: OfflineCbtStatus,
    offlineCbtNote?: string
  ) => {
    if (!authSession || authSession.role !== 'admin') return;
    try {
      const res = await pmbApi.adminSetOfflineCbt(authSession.token, applicantId, {
        status,
        offlineCbtNote,
      });
      replaceApplicantInState(res.applicant);
      showToast(t.toasts.adminOfflineCbtUpdated(getOfflineCbtLabel(status, lang)));
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.toasts.adminOfflineCbtError,
        'error'
      );
    }
  };

  const handleAdminSetGraduationStatus = async (
    applicantId: string,
    status: GraduationStatus,
    adminNote?: string
  ) => {
    if (!authSession || authSession.role !== 'admin') return;
    try {
      const res = await pmbApi.adminSetGraduation(authSession.token, applicantId, {
        status,
        adminNote,
      });
      replaceApplicantInState(res.applicant);
      showToast(t.toasts.adminGraduationUpdated(getGraduationLabel(status, lang)));
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.toasts.adminGraduationError,
        'error'
      );
    }
  };

  // Admin Handlers: CMS Announcements, Master Templates & Settings
  const handleAdminUpdateAnnouncements = async (next: AnnouncementItem[]) => {
    if (!authSession || authSession.role !== 'admin') return;
    try {
      const res = await pmbApi.adminUpdateAnnouncements(authSession.token, next);
      setSiteConfig(res.siteConfig);
      showToast(t.toasts.adminAnnouncementsUpdated);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.toasts.adminAnnouncementsError,
        'error'
      );
    }
  };

  const handleAdminUpdateSiteConfig = async (
    updater: (prev: SiteConfig) => SiteConfig
  ) => {
    if (!authSession || authSession.role !== 'admin') return;
    const nextConfig = updater(siteConfig);
    try {
      const res = await pmbApi.adminUpdateConfig(authSession.token, nextConfig);
      setSiteConfig(res.siteConfig);
      showToast(t.toasts.adminConfigUpdated);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.toasts.adminConfigError,
        'error'
      );
    }
  };

  const handleAdminSyncTemplatesToApplicants = async (
    docTemplates: DocumentTemplate[],
    finTemplates: FinanceTemplate[]
  ) => {
    if (!authSession || authSession.role !== 'admin') return;
    try {
      const res = await pmbApi.adminSyncTemplates(
        authSession.token,
        docTemplates,
        finTemplates
      );
      setApplicants(res.applicants);
      showToast(t.toasts.adminTemplatesSynced);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.toasts.adminTemplatesSyncError,
        'error'
      );
    }
  };

  const handleAdminSaveSettings = async (partial: Partial<SiteConfig>) => {
    if (!authSession || authSession.role !== 'admin') return;
    try {
      const res = await pmbApi.adminUpdateConfig(authSession.token, partial);
      setSiteConfig(res.siteConfig);
      showToast(t.toasts.adminSettingsSaved);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.toasts.adminSettingsError,
        'error'
      );
    }
  };

  const handleUploadAnnouncementPdf = async (file: File) => {
    if (!authSession || authSession.role !== 'admin') return null;
    try {
      const uploaded = await pmbApi.uploadAnnouncementPdf(authSession.token, file);
      showToast(t.toasts.adminAnnPdfUploaded);
      return uploaded;
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.toasts.adminAnnPdfError,
        'error'
      );
      return null;
    }
  };

  const handleUploadAdminLogo = async (file: File) => {
    if (!authSession || authSession.role !== 'admin') return;
    try {
      const res = await pmbApi.uploadAdminLogo(authSession.token, file);
      setSiteConfig(res.siteConfig);
      showToast(t.toasts.adminLogoUpdated);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.toasts.adminLogoError,
        'error'
      );
    }
  };

  const handleDeleteAdminLogo = async () => {
    if (!authSession || authSession.role !== 'admin') return;
    try {
      const res = await pmbApi.deleteAdminLogo(authSession.token);
      setSiteConfig(res.siteConfig);
      showToast(t.toasts.adminLogoRemoved);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.toasts.adminLogoError,
        'error'
      );
    }
  };

  const handleUploadAdminLoginBackground = async (file: File) => {
    if (!authSession || authSession.role !== 'admin') return;
    try {
      const res = await pmbApi.uploadAdminLoginBackground(authSession.token, file);
      setSiteConfig(res.siteConfig);
      showToast(t.toasts.adminLoginBgUpdated);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.toasts.adminLoginBgError,
        'error'
      );
    }
  };

  const handleDeleteAdminLoginBackground = async () => {
    if (!authSession || authSession.role !== 'admin') return;
    try {
      const res = await pmbApi.deleteAdminLoginBackground(authSession.token);
      setSiteConfig(res.siteConfig);
      showToast(t.toasts.adminLoginBgRemoved);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.toasts.adminLoginBgError,
        'error'
      );
    }
  };

  const handleSendNudgeEmails = async (payload: {
    applicantIds: string[];
    customNote?: string;
  }) => {
    if (!authSession || authSession.role !== 'admin') {
      throw new Error('Unauthorized');
    }
    try {
      const res = await pmbApi.adminSendNudgeEmails(authSession.token, payload);
      if (Array.isArray(res.updatedApplicants) && res.updatedApplicants.length > 0) {
        setApplicants((prev) => {
          const map = new Map(res.updatedApplicants.map((item) => [item.id, item]));
          return prev.map((existing) => map.get(existing.id) ?? existing);
        });
      }
      setNotificationLogs(res.logs);
      showToast(t.toasts.adminNudgeSent(res.loggedCount || res.sentCount));
      return {
        smtpConfigured: res.smtpConfigured,
        sentCount: res.sentCount,
        loggedCount: res.loggedCount,
        logs: res.logs,
        errors: res.errors,
      };
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.toasts.adminNudgeError,
        'error'
      );
      throw err;
    }
  };

  const handleConfirmReset = async (password: string, confirmText: string) => {
    if (!authSession || authSession.role !== 'admin') return;
    try {
      const res = await pmbApi.adminResetDemo(authSession.token, {
        password,
        confirmText,
      });
      setSiteConfig(res.siteConfig);
      setApplicants(res.applicants);
      setNotificationLogs([]);
      setNudgeModalOpen(false);
      setActiveAdminTab('home');
      setAdminVerificationFocus('all');
      setFocusedApplicantId(null);
      setResetModalOpen(false);
      showToast(t.toasts.adminResetSuccess);
    } catch (err) {
      const msg = err instanceof Error ? err.message : t.toasts.adminResetError;
      showToast(msg, 'error');
      throw err instanceof Error ? err : new Error(msg);
    }
  };

  const handleExportAdminPdf = async () => {
    try {
      const [{ downloadAdminApplicantsReportPdf }, logoDataUrl] =
        await Promise.all([
          import('./utils/pdfExport'),
          siteConfig.logoFileId
            ? fetchPublicFileDataUrl(siteConfig.logoFileId)
            : Promise.resolve(undefined),
        ]);
      downloadAdminApplicantsReportPdf(
        applicants,
        lang === 'id' ? 'Semua Pendaftar' : 'All Applicants',
        siteConfig,
        lang,
        logoDataUrl
      );
      showToast(t.toasts.adminPdfDownloaded);
    } catch {
      showToast(t.toasts.adminPdfError, 'error');
    }
  };

  const adminSession = authSession?.role === 'admin' ? authSession : null;
  const isAuthenticatedAdmin = Boolean(adminSession);
  const isAuthenticatedStudent =
    authSession?.role === 'student' && loggedInStudent && studentMetrics;

  const canManageApplicants = Boolean(
    adminSession &&
      hasAdminPermission(
        adminSession.permissions,
        adminSession.isSuperAdmin,
        'applicants'
      )
  );
  const canManageVerification = Boolean(
    adminSession &&
      hasAdminPermission(
        adminSession.permissions,
        adminSession.isSuperAdmin,
        'verification'
      )
  );
  const canSendNudge = Boolean(
    adminSession &&
      hasAdminPermission(
        adminSession.permissions,
        adminSession.isSuperAdmin,
        ['verification', 'applicants']
      )
  );
  const canResetData = Boolean(
    adminSession &&
      hasAdminPermission(
        adminSession.permissions,
        adminSession.isSuperAdmin,
        'reset_data'
      )
  );
  const canManageSettings = Boolean(
    adminSession &&
      hasAdminPermission(
        adminSession.permissions,
        adminSession.isSuperAdmin,
        'settings'
      )
  );

  if (bootstrapping) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center gap-3 text-slate-600 dark:text-slate-300">
        <Loader2 className="w-7 h-7 animate-spin text-teal-600" aria-hidden="true" />
        <p className="text-xs font-medium">{t.common.loadingPortal}</p>
      </div>
    );
  }

  return (
    <>
      {!isAuthenticatedAdmin && !isAuthenticatedStudent ? (
        <LoginPortal
          siteConfig={siteConfig}
          adminClaimRequired={adminClaimRequired}
          onLogin={handleLogin}
          onRegister={handleRegister}
          onClaimAdmin={handleClaimAdmin}
        />
      ) : (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
          <Sidebar
            activeRole={isAuthenticatedAdmin ? 'admin' : 'student'}
            activeTab={activeTab}
            activeAdminTab={activeAdminTab}
            verificationFocus={adminVerificationFocus}
            permissions={adminSession?.permissions}
            isSuperAdmin={adminSession?.isSuperAdmin}
            onSelectTab={navigateStudentTab}
            onSelectAdminTab={(tab, focus) => {
              if (!canAccessAdminTab(tab, authSession)) return;
              setActiveAdminTab(tab);
              setAdminVerificationFocus(focus ?? 'all');
            }}
            siteConfig={siteConfig}
            metrics={studentMetrics}
            totalApplicants={applicants.length}
            pendingDocsCount={pendingDocsCount}
            pendingBillsCount={pendingBillsCount}
            isOpen={mobileMenuOpen}
            onClose={() => setMobileMenuOpen(false)}
            onLogout={handleRequestLogout}
            onRequestReset={canResetData ? () => setResetModalOpen(true) : undefined}
          />

          <div className="flex-1 lg:pl-[280px] flex flex-col min-w-0">
            <TopBar
              activeRole={isAuthenticatedAdmin ? 'admin' : 'student'}
              activeTab={activeTab}
              activeAdminTab={activeAdminTab}
              institutionShortName={siteConfig.institutionShortName}
              academicYear={siteConfig.academicYear}
              pendingVerificationCount={pendingVerificationCount}
              canViewVerificationQueue={canManageVerification}
              canExportAdminPdf={canManageApplicants}
              userName={
                adminSession
                  ? adminSession.adminName
                  : loggedInStudent?.student.fullName || t.common.studentFallback
              }
              userSubLabel={
                adminSession
                  ? adminSession.adminEmail
                  : loggedInStudent?.registrationNumber || ''
              }
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
              onOpenCardModal={() => navigateStudentTab('cetakkartu')}
              onOpenVerification={() => {
                if (!canManageVerification) return;
                setActiveAdminTab('verification');
                setAdminVerificationFocus('all');
              }}
              onExportAdminPdf={handleExportAdminPdf}
              onLogout={handleRequestLogout}
            />

            <main className="flex-1 w-full max-w-[1260px] mx-auto px-4 sm:px-7 py-7">
              {adminSession ? (
                <Suspense fallback={<LazyFallback />}>
                  {activeAdminTab === 'home' && (
                    <AdminHomeView
                      applicants={applicants}
                      siteConfig={siteConfig}
                      permissions={adminSession.permissions}
                      isSuperAdmin={adminSession.isSuperAdmin}
                      onOpenEmailNudgeModal={
                        canSendNudge ? () => setNudgeModalOpen(true) : undefined
                      }
                      onNavigateAdmin={(tab, options) => {
                        if (!canAccessAdminTab(tab, authSession)) return;
                        setActiveAdminTab(tab);
                        if (options?.verificationFocus) {
                          setAdminVerificationFocus(options.verificationFocus);
                        } else if (tab === 'verification') {
                          setAdminVerificationFocus('all');
                        }
                        if (options?.applicantId) {
                          setFocusedApplicantId(options.applicantId);
                        }
                      }}
                    />
                  )}

                  {activeAdminTab === 'applicants' &&
                    canAccessAdminTab('applicants', authSession) && (
                      <AdminDashboardView
                        applicants={applicants}
                        siteConfig={siteConfig}
                        initialApplicantId={focusedApplicantId}
                        onClearInitialApplicant={() => setFocusedApplicantId(null)}
                        onAddApplicant={handleAdminAddApplicant}
                        onUpdateApplicantFull={handleAdminUpdateApplicantFull}
                        onDeleteApplicant={handleAdminDeleteApplicant}
                        onVerifySingleDoc={handleAdminVerifySingleDoc}
                        onVerifyAllDocs={handleAdminVerifyAllDocs}
                        onVerifyFinanceBill={handleAdminVerifyFinanceBill}
                        onSetFileSelection={handleAdminSetFileSelection}
                        onSetOfflineCbt={handleAdminSetOfflineCbt}
                        onSetGraduationStatus={handleAdminSetGraduationStatus}
                        onOpenEmailNudgeModal={
                          canSendNudge ? () => setNudgeModalOpen(true) : undefined
                        }
                        onPreviewDoc={(doc, studentName) =>
                          handlePreviewDoc(
                            doc,
                            `${translateDocumentField(doc.id, 'name', doc.name, lang)} — ${studentName}`
                          )
                        }
                        onPreviewPayment={(bill, studentName) =>
                          handlePreviewPaymentProof(
                            bill,
                            `${translateFinanceField(bill.id, 'title', bill.title, lang)} — ${studentName}`
                          )
                        }
                      />
                    )}

                  {activeAdminTab === 'verification' &&
                    canAccessAdminTab('verification', authSession) && (
                      <AdminVerificationTab
                        applicants={applicants}
                        siteConfig={siteConfig}
                        focusFilter={adminVerificationFocus}
                        onChangeFocusFilter={setAdminVerificationFocus}
                        onVerifyDoc={handleAdminVerifySingleDoc}
                        onVerifyManyDocs={handleAdminVerifyManyDocs}
                        onRejectDoc={handleAdminRejectDoc}
                        onVerifyFinanceBill={handleAdminVerifyFinanceBill}
                        onRejectFinanceBill={handleAdminRejectFinanceBill}
                        onSetFileSelection={handleAdminSetFileSelection}
                        onOpenEmailNudgeModal={
                          canSendNudge ? () => setNudgeModalOpen(true) : undefined
                        }
                        onPreviewDoc={(doc, studentName) =>
                          handlePreviewDoc(
                            doc,
                            `${translateDocumentField(doc.id, 'name', doc.name, lang)} — ${studentName}`
                          )
                        }
                        onPreviewPayment={(bill, studentName) =>
                          handlePreviewPaymentProof(
                            bill,
                            `${translateFinanceField(bill.id, 'title', bill.title, lang)} — ${studentName}`
                          )
                        }
                      />
                    )}

                  {activeAdminTab === 'admins' &&
                    canAccessAdminTab('admins', authSession) && (
                      <AdminAccountsTab
                        authToken={adminSession.token}
                        currentAdminId={adminSession.adminId}
                        onNotify={showToast}
                      />
                    )}

                  {activeAdminTab === 'announcements' &&
                    canAccessAdminTab('announcements', authSession) && (
                      <AdminAnnouncementsTab
                        announcements={siteConfig.announcements}
                        institutionShortName={siteConfig.institutionShortName}
                        onUpdateAnnouncements={handleAdminUpdateAnnouncements}
                        onUploadPdf={handleUploadAnnouncementPdf}
                      />
                    )}

                  {activeAdminTab === 'master' &&
                    canAccessAdminTab('master', authSession) && (
                      <AdminMasterConfigTab
                        siteConfig={siteConfig}
                        onUpdateSiteConfig={handleAdminUpdateSiteConfig}
                        onSyncTemplatesToApplicants={
                          handleAdminSyncTemplatesToApplicants
                        }
                      />
                    )}

                  {activeAdminTab === 'settings' &&
                    canAccessAdminTab('settings', authSession) && (
                      <AdminSettingsTab
                        siteConfig={siteConfig}
                        authToken={adminSession.token}
                        onSaveSettings={handleAdminSaveSettings}
                        onUploadLogo={handleUploadAdminLogo}
                        onDeleteLogo={handleDeleteAdminLogo}
                        onUploadLoginBackground={handleUploadAdminLoginBackground}
                        onDeleteLoginBackground={handleDeleteAdminLoginBackground}
                        onRequestReset={
                          canResetData ? () => setResetModalOpen(true) : undefined
                        }
                        onNotify={showToast}
                      />
                    )}
                </Suspense>
              ) : (
                loggedInStudent &&
                studentMetrics && (
                  <>
                    {activeTab === 'dashboard' && (
                      <DashboardView
                        applicant={loggedInStudent}
                        siteConfig={siteConfig}
                        metrics={studentMetrics}
                        notificationLogs={notificationLogs}
                        activityLogs={studentActivityLogs}
                        onNavigate={navigateStudentTab}
                        onOpenCardModal={() => navigateStudentTab('cetakkartu')}
                        onDownloadCardPdf={handleDownloadActiveCardPdf}
                        onOpenAnnouncementDetail={setSelectedAnnouncement}
                      />
                    )}

                    {activeTab === 'datadiri' && (
                      <DataDiriView
                        student={loggedInStudent.student}
                        siteConfig={siteConfig}
                        metrics={studentMetrics}
                        onSave={handleSaveStudent}
                        onDirtyChange={setIsDataDiriDirty}
                      />
                    )}

                    {activeTab === 'dokumen' && (
                      <DokumenView
                        documents={loggedInStudent.documents}
                        metrics={studentMetrics}
                        onUploadFile={handleUploadDocFile}
                        onRemoveDoc={handleRemoveDoc}
                        onPreviewDoc={(doc) => handlePreviewDoc(doc)}
                      />
                    )}

                    {activeTab === 'keuangan' && (
                      <KeuanganView
                        finances={loggedInStudent.finances}
                        siteConfig={siteConfig}
                        metrics={studentMetrics}
                        graduationStatus={loggedInStudent.graduationStatus}
                        onUploadPaymentProof={handleUploadPaymentProof}
                        onUpdatePaymentDetails={handleUpdatePaymentDetails}
                        onPreviewProof={(bill) => handlePreviewPaymentProof(bill)}
                      />
                    )}

                    {activeTab === 'progres' && (
                      <ProgresView
                        applicant={loggedInStudent}
                        siteConfig={siteConfig}
                        metrics={studentMetrics}
                        onNavigate={navigateStudentTab}
                        onDownloadCardPdf={handleDownloadActiveCardPdf}
                      />
                    )}

                    {activeTab === 'cetakkartu' && (
                      <CetakKartuView
                        applicant={loggedInStudent}
                        siteConfig={siteConfig}
                        metrics={studentMetrics}
                        authToken={authSession?.token}
                        onNavigate={navigateStudentTab}
                        onDownloadPdf={handleDownloadActiveCardPdf}
                        onUploadPhoto={handleUploadCardPhoto}
                      />
                    )}

                    {activeTab === 'pengumuman' && (
                      <PengumumanView
                        applicant={loggedInStudent}
                        siteConfig={siteConfig}
                        metrics={studentMetrics}
                        onNavigate={navigateStudentTab}
                        onDownloadCardPdf={handleDownloadActiveCardPdf}
                        onOpenAnnouncementDetail={setSelectedAnnouncement}
                      />
                    )}
                  </>
                )
              )}
            </main>
          </div>
        </div>
      )}

      {/* Modals */}
      <DocumentPreviewModal
        preview={previewPayload}
        authToken={authSession?.token}
        onClose={() => setPreviewPayload(null)}
      />

      {loggedInStudent && (
        <AnnouncementDetailModal
          announcement={selectedAnnouncement}
          announcements={siteConfig.announcements}
          siteConfig={siteConfig}
          onSelectAnnouncement={setSelectedAnnouncement}
          onClose={() => setSelectedAnnouncement(null)}
        />
      )}

      <ConfirmResetModal
        isOpen={resetModalOpen}
        applicantCount={applicants.length}
        onConfirm={handleConfirmReset}
        onCancel={() => setResetModalOpen(false)}
      />

      {adminSession && canSendNudge && (
        <Suspense fallback={null}>
          <AdminEmailNudgeModal
            isOpen={nudgeModalOpen}
            applicants={applicants}
            siteConfig={siteConfig}
            logs={notificationLogs}
            authToken={adminSession.token}
            onSendNudge={handleSendNudgeEmails}
            onOpenSmtpSettings={
              canManageSettings
                ? () => {
                    setNudgeModalOpen(false);
                    setActiveAdminTab('settings');
                  }
                : undefined
            }
            onClose={() => setNudgeModalOpen(false)}
          />
        </Suspense>
      )}

      <UnsavedChangesModal
        isOpen={pendingNav !== null}
        onCancel={() => setPendingNav(null)}
        onDiscard={() => {
          const action = pendingNav;
          setPendingNav(null);
          setIsDataDiriDirty(false);
          if (action?.type === 'student_tab') {
            setActiveTab(action.tab);
            setMobileMenuOpen(false);
          } else if (action?.type === 'logout') {
            performLogout();
          }
        }}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`no-print fixed bottom-5 right-5 z-50 px-4 py-3 rounded-lg border shadow-lg flex items-center gap-2.5 text-xs font-medium max-w-sm ${
            toast.kind === 'error'
              ? 'bg-red-950 text-red-50 border-red-800'
              : 'bg-slate-900 text-white border-slate-700'
          }`}
        >
          {toast.kind === 'error' ? (
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2
              className="w-4 h-4 text-emerald-400 shrink-0"
              aria-hidden="true"
            />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </>
  );
}
