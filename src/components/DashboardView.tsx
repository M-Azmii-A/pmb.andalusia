import { useMemo, useState } from 'react';
import { Cell, Pie, PieChart, Tooltip } from 'recharts';
import {
  ArrowRight,
  Bell,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock3,
  CreditCard,
  FileDown,
  FileText,
  Mail,
  Upload,
  UserCheck,
  XCircle,
} from 'lucide-react';
import {
  AdmissionMetrics,
  AnnouncementItem,
  ApplicantRecord,
  NotificationLogItem,
  SiteConfig,
  StudentActivityLogItem,
  TabId,
} from '../types/pmb';
import {
  formatRupiah,
  getFileSelectionLabel,
  getGraduationLabel,
} from '../utils/metrics';
import {
  ActivityFeedEntry,
  buildStudentActivityFeed,
} from '../utils/activityFeed';
import { StatusLabel } from './StatusLabel';
import { useLanguage } from '../i18n/LanguageContext';
import { useTheme } from '../theme/ThemeContext';
import {
  translateAnnouncement,
  translateAnnouncementCategory,
  translateProdi,
} from '../i18n/domainLabels';
import {
  MotionButtonCard,
  MotionCard,
  MotionSection,
  WordRevealHeading,
} from './motion/MotionPrimitives';

interface DashboardViewProps {
  applicant: ApplicantRecord;
  siteConfig: SiteConfig;
  metrics: AdmissionMetrics;
  notificationLogs?: NotificationLogItem[];
  activityLogs?: StudentActivityLogItem[];
  onNavigate: (tab: TabId) => void;
  onOpenCardModal: () => void;
  onDownloadCardPdf: () => void;
  onOpenAnnouncementDetail: (item: AnnouncementItem) => void;
}

type ActivityFilterKey = 'all' | 'documents' | 'payments' | 'selection';

function renderActivityIcon(entry: ActivityFeedEntry) {
  if (entry.type === 'email_nudge') {
    return <Mail className="w-4 h-4" aria-hidden="true" />;
  }
  if (entry.type === 'document_uploaded' || entry.type === 'payment_uploaded') {
    return <Upload className="w-4 h-4" aria-hidden="true" />;
  }
  if (entry.type === 'payment_received') {
    return <CreditCard className="w-4 h-4" aria-hidden="true" />;
  }
  if (entry.type === 'profile_updated' || entry.type === 'registration') {
    return <UserCheck className="w-4 h-4" aria-hidden="true" />;
  }
  if (entry.tone === 'danger') {
    return <XCircle className="w-4 h-4" aria-hidden="true" />;
  }
  if (entry.tone === 'warning') {
    return <Clock3 className="w-4 h-4" aria-hidden="true" />;
  }
  return <CheckCircle2 className="w-4 h-4" aria-hidden="true" />;
}

function getToneIconClasses(tone: ActivityFeedEntry['tone']) {
  switch (tone) {
    case 'success':
      return 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800';
    case 'warning':
      return 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800';
    case 'danger':
      return 'bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800';
    default:
      return 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 border border-teal-200 dark:border-teal-800';
  }
}

