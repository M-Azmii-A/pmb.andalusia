import {
  Users,
  Clock3,
  AlertCircle,
  CheckCircle2,
  CalendarDays,
  ArrowRight,
  FileCheck2,
  CreditCard,
  Megaphone,
  Settings,
  MoreHorizontal,
  GraduationCap,
  ShieldCheck,
  Mail,
  UserCog,
} from 'lucide-react';
import {
  AdminPermission,
  AdminTabId,
  ApplicantRecord,
  SiteConfig,
} from '../types/pmb';
import {
  computeMetrics,
  getGraduationLabel,
  hasAdminPermission,
  parseIndonesianDate,
} from '../utils/metrics';
import { useLanguage } from '../i18n/LanguageContext';
import {
  translateProdi,
  translateSiteConfigText,
  translateTrack,
} from '../i18n/domainLabels';
import { StatusLabel } from './StatusLabel';
import {
  MotionButtonCard,
  MotionCard,
  MotionSection,
  WordRevealHeading,
} from './motion/MotionPrimitives';

interface AdminHomeViewProps {
  applicants: ApplicantRecord[];
  siteConfig: SiteConfig;
  permissions?: AdminPermission[];
  isSuperAdmin?: boolean;
  onNavigateAdmin: (
    tab: AdminTabId,
    options?: { verificationFocus?: 'all' | 'docs' | 'payments'; applicantId?: string }
  ) => void;
  onOpenEmailNudgeModal?: () => void;
}

