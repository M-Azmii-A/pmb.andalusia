import { useEffect, useRef, useState } from 'react';
import { Calendar, Check, ClipboardCheck, X } from 'lucide-react';
import {
  AdmissionMetrics,
  ApplicantRecord,
  OfflineCbtStatus,
  SiteConfig,
  TabId,
} from '../types/pmb';
import {
  formatRupiah,
  getFileSelectionLabel,
  getGraduationLabel,
} from '../utils/metrics';
import { StatusLabel, StatusKind } from './StatusLabel';
import { useLanguage } from '../i18n/LanguageContext';
import { translateProdi } from '../i18n/domainLabels';
import { MotionCard, WordRevealHeading } from './motion/MotionPrimitives';

interface ProgresViewProps {
  applicant: ApplicantRecord;
  siteConfig: SiteConfig;
  metrics: AdmissionMetrics;
  onNavigate: (tab: TabId) => void;
  onDownloadCardPdf: () => void;
}

interface TimelineStep {
  num: number;
  shortLabel: string;
  title: string;
  desc: string;
  visualState: 'done' | 'failed' | 'current' | 'locked';
  statusKind: StatusKind;
  statusLabel: string;
  offlineCbtDetail?: {
    schedule: string;
    attended: boolean;
    resultStatus: OfflineCbtStatus;
    note?: string;
    updatedAt?: string;
    locked: boolean;
  };
  action?: {
    label: string;
    onClick: () => void;
    variant: 'primary' | 'outline';
  };
}

