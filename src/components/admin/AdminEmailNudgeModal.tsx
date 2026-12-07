import { useEffect, useMemo, useState } from 'react';
import {
  Mail,
  Send,
  X,
  CheckSquare,
  Square,
  ExternalLink,
  Loader2,
  Info,
  Clock3,
} from 'lucide-react';
import {
  ApplicantRecord,
  NotificationLogItem,
  SiteConfig,
} from '../../types/pmb';
import { formatRupiah } from '../../utils/metrics';
import { pmbApi } from '../../utils/api';
import { useModalA11y } from '../../utils/useModalA11y';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  translateDocumentField,
  translateFinanceField,
} from '../../i18n/domainLabels';

interface AdminEmailNudgeModalProps {
  isOpen: boolean;
  applicants: ApplicantRecord[];
  siteConfig: SiteConfig;
  logs: NotificationLogItem[];
  authToken: string;
  onSendNudge: (payload: {
    applicantIds: string[];
    customNote?: string;
  }) => Promise<{
    smtpConfigured: boolean;
    sentCount: number;
    loggedCount: number;
    logs: NotificationLogItem[];
    errors?: { applicantId: string; email: string; message: string }[];
  }>;
  onOpenSmtpSettings?: () => void;
  onClose: () => void;
}

type NudgeFilter = 'all' | 'pending_docs' | 'unpaid_bills';