export function AdminHomeView({
  applicants,
  siteConfig,
  permissions,
  isSuperAdmin,
  onNavigateAdmin,
  onOpenEmailNudgeModal,
}: AdminHomeViewProps) {
  const { lang, t } = useLanguage();
  const canApplicants = hasAdminPermission(permissions, isSuperAdmin, 'applicants');
  const canVerification = hasAdminPermission(permissions, isSuperAdmin, 'verification');
  const canSettings = hasAdminPermission(permissions, isSuperAdmin, 'settings');

  const totalCount = applicants.length;
  const pendingDocsCount = applicants.reduce(
    (sum, a) => sum + a.documents.filter((d) => d.status === 'pending').length,
    0
  );
  const pendingBillsCount = applicants.reduce(
    (sum, a) => sum + a.finances.filter((f) => f.status === 'pending').length,
    0
  );
  const totalPendingReview = pendingDocsCount + pendingBillsCount;

  const incompleteCount = applicants.filter((a) => {
    const m = computeMetrics(a);
    return !m.isDataComplete || !m.isDocsUploaded;
  }).length;

  const verifiedOrLulusCount = applicants.filter((a) => {
    const m = computeMetrics(a);
    return a.graduationStatus === 'lulus' || m.isAllRequirementsComplete;
  }).length;

  const missingProdiCount = applicants.filter(
    (a) => !a.student.prodi || a.student.prodi.trim().length === 0
  ).length;
  const waitingFileSelectionCount = applicants.filter((a) => {
    const m = computeMetrics(a);
    return (
      m.isAllRequirementsComplete &&
      (a.fileSelectionStatus ?? 'dalam_proses') === 'dalam_proses'
    );
  }).length;

  const filePassedCount = applicants.filter(
    (a) => a.fileSelectionStatus === 'lulus_berkas'
  ).length;
  const cbtPassedCount = applicants.filter(
    (a) => a.offlineCbtStatus === 'lulus_tes'
  ).length;
  const acceptedCount = applicants.filter(
    (a) => a.graduationStatus === 'lulus'
  ).length;

  const deadlineObj = parseIndonesianDate(siteConfig.deadlineDate);
  const isRegistrationOpen =
    deadlineObj === null ? true : deadlineObj.getTime() >= Date.now();

  const latestApplicants = applicants.slice(0, 5);

  const rawQuickMenuCards: {
    id: string;
    label: string;
    icon: typeof Users;
    permission?: AdminPermission;
    onClick: () => void;
  }[] = [
    {
      id: 'menu-applicants',
      label: t.adminHome.quickMenus.applicants,
      icon: Users,
      permission: 'applicants',
      onClick: () => onNavigateAdmin('applicants'),
    },
    {
      id: 'menu-docs',
      label: t.adminHome.quickMenus.docs,
      icon: FileCheck2,
      permission: 'verification',
      onClick: () =>
        onNavigateAdmin('verification', { verificationFocus: 'docs' }),
    },
    {
      id: 'menu-payments',
      label: t.adminHome.quickMenus.payments,
      icon: CreditCard,
      permission: 'verification',
      onClick: () =>
        onNavigateAdmin('verification', { verificationFocus: 'payments' }),
    },
    {
      id: 'menu-admins',
      label: t.adminHome.quickMenus.admins,
      icon: UserCog,
      permission: 'manage_admins',
      onClick: () => onNavigateAdmin('admins'),
    },
    ...(onOpenEmailNudgeModal
      ? [
          {
            id: 'menu-nudge',
            label: t.adminHome.quickMenus.nudgeEmail,
            icon: Mail,
            onClick: onOpenEmailNudgeModal,
          },
        ]
      : []),
    {
      id: 'menu-announcements',
      label: t.adminHome.quickMenus.announcements,
      icon: Megaphone,
      permission: 'announcements',
      onClick: () => onNavigateAdmin('announcements'),
    },
    {
      id: 'menu-master',
      label: t.adminHome.quickMenus.master,
      icon: Settings,
      permission: 'master',
      onClick: () => onNavigateAdmin('master'),
    },
  ];

  const quickMenuCards = rawQuickMenuCards.filter((card) =>
    card.permission
      ? hasAdminPermission(permissions, isSuperAdmin, card.permission)
      : true
  );

  const rawActionItems: {
    id: string;
    title: string;
    subtitle: string;
    count: number;
    icon: typeof FileCheck2;
    permission: AdminPermission;
    onClick: () => void;
  }[] = [
    {
      id: 'act-docs',
      title: t.adminHome.actions.docsTitle,
      subtitle: t.adminHome.actions.docsSub,
      count: pendingDocsCount,
      icon: FileCheck2,
      permission: 'verification',
      onClick: () =>
        onNavigateAdmin('verification', { verificationFocus: 'docs' }),
    },
    {
      id: 'act-bills',
      title: t.adminHome.actions.billsTitle,
      subtitle: t.adminHome.actions.billsSub,
      count: pendingBillsCount,
      icon: CreditCard,
      permission: 'verification',
      onClick: () =>
        onNavigateAdmin('verification', { verificationFocus: 'payments' }),
    },
    {
      id: 'act-file-sel',
      title: t.adminHome.actions.fileSelTitle,
      subtitle: t.adminHome.actions.fileSelSub,
      count: waitingFileSelectionCount,
      icon: ShieldCheck,
      permission: 'verification',
      onClick: () =>
        onNavigateAdmin('verification', { verificationFocus: 'docs' }),
    },
    {
      id: 'act-prodi',
      title: t.adminHome.actions.prodiTitle,
      subtitle: t.adminHome.actions.prodiSub,
      count: missingProdiCount,
      icon: GraduationCap,
      permission: 'applicants',
      onClick: () => onNavigateAdmin('applicants'),
    },
  ];

  const actionItems = rawActionItems.filter((item) =>
    hasAdminPermission(permissions, isSuperAdmin, item.permission)
  );

  const getApplicantStatusBadge = (app: ApplicantRecord) => {
    const m = computeMetrics(app);
    const hasPending =
      app.documents.some((d) => d.status === 'pending') ||
      app.finances.some((f) => f.status === 'pending');

    if (app.graduationStatus === 'lulus') {
      return { kind: 'success' as const, label: t.adminHome.badges.passed };
    }
    if (app.graduationStatus === 'tidak_lulus') {
      return { kind: 'danger' as const, label: t.adminHome.badges.notPassed };
    }
    if (m.isFileSelectionFailed) {
      return { kind: 'danger' as const, label: t.adminHome.badges.failedFile };
    }
    if (hasPending) {
      return { kind: 'warning' as const, label: t.adminHome.badges.pendingVerify };
    }
    if (!m.isFinanceCleared) {
      return { kind: 'muted' as const, label: t.adminHome.badges.waitingPayment };
    }
    if (m.isCardUnlocked) {
      return {
        kind: 'info' as const,
        label: t.adminHome.badges.testQualified,
      };
    }
    if (m.isAllRequirementsComplete) {
      return { kind: 'warning' as const, label: t.adminHome.badges.fileSelection };
    }
    return { kind: 'warning' as const, label: t.adminHome.badges.incomplete };
  };

  return (
    <div className="space-y-6">
      {/* Row 1: Institutional Overview & Enrollment Funnel */}
      <MotionSection
        index={0}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
      >
        <div className="px-6 py-6 sm:px-7 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="max-w-2xl space-y-1.5">
            <div className="text-xs font-medium text-teal-700 dark:text-teal-400">
              {t.adminHome.bannerEyebrow}
            </div>
            <WordRevealHeading
              as="h2"
              text={siteConfig.institutionFullName}
              className="font-display text-2xl sm:text-[26px] font-bold text-slate-900 dark:text-white tracking-tight leading-tight"
            />
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {translateSiteConfigText('heroTagline', siteConfig.heroTagline, lang)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 space-y-0.5">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                <CalendarDays className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                <span>{t.adminHome.kpiPeriodTitle}</span>
                <span
                  className={`font-semibold ${
                    isRegistrationOpen
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-red-700 dark:text-red-400'
                  }`}
                >
                  · {isRegistrationOpen ? t.adminHome.kpiPeriodOpen : t.adminHome.kpiPeriodClosed}
                </span>
              </div>
              <div className="text-xs font-semibold text-slate-900 dark:text-white tabular-nums">
                {t.adminHome.kpiPeriodDeadlinePrefix} {siteConfig.deadlineDate}
              </div>
            </div>

            {canSettings && (
              <button
                type="button"
                onClick={() => onNavigateAdmin('settings')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-teal-700 dark:text-teal-400 transition-colors"
              >
                <span>{t.adminHome.viewDetailBtn}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Hairline Enrollment Funnel Strip */}
        <div
          className="border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800 bg-slate-50/50 dark:bg-slate-800/30"
          aria-label={t.adminHome.statsAria}
        >
          <div className="px-6 py-4 space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>{t.adminHome.kpiTotalTitle}</span>
              <Users className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" aria-hidden="true" />
            </div>
            <div className="font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {totalCount}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {t.adminHome.kpiTotalSub}
            </div>
          </div>

          <div className="px-6 py-4 space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>{t.adminHome.kpiPendingTitle}</span>
              <Clock3 className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            </div>
            <div className="font-display text-2xl font-bold text-amber-700 dark:text-amber-400 tabular-nums">
              {totalPendingReview}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {t.adminHome.kpiPendingSub(pendingDocsCount, pendingBillsCount)}
            </div>
          </div>

          <div className="px-6 py-4 space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>{t.adminHome.kpiIncompleteTitle}</span>
              <AlertCircle className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" aria-hidden="true" />
            </div>
            <div className="font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {incompleteCount}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {t.adminHome.kpiIncompleteSub} · CBT {cbtPassedCount}/{filePassedCount}
            </div>
          </div>

          <div className="px-6 py-4 space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>{t.adminHome.kpiVerifiedTitle}</span>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            </div>
            <div className="font-display text-2xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {verifiedOrLulusCount}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {t.adminHome.kpiVerifiedSub} · {acceptedCount} {t.adminHome.badges.passed}
            </div>
          </div>
        </div>
      </MotionSection>

      {/* Row 2: Quiet Operational Shortcuts */}
      {quickMenuCards.length > 0 && (
        <MotionSection
          index={1}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
        >
          <div>
            <WordRevealHeading
              as="h3"
              text={t.adminHome.quickMenuTitle}
              className="font-display text-sm font-bold text-slate-900 dark:text-white"
            />
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t.adminHome.quickMenuSub(siteConfig.institutionShortName)}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-2.5">
            {quickMenuCards.map((card, idx) => {
              const Icon = card.icon;
              return (
                <MotionButtonCard
                  key={card.id}
                  index={idx}
                  type="button"
                  onClick={card.onClick}
                  className="group flex items-center justify-between gap-2.5 px-3.5 py-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-teal-600/60 dark:hover:border-teal-500/60 hover:bg-slate-50/70 dark:hover:bg-slate-800/50 text-left transition-colors"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 group-hover:bg-teal-700 dark:group-hover:bg-teal-600 group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-snug">
                      {card.label}
                    </span>
                  </span>
                  <ArrowRight
                    className="w-3.5 h-3.5 shrink-0 text-slate-400 group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </MotionButtonCard>
              );
            })}
          </div>
        </MotionSection>
      )}

      {/* Row 3: Latest Applicants + Action Items */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Latest Applicants */}
        <MotionSection
          index={2}
          className="xl:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
        >
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
            <div>
              <WordRevealHeading
                as="h3"
                text={t.adminHome.latestTitle}
                className="font-display text-base font-bold text-slate-900 dark:text-white"
              />
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t.adminHome.latestSub}
              </p>
            </div>
            {canApplicants && (
              <button
                type="button"
                onClick={() => onNavigateAdmin('applicants')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 whitespace-nowrap"
              >
                <span>{t.adminHome.viewAllBtn}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5 whitespace-nowrap">{t.adminHome.table.regNum}</th>
                  <th className="py-3 px-3 whitespace-nowrap">{t.adminHome.table.fullName}</th>
                  <th className="py-3 px-3 whitespace-nowrap">{t.adminHome.table.prodi}</th>
                  <th className="py-3 px-3 whitespace-nowrap">{t.adminHome.table.track}</th>
                  <th className="py-3 px-3 whitespace-nowrap">{t.adminHome.table.status}</th>
                  <th className="py-3 px-3 whitespace-nowrap">{t.adminHome.table.regDate}</th>
                  <th className="py-3 px-5 whitespace-nowrap text-right">{t.adminHome.table.action}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {latestApplicants.map((app) => {
                  const status = getApplicantStatusBadge(app);
                  return (
                    <tr
                      key={app.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3.5 px-5 font-mono text-[11px] tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {app.registrationNumber}
                      </td>
                      <td className="py-3.5 px-3 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {app.student.fullName || '-'}
                      </td>
                      <td className="py-3.5 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {app.student.prodi
                          ? translateProdi(app.student.prodi, lang)
                          : t.common.notSelected}
                      </td>
                      <td className="py-3.5 px-3 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {app.student.track
                          ? translateTrack(app.student.track, lang)
                          : '-'}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <StatusLabel
                          kind={status.kind}
                          label={
                            app.graduationStatus !== 'dalam_proses'
                              ? getGraduationLabel(app.graduationStatus, lang)
                              : status.label
                          }
                        />
                      </td>
                      <td className="py-3.5 px-3 text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                        {app.registeredAt}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        {canApplicants ? (
                          <button
                            type="button"
                            onClick={() =>
                              onNavigateAdmin('applicants', { applicantId: app.id })
                            }
                            className="inline-flex items-center justify-center w-8 h-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                            aria-label={t.adminHome.table.manageAria(app.student.fullName)}
                            title={t.adminHome.table.manageTitle}
                          >
                            <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </MotionSection>

        {/* Right: Hairline Action Queue */}
        {actionItems.length > 0 && (
          <MotionSection
            index={3}
            className="xl:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <WordRevealHeading
                  as="h3"
                  text={t.adminHome.actionItemsTitle}
                  className="font-display text-base font-bold text-slate-900 dark:text-white"
                />
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {t.adminHome.actionItemsSub}
                </p>
              </div>
              {canVerification && (
                <button
                  type="button"
                  onClick={() => onNavigateAdmin('verification')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 whitespace-nowrap"
                >
                  <span>{t.adminHome.viewAllBtn}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {actionItems.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <MotionButtonCard
                    key={item.id}
                    index={idx}
                    hoverLift={false}
                    type="button"
                    onClick={item.onClick}
                    className="w-full flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-left transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon
                        className="w-4 h-4 shrink-0 text-slate-400 dark:text-slate-500"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {item.subtitle}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`font-mono text-sm font-semibold tabular-nums shrink-0 ${
                        item.count > 0
                          ? 'text-teal-700 dark:text-teal-400'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {item.count}
                    </span>
                  </MotionButtonCard>
                );
              })}
            </div>
          </MotionSection>
        )}
      </div>
    </div>
  );
}