export function ProgresView({
  applicant,
  siteConfig,
  metrics,
  onNavigate,
  onDownloadCardPdf,
}: ProgresViewProps) {
  const { lang, t } = useLanguage();
  const {
    isDataComplete,
    isProdiSelected,
    isDocsUploaded,
    isDocsVerified,
    isFinanceCleared,
    isAllRequirementsComplete,
    isFileSelectionPassed,
    isFileSelectionFailed,
    isCardUnlocked,
    currentStep,
  } = metrics;
  const {
    student,
    registrationNumber,
    fileSelectionStatus,
    fileSelectionNote,
    graduationStatus,
  } = applicant;

  const offlineCbtStatus: OfflineCbtStatus =
    applicant.offlineCbtStatus ?? 'belum_tes';

  const displayProdi = isProdiSelected
    ? translateProdi(student.prodi, lang)
    : t.progres.step2ProdiMissing;

  const steps: TimelineStep[] = [
    {
      num: 1,
      shortLabel: t.progres.shortLabels.step1,
      title: t.progres.step1Title,
      desc: t.progres.step1Desc(
        siteConfig.institutionShortName,
        student.email || '-',
        registrationNumber
      ),
      visualState: 'done',
      statusKind: 'success',
      statusLabel: t.progres.step1Status,
    },
    {
      num: 2,
      shortLabel: t.progres.shortLabels.step2,
      title: t.progres.step2Title,
      desc: t.progres.step2Desc(
        metrics.filledFields,
        metrics.totalFields,
        displayProdi,
        metrics.uploadedDocs,
        metrics.totalDocs,
        metrics.verifiedDocs
      ),
      visualState: isDataComplete && isDocsVerified ? 'done' : 'current',
      statusKind:
        isDataComplete && isDocsVerified
          ? 'success'
          : isDataComplete && isDocsUploaded
            ? 'info'
            : 'warning',
      statusLabel:
        isDataComplete && isDocsVerified
          ? t.progres.step2StatusDone
          : !isDataComplete
            ? t.progres.step2StatusData(metrics.dataPct)
            : !isDocsUploaded
              ? t.progres.step2StatusDocs(metrics.uploadedDocs, metrics.totalDocs)
              : t.progres.step2StatusWaitingAdmin,
      action: !isDataComplete
        ? {
            label: t.progres.step2CtaData,
            onClick: () => onNavigate('datadiri'),
            variant: 'primary',
          }
        : !isDocsUploaded
          ? {
              label: t.progres.step2CtaUpload,
              onClick: () => onNavigate('dokumen'),
              variant: 'primary',
            }
          : !isDocsVerified
            ? {
                label: t.progres.step2CtaCheckDocs,
                onClick: () => onNavigate('dokumen'),
                variant: 'outline',
              }
            : undefined,
    },
    {
      num: 3,
      shortLabel: t.progres.shortLabels.step3,
      title: t.progres.step3Title,
      desc: t.progres.step3Desc(
        formatRupiah(metrics.paidRequiredAmount),
        formatRupiah(metrics.totalRequiredAmount)
      ),
      visualState: isFinanceCleared
        ? 'done'
        : isDataComplete && isProdiSelected
          ? 'current'
          : 'locked',
      statusKind: isFinanceCleared
        ? 'success'
        : metrics.pendingRequiredBillsCount > 0
          ? 'info'
          : 'warning',
      statusLabel: isFinanceCleared
        ? t.progres.step3StatusPaid
        : metrics.pendingRequiredBillsCount > 0
          ? t.progres.step3StatusPending
          : t.progres.step3StatusUnpaid,
      action: !isFinanceCleared
        ? {
            label: t.progres.step3Cta,
            onClick: () => onNavigate('keuangan'),
            variant: isDataComplete ? 'primary' : 'outline',
          }
        : undefined,
    },
    {
      num: 4,
      shortLabel: t.progres.shortLabels.step4,
      title: t.progres.step4Title,
      desc: isFileSelectionPassed
        ? t.progres.step4DescPassed(fileSelectionNote)
        : isFileSelectionFailed
          ? t.progres.step4DescFailed(fileSelectionNote)
          : isAllRequirementsComplete
            ? t.progres.step4DescWaiting(siteConfig.institutionShortName)
            : t.progres.step4DescLocked,
      visualState: isFileSelectionPassed
        ? 'done'
        : isFileSelectionFailed
          ? 'failed'
          : isAllRequirementsComplete
            ? 'current'
            : 'locked',
      statusKind: isFileSelectionPassed
        ? 'success'
        : isFileSelectionFailed
          ? 'danger'
          : isAllRequirementsComplete
            ? 'info'
            : 'muted',
      statusLabel:
        isAllRequirementsComplete || fileSelectionStatus !== 'dalam_proses'
          ? getFileSelectionLabel(fileSelectionStatus, lang)
          : t.progres.step4StatusLocked,
      action: isCardUnlocked
        ? {
            label: t.progres.step4CtaDownloadCard,
            onClick: onDownloadCardPdf,
            variant: 'primary',
          }
        : isFileSelectionFailed
          ? {
              label: t.progres.step4CtaFailed,
              onClick: () => onNavigate('pengumuman'),
              variant: 'outline',
            }
          : undefined,
    },
    {
      num: 5,
      shortLabel: t.progres.shortLabels.step5,
      title: t.progres.step5OfflineTitle,
      desc: !isFileSelectionPassed
        ? t.progres.step5OfflineDescLocked
        : offlineCbtStatus === 'lulus_tes'
          ? t.progres.step5OfflineDescPassed(applicant.offlineCbtNote)
          : offlineCbtStatus === 'tidak_lulus_tes'
            ? t.progres.step5OfflineDescFailed(applicant.offlineCbtNote)
            : t.progres.step5OfflineDescPending(siteConfig.examDate),
      visualState: isFileSelectionFailed
        ? 'failed'
        : !isFileSelectionPassed
          ? 'locked'
          : offlineCbtStatus === 'lulus_tes'
            ? 'done'
            : offlineCbtStatus === 'tidak_lulus_tes'
              ? 'failed'
              : 'current',
      statusKind: !isFileSelectionPassed
        ? isFileSelectionFailed
          ? 'danger'
          : 'muted'
        : offlineCbtStatus === 'lulus_tes'
          ? 'success'
          : offlineCbtStatus === 'tidak_lulus_tes'
            ? 'danger'
            : 'info',
      statusLabel: !isFileSelectionPassed
        ? t.progres.step5OfflineStatusLocked
        : offlineCbtStatus === 'lulus_tes'
          ? t.progres.step5OfflineStatusPassed
          : offlineCbtStatus === 'tidak_lulus_tes'
            ? t.progres.step5OfflineStatusFailed
            : t.progres.step5OfflineStatusPending,
      offlineCbtDetail: {
        schedule: siteConfig.examDate,
        attended: offlineCbtStatus !== 'belum_tes',
        resultStatus: offlineCbtStatus,
        note: applicant.offlineCbtNote,
        updatedAt: applicant.offlineCbtUpdatedAt,
        locked: !isFileSelectionPassed,
      },
    },
    {
      num: 6,
      shortLabel: t.progres.shortLabels.step6,
      title: t.progres.step6Title,
      desc: isFileSelectionFailed
        ? t.progres.step6DescFailed
        : graduationStatus === 'lulus'
          ? t.progres.step6DescPassed(
              translateProdi(student.prodi, lang) || '-',
              applicant.adminNote
            )
          : graduationStatus === 'tidak_lulus'
            ? t.progres.step6DescNotPassed(applicant.adminNote)
            : t.progres.step6DescWaiting(siteConfig.institutionShortName),
      visualState: isFileSelectionFailed
        ? 'failed'
        : graduationStatus === 'lulus'
          ? 'done'
          : graduationStatus === 'tidak_lulus'
            ? 'failed'
            : isFileSelectionPassed && offlineCbtStatus !== 'belum_tes'
              ? 'current'
              : 'locked',
      statusKind: isFileSelectionFailed
        ? 'danger'
        : graduationStatus === 'lulus'
          ? 'success'
          : graduationStatus === 'tidak_lulus'
            ? 'danger'
            : isFileSelectionPassed
              ? 'info'
              : 'muted',
      statusLabel: isFileSelectionFailed
        ? t.progres.step6StatusFailed
        : getGraduationLabel(graduationStatus, lang),
      action:
        graduationStatus !== 'dalam_proses'
          ? {
              label: t.progres.step6Cta,
              onClick: () => onNavigate('pengumuman'),
              variant: 'primary',
            }
          : undefined,
    },
  ];

  const completedStepsCount = steps.filter(
    (s) => s.visualState === 'done' || s.visualState === 'failed'
  ).length;
  const targetProgressPct = Math.round((completedStepsCount / steps.length) * 100);

  const [animatedPct, setAnimatedPct] = useState(0);
  const [animatedReqPct, setAnimatedReqPct] = useState(0);
  const [isProgressAnimating, setIsProgressAnimating] = useState(false);
  const prevTargetRef = useRef<number | null>(null);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      setAnimatedPct(targetProgressPct);
      setAnimatedReqPct(metrics.overallPct);
    });

    let timerId: number | undefined;
    if (prevTargetRef.current !== null && prevTargetRef.current !== targetProgressPct) {
      setIsProgressAnimating(true);
      timerId = window.setTimeout(() => {
        setIsProgressAnimating(false);
      }, 750);
    }
    prevTargetRef.current = targetProgressPct;

    return () => {
      window.cancelAnimationFrame(rafId);
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
      }
    };
  }, [targetProgressPct, metrics.overallPct]);

  const progressBarColor =
    graduationStatus === 'tidak_lulus' || isFileSelectionFailed
      ? 'bg-red-600'
      : graduationStatus === 'lulus' || targetProgressPct === 100
        ? 'bg-emerald-600'
        : 'bg-teal-700 dark:bg-teal-500';

  const progressTextColor =
    graduationStatus === 'tidak_lulus' || isFileSelectionFailed
      ? 'text-red-700 dark:text-red-400'
      : graduationStatus === 'lulus' || targetProgressPct === 100
        ? 'text-emerald-700 dark:text-emerald-400'
        : 'text-teal-700 dark:text-teal-400';

  return (
    <div className="space-y-6">
      {/* Registration Requirements Linear Completion Bar */}
      <MotionCard
        index={0}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <WordRevealHeading
              as="h2"
              text={t.progres.reqBarTitle}
              className="font-display text-base font-bold text-slate-900 dark:text-white"
            />
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t.progres.reqBarSubtitle}
            </p>
          </div>
          <div className="font-display text-2xl font-bold tabular-nums text-teal-700 dark:text-teal-400 shrink-0">
            {metrics.overallPct}%
          </div>
        </div>

        <div
          role="progressbar"
          aria-label={t.progres.reqBarTitle}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={metrics.overallPct}
          className="relative w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden"
        >
          <div
            className={`h-full rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none ${
              metrics.overallPct === 100
                ? 'bg-emerald-600'
                : 'bg-teal-700 dark:bg-teal-500'
            }`}
            style={{ width: `${animatedReqPct}%` }}
          />
        </div>

        <div className="border-t border-slate-200 dark:border-slate-800 pt-4 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800 text-xs">
          <div className="py-2 sm:py-0 sm:pr-4 flex items-center justify-between gap-2">
            <span className="text-slate-600 dark:text-slate-300 font-medium">
              {t.progres.reqBioLabel}
            </span>
            <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
              {metrics.dataPct}% ({metrics.filledFields}/{metrics.totalFields})
            </span>
          </div>
          <div className="py-2 sm:py-0 sm:px-4 flex items-center justify-between gap-2">
            <span className="text-slate-600 dark:text-slate-300 font-medium">
              {t.progres.reqDocsLabel}
            </span>
            <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
              {metrics.verifiedDocs}/{metrics.totalDocs}
            </span>
          </div>
          <div className="py-2 sm:py-0 sm:pl-4 flex items-center justify-between gap-2">
            <span className="text-slate-600 dark:text-slate-300 font-medium">
              {t.progres.reqFinLabel}
            </span>
            <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
              {metrics.paidRequiredBillsCount}/{metrics.requiredBillsCount}
            </span>
          </div>
        </div>
      </MotionCard>

      {/* Selection Stages Linear Bar */}
      <MotionCard
        index={1}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.progres.subtitle(siteConfig.institutionShortName)}
            </div>
            <WordRevealHeading
              as="h2"
              text={t.progres.heading(currentStep, steps.length)}
              className="font-display text-xl font-bold text-slate-900 dark:text-white"
            />
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {t.progres.description}
            </p>
          </div>

          <div className="sm:text-right shrink-0">
            <div
              className={`font-display text-2xl font-bold tabular-nums transition-colors duration-300 ${progressTextColor}`}
            >
              {targetProgressPct}%
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {t.progres.stepsCompleted(completedStepsCount, steps.length)}
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <div
            role="progressbar"
            aria-label={t.progres.progressBarAria}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={targetProgressPct}
            className="relative w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden"
          >
            <div
              className={`h-full rounded-full transition-[width,background-color] duration-700 ease-out motion-reduce:transition-none ${progressBarColor} ${
                isProgressAnimating ? 'opacity-90' : 'opacity-100'
              }`}
              style={{ width: `${animatedPct}%` }}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-0.5">
            {steps.map((step) => (
              <div
                key={step.num}
                className={`flex items-center gap-1.5 text-[11px] transition-colors duration-300 ${
                  step.visualState === 'done'
                    ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                    : step.visualState === 'failed'
                      ? 'text-red-700 dark:text-red-400 font-semibold'
                      : step.visualState === 'current'
                        ? 'text-teal-700 dark:text-teal-400 font-semibold'
                        : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                <span className="font-mono tabular-nums shrink-0">
                  {step.num}.
                </span>
                <span className="truncate">{step.shortLabel}</span>
              </div>
            ))}
          </div>
        </div>
      </MotionCard>

      {/* Vertical 6-Stage Timeline */}
      <MotionCard
        index={2}
        hoverLift={false}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8"
      >
        <ol className="relative space-y-6">
          {steps.map((step, index) => {
            const isLast = index === steps.length - 1;
            return (
              <li key={step.num} className="relative pl-12">
                {!isLast && (
                  <span
                    className="absolute left-[15px] top-9 bottom-[-24px] w-0.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden"
                    aria-hidden="true"
                  >
                    <span
                      className={`block w-full rounded-full transition-all duration-500 ease-out motion-reduce:transition-none ${
                        step.visualState === 'done'
                          ? 'h-full bg-emerald-400'
                          : step.visualState === 'failed'
                            ? 'h-full bg-red-400'
                            : step.visualState === 'current'
                              ? 'h-1/2 bg-teal-300'
                              : 'h-0 bg-slate-200 dark:bg-slate-800'
                      }`}
                    />
                  </span>
                )}

                <span
                  className={`absolute left-0 top-0.5 w-8 h-8 rounded-lg flex items-center justify-center text-xs font-mono font-semibold tabular-nums border transition-colors duration-300 ${
                    step.visualState === 'done'
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : step.visualState === 'failed'
                        ? 'bg-red-600 border-red-600 text-white'
                        : step.visualState === 'current'
                          ? 'bg-teal-700 border-teal-700 text-white dark:bg-teal-600 dark:border-teal-600'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {step.visualState === 'done' ? (
                    <Check className="w-4 h-4" aria-hidden="true" />
                  ) : step.visualState === 'failed' ? (
                    <X className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    step.num
                  )}
                </span>

                <div
                  className={
                    !isLast
                      ? 'pb-6 border-b border-slate-100 dark:border-slate-800'
                      : ''
                  }
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <h3
                      className={`font-display text-base font-bold transition-colors duration-300 ${
                        step.visualState === 'locked'
                          ? 'text-slate-500 dark:text-slate-400'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {step.num}. {step.title}
                    </h3>
                    <StatusLabel kind={step.statusKind} label={step.statusLabel} />
                  </div>

                  <p
                    className={`mt-1.5 text-sm leading-relaxed max-w-3xl transition-colors duration-300 ${
                      step.visualState === 'locked'
                        ? 'text-slate-400 dark:text-slate-500'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {step.desc}
                  </p>

                  {step.offlineCbtDetail && (
                    <div className="mt-3.5 border-t border-slate-200 dark:border-slate-800 pt-3.5 space-y-2.5 text-xs max-w-3xl">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="flex items-start gap-2">
                          <Calendar className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" aria-hidden="true" />
                          <div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {t.progres.step5OfflineScheduleLabel}
                            </div>
                            <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                              {step.offlineCbtDetail.schedule}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-start gap-2">
                          <ClipboardCheck className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" aria-hidden="true" />
                          <div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {t.progres.step5OfflineAttendanceLabel}
                            </div>
                            <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                              {step.offlineCbtDetail.attended
                                ? t.progres.step5OfflineAttendedYes
                                : t.progres.step5OfflineAttendedNo}
                            </div>
                          </div>
                        </div>

                        <div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {t.progres.step5OfflineResultLabel}
                          </div>
                          <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                            {step.offlineCbtDetail.locked
                              ? t.progres.step5OfflineStatusLocked
                              : step.offlineCbtDetail.resultStatus === 'lulus_tes'
                                ? t.progres.step5OfflineStatusPassed
                                : step.offlineCbtDetail.resultStatus ===
                                    'tidak_lulus_tes'
                                  ? t.progres.step5OfflineStatusFailed
                                  : t.progres.step5OfflineStatusPending}
                          </div>
                        </div>
                      </div>

                      {(step.offlineCbtDetail.note ||
                        step.offlineCbtDetail.updatedAt) && (
                        <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                          {step.offlineCbtDetail.note && (
                            <span>
                              <strong>{t.progres.step5OfflineNoteLabel}</strong>{' '}
                              {step.offlineCbtDetail.note}
                            </span>
                          )}
                          {step.offlineCbtDetail.updatedAt && (
                            <span className="text-slate-400 dark:text-slate-500 tabular-nums">
                              {t.progres.step5OfflineUpdatedAt(
                                step.offlineCbtDetail.updatedAt
                              )}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {step.action && (
                    <div className="mt-3.5">
                      <button
                        type="button"
                        onClick={step.action.onClick}
                        className={`px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors duration-150 ${
                          step.action.variant === 'primary'
                            ? 'bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white'
                            : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {step.action.label}
                      </button>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </MotionCard>
    </div>
  );
}
