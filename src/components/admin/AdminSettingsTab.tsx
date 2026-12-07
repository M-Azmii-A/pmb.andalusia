import { useEffect, useRef, useState } from 'react';
import {
  Sliders,
  Save,
  RotateCcw,
  Upload,
  Trash2,
  HeartPulse,
  Loader2,
  ImageIcon,
  Mail,
  Eye,
  EyeOff,
  CheckCircle2,
} from 'lucide-react';
import { DEFAULT_SITE_CONFIG } from '../../constants/defaultPmbState';
import { AdminSmtpSettingsView, LoginBackgroundPreset, SiteConfig } from '../../types/pmb';
import { getPublicFileUrl, pmbApi } from '../../utils/api';
import { useLanguage } from '../../i18n/LanguageContext';
import { LOGIN_BACKGROUND_PRESETS } from '../loginBackgroundPresets';
import {
  MotionCard,
  MotionSection,
  WordRevealHeading,
} from '../motion/MotionPrimitives';

interface AdminSettingsTabProps {
  siteConfig: SiteConfig;
  authToken?: string;
  onSaveSettings: (partial: Partial<SiteConfig>) => void;
  onUploadLogo?: (file: File) => Promise<void>;
  onDeleteLogo?: () => Promise<void>;
  onUploadLoginBackground?: (file: File) => Promise<void>;
  onDeleteLoginBackground?: () => Promise<void>;
  onRequestReset?: () => void;
  onNotify?: (message: string, kind?: 'success' | 'error') => void;
}

const DEFAULT_FLOW_STEPS = DEFAULT_SITE_CONFIG.loginFlowSteps ?? [
  'Buat akun atau aktivasi akun dengan Nomor Pendaftaran',
  'Isi formulir data diri, pilih prodi & unggah berkas',
  'Lakukan pembayaran & tunggu verifikasi panitia',
  'Lulus Seleksi Berkas · Cetak Kartu Peserta',
  'Ikuti Tes CBT (Offline) di kampus & pantau kelulusan akhir',
];

function padFlowSteps(steps?: string[]): string[] {
  const base = Array.isArray(steps) && steps.length > 0 ? steps : DEFAULT_FLOW_STEPS;
  return [0, 1, 2, 3, 4].map((idx) => base[idx] ?? DEFAULT_FLOW_STEPS[idx] ?? '');
}

