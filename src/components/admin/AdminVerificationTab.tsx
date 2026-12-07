import { useState } from 'react';
import {
  ClipboardCheck,
  Eye,
  CheckCircle2,
  XCircle,
  FileText,
  FolderOpen,
  Users,
  ShieldCheck,
  RotateCcw,
  Mail,
} from 'lucide-react';
import {
  ApplicantRecord,
  DocumentItem,
  FileSelectionStatus,
  FinanceItem,
  SiteConfig,
} from '../../types/pmb';
import {
  computeMetrics,
  formatRupiah,
  getFileSelectionLabel,
} from '../../utils/metrics';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  translateDocumentField,
  translateFinanceField,
  translateProdi,
} from '../../i18n/domainLabels';
import { StatusLabel } from '../StatusLabel';
import {
  MotionCard,
  MotionSection,
  WordRevealHeading,
} from '../motion/MotionPrimitives';

interface AdminVerificationTabProps {
  applicants: ApplicantRecord[];
  siteConfig: SiteConfig;
  focusFilter?: 'all' | 'docs' | 'payments';
  onChangeFocusFilter?: (next: 'all' | 'docs' | 'payments') => void;
  onVerifyDoc: (applicantId: string, docId: string) => void;
  onVerifyManyDocs?: (
    items: { applicantId: string; docId: string }[],
    sectionLabel: string
  ) => void;
  onRejectDoc: (applicantId: string, docId: string) => void;
  onVerifyFinanceBill: (applicantId: string, billId: string) => void;
  onRejectFinanceBill: (applicantId: string, billId: string) => void;
  onSetFileSelection: (
    applicantId: string,
    status: FileSelectionStatus,
    fileSelectionNote?: string
  ) => void;
  onOpenEmailNudgeModal?: () => void;
  onPreviewDoc: (doc: DocumentItem, studentName: string) => void;
  onPreviewPayment: (bill: FinanceItem, studentName: string) => void;
}

type DocQueueGroupMode = 'by_section' | 'by_applicant';

