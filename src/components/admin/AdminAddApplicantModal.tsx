import { useState } from 'react';
import { X, UserPlus, Eye, EyeOff, Loader2 } from 'lucide-react';
import { SiteConfig } from '../../types/pmb';
import { useModalA11y } from '../../utils/useModalA11y';
import { useLanguage } from '../../i18n/LanguageContext';
import { translateProdi, translateTrack } from '../../i18n/domainLabels';

export interface AddApplicantPayload {
  registrationNumber?: string;
  password: string;
  fullName: string;
  email: string;
  phone: string;
  schoolName: string;
  prodi: string;
  track: string;
}

interface AdminAddApplicantModalProps {
  siteConfig: SiteConfig;
  existingEmails: string[];
  onClose: () => void;
  onSubmit: (payload: AddApplicantPayload) => Promise<void> | void;
}

export function AdminAddApplicantModal({
  siteConfig,
  existingEmails,
  onClose,
  onSubmit,
}: AdminAddApplicantModalProps) {
  const { lang, t } = useLanguage();
  const dialogRef = useModalA11y(true, onClose);
  const [regNumber, setRegNumber] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [prodi, setProdi] = useState(siteConfig.prodiOptions[0] ?? '');
  const [track, setTrack] = useState(siteConfig.trackOptions[0] ?? '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!fullName.trim() || !email.trim()) {
      setErrorMsg(t.adminAddModal.errNameEmail);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg(t.adminAddModal.errEmailFormat);
      return;
    }
    if (existingEmails.includes(email.trim().toLowerCase())) {
      setErrorMsg(t.adminAddModal.errEmailExists);
      return;
    }
    if (password.length < 6) {
      setErrorMsg(t.adminAddModal.errPasswordMin);
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        registrationNumber: regNumber.trim() || undefined,
        password,
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        schoolName: schoolName.trim(),
        prodi,
        track,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : t.adminAddModal.errFailed
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      data-lenis-prevent
      className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-applicant-title"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-xl overflow-hidden focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3
            id="add-applicant-title"
            className="font-display text-base font-bold text-slate-900 dark:text-white"
          >
            {t.adminAddModal.title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label={t.adminAddModal.closeAria}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300"
            >
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                {t.adminAddModal.fullName}
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                {t.adminAddModal.email}
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                {t.adminAddModal.regNumber}
              </label>
              <input
                type="text"
                value={regNumber}
                onChange={(e) => setRegNumber(e.target.value)}
                placeholder={t.adminAddModal.regNumberPlaceholder}
                className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                {t.adminAddModal.password}
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.adminAddModal.passwordPlaceholder}
                  minLength={6}
                  className="w-full pl-3 pr-9 py-2 text-xs font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  aria-label={
                    showPassword
                      ? t.adminAddModal.hidePassAria
                      : t.adminAddModal.showPassAria
                  }
                >
                  {showPassword ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                {t.adminAddModal.phone}
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="08xxxxxxxxxx"
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                {t.adminAddModal.schoolName}
              </label>
              <input
                type="text"
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                {t.adminAddModal.prodi}
              </label>
              <select
                value={prodi}
                onChange={(e) => setProdi(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              >
                {siteConfig.prodiOptions.map((p) => (
                  <option key={p} value={p}>
                    {translateProdi(p, lang)}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                {t.adminAddModal.track}
              </label>
              <select
                value={track}
                onChange={(e) => setTrack(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              >
                {siteConfig.trackOptions.map((tr) => (
                  <option key={tr} value={tr}>
                    {translateTrack(tr, lang)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 disabled:opacity-60 text-white text-xs font-semibold"
            >
              {submitting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {submitting ? t.adminAddModal.submitting : t.adminAddModal.submit}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
