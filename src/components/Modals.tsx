import { useEffect, useState } from 'react';
import {
  X,
  FileText,
  RotateCcw,
  AlertTriangle,
  Download,
  Loader2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Megaphone,
  Phone,
  Eye,
  EyeOff,
} from 'lucide-react';
import { AnnouncementItem, SiteConfig } from '../types/pmb';
import { StatusLabel } from './StatusLabel';
import { useModalA11y } from '../utils/useModalA11y';
import { getPublicFileUrl, useProtectedFileUrl } from '../utils/api';
import { useLanguage } from '../i18n/LanguageContext';
import { translateAnnouncement, translateSiteConfigText } from '../i18n/domainLabels';

export interface PreviewPayload {
  title: string;
  fileName: string;
  fileSize: string;
  fileType: string;
  fileId?: string;
  previewUrl?: string;
  statusKind: 'success' | 'warning' | 'danger';
  statusLabel: string;
}

interface DocumentPreviewModalProps {
  preview: PreviewPayload | null;
  authToken?: string;
  onClose: () => void;
}

export function DocumentPreviewModal({
  preview,
  authToken,
  onClose,
}: DocumentPreviewModalProps) {
  const { t } = useLanguage();
  const dialogRef = useModalA11y(Boolean(preview), onClose);
  const { url: resolvedUrl, loading } = useProtectedFileUrl(
    authToken,
    preview?.fileId,
    preview?.previewUrl
  );

  if (!preview) return null;

  const isImage = preview.fileType.startsWith('image/') && Boolean(resolvedUrl);
  const isPdf = preview.fileType === 'application/pdf' && Boolean(resolvedUrl);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="preview-modal-title"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-2xl overflow-hidden focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h3
              id="preview-modal-title"
              className="font-display text-base font-bold text-slate-900 dark:text-white truncate"
            >
              {preview.title}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono truncate mt-0.5">
              {preview.fileName}
              {preview.fileSize ? ` · ${preview.fileSize}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label={t.modals.closePreviewAria}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center min-h-[280px]">
          {loading ? (
            <div className="flex flex-col items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin text-teal-600" aria-hidden="true" />
              <span>{t.modals.loadingServerFile}</span>
            </div>
          ) : isImage ? (
            <img
              src={resolvedUrl}
              alt={`${t.common.preview} ${preview.title}`}
              className="max-h-[420px] w-auto rounded-lg border border-slate-200 dark:border-slate-700 object-contain bg-white dark:bg-slate-900"
            />
          ) : isPdf ? (
            <iframe
              src={resolvedUrl}
              title={`PDF ${preview.title}`}
              className="w-full h-[460px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white"
            />
          ) : (
            <div className="text-center space-y-3 max-w-sm">
              <div className="w-14 h-14 mx-auto rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-teal-600 dark:text-teal-400">
                <FileText className="w-7 h-7" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <div className="text-sm font-semibold text-slate-900 dark:text-white break-all">
                  {preview.fileName || t.modals.noFileName}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {t.modals.seedFilePlaceholderDesc}
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-900">
          <StatusLabel kind={preview.statusKind} label={preview.statusLabel} />
          <div className="flex items-center gap-2">
            {resolvedUrl && (
              <a
                href={resolvedUrl}
                download={preview.fileName || 'file'}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.common.downloadFile}</span>
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-teal-600 dark:hover:bg-teal-700 text-white text-xs font-semibold"
            >
              {t.common.close}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface ConfirmResetModalProps {
  isOpen: boolean;
  applicantCount?: number;
  onConfirm: (password: string, confirmText: string) => Promise<void> | void;
  onCancel: () => void;
}

export function ConfirmResetModal({
  isOpen,
  applicantCount = 0,
  onConfirm,
  onCancel,
}: ConfirmResetModalProps) {
  const { t } = useLanguage();
  const [confirmText, setConfirmText] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setConfirmText('');
      setPassword('');
      setShowPassword(false);
      setSubmitting(false);
      setErrorMsg(null);
    }
  }, [isOpen]);

  const handleClose = () => {
    if (submitting) return;
    onCancel();
  };

  const dialogRef = useModalA11y(isOpen, handleClose);
  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const normalizedPhrase = confirmText.trim().toUpperCase();
    if (normalizedPhrase !== 'HAPUS DATA') {
      setErrorMsg(t.modals.resetErrPhrase);
      return;
    }
    if (!password) {
      setErrorMsg(t.modals.resetErrPassword);
      return;
    }

    setSubmitting(true);
    try {
      await onConfirm(password, normalizedPhrase);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.toasts.adminResetError);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-modal-title"
      onClick={handleClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md p-6 space-y-5 focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
            <RotateCcw className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h3
              id="reset-modal-title"
              className="font-display text-base font-bold text-slate-900 dark:text-white"
            >
              {t.modals.resetTitle}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {t.modals.resetDescWithCount(applicantCount)}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {t.modals.resetPreserveNote}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300"
            >
              {errorMsg}
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="reset-phrase-input"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              {t.modals.resetPhraseLabel}
            </label>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {t.modals.resetPhraseHint}{' '}
              <span className="font-mono font-bold text-red-700 dark:text-red-400">
                HAPUS DATA
              </span>
            </p>
            <input
              id="reset-phrase-input"
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder={t.modals.resetPhrasePlaceholder}
              autoComplete="off"
              className="w-full px-3 py-2 text-xs font-mono uppercase bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-red-600"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="reset-password-input"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              {t.modals.resetPasswordLabel}
            </label>
            <div className="relative">
              <input
                id="reset-password-input"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t.modals.resetPasswordPlaceholder}
                autoComplete="current-password"
                className="w-full pl-3 pr-10 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-red-600"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                aria-label={
                  showPassword
                    ? t.modals.resetHidePassAria
                    : t.modals.resetShowPassAria
                }
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={handleClose}
              disabled={submitting}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-semibold"
            >
              {submitting && (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              )}
              <span>
                {submitting ? t.modals.resetVerifying : t.modals.resetConfirm}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface UnsavedChangesModalProps {
  isOpen: boolean;
  onDiscard: () => void;
  onCancel: () => void;
}

export function UnsavedChangesModal({
  isOpen,
  onDiscard,
  onCancel,
}: UnsavedChangesModalProps) {
  const { t } = useLanguage();
  const dialogRef = useModalA11y(isOpen, onCancel);
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="unsaved-modal-title"
      onClick={onCancel}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md p-6 space-y-5 focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h3
              id="unsaved-modal-title"
              className="font-display text-base font-bold text-slate-900 dark:text-white"
            >
              {t.modals.unsavedTitle}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {t.modals.unsavedDesc}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold"
          >
            {t.modals.stayOnPage}
          </button>
          <button
            type="button"
            onClick={onDiscard}
            className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
          >
            {t.modals.discardChanges}
          </button>
        </div>
      </div>
    </div>
  );
}

interface AnnouncementDetailModalProps {
  announcement: AnnouncementItem | null;
  announcements: AnnouncementItem[];
  siteConfig: SiteConfig;
  onSelectAnnouncement: (item: AnnouncementItem) => void;
  onClose: () => void;
}

export function AnnouncementDetailModal({
  announcement,
  announcements,
  siteConfig,
  onSelectAnnouncement,
  onClose,
}: AnnouncementDetailModalProps) {
  const { lang, t } = useLanguage();
  const dialogRef = useModalA11y(Boolean(announcement), onClose);
  const [showInlinePdf, setShowInlinePdf] = useState(false);

  useEffect(() => {
    setShowInlinePdf(false);
  }, [announcement?.id]);

  if (!announcement) return null;

  const localized = translateAnnouncement(announcement, lang);
  const localizedOfficeHours = translateSiteConfigText(
    'officeHours',
    siteConfig.officeHours,
    lang
  );
  const currentIndex = announcements.findIndex((item) => item.id === announcement.id);
  const prevAnnouncement =
    currentIndex > 0 ? announcements[currentIndex - 1] : null;
  const nextAnnouncement =
    currentIndex >= 0 && currentIndex < announcements.length - 1
      ? announcements[currentIndex + 1]
      : null;

  const pdfUrl = announcement.pdfFileId
    ? getPublicFileUrl(announcement.pdfFileId)
    : undefined;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="announcement-detail-title"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-xl focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-300 font-semibold">
                <Megaphone className="w-3 h-3" aria-hidden="true" />
                <span>
                  {localized.category || t.modals.announcementDetail.categoryFallback}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400 tabular-nums">
                <Calendar className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                <span>
                  {t.modals.announcementDetail.publishedLabel}: {localized.date}
                </span>
              </span>
            </div>
            <h3
              id="announcement-detail-title"
              className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white leading-snug"
            >
              {localized.title}
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
            aria-label={t.modals.announcementDetail.closeAria}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div data-lenis-prevent className="p-6 overflow-y-auto space-y-6">
          <p className="text-sm sm:text-[15px] text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
            {localized.description}
          </p>

          {pdfUrl && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      {t.modals.announcementDetail.pdfSectionTitle}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 font-mono truncate">
                      {announcement.pdfFileName || 'lampiran-pengumuman.pdf'}
                      {announcement.pdfFileSize ? ` · ${announcement.pdfFileSize}` : ''}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowInlinePdf((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold"
                  >
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.modals.announcementDetail.openPdfBtn}</span>
                  </button>
                  <a
                    href={pdfUrl}
                    download={announcement.pdfFileName || 'pengumuman.pdf'}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.modals.announcementDetail.downloadPdfBtn}</span>
                  </a>
                </div>
              </div>

              {showInlinePdf && (
                <iframe
                  src={pdfUrl}
                  title={t.modals.announcementDetail.pdfPreviewTitle}
                  className="w-full h-[380px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white"
                />
              )}
            </div>
          )}

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-4 space-y-2.5 text-xs">
            <div className="font-bold text-slate-900 dark:text-white">
              {t.modals.announcementDetail.secretariatLabel} —{' '}
              {siteConfig.institutionShortName}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-slate-600 dark:text-slate-300">
              <div className="flex items-start gap-2">
                <Phone className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t.modals.announcementDetail.whatsappLabel}
                  </div>
                  <div className="font-mono font-semibold text-slate-800 dark:text-slate-100 tabular-nums">
                    {siteConfig.whatsappContact}
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Clock3 className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t.modals.announcementDetail.officeHoursLabel}
                  </div>
                  <div className="font-medium text-slate-800 dark:text-slate-100">
                    {localizedOfficeHours}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!prevAnnouncement}
              onClick={() => prevAnnouncement && onSelectAnnouncement(prevAnnouncement)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.modals.announcementDetail.previousBtn}</span>
            </button>
            <button
              type="button"
              disabled={!nextAnnouncement}
              onClick={() => nextAnnouncement && onSelectAnnouncement(nextAnnouncement)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              <span>{t.modals.announcementDetail.nextBtn}</span>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-teal-600 dark:hover:bg-teal-700 text-white text-xs font-semibold"
          >
            {t.modals.announcementDetail.closeBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