export function DashboardView({
  applicant,
  siteConfig,
  metrics,
  notificationLogs = [],
  activityLogs = [],
  onNavigate,
  onOpenCardModal,
  onDownloadCardPdf,
  onOpenAnnouncementDetail,
}: DashboardViewProps) {
  const { lang, t } = useLanguage();
  const { theme } = useTheme();
  const [activityFilter, setActivityFilter] = useState<ActivityFilterKey>('all');
  const [showAllActivity, setShowAllActivity] = useState(false);

  const isDark = theme === 'dark';
  const clampedOverallPct = Math.max(0, Math.min(100, metrics.overallPct));
  const progressChartData = useMemo(
    () => [
      { key: 'completed', name: t.studentDashboard.kpi.completionProgress, value: clampedOverallPct },
      { key: 'remaining', name: 'remaining', value: Math.max(0, 100 - clampedOverallPct) },
    ],
    [clampedOverallPct, t.studentDashboard.kpi.completionProgress]
  );

  const activeRingColor =
    clampedOverallPct >= 100
      ? isDark
        ? '#10b981'
        : '#059669'
      : isDark
        ? '#14b8a6'
        : '#0f766e';
  const trackRingColor = isDark ? '#1e293b' : '#e2e8f0';

  const activityEntries = useMemo(
    () =>
      buildStudentActivityFeed(
        applicant,
        notificationLogs,
        activityLogs,
        lang,
        t
      ),
    [applicant, notificationLogs, activityLogs, lang, t]
  );

  const filteredActivity = useMemo(() => {
    if (activityFilter === 'all') return activityEntries;
    return activityEntries.filter((entry) => entry.category === activityFilter);
  }, [activityEntries, activityFilter]);

  const visibleActivity = showAllActivity
    ? filteredActivity
    : filteredActivity.slice(0, 6);
  const {
    student,
    registrationNumber,
    fileSelectionStatus,
    fileSelectionNote,
    graduationStatus,
  } = applicant;

  const displayProdi = student.prodi ? translateProdi(student.prodi, lang) : '';

  let nextActionLabel = t.studentDashboard.actions.viewCard;
  let onPrimaryAction = onOpenCardModal;
  let heroDescription = t.studentDashboard.heroDesc.allComplete;

  if (!metrics.isDataComplete) {
    nextActionLabel = t.studentDashboard.actions.completeData;
    onPrimaryAction = () => onNavigate('datadiri');
    heroDescription = t.studentDashboard.heroDesc.missingData(
      metrics.totalFields - metrics.filledFields,
      siteConfig.deadlineDate
    );
  } else if (!metrics.isDocsUploaded) {
    nextActionLabel = t.studentDashboard.actions.uploadDocs;
    onPrimaryAction = () => onNavigate('dokumen');
    heroDescription = t.studentDashboard.heroDesc.missingDocs(
      metrics.totalDocs - metrics.uploadedDocs,
      siteConfig.institutionShortName
    );
  } else if (!metrics.isFinanceCleared) {
    nextActionLabel = t.studentDashboard.actions.completePayment;
    onPrimaryAction = () => onNavigate('keuangan');
    heroDescription = t.studentDashboard.heroDesc.missingFinance(
      formatRupiah(metrics.totalRequiredAmount - metrics.paidRequiredAmount)
    );
  } else if (!metrics.isDocsVerified) {
    nextActionLabel = t.studentDashboard.actions.monitorVerification;
    onPrimaryAction = () => onNavigate('progres');
    heroDescription = t.studentDashboard.heroDesc.awaitingDocVerify(
      siteConfig.institutionShortName
    );
  } else if (fileSelectionStatus === 'tidak_lulus_berkas') {
    nextActionLabel = t.studentDashboard.actions.viewFileResult;
    onPrimaryAction = () => onNavigate('pengumuman');
    heroDescription =
      t.studentDashboard.heroDesc.fileSelectionFailed(fileSelectionNote);
  } else if (fileSelectionStatus !== 'lulus_berkas') {
    nextActionLabel = t.studentDashboard.actions.monitorFileSelection;
    onPrimaryAction = () => onNavigate('progres');
    heroDescription = t.studentDashboard.heroDesc.awaitingFileSelection(
      siteConfig.institutionShortName
    );
  } else if (graduationStatus === 'lulus') {
    nextActionLabel = t.studentDashboard.actions.downloadGradCard;
    onPrimaryAction = onDownloadCardPdf;
    heroDescription = t.studentDashboard.heroDesc.graduated(
      siteConfig.institutionShortName,
      displayProdi || '-'
    );
  } else if (graduationStatus === 'tidak_lulus') {
    nextActionLabel = t.studentDashboard.actions.viewSelectionDetails;
    onPrimaryAction = () => onNavigate('pengumuman');
    heroDescription = t.studentDashboard.heroDesc.notGraduated;
  } else {
    heroDescription = t.studentDashboard.heroDesc.testQualified;
  }

  const selectionBadge = (() => {
    if (fileSelectionStatus === 'tidak_lulus_berkas') {
      return { kind: 'danger' as const, label: t.studentDashboard.badges.failedFile };
    }
    if (graduationStatus === 'lulus') {
      return { kind: 'success' as const, label: t.studentDashboard.badges.passedFinal };
    }
    if (graduationStatus === 'tidak_lulus') {
      return { kind: 'danger' as const, label: t.studentDashboard.badges.failedFinal };
    }
    if (metrics.isCardUnlocked) {
      return { kind: 'info' as const, label: t.studentDashboard.badges.testQualified };
    }
    if (metrics.isAllRequirementsComplete) {
      return {
        kind: 'warning' as const,
        label: t.studentDashboard.badges.waitingFileSelection,
      };
    }
    return { kind: 'warning' as const, label: t.studentDashboard.badges.inProgress };
  })();

  const checklistTasks: {
    id: string;
    title: string;
    detail: string;
    done: boolean;
    failed?: boolean;
    cta: string;
    onClick: () => void;
  }[] = [
    {
      id: 'data',
      title: t.studentDashboard.tasks.dataTitle,
      detail: metrics.isDataComplete
        ? t.studentDashboard.tasks.dataDone(metrics.totalFields, displayProdi)
        : displayProdi
          ? t.studentDashboard.tasks.dataPartialWithProdi(
              metrics.filledFields,
              metrics.totalFields,
              displayProdi
            )
          : t.studentDashboard.tasks.dataPartialNoProdi(
              metrics.filledFields,
              metrics.totalFields
            ),
      done: metrics.isDataComplete,
      cta: metrics.isDataComplete
        ? t.studentDashboard.tasks.dataCtaDone
        : t.studentDashboard.tasks.dataCtaTodo,
      onClick: () => onNavigate('datadiri'),
    },
    {
      id: 'docs',
      title: t.studentDashboard.tasks.docsTitle,
      detail: metrics.isDocsVerified
        ? t.studentDashboard.tasks.docsDone(metrics.totalDocs)
        : t.studentDashboard.tasks.docsPartial(
            metrics.uploadedDocs,
            metrics.totalDocs,
            metrics.verifiedDocs
          ),
      done: metrics.isDocsVerified,
      cta: metrics.isDocsUploaded
        ? t.studentDashboard.tasks.docsCtaUploaded
        : t.studentDashboard.tasks.docsCtaTodo,
      onClick: () => onNavigate('dokumen'),
    },
    {
      id: 'finance',
      title: t.studentDashboard.tasks.financeTitle,
      detail: metrics.isFinanceCleared
        ? t.studentDashboard.tasks.financeDone(
            formatRupiah(metrics.totalRequiredAmount)
          )
        : t.studentDashboard.tasks.financePartial(
            formatRupiah(metrics.paidRequiredAmount),
            formatRupiah(metrics.totalRequiredAmount)
          ),
      done: metrics.isFinanceCleared,
      cta: metrics.isFinanceCleared
        ? t.studentDashboard.tasks.financeCtaDone
        : t.studentDashboard.tasks.financeCtaTodo,
      onClick: () => onNavigate('keuangan'),
    },
    {
      id: 'file_selection',
      title: t.studentDashboard.tasks.fileSelTitle,
      detail:
        fileSelectionStatus === 'lulus_berkas'
          ? t.studentDashboard.tasks.fileSelPassed(fileSelectionNote)
          : fileSelectionStatus === 'tidak_lulus_berkas'
            ? t.studentDashboard.tasks.fileSelFailed(fileSelectionNote)
            : metrics.isAllRequirementsComplete
              ? t.studentDashboard.tasks.fileSelWaiting
              : t.studentDashboard.tasks.fileSelLocked,
      done: fileSelectionStatus === 'lulus_berkas',
      failed: fileSelectionStatus === 'tidak_lulus_berkas',
      cta:
        fileSelectionStatus === 'dalam_proses'
          ? t.studentDashboard.tasks.fileSelCtaWaiting
          : t.studentDashboard.tasks.fileSelCtaDone,
      onClick: () =>
        onNavigate(
          fileSelectionStatus === 'dalam_proses' ? 'progres' : 'pengumuman'
        ),
    },
    {
      id: 'result',
      title: t.studentDashboard.tasks.resultTitle(siteConfig.institutionShortName),
      detail:
        fileSelectionStatus === 'tidak_lulus_berkas'
          ? t.studentDashboard.tasks.resultFailedFile
          : graduationStatus === 'dalam_proses'
            ? metrics.isFileSelectionPassed
              ? t.studentDashboard.tasks.resultWaitingQualified
              : t.studentDashboard.tasks.resultWaitingPreFile
            : t.studentDashboard.tasks.resultDecided(
                getGraduationLabel(graduationStatus, lang),
                applicant.adminNote
              ),
      done: graduationStatus === 'lulus',
      failed:
        graduationStatus === 'tidak_lulus' ||
        fileSelectionStatus === 'tidak_lulus_berkas',
      cta: t.studentDashboard.tasks.resultCta,
      onClick: () => onNavigate('pengumuman'),
    },
  ];

  return (
    <div className="space-y-6">
      <MotionSection className="rounded-xl bg-slate-900 text-white p-6 sm:p-8 border border-slate-800">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
              <span>{siteConfig.institutionShortName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-teal-300">
                {registrationNumber}
              </span>
              <span aria-hidden="true">·</span>
              <span>{displayProdi || t.studentDashboard.prodiUnselected}</span>
            </div>

            <WordRevealHeading
              as="h2"
              text={t.studentDashboard.welcomeHeading(
                student.fullName || t.common.studentFallback
              )}
              className="font-display text-2xl sm:text-3xl font-bold tracking-tight [text-wrap:balance]"
            />

            <p className="text-sm sm:text-[15px] text-slate-300 leading-relaxed">
              {heroDescription}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end gap-3 shrink-0">
            <button
              type="button"
              onClick={onPrimaryAction}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400"
            >
              {metrics.isAllRequirementsComplete && graduationStatus === 'lulus' ? (
                <FileDown className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : null}
              <span>{nextActionLabel}</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
            <div className="text-xs text-slate-400 tabular-nums">
              {fileSelectionStatus === 'tidak_lulus_berkas'
                ? `${t.studentDashboard.heroFooter.statusPrefix} ${getFileSelectionLabel(
                    fileSelectionStatus,
                    lang
                  )}`
                : metrics.isCardUnlocked
                  ? t.studentDashboard.heroFooter.cardUnlocked
                  : metrics.isAllRequirementsComplete
                    ? t.studentDashboard.heroFooter.waitingFileSelection
                    : `${t.studentDashboard.heroFooter.deadlinePrefix} ${siteConfig.deadlineDate}`}
            </div>
          </div>
        </div>
      </MotionSection>

      <MotionSection
        index={0}
        aria-label={t.studentDashboard.kpi.summaryAria}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 divide-y md:divide-y-0 xl:divide-x divide-slate-200 dark:divide-slate-800"
      >
        <div className="md:col-span-2 xl:col-span-4 p-5 flex items-center gap-4 min-w-0">
          <div
            className="relative w-[108px] h-[108px] shrink-0"
            role="img"
            aria-label={`${t.studentDashboard.kpi.overallChartAria}: ${clampedOverallPct}%`}
          >
            <PieChart width={108} height={108}>
              <Pie
                data={progressChartData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                startAngle={90}
                endAngle={-270}
                innerRadius={36}
                outerRadius={48}
                paddingAngle={clampedOverallPct > 0 && clampedOverallPct < 100 ? 2 : 0}
                cornerRadius={clampedOverallPct > 0 && clampedOverallPct < 100 ? 4 : 0}
                stroke="none"
                isAnimationActive={false}
              >
                <Cell fill={activeRingColor} />
                <Cell fill={trackRingColor} />
              </Pie>
              <Tooltip
                wrapperStyle={{ zIndex: 20, outline: 'none' }}
                content={({ active }) => {
                  if (!active) return null;
                  return (
                    <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-lg px-3 py-2 text-xs space-y-1 min-w-[165px]">
                      <div className="font-semibold text-slate-900 dark:text-white flex items-center justify-between gap-3">
                        <span>{t.studentDashboard.kpi.completionProgress}</span>
                        <span className="font-mono tabular-nums text-teal-700 dark:text-teal-400">
                          {clampedOverallPct}%
                        </span>
                      </div>
                      <div className="border-t border-slate-100 dark:border-slate-800 pt-1 space-y-0.5 text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                        <div className="flex justify-between gap-3">
                          <span>{t.studentDashboard.kpi.personalDataShort} (35%)</span>
                          <span className="font-mono">{metrics.dataPct}%</span>
                        </div>
                        <div className="flex justify-between gap-3">
                          <span>{t.studentDashboard.kpi.documentsShort} (35%)</span>
                          <span className="font-mono">{metrics.docPct}%</span>
                        </div>
                        <div className="flex justify-between gap-3">
                          <span>{t.studentDashboard.kpi.financeShort} (30%)</span>
                          <span className="font-mono">{metrics.financePct}%</span>
                        </div>
                      </div>
                    </div>
                  );
                }}
              />
            </PieChart>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-display text-xl font-bold text-slate-900 dark:text-white tabular-nums leading-none">
                {clampedOverallPct}%
              </span>
            </div>
          </div>

          <div className="min-w-0 flex-1 space-y-2">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.studentDashboard.kpi.completionProgress}
            </div>
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600 dark:text-slate-300 truncate">
                  {t.studentDashboard.kpi.personalDataShort}
                </span>
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {metrics.dataPct}%
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600 dark:text-slate-300 truncate">
                  {t.studentDashboard.kpi.documentsShort}
                </span>
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {metrics.docPct}%
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600 dark:text-slate-300 truncate">
                  {t.studentDashboard.kpi.financeShort}
                </span>
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {metrics.financePct}%
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="xl:col-span-2 p-5 flex flex-col justify-between gap-2 min-w-0 md:border-t md:border-r xl:border-t-0 xl:border-r-0 border-slate-200 dark:border-slate-800">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.studentDashboard.kpi.dataAndDocs}
          </div>
          <div className="font-display text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
            {metrics.verifiedDocs}/{metrics.totalDocs}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {t.studentDashboard.kpi.dataDocsMeta(
              metrics.dataPct,
              metrics.uploadedDocs,
              metrics.totalDocs
            )}
          </div>
        </div>

        <div className="xl:col-span-3 p-5 flex flex-col justify-between gap-2 min-w-0 md:border-t xl:border-t-0 border-slate-200 dark:border-slate-800">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.studentDashboard.kpi.registrationFinance}
          </div>
          <div className="font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {formatRupiah(metrics.paidRequiredAmount)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {t.studentDashboard.kpi.billsClearedMeta(
              metrics.paidRequiredBillsCount,
              metrics.requiredBillsCount
            )}
          </div>
        </div>

        <div className="md:col-span-2 xl:col-span-3 p-5 flex flex-col justify-between gap-2 min-w-0 md:border-t xl:border-t-0 border-slate-200 dark:border-slate-800">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.studentDashboard.kpi.selectionStatus}
          </div>
          <div className="py-1 min-w-0">
            <StatusLabel
              kind={selectionBadge.kind}
              label={selectionBadge.label}
              wrap
            />
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {getFileSelectionLabel(fileSelectionStatus, lang)}
          </div>
        </div>
      </MotionSection>

      {fileSelectionStatus === 'tidak_lulus_berkas' && (
        <section className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <XCircle className="w-5 h-5 text-red-700 dark:text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-0.5">
              <div className="text-sm font-bold text-red-950 dark:text-red-100">
                {t.studentDashboard.failedBannerTitle}
              </div>
              <div className="text-xs text-red-800 dark:text-red-300">
                {fileSelectionNote || t.studentDashboard.failedBannerDefaultNote}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('pengumuman')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-red-300 dark:border-red-700 bg-white dark:bg-slate-900 hover:bg-red-100 dark:hover:bg-red-950 text-red-800 dark:text-red-200 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
          >
            <span>{t.studentDashboard.viewAnnouncementBtn}</span>
          </button>
        </section>
      )}

      {metrics.isCardUnlocked && graduationStatus !== 'lulus' && (
        <section className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-0.5">
              <div className="text-sm font-bold text-emerald-950 dark:text-emerald-100">
                {t.studentDashboard.unlockedBannerTitle}
              </div>
              <div className="text-xs text-emerald-800 dark:text-emerald-300">
                {t.studentDashboard.unlockedBannerDesc}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onDownloadCardPdf}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
          >
            <FileDown className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.studentDashboard.downloadCardBtn}</span>
          </button>
        </section>
      )}

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <MotionCard
          index={0}
          hoverLift={false}
          className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl"
        >
          <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
            <div>
              <WordRevealHeading
                as="h3"
                text={t.studentDashboard.checklistTitle}
                className="font-display text-base font-bold text-slate-900 dark:text-white"
              />
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t.studentDashboard.checklistSubtitle}
              </p>
            </div>
            <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
              {t.common.stageOf(metrics.currentStep, 6)}
            </span>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {checklistTasks.map((task) => (
              <div
                key={task.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className={`mt-0.5 shrink-0 ${
                      task.failed
                        ? 'text-red-600 dark:text-red-400'
                        : task.done
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {task.failed ? (
                      <XCircle className="w-5 h-5" aria-hidden="true" />
                    ) : task.done ? (
                      <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                    ) : (
                      <Clock3 className="w-5 h-5" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {task.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      {task.detail}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={task.onClick}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 ${
                    task.done || task.failed
                      ? 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                      : 'bg-teal-700 text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500'
                  }`}
                >
                  {task.cta}
                </button>
              </div>
            ))}
          </div>
        </MotionCard>

        <MotionCard
          index={1}
          hoverLift={false}
          className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl"
        >
          <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
            <div>
              <WordRevealHeading
                as="h3"
                text={t.studentDashboard.announcementsTitle}
                className="font-display text-base font-bold text-slate-900 dark:text-white"
              />
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t.studentDashboard.announcementsSubtitle(
                  siteConfig.institutionShortName
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('pengumuman')}
              className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 whitespace-nowrap"
            >
              {t.studentDashboard.viewAllBtn}
            </button>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {siteConfig.announcements.slice(0, 3).map((item, idx) => {
              const localized = translateAnnouncement(item, lang);
              return (
                <MotionButtonCard
                  key={item.id}
                  index={idx}
                  type="button"
                  onClick={() => onOpenAnnouncementDetail(item)}
                  className="w-full text-left px-6 py-4 space-y-1.5 hover:bg-slate-50/80 dark:hover:bg-slate-800/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-500 transition-colors group"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-teal-700 dark:text-teal-400 font-medium tabular-nums min-w-0">
                      <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{localized.date}</span>
                      {item.category && (
                        <>
                          <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                          <span className="text-slate-500 dark:text-slate-400 truncate">
                            {translateAnnouncementCategory(item.category, lang)}
                          </span>
                        </>
                      )}
                      {item.pdfFileId && (
                        <>
                          <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 font-medium">
                            <FileText className="w-3 h-3 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                            <span>PDF</span>
                          </span>
                        </>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-teal-700 dark:text-teal-400 group-hover:text-teal-800 dark:group-hover:text-teal-300 shrink-0">
                      <span>{t.studentDashboard.readDetailBtn}</span>
                      <ChevronRight
                        className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors">
                    {localized.title}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
                    {localized.description}
                  </p>
                </MotionButtonCard>
              );
            })}
          </div>
        </MotionCard>
      </section>

      <MotionCard
        index={2}
        hoverLift={false}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl"
      >
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0">
            <WordRevealHeading
              as="h3"
              text={t.studentDashboard.activityFeed.title}
              className="font-display text-base font-bold text-slate-900 dark:text-white"
            />
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t.studentDashboard.activityFeed.subtitle}
            </p>
          </div>

          <div
            role="tablist"
            aria-label={t.studentDashboard.activityFeed.title}
            className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start lg:self-auto"
          >
            {(
              [
                ['all', t.studentDashboard.activityFeed.filters.all],
                ['documents', t.studentDashboard.activityFeed.filters.documents],
                ['payments', t.studentDashboard.activityFeed.filters.payments],
                ['selection', t.studentDashboard.activityFeed.filters.selection],
              ] as const
            ).map(([key, label]) => {
              const active = activityFilter === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setActivityFilter(key);
                    setShowAllActivity(false);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {activityEntries.length === 0 ? (
          <div className="px-6 py-10 text-center space-y-2">
            <div className="w-10 h-10 mx-auto rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center">
              <Bell className="w-5 h-5" aria-hidden="true" />
            </div>
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              {t.studentDashboard.activityFeed.emptyAll}
            </p>
          </div>
        ) : filteredActivity.length === 0 ? (
          <div className="px-6 py-10 text-center space-y-3">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {t.studentDashboard.activityFeed.emptyFiltered}
            </p>
            <button
              type="button"
              onClick={() => setActivityFilter('all')}
              className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              {t.studentDashboard.activityFeed.resetFilterBtn}
            </button>
          </div>
        ) : (
          <>
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {visibleActivity.map((entry, idx) => (
                <MotionButtonCard
                  key={entry.id}
                  index={idx}
                  type="button"
                  onClick={() => onNavigate(entry.targetTab)}
                  className="w-full text-left px-6 py-4 flex items-start sm:items-center justify-between gap-4 hover:bg-slate-50/80 dark:hover:bg-slate-800/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-500 transition-colors group"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 sm:mt-0 ${getToneIconClasses(
                        entry.tone
                      )}`}
                    >
                      {renderActivityIcon(entry)}
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors">
                        {entry.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <span>{entry.categoryLabel}</span>
                        {entry.subtitle && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-slate-600 dark:text-slate-300 break-words">
                              {entry.subtitle}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                      {entry.timestamp}
                    </span>
                    <ChevronRight
                      className="w-4 h-4 text-slate-400 group-hover:text-teal-600 dark:group-hover:text-teal-400 group-hover:translate-x-0.5 transition-all"
                      aria-hidden="true"
                    />
                  </div>
                </MotionButtonCard>
              ))}
            </div>

            {filteredActivity.length > 6 && (
              <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowAllActivity((prev) => !prev)}
                  className="px-4 py-1.5 rounded-lg text-xs font-semibold text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/50 transition-colors"
                >
                  {showAllActivity
                    ? t.studentDashboard.activityFeed.showLess
                    : t.studentDashboard.activityFeed.showMore(filteredActivity.length)}
                </button>
              </div>
            )}
          </>
        )}
      </MotionCard>
    </div>
  );
}