export function AdminVerificationTab({
  applicants,
  siteConfig,
  focusFilter = 'all',
  onChangeFocusFilter,
  onVerifyDoc,
  onVerifyManyDocs,
  onRejectDoc,
  onVerifyFinanceBill,
  onRejectFinanceBill,
  onSetFileSelection,
  onOpenEmailNudgeModal,
  onPreviewDoc,
  onPreviewPayment,
}: AdminVerificationTabProps) {
  const { lang, t } = useLanguage();
  const [docGroupMode, setDocGroupMode] = useState<DocQueueGroupMode>('by_section');
  const [selectedDocSection, setSelectedDocSection] = useState<string>('all');
  const [noteByApplicant, setNoteByApplicant] = useState<Record<string, string>>({});

  const pendingDocs = applicants.flatMap((app) =>
    app.documents
      .filter((doc) => doc.status === 'pending')
      .map((doc) => ({ applicant: app, doc }))
  );

  const templateSectionMap = new Map<
    string,
    { id: string; name: string; required: boolean; desc: string }
  >();
  siteConfig.documentTemplates.forEach((tpl) => {
    templateSectionMap.set(tpl.id, {
      id: tpl.id,
      name: translateDocumentField(tpl.id, 'name', tpl.name, lang),
      required: tpl.required,
      desc: translateDocumentField(tpl.id, 'desc', tpl.desc, lang),
    });
  });
  pendingDocs.forEach(({ doc }) => {
    if (!templateSectionMap.has(doc.id)) {
      templateSectionMap.set(doc.id, {
        id: doc.id,
        name: translateDocumentField(doc.id, 'name', doc.name, lang),
        required: doc.required,
        desc: translateDocumentField(doc.id, 'desc', doc.desc, lang),
      });
    }
  });

  const docSections = Array.from(templateSectionMap.values()).map((section) => ({
    ...section,
    items: pendingDocs.filter(({ doc }) => doc.id === section.id),
  }));

  const visibleDocSections =
    selectedDocSection === 'all'
      ? docSections
      : docSections.filter((s) => s.id === selectedDocSection);

  const applicantDocGroups = applicants
    .map((app) => ({
      applicant: app,
      items: app.documents.filter((d) => d.status === 'pending'),
    }))
    .filter((group) => group.items.length > 0);

  const handleApproveSection = (
    items: { applicantId: string; docId: string }[],
    sectionLabel: string
  ) => {
    if (items.length === 0) return;
    if (onVerifyManyDocs) {
      onVerifyManyDocs(items, sectionLabel);
    } else {
      items.forEach((item) => onVerifyDoc(item.applicantId, item.docId));
    }
  };

  const pendingBills = applicants.flatMap((app) =>
    app.finances
      .filter((bill) => bill.status === 'pending')
      .map((bill) => ({ applicant: app, bill }))
  );

  const fileSelectionCandidates = applicants
    .map((app) => ({
      applicant: app,
      metrics: computeMetrics(app),
    }))
    .filter(
      ({ applicant, metrics }) =>
        metrics.isAllRequirementsComplete ||
        (applicant.fileSelectionStatus ?? 'dalam_proses') !== 'dalam_proses'
    )
    .sort((a, b) => {
      const aWaiting = (a.applicant.fileSelectionStatus ?? 'dalam_proses') === 'dalam_proses' ? 0 : 1;
      const bWaiting = (b.applicant.fileSelectionStatus ?? 'dalam_proses') === 'dalam_proses' ? 0 : 1;
      return aWaiting - bWaiting;
    });

  const waitingFileSelectionCount = fileSelectionCandidates.filter(
    ({ applicant }) =>
      (applicant.fileSelectionStatus ?? 'dalam_proses') === 'dalam_proses'
  ).length;

  return (
    <div className="space-y-6">
      <MotionCard
        index={0}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-teal-700 dark:text-teal-400">
            <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
            <span>{t.adminVerification.eyebrow}</span>
          </div>
          <WordRevealHeading
            as="h2"
            text={t.adminVerification.title}
            className="font-display text-xl font-bold text-slate-900 dark:text-white"
          />
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {t.adminVerification.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {onOpenEmailNudgeModal && (
            <button
              type="button"
              onClick={onOpenEmailNudgeModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/40 hover:bg-teal-100 dark:hover:bg-teal-950/70 text-teal-800 dark:text-teal-200 text-xs font-semibold whitespace-nowrap transition-colors"
            >
              <Mail className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.adminNudge.openBtn}</span>
            </button>
          )}

          {onChangeFocusFilter && (
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {(
                [
                  { id: 'all', label: t.adminVerification.filterAll },
                  {
                    id: 'docs',
                    label: t.adminVerification.filterDocs(pendingDocs.length),
                  },
                  {
                    id: 'payments',
                    label: t.adminVerification.filterPayments(pendingBills.length),
                  },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeFocusFilter(opt.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                    focusFilter === opt.id
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          <div className="text-xs text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
            {t.adminVerification.pendingQueueLabel}{' '}
            <strong className="font-mono text-slate-900 dark:text-white">
              {t.adminVerification.itemsCount(pendingDocs.length + pendingBills.length)}
            </strong>
          </div>
        </div>
      </MotionCard>

      {/* 01. Pending Document Verification Queue */}
      {(focusFilter === 'all' || focusFilter === 'docs') && (
        <MotionSection
          index={1}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
        >
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <WordRevealHeading
                  as="h3"
                  text={t.adminVerification.sec1Title(pendingDocs.length)}
                  className="font-display text-base font-bold text-slate-900 dark:text-white"
                />
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {t.adminVerification.sec1Sub}
                </p>
              </div>

              <div
                className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start sm:self-auto"
                role="tablist"
                aria-label={t.adminVerification.sec1Title(pendingDocs.length)}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={docGroupMode === 'by_section'}
                  onClick={() => setDocGroupMode('by_section')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                    docGroupMode === 'by_section'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.adminVerification.modeBySection}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={docGroupMode === 'by_applicant'}
                  onClick={() => setDocGroupMode('by_applicant')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                    docGroupMode === 'by_applicant'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.adminVerification.modeByApplicant}</span>
                </button>
              </div>
            </div>

            {docGroupMode === 'by_section' && (
              <div
                className="flex flex-wrap items-center gap-1.5 pt-1"
                role="tablist"
                aria-label={t.adminVerification.modeBySection}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={selectedDocSection === 'all'}
                  onClick={() => setSelectedDocSection('all')}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors ${
                    selectedDocSection === 'all'
                      ? 'border-teal-700 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {t.adminVerification.allSectionsTab(pendingDocs.length)}
                </button>
                {docSections.map((section) => (
                  <button
                    key={section.id}
                    type="button"
                    role="tab"
                    aria-selected={selectedDocSection === section.id}
                    onClick={() => setSelectedDocSection(section.id)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap tabular-nums transition-colors ${
                      selectedDocSection === section.id
                        ? 'border-teal-700 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300'
                        : section.items.length > 0
                          ? 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:border-slate-300'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                    }`}
                  >
                    {section.name} ({section.items.length})
                  </button>
                ))}
              </div>
            )}
          </div>

          {docGroupMode === 'by_section' ? (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {visibleDocSections.map((section, idx) => (
                <div key={section.id} className="bg-white dark:bg-slate-900">
                  <div className="px-6 py-3 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <FileText
                        className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {t.adminVerification.sectionBadge(
                          String(idx + 1).padStart(2, '0')
                        )}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                        ·
                      </span>
                      <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        {section.name}
                      </h4>
                      <span
                        className={`text-xs font-medium ${
                          section.required
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        · {section.required ? t.common.required : t.common.optional}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        className={`font-mono text-xs tabular-nums font-semibold ${
                          section.items.length > 0
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {section.items.length > 0
                          ? t.adminVerification.filesWaiting(section.items.length)
                          : t.adminVerification.zeroWaiting}
                      </span>
                      {section.items.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            handleApproveSection(
                              section.items.map(({ applicant, doc }) => ({
                                applicantId: applicant.id,
                                docId: doc.id,
                              })),
                              section.name
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap transition-colors"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t.adminVerification.approveSectionBtn}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {section.items.length === 0 ? (
                    <div className="px-6 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                      {t.adminVerification.emptySectionMsg(section.name)}
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {section.items.map(({ applicant, doc }) => (
                        <div
                          key={`${applicant.id}-${doc.id}`}
                          className="px-6 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-slate-900 dark:text-white text-sm">
                                {applicant.student.fullName}
                              </span>
                              <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                                ({applicant.registrationNumber})
                              </span>
                              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                                ·
                              </span>
                              <span className="text-slate-600 dark:text-slate-300">
                                {translateProdi(applicant.student.prodi, lang)}
                              </span>
                            </div>
                            <div className="text-slate-700 dark:text-slate-300 flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-teal-700 dark:text-teal-400">
                                {doc.fileName}
                              </span>
                              {doc.fileSize && (
                                <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                                  ({doc.fileSize})
                                </span>
                              )}
                              {doc.uploadedAt && (
                                <span className="text-slate-400 dark:text-slate-500">
                                  · {t.adminVerification.uploadedPrefix} {doc.uploadedAt}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => onPreviewDoc(doc, applicant.student.fullName)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold whitespace-nowrap"
                            >
                              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{t.common.preview}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onRejectDoc(applicant.id, doc.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-white dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-700 dark:text-red-400 font-semibold whitespace-nowrap"
                            >
                              <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{t.adminVerification.rejectBtn}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onVerifyDoc(applicant.id, doc.id)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold whitespace-nowrap"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{t.adminVerification.approveDocBtn}</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {applicantDocGroups.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  {t.adminVerification.allDocsDoneMsg}
                </div>
              ) : (
                applicantDocGroups.map(({ applicant, items }) => (
                  <div key={applicant.id} className="bg-white dark:bg-slate-900">
                    <div className="px-6 py-3 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
                          {applicant.student.fullName}
                        </span>
                        <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                          ({applicant.registrationNumber})
                        </span>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                          ·
                        </span>
                        <span className="text-slate-600 dark:text-slate-300">
                          {translateProdi(applicant.student.prodi, lang)}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono text-xs tabular-nums font-semibold text-amber-700 dark:text-amber-400">
                          {t.adminVerification.filesWaiting(items.length)}
                        </span>
                        {items.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              handleApproveSection(
                                items.map((doc) => ({
                                  applicantId: applicant.id,
                                  docId: doc.id,
                                })),
                                applicant.student.fullName
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap transition-colors"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{t.adminVerification.approveAllApplicantBtn}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {items.map((doc) => (
                        <div
                          key={`${applicant.id}-${doc.id}`}
                          className="px-6 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {translateDocumentField(doc.id, 'name', doc.name, lang)}
                            </div>
                            <div className="text-slate-700 dark:text-slate-300 flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-teal-700 dark:text-teal-400">
                                {doc.fileName}
                              </span>
                              {doc.fileSize && (
                                <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                                  ({doc.fileSize})
                                </span>
                              )}
                              {doc.uploadedAt && (
                                <span className="text-slate-400 dark:text-slate-500">
                                  · {t.adminVerification.uploadedPrefix} {doc.uploadedAt}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => onPreviewDoc(doc, applicant.student.fullName)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold whitespace-nowrap"
                            >
                              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{t.common.preview}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onRejectDoc(applicant.id, doc.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-white dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-700 dark:text-red-400 font-semibold whitespace-nowrap"
                            >
                              <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{t.adminVerification.rejectBtn}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onVerifyDoc(applicant.id, doc.id)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold whitespace-nowrap"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{t.adminVerification.approveDocBtn}</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </MotionSection>
      )}

      {/* 02. Pending Payment Verification Queue */}
      {(focusFilter === 'all' || focusFilter === 'payments') && (
        <MotionSection
          index={2}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
        >
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div>
              <WordRevealHeading
                as="h3"
                text={t.adminVerification.sec2Title(pendingBills.length)}
                className="font-display text-base font-bold text-slate-900 dark:text-white"
              />
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t.adminVerification.sec2Sub}
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {pendingBills.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                {t.adminVerification.emptyBillsMsg}
              </div>
            ) : (
              pendingBills.map(({ applicant, bill }) => (
                <div
                  key={`${applicant.id}-${bill.id}`}
                  className="px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-slate-900 dark:text-white text-sm">
                        {applicant.student.fullName}
                      </span>
                      <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                        ({applicant.registrationNumber})
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                        ·
                      </span>
                      <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                        {formatRupiah(bill.amount)}
                      </span>
                    </div>
                    <div className="text-slate-700 dark:text-slate-300">
                      <strong>
                        {translateFinanceField(bill.id, 'title', bill.title, lang)}
                      </strong>{' '}
                      · {bill.paymentMethod || 'Transfer'}
                      {bill.senderAccount ? ` · ${bill.senderAccount}` : ''}
                      {bill.senderName ? ` (${bill.senderName})` : ''}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {bill.proofFileName && (
                      <button
                        type="button"
                        onClick={() => onPreviewPayment(bill, applicant.student.fullName)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold"
                      >
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.adminVerification.proofBtn}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onRejectFinanceBill(applicant.id, bill.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-white dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-700 dark:text-red-400 font-semibold"
                    >
                      <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.adminVerification.rejectBtn}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onVerifyFinanceBill(applicant.id, bill.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white font-semibold"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.adminVerification.markPaidBtn}</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </MotionSection>
      )}

      {/* 03. File Selection Decision (Test Eligibility) */}
      {(focusFilter === 'all' || focusFilter === 'docs') && (
        <MotionSection
          index={3}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
        >
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                <WordRevealHeading
                  as="h3"
                  text={t.adminVerification.sec3Title(waitingFileSelectionCount)}
                  className="font-display text-base font-bold text-slate-900 dark:text-white"
                />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t.adminVerification.sec3Sub}
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {fileSelectionCandidates.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                {t.adminVerification.emptyFileSelMsg}
              </div>
            ) : (
              fileSelectionCandidates.map(({ applicant, metrics }) => {
                const status = applicant.fileSelectionStatus ?? 'dalam_proses';
                const noteVal =
                  noteByApplicant[applicant.id] ?? applicant.fileSelectionNote ?? '';

                return (
                  <div
                    key={applicant.id}
                    className="px-6 py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4 text-xs"
                  >
                    <div className="min-w-0 space-y-1.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-900 dark:text-white text-sm">
                          {applicant.student.fullName}
                        </span>
                        <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                          ({applicant.registrationNumber})
                        </span>
                        <StatusLabel
                          kind={
                            status === 'lulus_berkas'
                              ? 'success'
                              : status === 'tidak_lulus_berkas'
                                ? 'danger'
                                : 'warning'
                          }
                          label={getFileSelectionLabel(status, lang)}
                        />
                      </div>
                      <div className="text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-2">
                        <span>
                          {applicant.student.prodi
                            ? translateProdi(applicant.student.prodi, lang)
                            : '-'}
                        </span>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                          ·
                        </span>
                        <span className="font-mono tabular-nums">
                          {t.adminVerification.metricsSummary(
                            metrics.dataPct,
                            metrics.verifiedDocs,
                            metrics.totalDocs,
                            metrics.paidRequiredBillsCount,
                            metrics.requiredBillsCount
                          )}
                        </span>
                        {applicant.fileSelectionUpdatedAt && (
                          <span className="text-slate-400 dark:text-slate-500">
                            · {t.adminVerification.updatedPrefix}{' '}
                            {applicant.fileSelectionUpdatedAt}
                          </span>
                        )}
                      </div>
                      <input
                        type="text"
                        value={noteVal}
                        onChange={(e) =>
                          setNoteByApplicant((prev) => ({
                            ...prev,
                            [applicant.id]: e.target.value,
                          }))
                        }
                        placeholder={t.adminVerification.notePlaceholder}
                        className="w-full max-w-xl px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onSetFileSelection(
                            applicant.id,
                            'lulus_berkas',
                            noteVal.trim() || undefined
                          )
                        }
                        disabled={status === 'lulus_berkas'}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white font-semibold whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.adminVerification.passFileBtn}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onSetFileSelection(
                            applicant.id,
                            'tidak_lulus_berkas',
                            noteVal.trim() || undefined
                          )
                        }
                        disabled={status === 'tidak_lulus_berkas'}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-white dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-45 text-red-700 dark:text-red-400 font-semibold whitespace-nowrap"
                      >
                        <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.adminVerification.failFileBtn}</span>
                      </button>

                      {status !== 'dalam_proses' && (
                        <button
                          type="button"
                          onClick={() =>
                            onSetFileSelection(
                              applicant.id,
                              'dalam_proses',
                              noteVal.trim() || undefined
                            )
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold whitespace-nowrap"
                        >
                          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t.common.reset}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </MotionSection>
      )}
    </div>
  );
}