export function AdminEmailNudgeModal({
  isOpen,
  applicants,
  siteConfig,
  logs: initialLogs,
  authToken,
  onSendNudge,
  onOpenSmtpSettings,
  onClose,
}: AdminEmailNudgeModalProps) {
  const { lang, t } = useLanguage();
  const dialogRef = useModalA11y(isOpen, onClose);
  const [filterMode, setFilterMode] = useState<NudgeFilter>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [customNote, setCustomNote] = useState('');
  const [sending, setSending] = useState(false);
  const [smtpConfigured, setSmtpConfigured] = useState<boolean>(false);
  const [logs, setLogs] = useState<NotificationLogItem[]>(initialLogs);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setLogs(initialLogs);
  }, [initialLogs]);

  useEffect(() => {
    if (!isOpen || !authToken) return;
    let active = true;
    pmbApi
      .adminGetNotificationLogs(authToken)
      .then((res) => {
        if (!active) return;
        setSmtpConfigured(res.smtpConfigured);
        setLogs(res.logs);
      })
      .catch(() => {
        // Ignore non-fatal status check error
      });
    return () => {
      active = false;
    };
  }, [isOpen, authToken]);

  const candidates = useMemo(() => {
    return applicants
      .map((app) => {
        const missingDocs = app.documents.filter(
          (d) => d.required && d.status !== 'verified'
        );
        const unpaidBills = app.finances.filter(
          (f) => f.requiredForCard && f.status !== 'paid'
        );
        return {
          applicant: app,
          missingDocs,
          unpaidBills,
        };
      })
      .filter(
        ({ applicant, missingDocs, unpaidBills }) =>
          Boolean(applicant.student.email && applicant.student.email.trim()) &&
          (missingDocs.length > 0 || unpaidBills.length > 0)
      );
  }, [applicants]);

  const visibleCandidates = useMemo(() => {
    return candidates.filter((c) => {
      if (filterMode === 'pending_docs') return c.missingDocs.length > 0;
      if (filterMode === 'unpaid_bills') return c.unpaidBills.length > 0;
      return true;
    });
  }, [candidates, filterMode]);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedIds(visibleCandidates.map((c) => c.applicant.id));
    setErrorMsg(null);
  }, [isOpen, filterMode, visibleCandidates]);

  if (!isOpen) return null;

  const toggleId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const buildMailtoHref = (candidate: (typeof candidates)[number]) => {
    const { applicant, missingDocs, unpaidBills } = candidate;
    const subject = `[PMB ${siteConfig.institutionShortName}] Pengingat Kelengkapan Berkas & Pembayaran (${applicant.registrationNumber})`;
    const lines = [
      `Halo ${applicant.student.fullName || applicant.registrationNumber},`,
      '',
      `Kami mengingatkan agar Anda segera melengkapi persyaratan PMB ${siteConfig.institutionFullName}:`,
      ...(missingDocs.length > 0
        ? [
            `- Berkas belum lengkap/terverifikasi: ${missingDocs
              .map((d) => translateDocumentField(d.id, 'name', d.name, lang))
              .join(', ')}`,
          ]
        : []),
      ...(unpaidBills.length > 0
        ? [
            `- Tagihan belum lunas: ${unpaidBills
              .map(
                (b) =>
                  `${translateFinanceField(b.id, 'title', b.title, lang)} (${formatRupiah(
                    b.amount
                  )})`
              )
              .join(', ')}`,
          ]
        : []),
      ...(customNote.trim() ? ['', customNote.trim()] : []),
      '',
      `Batas akhir: ${siteConfig.deadlineDate}`,
      `Salam, Panitia PMB ${siteConfig.institutionShortName}`,
    ];
    return `mailto:${encodeURIComponent(applicant.student.email)}?subject=${encodeURIComponent(
      subject
    )}&body=${encodeURIComponent(lines.join('\n'))}`;
  };

  const handleSubmit = async () => {
    if (selectedIds.length === 0) return;
    setSending(true);
    setErrorMsg(null);
    try {
      const res = await onSendNudge({
        applicantIds: selectedIds,
        customNote: customNote.trim() || undefined,
      });
      setSmtpConfigured(res.smtpConfigured);
      setLogs(res.logs);
      if (res.errors && res.errors.length > 0) {
        setErrorMsg(res.errors.map((e) => `${e.email}: ${e.message}`).join('; '));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.toasts.adminNudgeError);
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      data-lenis-prevent
      className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="nudge-modal-title"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4 shrink-0">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-teal-700 dark:text-teal-400">
              <Mail className="w-4 h-4" aria-hidden="true" />
              <span>{siteConfig.institutionShortName}</span>
            </div>
            <h3
              id="nudge-modal-title"
              className="font-display text-lg font-bold text-slate-900 dark:text-white"
            >
              {t.adminNudge.modalTitle}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {t.adminNudge.modalSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label={t.adminNudge.closeAria}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div data-lenis-prevent className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* SMTP Status Hint */}
          <div
            className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs ${
              smtpConfigured
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/60 text-emerald-900 dark:text-emerald-200'
                : 'bg-teal-50 dark:bg-teal-950/40 border-teal-200 dark:border-teal-900/60 text-teal-900 dark:text-teal-200'
            }`}
          >
            <div className="flex items-start gap-2.5">
              <Info className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                {smtpConfigured
                  ? t.adminNudge.smtpReadyHint
                  : t.adminNudge.smtpFallbackHint}
              </p>
            </div>
            {onOpenSmtpSettings && (
              <button
                type="button"
                onClick={onOpenSmtpSettings}
                className="px-3 py-1.5 rounded-lg border border-current/25 bg-white/80 dark:bg-slate-900/60 hover:bg-white dark:hover:bg-slate-900 font-semibold whitespace-nowrap shrink-0"
              >
                {t.adminNudge.configureSmtpBtn}
              </button>
            )}
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300"
            >
              {errorMsg}
            </div>
          )}

          {/* Filter & Select Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {(
                [
                  { id: 'all', label: t.adminNudge.filterAll },
                  { id: 'pending_docs', label: t.adminNudge.filterDocs },
                  { id: 'unpaid_bills', label: t.adminNudge.filterBills },
                ] as { id: NudgeFilter; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterMode(tab.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                    filterMode === tab.id
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                {t.adminNudge.selectedCount(selectedIds.length)}
              </span>
              <button
                type="button"
                onClick={() =>
                  setSelectedIds(visibleCandidates.map((c) => c.applicant.id))
                }
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold"
              >
                {t.adminNudge.selectAllBtn}
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold"
              >
                {t.adminNudge.clearSelectBtn}
              </button>
            </div>
          </div>

          {/* Candidate Checklist */}
          <div
            data-lenis-prevent
            className="border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800 max-h-72 overflow-y-auto"
          >
            {visibleCandidates.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                {t.adminNudge.noCandidatesMsg}
              </div>
            ) : (
              visibleCandidates.map((c) => {
                const { applicant, missingDocs, unpaidBills } = c;
                const checked = selectedIds.includes(applicant.id);

                return (
                  <div
                    key={applicant.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <label className="flex items-start gap-3 cursor-pointer flex-1 min-w-0">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={checked}
                        onClick={() => toggleId(applicant.id)}
                        className="mt-0.5 text-teal-600 dark:text-teal-400 shrink-0"
                      >
                        {checked ? (
                          <CheckSquare className="w-4 h-4" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-400" />
                        )}
                      </button>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-slate-900 dark:text-white text-sm">
                            {applicant.student.fullName || '-'}
                          </span>
                          <span className="font-mono text-slate-500 dark:text-slate-400">
                            ({applicant.registrationNumber})
                          </span>
                          <span className="font-mono text-teal-700 dark:text-teal-400">
                            {applicant.student.email}
                          </span>
                        </div>

                        {missingDocs.length > 0 && (
                          <div className="text-amber-800 dark:text-amber-300">
                            <strong>{t.adminNudge.missingDocsPrefix}:</strong>{' '}
                            {missingDocs
                              .map((d) =>
                                translateDocumentField(d.id, 'name', d.name, lang)
                              )
                              .join(', ')}
                          </div>
                        )}

                        {unpaidBills.length > 0 && (
                          <div className="text-rose-700 dark:text-rose-300">
                            <strong>{t.adminNudge.unpaidBillsPrefix}:</strong>{' '}
                            {unpaidBills
                              .map(
                                (b) =>
                                  `${translateFinanceField(
                                    b.id,
                                    'title',
                                    b.title,
                                    lang
                                  )} (${formatRupiah(b.amount)})`
                              )
                              .join(', ')}
                          </div>
                        )}

                        {applicant.lastNudgeSentAt && (
                          <div className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                            <Clock3 className="w-3 h-3" aria-hidden="true" />
                            <span>
                              {t.adminNudge.lastSentPrefix}: {applicant.lastNudgeSentAt}
                            </span>
                          </div>
                        )}
                      </div>
                    </label>

                    <a
                      href={buildMailtoHref(c)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold shrink-0 self-start sm:self-center"
                    >
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.adminNudge.mailtoBtn}</span>
                    </a>
                  </div>
                );
              })
            )}
          </div>

          {/* Custom Note */}
          <div className="space-y-1.5">
            <label
              htmlFor="nudge-custom-note"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              {t.adminNudge.customNoteLabel}
            </label>
            <textarea
              id="nudge-custom-note"
              rows={2}
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              placeholder={t.adminNudge.customNotePlaceholder}
              className="w-full px-3.5 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
            />
          </div>

          {/* Notification History */}
          <div className="space-y-2">
            <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {t.adminNudge.historyTitle}
            </h4>
            {logs.length === 0 ? (
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                {t.adminNudge.historyEmpty}
              </div>
            ) : (
              <div
                data-lenis-prevent
                className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto max-h-48 overflow-y-auto"
              >
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                      <th className="py-2.5 px-3 font-semibold">
                        {t.adminNudge.colRecipient}
                      </th>
                      <th className="py-2.5 px-3 font-semibold">
                        {t.adminNudge.colReason}
                      </th>
                      <th className="py-2.5 px-3 font-semibold">
                        {t.adminNudge.colTime}
                      </th>
                      <th className="py-2.5 px-3 font-semibold">
                        {t.adminNudge.colMode}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {logs.slice(0, 20).map((log) => (
                      <tr key={log.id}>
                        <td className="py-2 px-3">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {log.recipientName}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            {log.recipientEmail}
                          </div>
                        </td>
                        <td className="py-2 px-3 text-slate-600 dark:text-slate-300">
                          {log.reason}
                        </td>
                        <td className="py-2 px-3 font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {log.sentAt}
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                              log.deliveryMode === 'smtp'
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {log.deliveryMode === 'smtp'
                              ? t.adminNudge.modeSmtp
                              : t.adminNudge.modeRecorded}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={sending}
            className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            {t.common.close}
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={sending || selectedIds.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-45 text-white text-xs font-semibold transition-colors"
          >
            {sending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>
              {sending
                ? t.adminNudge.sendingBtn
                : t.adminNudge.sendBtn(selectedIds.length)}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
