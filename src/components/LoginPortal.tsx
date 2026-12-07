import { useState } from 'react';
import {
  HeartPulse,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  UserPlus,
  LogIn,
  ShieldCheck,
  Loader2,
} from 'lucide-react';
import { SiteConfig } from '../types/pmb';
import { LanguageSwitcher, useLanguage } from '../i18n/LanguageContext';
import { getPublicFileUrl } from '../utils/api';
import { ThemeToggle } from './ThemeToggle';
import { MotionSection, WordRevealHeading } from './motion/MotionPrimitives';
import { getPresetImageUrl } from './loginBackgroundPresets';

interface LoginPortalProps {
  siteConfig: SiteConfig;
  adminClaimRequired: boolean;
  onLogin: (identifier: string, password: string) => Promise<void>;
  onRegister: (payload: {
    fullName: string;
    email: string;
    password: string;
  }) => Promise<void>;
  onClaimAdmin: (payload: {
    name: string;
    email: string;
    password: string;
  }) => Promise<void>;
}

type AuthMode = 'login' | 'register' | 'claim_admin';

export function LoginPortal({
  siteConfig,
  adminClaimRequired,
  onLogin,
  onRegister,
  onClaimAdmin,
}: LoginPortalProps) {
  const { t } = useLanguage();
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');

  const [adminName, setAdminName] = useState('Super Admin PMB');
  const [adminEmail, setAdminEmail] = useState('admin@stikesandalusia.ac.id');
  const [adminPassword, setAdminPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!identifier.trim() || !password) {
      setErrorMsg(t.login.errors.loginRequired);
      return;
    }

    setSubmitting(true);
    try {
      await onLogin(identifier.trim(), password);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : t.login.errors.loginInvalid
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!regName.trim()) {
      setErrorMsg(t.login.errors.regNameRequired);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(regEmail.trim())) {
      setErrorMsg(t.login.errors.regEmailInvalid);
      return;
    }
    if (regPassword.length < 6) {
      setErrorMsg(t.login.errors.regPassMin);
      return;
    }

    setSubmitting(true);
    try {
      await onRegister({
        fullName: regName.trim(),
        email: regEmail.trim(),
        password: regPassword,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : t.login.errors.regFailed
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleClaimAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!adminName.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail.trim())) {
      setErrorMsg(t.login.errors.adminRequired);
      return;
    }
    if (adminPassword.length < 8) {
      setErrorMsg(t.login.errors.adminPassMin);
      return;
    }

    setSubmitting(true);
    try {
      await onClaimAdmin({
        name: adminName.trim(),
        email: adminEmail.trim(),
        password: adminPassword,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : t.login.errors.adminFailed
      );
    } finally {
      setSubmitting(false);
    }
  };

  const logoUrl = siteConfig.logoFileId
    ? getPublicFileUrl(siteConfig.logoFileId)
    : undefined;

  const activePreset = siteConfig.loginBackgroundPreset ?? 'clean';

  const activeImageUrl =
    activePreset === 'custom_image'
      ? siteConfig.loginBackgroundFileId
        ? getPublicFileUrl(siteConfig.loginBackgroundFileId)
        : undefined
      : getPresetImageUrl(activePreset);

  return (
    <div className="relative min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-center px-4 py-8 sm:px-6 lg:px-8 transition-colors duration-200 overflow-x-clip">
      {/* Configurable Backdrop Layer */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        {activeImageUrl ? (
          <>
            <img
              src={activeImageUrl}
              alt=""
              className="w-full h-full object-cover object-center transition-opacity duration-300"
            />
            <div className="absolute inset-0 bg-slate-950/45 dark:bg-slate-950/70 backdrop-blur-[2px]" />
          </>
        ) : activePreset === 'architectural_grid' ? (
          <>
            <div
              className="absolute inset-0 opacity-70 dark:opacity-45"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(15, 118, 110, 0.11) 1px, transparent 1px), linear-gradient(to bottom, rgba(15, 118, 110, 0.11) 1px, transparent 1px)',
                backgroundSize: '36px 36px',
              }}
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(circle at 50% 35%, rgba(15, 118, 110, 0.08), transparent 60%)',
              }}
            />
          </>
        ) : (
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse at top, rgba(15, 118, 110, 0.06), transparent 65%)',
            }}
          />
        )}
      </div>

      <div className="relative z-10 w-full max-w-lg mx-auto">
        <MotionSection
          delay={0.04}
          className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg p-6 sm:p-8 flex flex-col justify-between transition-colors"
        >
          <div className="space-y-5">
            {/* Compact Institution Identity Bar + Theme / Language / Background Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-3 min-w-0">
                {logoUrl ? (
                  <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 dark:border-slate-700 overflow-hidden flex items-center justify-center shrink-0">
                    <img
                      src={logoUrl}
                      alt={siteConfig.institutionShortName}
                      className="w-full h-full object-contain p-1"
                    />
                  </div>
                ) : (
                  <div className="w-10 h-10 rounded-lg bg-teal-700 text-white flex items-center justify-center shrink-0">
                    <HeartPulse className="w-5 h-5" aria-hidden="true" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="font-display font-bold text-sm sm:text-base text-slate-900 dark:text-white leading-tight truncate">
                    {siteConfig.institutionShortName}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {t.common.academicYearPrefix} {siteConfig.academicYear}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <ThemeToggle variant="login" />
                <LanguageSwitcher variant="light" />
              </div>
            </div>

            <div className="space-y-4 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div className="min-w-0">
                <WordRevealHeading
                  as="h1"
                  text={
                    authMode === 'login'
                      ? t.login.titles.login
                      : authMode === 'register'
                        ? t.login.titles.register
                        : t.login.titles.claim_admin
                  }
                  className="font-display text-xl font-bold text-slate-900 dark:text-white"
                />
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {authMode === 'login'
                    ? t.login.subtitles.login(siteConfig.institutionShortName)
                    : authMode === 'register'
                      ? t.login.subtitles.register
                      : t.login.subtitles.claim_admin}
                </p>
              </div>

              <div
                className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg"
                role="tablist"
                aria-label={t.login.tabsAria}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={authMode === 'login'}
                  onClick={() => {
                    setAuthMode('login');
                    setErrorMsg(null);
                    setSuccessMsg(null);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                    authMode === 'login'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.login.tabs.login}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={authMode === 'register'}
                  onClick={() => {
                    setAuthMode('register');
                    setErrorMsg(null);
                    setSuccessMsg(null);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                    authMode === 'register'
                      ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.login.tabs.register}</span>
                </button>
              </div>
            </div>

            {adminClaimRequired && authMode !== 'claim_admin' && (
              <div className="p-3.5 rounded-lg bg-teal-50/80 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-teal-950 dark:text-teal-100">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck
                    className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div>
                    <div className="font-semibold">
                      {t.login.claimAdminBannerTitle}
                    </div>
                    <div className="text-teal-800 dark:text-teal-300 mt-0.5">
                      {t.login.claimAdminBannerDesc}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('claim_admin');
                    setErrorMsg(null);
                    setSuccessMsg(null);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white font-semibold whitespace-nowrap self-start sm:self-auto transition-colors"
                >
                  {t.login.claimAdminBannerBtn}
                </button>
              </div>
            )}

            {successMsg && (
              <div
                role="status"
                className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 flex items-start gap-2.5 text-xs text-emerald-900 dark:text-emerald-200"
              >
                <CheckCircle2
                  className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{successMsg}</span>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 flex items-start gap-2.5 text-xs text-red-800 dark:text-red-200"
              >
                <AlertCircle
                  className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{errorMsg}</span>
              </div>
            )}

            {authMode === 'login' && (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="login-identifier"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    {t.login.fields.identifier}
                  </label>
                  <input
                    id="login-identifier"
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={t.login.fields.identifierPlaceholder}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100 dark:focus:ring-teal-900/40"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    {t.login.fields.password}
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPass ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t.login.fields.passwordPlaceholder}
                      className="w-full pl-3.5 pr-10 py-2.5 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100 dark:focus:ring-teal-900/40"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      aria-label={
                        showPass
                          ? t.login.fields.hidePassAria
                          : t.login.fields.showPassAria
                      }
                    >
                      {showPass ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>
                    {submitting
                      ? t.login.buttons.loggingIn
                      : t.login.buttons.login}
                  </span>
                </button>
              </form>
            )}


            {authMode === 'register' && (
              <form onSubmit={handleRegisterSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="reg-name"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    {t.login.fields.fullName}{' '}
                    <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder={t.login.fields.fullNamePlaceholder}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="reg-email"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    {t.login.fields.activeEmail}{' '}
                    <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder={t.login.fields.activeEmailPlaceholder}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="reg-password"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    {t.login.fields.createPassword}{' '}
                    <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="reg-password"
                    type="password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder={t.login.fields.newPasswordPlaceholder}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>
                    {submitting
                      ? t.login.buttons.registering
                      : t.login.buttons.register}
                  </span>
                </button>
              </form>
            )}

            {authMode === 'claim_admin' && (
              <form onSubmit={handleClaimAdminSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="claim-admin-name"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    {t.login.fields.adminName}{' '}
                    <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="claim-admin-name"
                    type="text"
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="claim-admin-email"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    {t.login.fields.adminEmail}{' '}
                    <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="claim-admin-email"
                    type="email"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="claim-admin-pass"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    {t.login.fields.adminPassMin8}{' '}
                    <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="claim-admin-pass"
                    type="password"
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder={t.login.fields.adminPassPlaceholder}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>
                    {submitting
                      ? t.login.buttons.claimingAdmin
                      : t.login.buttons.claimAdmin}
                  </span>
                </button>
              </form>
            )}
          </div>
        </MotionSection>
      </div>
    </div>
  );
}