export function AdminSettingsTab({
  siteConfig,
  authToken,
  onSaveSettings,
  onUploadLogo,
  onDeleteLogo,
  onUploadLoginBackground,
  onDeleteLoginBackground,
  onRequestReset,
  onNotify,
}: AdminSettingsTabProps) {
  const { t } = useLanguage();
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const [logoBusy, setLogoBusy] = useState(false);
  const bgInputRef = useRef<HTMLInputElement | null>(null);
  const [bgBusy, setBgBusy] = useState(false);

  const [smtpInfo, setSmtpInfo] = useState<AdminSmtpSettingsView | null>(null);
  const [smtpForm, setSmtpForm] = useState({
    host: '',
    port: '587',
    secure: false,
    user: '',
    pass: '',
    from: '',
  });
  const [showSmtpPass, setShowSmtpPass] = useState(false);
  const [smtpBusy, setSmtpBusy] = useState(false);
  const [smtpTesting, setSmtpTesting] = useState(false);
  const [smtpError, setSmtpError] = useState<string | null>(null);

  const [form, setForm] = useState({
    institutionShortName: siteConfig.institutionShortName,
    institutionFullName: siteConfig.institutionFullName,
    academicYear: siteConfig.academicYear,
    whatsappContact: siteConfig.whatsappContact,
    officeHours: siteConfig.officeHours,
    deadlineDate: siteConfig.deadlineDate,
    examDate: siteConfig.examDate,
    announcementDate: siteConfig.announcementDate,
    loginHeadline: siteConfig.loginHeadline,
    loginDescription: siteConfig.loginDescription,
    heroTagline: siteConfig.heroTagline,
    heroQuote: siteConfig.heroQuote,
    loginFlowTitle: siteConfig.loginFlowTitle || DEFAULT_SITE_CONFIG.loginFlowTitle || '',
    loginFlowSteps: padFlowSteps(siteConfig.loginFlowSteps),
    loginScheduleTitle:
      siteConfig.loginScheduleTitle || DEFAULT_SITE_CONFIG.loginScheduleTitle || '',
    loginDeadlineLabel:
      siteConfig.loginDeadlineLabel || DEFAULT_SITE_CONFIG.loginDeadlineLabel || '',
    loginExamLabel: siteConfig.loginExamLabel || DEFAULT_SITE_CONFIG.loginExamLabel || '',
    loginAnnouncementLabel:
      siteConfig.loginAnnouncementLabel ||
      DEFAULT_SITE_CONFIG.loginAnnouncementLabel ||
      '',
  });

  useEffect(() => {
    setForm({
      institutionShortName: siteConfig.institutionShortName,
      institutionFullName: siteConfig.institutionFullName,
      academicYear: siteConfig.academicYear,
      whatsappContact: siteConfig.whatsappContact,
      officeHours: siteConfig.officeHours,
      deadlineDate: siteConfig.deadlineDate,
      examDate: siteConfig.examDate,
      announcementDate: siteConfig.announcementDate,
      loginHeadline: siteConfig.loginHeadline,
      loginDescription: siteConfig.loginDescription,
      heroTagline: siteConfig.heroTagline,
      heroQuote: siteConfig.heroQuote,
      loginFlowTitle: siteConfig.loginFlowTitle || DEFAULT_SITE_CONFIG.loginFlowTitle || '',
      loginFlowSteps: padFlowSteps(siteConfig.loginFlowSteps),
      loginScheduleTitle:
        siteConfig.loginScheduleTitle || DEFAULT_SITE_CONFIG.loginScheduleTitle || '',
      loginDeadlineLabel:
        siteConfig.loginDeadlineLabel || DEFAULT_SITE_CONFIG.loginDeadlineLabel || '',
      loginExamLabel: siteConfig.loginExamLabel || DEFAULT_SITE_CONFIG.loginExamLabel || '',
      loginAnnouncementLabel:
        siteConfig.loginAnnouncementLabel ||
        DEFAULT_SITE_CONFIG.loginAnnouncementLabel ||
        '',
    });
  }, [siteConfig]);

  useEffect(() => {
    if (!authToken) return;
    let active = true;
    pmbApi
      .adminGetSmtp(authToken)
      .then((res) => {
        if (!active) return;
        setSmtpInfo(res.smtp);
        setSmtpForm({
          host: res.smtp.host || '',
          port: String(res.smtp.port || 587),
          secure: res.smtp.secure,
          user: res.smtp.user || '',
          pass: '',
          from: res.smtp.from || '',
        });
      })
      .catch(() => {
        // Ignore initial fetch error
      });
    return () => {
      active = false;
    };
  }, [authToken]);

  const handleSaveSmtp = async () => {
    if (!authToken) return;
    setSmtpBusy(true);
    setSmtpError(null);
    try {
      const res = await pmbApi.adminUpdateSmtp(authToken, {
        host: smtpForm.host.trim(),
        port: Number(smtpForm.port || 587),
        secure: smtpForm.secure,
        user: smtpForm.user.trim(),
        pass: smtpForm.pass || undefined,
        from: smtpForm.from.trim() || undefined,
      });
      setSmtpInfo(res.smtp);
      setSmtpForm((p) => ({
        ...p,
        host: res.smtp.host,
        port: String(res.smtp.port),
        secure: res.smtp.secure,
        user: res.smtp.user,
        pass: '',
        from: res.smtp.from,
      }));
      onNotify?.(t.adminSettings.smtpSavedToast, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : t.adminSettings.smtpErrorToast;
      setSmtpError(msg);
      onNotify?.(msg, 'error');
    } finally {
      setSmtpBusy(false);
    }
  };

  const handleTestSmtp = async () => {
    if (!authToken) return;
    setSmtpTesting(true);
    setSmtpError(null);
    try {
      await pmbApi.adminTestSmtp(authToken, {
        host: smtpForm.host.trim(),
        port: Number(smtpForm.port || 587),
        secure: smtpForm.secure,
        user: smtpForm.user.trim(),
        pass: smtpForm.pass || undefined,
      });
      onNotify?.(t.adminSettings.smtpTestOkToast, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : t.adminSettings.smtpErrorToast;
      setSmtpError(msg);
      onNotify?.(msg, 'error');
    } finally {
      setSmtpTesting(false);
    }
  };

  const handleResetSmtp = async () => {
    if (!authToken) return;
    setSmtpBusy(true);
    setSmtpError(null);
    try {
      const res = await pmbApi.adminResetSmtp(authToken);
      setSmtpInfo(res.smtp);
      setSmtpForm({
        host: res.smtp.host || '',
        port: String(res.smtp.port || 587),
        secure: res.smtp.secure,
        user: res.smtp.user || '',
        pass: '',
        from: res.smtp.from || '',
      });
      onNotify?.(t.adminSettings.smtpResetToast, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : t.adminSettings.smtpErrorToast;
      setSmtpError(msg);
      onNotify?.(msg, 'error');
    } finally {
      setSmtpBusy(false);
    }
  };

  const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onUploadLogo) return;
    setLogoBusy(true);
    try {
      await onUploadLogo(file);
    } finally {
      setLogoBusy(false);
    }
  };

  const handleRemoveLogo = async () => {
    if (!onDeleteLogo) return;
    setLogoBusy(true);
    try {
      await onDeleteLogo();
    } finally {
      setLogoBusy(false);
    }
  };

  const handleBgFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onUploadLoginBackground) return;
    setBgBusy(true);
    try {
      await onUploadLoginBackground(file);
    } finally {
      setBgBusy(false);
    }
  };

  const handleRemoveBg = async () => {
    if (!onDeleteLoginBackground) return;
    setBgBusy(true);
    try {
      await onDeleteLoginBackground();
    } finally {
      setBgBusy(false);
    }
  };

  const handleSelectBgPreset = (preset: LoginBackgroundPreset) => {
    onSaveSettings({ loginBackgroundPreset: preset });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedSteps = form.loginFlowSteps
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    onSaveSettings({
      institutionShortName:
        form.institutionShortName.trim() || siteConfig.institutionShortName,
      institutionFullName:
        form.institutionFullName.trim() || siteConfig.institutionFullName,
      academicYear: form.academicYear.trim() || siteConfig.academicYear,
      whatsappContact: form.whatsappContact.trim() || siteConfig.whatsappContact,
      officeHours: form.officeHours.trim() || siteConfig.officeHours,
      deadlineDate: form.deadlineDate.trim() || siteConfig.deadlineDate,
      examDate: form.examDate.trim() || siteConfig.examDate,
      announcementDate: form.announcementDate.trim() || siteConfig.announcementDate,
      loginHeadline: form.loginHeadline.trim() || siteConfig.loginHeadline,
      loginDescription: form.loginDescription.trim() || siteConfig.loginDescription,
      heroTagline: form.heroTagline.trim() || siteConfig.heroTagline,
      heroQuote: form.heroQuote.trim() || siteConfig.heroQuote,
      loginFlowTitle:
        form.loginFlowTitle.trim() ||
        siteConfig.loginFlowTitle ||
        DEFAULT_SITE_CONFIG.loginFlowTitle,
      loginFlowSteps:
        cleanedSteps.length > 0 ? cleanedSteps : siteConfig.loginFlowSteps,
      loginScheduleTitle:
        form.loginScheduleTitle.trim() ||
        siteConfig.loginScheduleTitle ||
        DEFAULT_SITE_CONFIG.loginScheduleTitle,
      loginDeadlineLabel:
        form.loginDeadlineLabel.trim() ||
        siteConfig.loginDeadlineLabel ||
        DEFAULT_SITE_CONFIG.loginDeadlineLabel,
      loginExamLabel:
        form.loginExamLabel.trim() ||
        siteConfig.loginExamLabel ||
        DEFAULT_SITE_CONFIG.loginExamLabel,
      loginAnnouncementLabel:
        form.loginAnnouncementLabel.trim() ||
        siteConfig.loginAnnouncementLabel ||
        DEFAULT_SITE_CONFIG.loginAnnouncementLabel,
    });
  };

  const inputClass =
    'w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500';

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="space-y-6">
        <MotionCard
          index={0}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-1"
        >
          <div className="flex items-center gap-2 text-xs font-medium text-teal-700 dark:text-teal-400">
            <Sliders className="w-4 h-4" aria-hidden="true" />
            <span>{t.adminSettings.eyebrow}</span>
          </div>
          <WordRevealHeading
            as="h2"
            text={t.adminSettings.title}
            className="font-display text-xl font-bold text-slate-900 dark:text-white"
          />
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {t.adminSettings.subtitle}
          </p>
        </MotionCard>

        {/* Campus Logo Upload Card */}
        <MotionSection
          index={1}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5"
        >
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-16 h-16 rounded-2xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 flex items-center justify-center overflow-hidden shrink-0">
              {siteConfig.logoFileId ? (
                <img
                  src={getPublicFileUrl(siteConfig.logoFileId)}
                  alt={siteConfig.institutionShortName}
                  className="w-full h-full object-contain p-1.5"
                />
              ) : (
                <HeartPulse
                  className="w-8 h-8 text-teal-600 dark:text-teal-400"
                  aria-hidden="true"
                />
              )}
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <WordRevealHeading
                  as="h3"
                  text={t.adminSettings.logoTitle}
                  className="font-display text-base font-bold text-slate-900 dark:text-white"
                />
                {!siteConfig.logoFileId && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    <ImageIcon className="w-3 h-3" aria-hidden="true" />
                    {t.adminSettings.logoDefaultTag}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {t.adminSettings.logoSubtitle}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {t.adminSettings.logoHint}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              ref={logoInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              onChange={handleLogoFileChange}
              className="hidden"
            />
            {onUploadLogo && (
              <button
                type="button"
                disabled={logoBusy}
                onClick={() => logoInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
              >
                {logoBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>
                  {logoBusy ? t.adminSettings.logoUploading : t.adminSettings.logoUploadBtn}
                </span>
              </button>
            )}
            {onDeleteLogo && siteConfig.logoFileId && (
              <button
                type="button"
                disabled={logoBusy}
                onClick={handleRemoveLogo}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 dark:border-red-900/60 bg-white dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-50 text-red-700 dark:text-red-400 text-xs font-semibold transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.adminSettings.logoRemoveBtn}</span>
              </button>
            )}
          </div>
        </MotionSection>

        {/* Login Background Card */}
        <MotionSection
          index={1}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <WordRevealHeading
                as="h3"
                text={t.adminSettings.loginBgTitle}
                className="font-display text-base font-bold text-slate-900 dark:text-white"
              />
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {t.adminSettings.loginBgSubtitle}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {t.adminSettings.loginBgHint}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <input
                ref={bgInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleBgFileChange}
                className="hidden"
              />
              {onUploadLoginBackground && (
                <button
                  type="button"
                  disabled={bgBusy}
                  onClick={() => bgInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
                >
                  {bgBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {bgBusy ? t.adminSettings.loginBgUploading : t.adminSettings.loginBgUploadBtn}
                  </span>
                </button>
              )}
              {onDeleteLoginBackground && siteConfig.loginBackgroundFileId && (
                <button
                  type="button"
                  disabled={bgBusy}
                  onClick={handleRemoveBg}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 dark:border-red-900/60 bg-white dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-50 text-red-700 dark:text-red-400 text-xs font-semibold transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.adminSettings.loginBgRemoveBtn}</span>
                </button>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              {t.adminSettings.loginBgPresetLabel}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
              {LOGIN_BACKGROUND_PRESETS.map((preset) => {
                const activePreset = siteConfig.loginBackgroundPreset ?? 'clean';
                const isSelected = activePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectBgPreset(preset.id)}
                    className={`group text-left rounded-lg border p-2 transition-all ${
                      isSelected
                        ? 'border-teal-700 dark:border-teal-500 ring-2 ring-teal-500/25 bg-teal-50/40 dark:bg-teal-950/30'
                        : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 bg-white dark:bg-slate-800/60'
                    }`}
                  >
                    <div className="h-14 w-full rounded-md overflow-hidden border border-slate-200 dark:border-slate-700 mb-2 relative">
                      {preset.imageUrl ? (
                        <img
                          src={preset.imageUrl}
                          alt={t.adminSettings.loginBgPresetNames[preset.id]}
                          className="w-full h-full object-cover"
                        />
                      ) : preset.id === 'architectural_grid' ? (
                        <div
                          className="w-full h-full bg-slate-50 dark:bg-slate-900"
                          style={{
                            backgroundImage:
                              'linear-gradient(to right, rgba(15, 118, 110, 0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(15, 118, 110, 0.16) 1px, transparent 1px)',
                            backgroundSize: '12px 12px',
                          }}
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-950" />
                      )}
                      {isSelected && (
                        <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-teal-700 text-white flex items-center justify-center">
                          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                      {t.adminSettings.loginBgPresetNames[preset.id]}
                    </div>
                  </button>
                );
              })}

              {siteConfig.loginBackgroundFileId && (
                <button
                  type="button"
                  onClick={() => handleSelectBgPreset('custom_image')}
                  className={`group text-left rounded-lg border p-2 transition-all ${
                    siteConfig.loginBackgroundPreset === 'custom_image'
                      ? 'border-teal-700 dark:border-teal-500 ring-2 ring-teal-500/25 bg-teal-50/40 dark:bg-teal-950/30'
                      : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 bg-white dark:bg-slate-800/60'
                  }`}
                >
                  <div className="h-14 w-full rounded-md overflow-hidden border border-slate-200 dark:border-slate-700 mb-2 relative">
                    <img
                      src={getPublicFileUrl(siteConfig.loginBackgroundFileId)}
                      alt={t.adminSettings.loginBgPresetNames.custom_image}
                      className="w-full h-full object-cover"
                    />
                    {siteConfig.loginBackgroundPreset === 'custom_image' && (
                      <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-teal-700 text-white flex items-center justify-center">
                        <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                    {t.adminSettings.loginBgPresetNames.custom_image}
                  </div>
                </button>
              )}
            </div>
          </div>
        </MotionSection>

        <MotionCard
          index={2}
          hoverLift={false}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800"
        >
          {/* Section 01: Identity */}
          <section className="p-6 sm:p-8 space-y-4">
            <WordRevealHeading
              as="h3"
              text={t.adminSettings.sec1Title}
              className="font-display text-base font-bold text-slate-900 dark:text-white"
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {t.adminSettings.shortNameLabel}
                </label>
                <input
                  type="text"
                  value={form.institutionShortName}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, institutionShortName: e.target.value }))
                  }
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {t.adminSettings.fullNameLabel}
                </label>
                <input
                  type="text"
                  value={form.institutionFullName}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, institutionFullName: e.target.value }))
                  }
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {t.adminSettings.academicYearLabel}
                </label>
                <input
                  type="text"
                  value={form.academicYear}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, academicYear: e.target.value }))
                  }
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {t.adminSettings.whatsappLabel}
                </label>
                <input
                  type="text"
                  value={form.whatsappContact}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, whatsappContact: e.target.value }))
                  }
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>

              <div className="md:col-span-2 space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {t.adminSettings.officeHoursLabel}
                </label>
                <input
                  type="text"
                  value={form.officeHours}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, officeHours: e.target.value }))
                  }
                  className={inputClass}
                />
              </div>
            </div>
          </section>

          {/* Section 02: Key Dates */}
          <section className="p-6 sm:p-8 space-y-4">
            <WordRevealHeading
              as="h3"
              text={t.adminSettings.sec2Title}
              className="font-display text-base font-bold text-slate-900 dark:text-white"
            />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {t.adminSettings.deadlineLabel}
                </label>
                <input
                  type="text"
                  value={form.deadlineDate}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, deadlineDate: e.target.value }))
                  }
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {t.adminSettings.examDateLabel}
                </label>
                <input
                  type="text"
                  value={form.examDate}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, examDate: e.target.value }))
                  }
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {t.adminSettings.announcementDateLabel}
                </label>
                <input
                  type="text"
                  value={form.announcementDate}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, announcementDate: e.target.value }))
                  }
                  className={inputClass}
                />
              </div>
            </div>
          </section>

          {/* Section 03: Hero & Login Headlines */}
          <section className="p-6 sm:p-8 space-y-4">
            <WordRevealHeading
              as="h3"
              text={t.adminSettings.sec3Title}
              className="font-display text-base font-bold text-slate-900 dark:text-white"
            />
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {t.adminSettings.heroTaglineLabel}
                  </label>
                  <input
                    type="text"
                    value={form.heroTagline}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, heroTagline: e.target.value }))
                    }
                    className={inputClass}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {t.adminSettings.heroQuoteLabel}
                  </label>
                  <input
                    type="text"
                    value={form.heroQuote}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, heroQuote: e.target.value }))
                    }
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {t.adminSettings.loginHeadlineLabel}
                </label>
                <input
                  type="text"
                  value={form.loginHeadline}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, loginHeadline: e.target.value }))
                  }
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {t.adminSettings.loginDescLabel}
                </label>
                <textarea
                  rows={3}
                  value={form.loginDescription}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, loginDescription: e.target.value }))
                  }
                  className={inputClass}
                />
              </div>
            </div>
          </section>

          {/* Section 04: Login Left Panel Flow & Schedule Labels */}
          <section className="p-6 sm:p-8 space-y-4">
            <div>
              <WordRevealHeading
                as="h3"
                text={t.adminSettings.sec4Title}
                className="font-display text-base font-bold text-slate-900 dark:text-white"
              />
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t.adminSettings.sec4Subtitle}
              </p>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {t.adminSettings.loginFlowTitleLabel}
                  </label>
                  <input
                    type="text"
                    value={form.loginFlowTitle}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, loginFlowTitle: e.target.value }))
                    }
                    className={inputClass}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {t.adminSettings.loginScheduleTitleLabel}
                  </label>
                  <input
                    type="text"
                    value={form.loginScheduleTitle}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, loginScheduleTitle: e.target.value }))
                    }
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {form.loginFlowSteps.map((stepVal, idx) => (
                  <div key={idx} className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {t.adminSettings.loginFlowStepLabel(idx + 1)}
                    </label>
                    <input
                      type="text"
                      value={stepVal}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          loginFlowSteps: p.loginFlowSteps.map((s, sIdx) =>
                            sIdx === idx ? e.target.value : s
                          ),
                        }))
                      }
                      className={inputClass}
                    />
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {t.adminSettings.loginDeadlineLabelField}
                  </label>
                  <input
                    type="text"
                    value={form.loginDeadlineLabel}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, loginDeadlineLabel: e.target.value }))
                    }
                    className={inputClass}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {t.adminSettings.loginExamLabelField}
                  </label>
                  <input
                    type="text"
                    value={form.loginExamLabel}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, loginExamLabel: e.target.value }))
                    }
                    className={inputClass}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {t.adminSettings.loginAnnouncementLabelField}
                  </label>
                  <input
                    type="text"
                    value={form.loginAnnouncementLabel}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        loginAnnouncementLabel: e.target.value,
                      }))
                    }
                    className={inputClass}
                  />
                </div>
              </div>
            </div>
          </section>

          <div className="px-6 sm:px-8 py-4 bg-slate-50 dark:bg-slate-800/50 rounded-b-xl flex flex-wrap items-center justify-between gap-3">
            {onRequestReset ? (
              <button
                type="button"
                onClick={onRequestReset}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-red-200 dark:border-red-900/60 bg-white dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-700 dark:text-red-400 text-xs font-semibold transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.adminSettings.resetBtn}</span>
              </button>
            ) : (
              <div />
            )}

            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-semibold transition-colors"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>{t.adminSettings.saveBtn}</span>
            </button>
          </div>
        </MotionCard>
      </form>

      {/* Section 05: Optional Admin-Editable SMTP Configuration */}
      {authToken && (
        <MotionSection
          index={3}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-teal-700 dark:text-teal-400">
                <Mail className="w-4 h-4" aria-hidden="true" />
                <span>SMTP Email</span>
              </div>
              <WordRevealHeading
                as="h3"
                text={t.adminSettings.smtpTitle}
                className="font-display text-base font-bold text-slate-900 dark:text-white"
              />
              <p className="text-xs text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
                {t.adminSettings.smtpSubtitle}
              </p>
            </div>

            {smtpInfo && (
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium shrink-0 border ${
                  smtpInfo.source === 'admin'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300'
                    : smtpInfo.source === 'env'
                      ? 'bg-teal-50 dark:bg-teal-950/40 border-teal-200 dark:border-teal-900/60 text-teal-700 dark:text-teal-300'
                      : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {smtpInfo.configured && (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {smtpInfo.source === 'admin'
                    ? t.adminSettings.smtpSourceAdmin
                    : smtpInfo.source === 'env'
                      ? t.adminSettings.smtpSourceEnv
                      : t.adminSettings.smtpSourceNone}
                </span>
              </span>
            )}
          </div>

          {smtpError && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300"
            >
              {smtpError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                {t.adminSettings.smtpHostLabel}
              </label>
              <input
                type="text"
                value={smtpForm.host}
                onChange={(e) =>
                  setSmtpForm((p) => ({ ...p, host: e.target.value }))
                }
                placeholder={t.adminSettings.smtpHostPlaceholder}
                className={inputClass}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                {t.adminSettings.smtpPortLabel}
              </label>
              <input
                type="number"
                min={1}
                max={65535}
                value={smtpForm.port}
                onChange={(e) =>
                  setSmtpForm((p) => ({ ...p, port: e.target.value }))
                }
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                {t.adminSettings.smtpSecureLabel}
              </label>
              <select
                value={smtpForm.secure ? 'ssl' : 'tls'}
                onChange={(e) =>
                  setSmtpForm((p) => ({
                    ...p,
                    secure: e.target.value === 'ssl',
                    port: e.target.value === 'ssl' ? '465' : '587',
                  }))
                }
                className={inputClass}
              >
                <option value="tls">{t.adminSettings.smtpSecureTls}</option>
                <option value="ssl">{t.adminSettings.smtpSecureSsl}</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                {t.adminSettings.smtpUserLabel}
              </label>
              <input
                type="text"
                value={smtpForm.user}
                onChange={(e) =>
                  setSmtpForm((p) => ({ ...p, user: e.target.value }))
                }
                placeholder={t.adminSettings.smtpUserPlaceholder}
                className={inputClass}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                {t.adminSettings.smtpPassLabel}
              </label>
              <div className="relative">
                <input
                  type={showSmtpPass ? 'text' : 'password'}
                  value={smtpForm.pass}
                  onChange={(e) =>
                    setSmtpForm((p) => ({ ...p, pass: e.target.value }))
                  }
                  placeholder={
                    smtpInfo?.hasPassword && smtpForm.user === smtpInfo.user
                      ? t.adminSettings.smtpPassSavedPlaceholder
                      : t.adminSettings.smtpPassPlaceholder
                  }
                  className={`${inputClass} pr-10 font-mono`}
                />
                <button
                  type="button"
                  onClick={() => setShowSmtpPass((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  aria-label="Toggle password"
                >
                  {showSmtpPass ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                {t.adminSettings.smtpFromLabel}
              </label>
              <input
                type="text"
                value={smtpForm.from}
                onChange={(e) =>
                  setSmtpForm((p) => ({ ...p, from: e.target.value }))
                }
                placeholder={t.adminSettings.smtpFromPlaceholder}
                className={inputClass}
              />
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={smtpTesting || smtpBusy || !smtpForm.host.trim() || !smtpForm.user.trim()}
                onClick={handleTestSmtp}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors"
              >
                {smtpTesting && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                )}
                <span>
                  {smtpTesting
                    ? t.adminSettings.smtpTestingBtn
                    : t.adminSettings.smtpTestBtn}
                </span>
              </button>

              {smtpInfo?.source === 'admin' && (
                <button
                  type="button"
                  disabled={smtpBusy || smtpTesting}
                  onClick={handleResetSmtp}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 dark:border-red-900/60 bg-white dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-50 text-red-700 dark:text-red-400 text-xs font-semibold transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.adminSettings.smtpResetBtn}</span>
                </button>
              )}
            </div>

            <button
              type="button"
              disabled={smtpBusy || smtpTesting}
              onClick={handleSaveSmtp}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
            >
              {smtpBusy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {smtpBusy ? t.adminSettings.smtpSavingBtn : t.adminSettings.smtpSaveBtn}
              </span>
            </button>
          </div>
        </MotionSection>
      )}
    </div>
  );
}
