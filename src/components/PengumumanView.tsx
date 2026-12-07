import { useState } from 'react';
import {
  Megaphone,
  Calendar,
  ChevronRight,
  CheckCircle2,
  XCircle,
  Clock3,
  FileDown,
  FileText,
} from 'lucide-react';
import {
  AdmissionMetrics,
  AnnouncementItem,
  ApplicantRecord,
  SiteConfig,
  TabId,
} from '../types/pmb';
import {
  getFileSelectionLabel,
  getGraduationLabel,
  getOfflineCbtLabel,
} from '../utils/metrics';
import { StatusLabel } from './StatusLabel';
import { useLanguage } from '../i18n/LanguageContext';
import {
  translateAnnouncement,
  translateAnnouncementCategory,
  translateProdi,
} from '../i18n/domainLabels';
import {
  MotionButtonCard,
  MotionSection,
  WordRevealHeading,
} from './motion/MotionPrimitives';

interface PengumumanViewProps {
  applicant: ApplicantRecord;
  siteConfig: SiteConfig;
  metrics: AdmissionMetrics;
  onNavigate: (tab: TabId) => void;
  onDownloadCardPdf: () => void;
  onOpenAnnouncementDetail: (item: AnnouncementItem) => void;
}

export function PengumumanView({
  applicant,
  siteConfig,
  metrics,
  onNavigate,
  onDownloadCardPdf,
  onOpenAnnouncementDetail,
}: PengumumanViewProps) {
  const { lang, t } = useLanguage();
  const [categoryFilter, setCategoryFilter] = useState<string>('Semua');
  const {
    student,
    registrationNumber,
    fileSelectionStatus,
    fileSelectionNote,
    fileSelectionUpdatedAt,
    offlineCbtStatus,
    graduationStatus,
    adminNote,
  } = applicant;

  const categories = ['Semua', 'Jadwal Seleksi', 'Administrasi', 'Kelulusan'];
  const filteredAnnouncements = siteConfig.announcements.filter(
    (item) => categoryFilter === 'Semua' || item.category === categoryFilter
  );

  const headlineFailed =
    fileSelectionStatus === 'tidak_lulus_berkas' || graduationStatus === 'tidak_lulus';
  const headlineSuccess = graduationStatus === 'lulus';

  return (
    <div className="space-y-6">
      <MotionSection
        index={0}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-7 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="flex items-start gap-3.5">
            <div
              className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${
                headlineSuccess
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400'
                  : headlineFailed
                    ? 'bg-red-50 dark:bg-red-950/60 border-red-200 dark:border-red-800 text-red-700 dark:text-red-400'
                    : 'bg-teal-50 dark:bg-teal-950/60 border-teal-200 dark:border-teal-800 text-teal-700 dark:text-teal-400'
              }`}
            >
              {headlineSuccess ? (
                <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
              ) : headlineFailed ? (
                <XCircle className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Clock3 className="w-5 h-5" aria-hidden="true" />
              )}
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t.pengumuman.headerLabel} ·{' '}
                <span className="font-mono tabular-nums">{registrationNumber}</span>
              </div>
              <WordRevealHeading
                as="h2"
                text={
                  fileSelectionStatus === 'tidak_lulus_berkas'
                    ? t.pengumuman.headlineFailedFile
                    : graduationStatus === 'lulus'
                      ? t.pengumuman.headlinePassed(student.fullName)
                      : graduationStatus === 'tidak_lulus'
                        ? t.pengumuman.headlineNotPassed
                        : fileSelectionStatus === 'lulus_berkas'
                          ? t.pengumuman.headlineTestQualified
                          : t.pengumuman.headlineWaitingFile
                }
                className="font-display text-xl font-bold text-slate-900 dark:text-white mt-0.5"
              />
            </div>
          </div>

          <StatusLabel
            kind={
              fileSelectionStatus === 'tidak_lulus_berkas'
                ? 'danger'
                : graduationStatus === 'lulus'
                  ? 'success'
                  : graduationStatus === 'tidak_lulus'
                    ? 'danger'
                    : fileSelectionStatus === 'lulus_berkas'
                      ? 'info'
                      : 'warning'
            }
            label={
              fileSelectionStatus === 'tidak_lulus_berkas'
                ? t.studentDashboard.badges.failedFile
                : graduationStatus !== 'dalam_proses'
                  ? getGraduationLabel(graduationStatus, lang)
                  : getFileSelectionLabel(fileSelectionStatus, lang)
            }
          />
        </div>

        {/* Two-stage screening summary */}
        <div className="border border-slate-200 dark:border-slate-800 rounded-lg bg-slate-50/70 dark:bg-slate-800/40 grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800 text-xs">
          <div className="p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-slate-900 dark:text-white">
                {t.pengumuman.stage1Title}
              </span>
              <StatusLabel
                kind={
                  fileSelectionStatus === 'lulus_berkas'
                    ? 'success'
                    : fileSelectionStatus === 'tidak_lulus_berkas'
                      ? 'danger'
                      : 'warning'
                }
                label={getFileSelectionLabel(fileSelectionStatus, lang)}
              />
            </div>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              {fileSelectionNote
                ? fileSelectionNote
                : fileSelectionStatus === 'lulus_berkas'
                  ? t.pengumuman.stage1PassedDefault
                  : fileSelectionStatus === 'tidak_lulus_berkas'
                    ? t.pengumuman.stage1FailedDefault
                    : t.pengumuman.stage1WaitingDefault}
            </p>
            {fileSelectionUpdatedAt && (
              <div className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                {t.pengumuman.stage1UpdatedAt(fileSelectionUpdatedAt)}
              </div>
            )}
          </div>

          <div className="p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-slate-900 dark:text-white">
                {t.pengumuman.stage2Title}
              </span>
              <StatusLabel
                kind={
                  fileSelectionStatus === 'tidak_lulus_berkas'
                    ? 'danger'
                    : graduationStatus === 'lulus'
                      ? 'success'
                      : graduationStatus === 'tidak_lulus'
                        ? 'danger'
                        : 'info'
                }
                label={
                  fileSelectionStatus === 'tidak_lulus_berkas'
                    ? t.pengumuman.stage2Locked
                    : getGraduationLabel(graduationStatus, lang)
                }
              />
            </div>
            <div className="grid grid-cols-2 gap-2 text-slate-600 dark:text-slate-300 pt-0.5">
              <div>
                <span>{t.pengumuman.stage2ProdiLabel}</span>
                <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                  {student.prodi ? translateProdi(student.prodi, lang) : '-'}
                </div>
              </div>
              <div>
                <span>{t.pengumuman.stage2TestStatusLabel}</span>
                <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                  {fileSelectionStatus === 'tidak_lulus_berkas'
                    ? t.pengumuman.stage2TestIneligible
                    : fileSelectionStatus === 'lulus_berkas'
                      ? getOfflineCbtLabel(offlineCbtStatus, lang)
                      : t.pengumuman.stage2TestWaiting}
                </div>
              </div>
            </div>
          </div>
        </div>

        {adminNote && (
          <div className="text-xs text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 rounded-lg px-4 py-3">
            <strong className="text-slate-900 dark:text-white">
              {t.pengumuman.adminNoteLabel}
            </strong>{' '}
            {adminNote}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          {graduationStatus === 'lulus' && (
            <>
              <button
                type="button"
                onClick={() => onNavigate('keuangan')}
                className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-semibold transition-colors"
              >
                {t.pengumuman.ctaReRegistration}
              </button>
              {metrics.isCardUnlocked && (
                <button
                  type="button"
                  onClick={onDownloadCardPdf}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold transition-colors"
                >
                  <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.pengumuman.ctaDownloadProof}</span>
                </button>
              )}
            </>
          )}
          {graduationStatus === 'dalam_proses' && (
            <button
              type="button"
              onClick={() => onNavigate('progres')}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold transition-colors"
            >
              {t.pengumuman.ctaMonitorProgress}
            </button>
          )}
        </div>
      </MotionSection>

      <MotionSection
        index={1}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
      >
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Megaphone className="w-5 h-5 text-teal-600 dark:text-teal-400 shrink-0" aria-hidden="true" />
            <div>
              <WordRevealHeading
                as="h3"
                text={t.pengumuman.boardTitle(siteConfig.institutionShortName)}
                className="font-display text-base font-bold text-slate-900 dark:text-white"
              />
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t.pengumuman.boardSubtitle}
              </p>
            </div>
          </div>

          <div
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg"
            role="tablist"
            aria-label={t.pengumuman.filterAria}
          >
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={categoryFilter === cat}
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                  categoryFilter === cat
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {translateAnnouncementCategory(cat, lang)}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {filteredAnnouncements.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              {t.pengumuman.emptyCategory}
            </div>
          ) : (
            filteredAnnouncements.map((item, idx) => {
              const localized = translateAnnouncement(item, lang);
              return (
                <MotionButtonCard
                  key={item.id}
                  index={idx}
                  type="button"
                  onClick={() => onOpenAnnouncementDetail(item)}
                  className="w-full text-left p-6 space-y-2 hover:bg-slate-50/80 dark:hover:bg-slate-800/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-500 transition-colors group"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1.5 text-teal-700 dark:text-teal-400 font-medium tabular-nums">
                        <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                        {localized.date}
                      </span>
                      {localized.category && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{localized.category}</span>
                        </>
                      )}
                      {item.pdfFileId && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 font-medium">
                            <FileText className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                            <span>{item.pdfFileName || 'PDF'}</span>
                          </span>
                        </>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-400 group-hover:text-teal-800 dark:group-hover:text-teal-300 shrink-0">
                      <span>{t.pengumuman.readMoreBtn}</span>
                      <ChevronRight
                        className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                  <h4 className="font-display text-base font-bold text-slate-900 dark:text-white group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors">
                    {localized.title}
                  </h4>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl line-clamp-2">
                    {localized.description}
                  </p>
                </MotionButtonCard>
              );
            })
          )}
        </div>
      </MotionSection>
    </div>
  );
}
