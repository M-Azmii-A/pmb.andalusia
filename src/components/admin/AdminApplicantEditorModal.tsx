import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock3,
  Eye,
  EyeOff,
  FileDown,
  Loader2,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  ApplicantRecord,
  DocumentItem,
  DocumentStatus,
  FileSelectionStatus,
  FinanceItem,
  GraduationStatus,
  OfflineCbtStatus,
  PaymentStatus,
  SiteConfig,
  StudentData,
} from '../../types/pmb';
import {
  computeMetrics,
  formatRupiah,
  formatTimestampNow,
  getFileSelectionLabel,
  getGraduationLabel,
  getOfflineCbtLabel,
} from '../../utils/metrics';
import { fetchPublicFileDataUrl } from '../../utils/api';
import { useModalA11y } from '../../utils/useModalA11y';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  translateGender,
  translateProdi,
  translateReligion,
  translateTrack,
} from '../../i18n/domainLabels';
import { StatusLabel } from '../StatusLabel';

type EditorSubTab = 'biodata' | 'dokumen' | 'keuangan' | 'kelulusan';

interface AdminApplicantEditorModalProps {
  applicant: ApplicantRecord;
  siteConfig: SiteConfig;
  onClose: () => void;
  onSaveFull: (
    updated: ApplicantRecord,
    newPassword?: string
  ) => Promise<void> | void;
  onVerifySingleDoc: (applicantId: string, docId: string) => void;
  onVerifyAllDocs: (applicantId: string) => void;
  onVerifyFinanceBill: (applicantId: string, billId: string) => void;
  onSetFileSelection: (
    applicantId: string,
    status: FileSelectionStatus,
    fileSelectionNote?: string
  ) => void;
  onSetOfflineCbt?: (
    applicantId: string,
    status: OfflineCbtStatus,
    offlineCbtNote?: string
  ) => void;
  onSetGraduationStatus: (
    applicantId: string,
    status: GraduationStatus,
    adminNote?: string
  ) => void;
  onPreviewDoc?: (doc: DocumentItem, studentName: string) => void;
  onPreviewPayment?: (bill: FinanceItem, studentName: string) => void;
}

export function AdminApplicantEditorModal({
  applicant,
  siteConfig,
  onClose,
  onSaveFull,
  onVerifySingleDoc,
  onVerifyAllDocs,
  onVerifyFinanceBill,
  onSetFileSelection,
  onSetOfflineCbt,
  onSetGraduationStatus,
  onPreviewDoc,
  onPreviewPayment,
}: AdminApplicantEditorModalProps) {
  const { lang, t } = useLanguage();
  const dialogRef = useModalA11y(true, onClose);
  const [subTab, setSubTab] = useState<EditorSubTab>('biodata');
  const [draft, setDraft] = useState<ApplicantRecord>(() =>
    structuredClone(applicant)
  );
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [newBillOpen, setNewBillOpen] = useState(false);
  const [newBillTitle, setNewBillTitle] = useState('');
  const [newBillAmount, setNewBillAmount] = useState('250000');
  const [newBillDue] = useState(siteConfig.deadlineDate);
  const [newBillReq, setNewBillReq] = useState(false);

  const [newDocOpen, setNewDocOpen] = useState(false);
  const [newDocName, setNewDocName] = useState('');
  const [newDocReq, setNewDocReq] = useState(true);

  useEffect(() => {
    setDraft(structuredClone(applicant));
    setNewPassword('');
    setErrorMsg(null);
  }, [applicant]);

  const metrics = computeMetrics(draft);
  const pendingDocsCount = draft.documents.filter(
    (d) => d.status === 'pending'
  ).length;

  const updateStudentField = (field: keyof StudentData, value: string) => {
    setDraft((prev) => ({
      ...prev,
      student: { ...prev.student, [field]: value },
    }));
  };

  const updateDocItem = (docId: string, patch: Partial<DocumentItem>) => {
    setDraft((prev) => ({
      ...prev,
      documents: prev.documents.map((d) =>
        d.id === docId ? { ...d, ...patch } : d
      ),
    }));
  };

  const updateFinanceItem = (billId: string, patch: Partial<FinanceItem>) => {
    setDraft((prev) => ({
      ...prev,
      finances: prev.finances.map((f) =>
        f.id === billId ? { ...f, ...patch } : f
      ),
    }));
  };

  const handleSaveEverything = async () => {
    setErrorMsg(null);
    if (newPassword && newPassword.length < 6) {
      setErrorMsg(t.adminEditorModal.errPassMin);
      setSubTab('biodata');
      return;
    }

    setSaving(true);
    try {
      await onSaveFull(draft, newPassword.trim() || undefined);
      setNewPassword('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : t.adminEditorModal.errSaveFailed
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadPdf = async () => {
    const [{ downloadAdminSingleApplicantPdf }, logoDataUrl] = await Promise.all([
      import('../../utils/pdfExport'),
      fetchPublicFileDataUrl(siteConfig.logoFileId),
    ]);
    downloadAdminSingleApplicantPdf(draft, siteConfig, lang, logoDataUrl);
  };

  const isDirty =
    JSON.stringify(draft) !== JSON.stringify(applicant) ||
    newPassword.trim().length > 0;

  return (
    <div
      data-lenis-prevent
      className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="inspector-title"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h3
              id="inspector-title"
              className="font-display text-base font-bold text-slate-900 dark:text-white truncate"
            >
              {t.adminEditorModal.titlePrefix}:{' '}
              {draft.student.fullName || t.adminEditorModal.noNameFallback}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
              {draft.registrationNumber} ·{' '}
              {draft.student.prodi
                ? translateProdi(draft.student.prodi, lang)
                : '-'}{' '}
              · {t.adminEditorModal.biodataSummary(metrics.dataPct)} ·{' '}
              {t.adminEditorModal.docsSummary(metrics.verifiedDocs, metrics.totalDocs)}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold"
            >
              <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.common.downloadPdf}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label={t.adminEditorModal.closeAria}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sub-tab Navigation */}
        <div className="px-6 py-2.5 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="inline-flex flex-wrap items-center gap-1" role="tablist">
            {(
              [
                { id: 'biodata', label: t.adminEditorModal.tabs.biodata },
                {
                  id: 'dokumen',
                  label: t.adminEditorModal.tabs.docs(
                    metrics.verifiedDocs,
                    metrics.totalDocs
                  ),
                },
                {
                  id: 'keuangan',
                  label: t.adminEditorModal.tabs.finance(
                    metrics.paidRequiredBillsCount,
                    metrics.requiredBillsCount
                  ),
                },
                { id: 'kelulusan', label: t.adminEditorModal.tabs.selection },
              ] as { id: EditorSubTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={subTab === tab.id}
                onClick={() => setSubTab(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  subTab === tab.id
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-600'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {isDirty && (
            <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
              {t.adminEditorModal.dirtyNotice}
            </span>
          )}
        </div>

        {/* Modal Body */}
        <div data-lenis-prevent className="p-6 overflow-y-auto space-y-5 flex-1">
          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300"
            >
              {errorMsg}
            </div>
          )}

          {subTab === 'biodata' && (
            <div className="space-y-6">
              {/* Account Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.adminEditorModal.regNumber}
                  </label>
                  <input
                    type="text"
                    value={draft.registrationNumber}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        registrationNumber: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-1.5 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {t.adminEditorModal.resetStudentPassword}
                    </label>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {applicant.hasPassword
                        ? t.adminEditorModal.passwordActive
                        : t.adminEditorModal.passwordUnset}
                    </span>
                  </div>
                  <div className="relative">
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder={t.adminEditorModal.passwordPlaceholder}
                      className="w-full pl-3 pr-8 py-1.5 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((v) => !v)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      aria-label={
                        showNewPassword
                          ? t.adminEditorModal.hidePassAria
                          : t.adminEditorModal.showPassAria
                      }
                    >
                      {showNewPassword ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.adminEditorModal.registeredAt}
                  </label>
                  <input
                    type="text"
                    value={draft.registeredAt}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, registeredAt: e.target.value }))
                    }
                    className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                  />
                </div>
              </div>

              {/* All 18 StudentData fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                <div className="space-y-1">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300">
                    {t.dataDiri.fields.fullName}
                  </label>
                  <input
                    type="text"
                    value={draft.student.fullName}
                    onChange={(e) => updateStudentField('fullName', e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300">
                    {t.dataDiri.fields.nik}
                  </label>
                  <input
                    type="text"
                    value={draft.student.nik}
                    onChange={(e) => updateStudentField('nik', e.target.value)}
                    className="w-full px-3 py-2 font-mono bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300">
                    {t.dataDiri.fields.nisn}
                  </label>
                  <input
                    type="text"
                    value={draft.student.nisn}
                    onChange={(e) => updateStudentField('nisn', e.target.value)}
                    className="w-full px-3 py-2 font-mono bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300">
                    {t.dataDiri.fields.birthPlace}
                  </label>
                  <input
                    type="text"
                    value={draft.student.birthPlace}
                    onChange={(e) => updateStudentField('birthPlace', e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300">
                    {t.dataDiri.fields.birthDate}
                  </label>
                  <input
                    type="date"
                    value={draft.student.birthDate}
                    onChange={(e) => updateStudentField('birthDate', e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300">
                    {t.dataDiri.fields.gender}
                  </label>
                  <select
                    value={draft.student.gender}
                    onChange={(e) => updateStudentField('gender', e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                  >
                    <option value="">{t.adminEditorModal.selectPlaceholder}</option>
                    <option value="Laki-laki">
                      {translateGender('Laki-laki', lang)}
                    </option>
                    <option value="Perempuan">
                      {translateGender('Perempuan', lang)}
                    </option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300">
                    {t.dataDiri.fields.religion}
                  </label>
                  <select
                    value={draft.student.religion}
                    onChange={(e) => updateStudentField('religion', e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                  >
                    <option value="">{t.adminEditorModal.selectPlaceholder}</option>
                    {[
                      'Islam',
                      'Kristen Protestan',
                      'Katolik',
                      'Hindu',
                      'Buddha',
                      'Konghucu',
                    ].map((rel) => (
                      <option key={rel} value={rel}>
                        {translateReligion(rel, lang)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300">
                    {t.dataDiri.fields.email}
                  </label>
                  <input
                    type="email"
                    value={draft.student.email}
                    onChange={(e) => updateStudentField('email', e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300">
                    {t.dataDiri.fields.phone}
                  </label>
                  <input
                    type="tel"
                    value={draft.student.phone}
                    onChange={(e) => updateStudentField('phone', e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300">
                    {t.dataDiri.fields.city}
                  </label>
                  <input
                    type="text"
                    value={draft.student.city}
                    onChange={(e) => updateStudentField('city', e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300">
                    {t.dataDiri.fields.address}
                  </label>
                  <input
                    type="text"
                    value={draft.student.address}
                    onChange={(e) => updateStudentField('address', e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300">
                    {t.dataDiri.fields.schoolName}
                  </label>
                  <input
                    type="text"
                    value={draft.student.schoolName}
                    onChange={(e) => updateStudentField('schoolName', e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300">
                    {t.dataDiri.fields.gradYear}
                  </label>
                  <input
                    type="text"
                    value={draft.student.gradYear}
                    onChange={(e) => updateStudentField('gradYear', e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300">
                    {t.dataDiri.fields.track}
                  </label>
                  <select
                    value={draft.student.track}
                    onChange={(e) => updateStudentField('track', e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                  >
                    {siteConfig.trackOptions.map((tr) => (
                      <option key={tr} value={tr}>
                        {translateTrack(tr, lang)}
                      </option>
                    ))}
                    {draft.student.track &&
                      !siteConfig.trackOptions.includes(draft.student.track) && (
                        <option value={draft.student.track}>
                          {translateTrack(draft.student.track, lang)}
                        </option>
                      )}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300">
                    {t.dataDiri.fields.prodi}
                  </label>
                  <select
                    value={draft.student.prodi}
                    onChange={(e) => updateStudentField('prodi', e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                  >
                    <option value="">
                      {t.adminEditorModal.prodiUnselectedOption}
                    </option>
                    {siteConfig.prodiOptions.map((p) => (
                      <option key={p} value={p}>
                        {translateProdi(p, lang)}
                      </option>
                    ))}
                    {draft.student.prodi &&
                      !siteConfig.prodiOptions.includes(draft.student.prodi) && (
                        <option value={draft.student.prodi}>
                          {translateProdi(draft.student.prodi, lang)}
                        </option>
                      )}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300">
                    {t.dataDiri.fields.parentName}
                  </label>
                  <input
                    type="text"
                    value={draft.student.parentName}
                    onChange={(e) => updateStudentField('parentName', e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300">
                    {t.dataDiri.fields.parentJob}
                  </label>
                  <input
                    type="text"
                    value={draft.student.parentJob}
                    onChange={(e) => updateStudentField('parentJob', e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300">
                    {t.dataDiri.fields.parentPhone}
                  </label>
                  <input
                    type="tel"
                    value={draft.student.parentPhone}
                    onChange={(e) => updateStudentField('parentPhone', e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                  />
                </div>
              </div>
            </div>
          )}

          {subTab === 'dokumen' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  {t.adminEditorModal.docsIntro}
                </div>
                <div className="flex items-center gap-2">
                  {pendingDocsCount > 0 && (
                    <button
                      type="button"
                      onClick={() => onVerifyAllDocs(applicant.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {t.adminEditorModal.verifyAllPending(pendingDocsCount)}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setNewDocOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.adminEditorModal.addCustomDocBtn}</span>
                  </button>
                </div>
              </div>

              {newDocOpen && (
                <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-center gap-3 text-xs">
                  <input
                    type="text"
                    value={newDocName}
                    onChange={(e) => setNewDocName(e.target.value)}
                    placeholder={t.adminEditorModal.customDocPlaceholder}
                    className="flex-1 w-full px-3 py-2 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg"
                  />
                  <label className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300 shrink-0">
                    <input
                      type="checkbox"
                      checked={newDocReq}
                      onChange={(e) => setNewDocReq(e.target.checked)}
                    />
                    <span>{t.common.required}</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      if (!newDocName.trim()) return;
                      const created: DocumentItem = {
                        id: `custom-doc-${Date.now()}`,
                        name: newDocName.trim(),
                        desc: 'Berkas tambahan dari panitia PMB.',
                        required: newDocReq,
                        status: 'unuploaded',
                        fileName: '',
                        fileSize: '',
                        fileType: '',
                      };
                      setDraft((p) => ({
                        ...p,
                        documents: [...p.documents, created],
                      }));
                      setNewDocName('');
                      setNewDocOpen(false);
                    }}
                    className="px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white font-semibold shrink-0"
                  >
                    {t.common.add}
                  </button>
                </div>
              )}

              <div className="border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-200 dark:divide-slate-800">
                {draft.documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={doc.name}
                        onChange={(e) =>
                          updateDocItem(doc.id, { name: e.target.value })
                        }
                        className="px-2.5 py-1.5 font-semibold bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                        aria-label={t.adminEditorModal.docNameAria}
                      />
                      <input
                        type="text"
                        value={doc.fileName}
                        onChange={(e) =>
                          updateDocItem(doc.id, { fileName: e.target.value })
                        }
                        placeholder={t.adminEditorModal.docFileNamePlaceholder}
                        className="px-2.5 py-1.5 font-mono bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                        aria-label={t.adminEditorModal.docFileNameAria}
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <label className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 mr-1">
                        <input
                          type="checkbox"
                          checked={doc.required}
                          onChange={(e) =>
                            updateDocItem(doc.id, { required: e.target.checked })
                          }
                        />
                        <span>{t.common.required}</span>
                      </label>

                      {onPreviewDoc && doc.status !== 'unuploaded' && doc.fileName && (
                        <button
                          type="button"
                          onClick={() =>
                            onPreviewDoc(
                              doc,
                              draft.student.fullName || t.adminEditorModal.noNameFallback
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold"
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t.adminEditorModal.viewBtn}</span>
                        </button>
                      )}

                      <select
                        value={doc.status}
                        onChange={(e) => {
                          const nextStatus = e.target.value as DocumentStatus;
                          const nowStr = formatTimestampNow();
                          updateDocItem(doc.id, {
                            status: nextStatus,
                            fileName:
                              nextStatus !== 'unuploaded' && !doc.fileName
                                ? `${doc.id}_berkas.pdf`
                                : nextStatus === 'unuploaded'
                                  ? ''
                                  : doc.fileName,
                            verifiedAt:
                              nextStatus === 'verified' ? nowStr : undefined,
                          });
                        }}
                        className="px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md font-medium text-slate-800 dark:text-slate-100"
                      >
                        <option value="unuploaded">
                          {t.statusLabels.docUnuploaded}
                        </option>
                        <option value="pending">{t.statusLabels.docPending}</option>
                        <option value="verified">{t.statusLabels.docVerified}</option>
                      </select>

                      {doc.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => onVerifySingleDoc(applicant.id, doc.id)}
                          className="px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                        >
                          {t.adminEditorModal.quickVerifyBtn}
                        </button>
                      )}

                      {draft.documents.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((p) => ({
                              ...p,
                              documents: p.documents.filter((d) => d.id !== doc.id),
                            }))
                          }
                          className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                          aria-label={`${t.common.delete} ${doc.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {subTab === 'keuangan' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  {t.adminEditorModal.financeIntro}
                </div>
                <button
                  type="button"
                  onClick={() => setNewBillOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.adminEditorModal.addCustomBillBtn}</span>
                </button>
              </div>

              {newBillOpen && (
                <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs items-center">
                  <input
                    type="text"
                    value={newBillTitle}
                    onChange={(e) => setNewBillTitle(e.target.value)}
                    placeholder={t.adminEditorModal.billTitlePlaceholder}
                    className="sm:col-span-2 px-3 py-2 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg"
                  />
                  <input
                    type="number"
                    min={0}
                    value={newBillAmount}
                    onChange={(e) => setNewBillAmount(e.target.value)}
                    placeholder={t.adminEditorModal.billAmountPlaceholder}
                    className="px-3 py-2 font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={newBillReq}
                        onChange={(e) => setNewBillReq(e.target.checked)}
                      />
                      <span>{t.adminEditorModal.reqForCard}</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        if (!newBillTitle.trim()) return;
                        const regSuffix =
                          draft.registrationNumber.slice(-5) || '00100';
                        const created: FinanceItem = {
                          id: `custom-fin-${Date.now()}`,
                          title: newBillTitle.trim(),
                          category: 'pendaftaran',
                          description: 'Tagihan tambahan dari admin keuangan.',
                          amount: Math.max(0, Number(newBillAmount) || 0),
                          dueDate: newBillDue,
                          requiredForCard: newBillReq,
                          status: 'unpaid',
                          virtualAccount: `884299${regSuffix}`,
                        };
                        setDraft((p) => ({
                          ...p,
                          finances: [...p.finances, created],
                        }));
                        setNewBillTitle('');
                        setNewBillOpen(false);
                      }}
                      className="px-3 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white font-semibold"
                    >
                      {t.common.add}
                    </button>
                  </div>
                </div>
              )}

              <div className="border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-200 dark:divide-slate-800">
                {draft.finances.map((bill) => (
                  <div key={bill.id} className="p-4 space-y-3 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <div className="sm:col-span-2 space-y-1">
                        <label className="block text-[11px] text-slate-500 dark:text-slate-400">
                          {t.adminEditorModal.billTitleLabel}
                        </label>
                        <input
                          type="text"
                          value={bill.title}
                          onChange={(e) =>
                            updateFinanceItem(bill.id, { title: e.target.value })
                          }
                          className="w-full px-2.5 py-1.5 font-semibold bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] text-slate-500 dark:text-slate-400">
                          {t.adminEditorModal.billAmountLabel}
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={bill.amount}
                          onChange={(e) =>
                            updateFinanceItem(bill.id, {
                              amount: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-full px-2.5 py-1.5 font-mono tabular-nums bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] text-slate-500 dark:text-slate-400">
                          {t.adminEditorModal.billStatusLabel}
                        </label>
                        <select
                          value={bill.status}
                          onChange={(e) => {
                            const nextStatus = e.target.value as PaymentStatus;
                            const nowStr = formatTimestampNow();
                            updateFinanceItem(bill.id, {
                              status: nextStatus,
                              paidAt:
                                nextStatus !== 'unpaid'
                                  ? bill.paidAt || nowStr
                                  : undefined,
                              verifiedAt:
                                nextStatus === 'paid' ? nowStr : undefined,
                            });
                          }}
                          className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md font-medium"
                        >
                          <option value="unpaid">{t.statusLabels.billUnpaid}</option>
                          <option value="pending">{t.statusLabels.billPending}</option>
                          <option value="paid">{t.statusLabels.billPaid}</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
                      <div className="space-y-1">
                        <label className="block text-[11px] text-slate-500 dark:text-slate-400">
                          {t.adminEditorModal.billVaLabel}
                        </label>
                        <input
                          type="text"
                          value={bill.virtualAccount}
                          onChange={(e) =>
                            updateFinanceItem(bill.id, {
                              virtualAccount: e.target.value,
                            })
                          }
                          className="w-full px-2.5 py-1.5 font-mono bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] text-slate-500 dark:text-slate-400">
                          {t.adminEditorModal.billMethodLabel}
                        </label>
                        <select
                          value={bill.paymentMethod || ''}
                          onChange={(e) =>
                            updateFinanceItem(bill.id, {
                              paymentMethod: e.target.value || undefined,
                            })
                          }
                          className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md"
                        >
                          <option value="">
                            {t.adminEditorModal.billMethodPlaceholder}
                          </option>
                          {(siteConfig.paymentAccounts ?? []).map((acc) => (
                            <option key={acc.id} value={acc.bankName}>
                              {acc.bankName} ({acc.accountNumber})
                            </option>
                          ))}
                          {bill.paymentMethod &&
                            !(siteConfig.paymentAccounts ?? []).some(
                              (a) => a.bankName === bill.paymentMethod
                            ) && (
                              <option value={bill.paymentMethod}>
                                {bill.paymentMethod}
                              </option>
                            )}
                          <option value="Transfer Bank (Admin)">
                            {t.adminEditorModal.billMethodAdminOption}
                          </option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] text-slate-500 dark:text-slate-400">
                          {t.adminEditorModal.billSenderAccLabel}
                        </label>
                        <input
                          type="text"
                          value={bill.senderAccount ?? ''}
                          onChange={(e) =>
                            updateFinanceItem(bill.id, {
                              senderAccount: e.target.value || undefined,
                            })
                          }
                          placeholder={t.adminEditorModal.billSenderAccPlaceholder}
                          className="w-full px-2.5 py-1.5 font-mono bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] text-slate-500 dark:text-slate-400">
                          {t.adminEditorModal.billSenderNameLabel}
                        </label>
                        <input
                          type="text"
                          value={bill.senderName ?? ''}
                          onChange={(e) =>
                            updateFinanceItem(bill.id, {
                              senderName: e.target.value || undefined,
                            })
                          }
                          placeholder={t.adminEditorModal.billSenderNamePlaceholder}
                          className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <label className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={bill.requiredForCard}
                          onChange={(e) =>
                            updateFinanceItem(bill.id, {
                              requiredForCard: e.target.checked,
                            })
                          }
                        />
                        <span>{t.adminEditorModal.reqForCard}</span>
                      </label>

                      <div className="flex items-center gap-2">
                        {onPreviewPayment && bill.proofFileName && (
                          <button
                            type="button"
                            onClick={() =>
                              onPreviewPayment(
                                bill,
                                draft.student.fullName ||
                                  t.adminEditorModal.noNameFallback
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{t.adminEditorModal.viewProofBtn}</span>
                          </button>
                        )}
                        {bill.status !== 'paid' && (
                          <button
                            type="button"
                            onClick={() => onVerifyFinanceBill(applicant.id, bill.id)}
                            className="px-2.5 py-1.5 rounded-md bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white font-semibold"
                          >
                            {t.adminEditorModal.quickPaidBtn}
                          </button>
                        )}
                        {draft.finances.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setDraft((p) => ({
                                ...p,
                                finances: p.finances.filter((f) => f.id !== bill.id),
                              }))
                            }
                            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                            aria-label={`${t.common.delete} ${bill.title}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {subTab === 'kelulusan' && (
            <div className="space-y-6">
              {/* Stage 1: Document Screening Decision */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      {t.adminEditorModal.stage1Title}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {t.adminEditorModal.stage1Desc}
                    </p>
                  </div>
                  <StatusLabel
                    kind={
                      (draft.fileSelectionStatus ?? 'dalam_proses') === 'lulus_berkas'
                        ? 'success'
                        : draft.fileSelectionStatus === 'tidak_lulus_berkas'
                          ? 'danger'
                          : 'warning'
                    }
                    label={getFileSelectionLabel(draft.fileSelectionStatus, lang)}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div className="space-y-1">
                    <label className="block font-semibold text-slate-700 dark:text-slate-200">
                      {t.adminEditorModal.stage1StatusLabel}
                    </label>
                    <select
                      value={draft.fileSelectionStatus ?? 'dalam_proses'}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          fileSelectionStatus: e.target.value as FileSelectionStatus,
                          fileSelectionUpdatedAt: formatTimestampNow(),
                        }))
                      }
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                    >
                      <option value="dalam_proses">
                        {getFileSelectionLabel('dalam_proses', lang)}
                      </option>
                      <option value="lulus_berkas">
                        {getFileSelectionLabel('lulus_berkas', lang)}
                      </option>
                      <option value="tidak_lulus_berkas">
                        {getFileSelectionLabel('tidak_lulus_berkas', lang)}
                      </option>
                    </select>
                  </div>

                  <div className="sm:col-span-2 space-y-1">
                    <label className="block font-semibold text-slate-700 dark:text-slate-200">
                      {t.adminEditorModal.stage1NoteLabel}
                    </label>
                    <textarea
                      rows={2}
                      value={draft.fileSelectionNote ?? ''}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          fileSelectionNote: e.target.value,
                        }))
                      }
                      placeholder={t.adminEditorModal.stage1NotePlaceholder}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() =>
                      onSetFileSelection(
                        applicant.id,
                        'lulus_berkas',
                        draft.fileSelectionNote
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.adminEditorModal.stage1PassBtn}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onSetFileSelection(
                        applicant.id,
                        'tidak_lulus_berkas',
                        draft.fileSelectionNote
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
                  >
                    <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.adminEditorModal.stage1FailBtn}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onSetFileSelection(
                        applicant.id,
                        'dalam_proses',
                        draft.fileSelectionNote
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold"
                  >
                    <Clock3 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.adminEditorModal.stage1ResetBtn}</span>
                  </button>
                </div>
              </div>

              {/* Offline CBT Outcome */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      {t.adminEditorModal.cbtSectionTitle}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {t.adminEditorModal.cbtSectionDesc}
                    </p>
                  </div>
                  <StatusLabel
                    kind={
                      draft.offlineCbtStatus === 'lulus_tes'
                        ? 'success'
                        : draft.offlineCbtStatus === 'tidak_lulus_tes'
                          ? 'danger'
                          : 'warning'
                    }
                    label={getOfflineCbtLabel(draft.offlineCbtStatus, lang)}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div className="space-y-1">
                    <label className="block font-semibold text-slate-700 dark:text-slate-200">
                      {t.adminEditorModal.cbtStatusLabel}
                    </label>
                    <select
                      value={draft.offlineCbtStatus ?? 'belum_tes'}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          offlineCbtStatus: e.target.value as OfflineCbtStatus,
                          offlineCbtUpdatedAt: formatTimestampNow(),
                        }))
                      }
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                    >
                      <option value="belum_tes">
                        {getOfflineCbtLabel('belum_tes', lang)}
                      </option>
                      <option value="lulus_tes">
                        {getOfflineCbtLabel('lulus_tes', lang)}
                      </option>
                      <option value="tidak_lulus_tes">
                        {getOfflineCbtLabel('tidak_lulus_tes', lang)}
                      </option>
                    </select>
                  </div>

                  <div className="sm:col-span-2 space-y-1">
                    <label className="block font-semibold text-slate-700 dark:text-slate-200">
                      {t.adminEditorModal.cbtNoteLabel}
                    </label>
                    <textarea
                      rows={2}
                      value={draft.offlineCbtNote ?? ''}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          offlineCbtNote: e.target.value,
                        }))
                      }
                      placeholder={t.adminEditorModal.cbtNotePlaceholder}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                    />
                  </div>
                </div>

                {onSetOfflineCbt && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                    <button
                      type="button"
                      onClick={() =>
                        onSetOfflineCbt(
                          applicant.id,
                          'lulus_tes',
                          draft.offlineCbtNote
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.adminEditorModal.cbtPassBtn}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onSetOfflineCbt(
                          applicant.id,
                          'tidak_lulus_tes',
                          draft.offlineCbtNote
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
                    >
                      <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.adminEditorModal.cbtFailBtn}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onSetOfflineCbt(
                          applicant.id,
                          'belum_tes',
                          draft.offlineCbtNote
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold"
                    >
                      <Clock3 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.adminEditorModal.cbtResetBtn}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Stage 2: Final Admission Decision */}
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      {t.adminEditorModal.stage2Title}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {t.adminEditorModal.stage2Desc}
                    </p>
                  </div>
                  <StatusLabel
                    kind={
                      draft.graduationStatus === 'lulus'
                        ? 'success'
                        : draft.graduationStatus === 'tidak_lulus'
                          ? 'danger'
                          : 'info'
                    }
                    label={getGraduationLabel(draft.graduationStatus, lang)}
                  />
                </div>

                {(draft.fileSelectionStatus ?? 'dalam_proses') !== 'lulus_berkas' && (
                  <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 text-xs text-amber-900 dark:text-amber-200">
                    {t.adminEditorModal.stage2LockedWarn}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div className="space-y-1">
                    <label className="block font-semibold text-slate-700 dark:text-slate-200">
                      {t.adminEditorModal.gradStatusLabel}
                    </label>
                    <select
                      value={draft.graduationStatus}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          graduationStatus: e.target.value as GraduationStatus,
                        }))
                      }
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                    >
                      <option value="dalam_proses">
                        {getGraduationLabel('dalam_proses', lang)}
                      </option>
                      <option value="lulus">
                        {getGraduationLabel('lulus', lang)}
                      </option>
                      <option value="tidak_lulus">
                        {getGraduationLabel('tidak_lulus', lang)}
                      </option>
                    </select>
                  </div>

                  <div className="sm:col-span-2 space-y-1">
                    <label className="block font-semibold text-slate-700 dark:text-slate-200">
                      {t.adminEditorModal.adminNoteLabel}
                    </label>
                    <textarea
                      rows={2}
                      value={draft.adminNote ?? ''}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, adminNote: e.target.value }))
                      }
                      placeholder={t.adminEditorModal.adminNotePlaceholder}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    disabled={(draft.fileSelectionStatus ?? 'dalam_proses') !== 'lulus_berkas'}
                    onClick={() =>
                      onSetGraduationStatus(
                        applicant.id,
                        'lulus',
                        draft.adminNote
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-xs font-semibold"
                  >
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    <span>{t.adminEditorModal.gradPassBtn}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onSetGraduationStatus(
                        applicant.id,
                        'tidak_lulus',
                        draft.adminNote
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
                  >
                    <XCircle className="w-4 h-4" aria-hidden="true" />
                    <span>{t.adminEditorModal.gradFailBtn}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onSetGraduationStatus(
                        applicant.id,
                        'dalam_proses',
                        draft.adminNote
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold"
                  >
                    <Clock3 className="w-4 h-4" aria-hidden="true" />
                    <span>{t.adminEditorModal.gradResetBtn}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-4 shrink-0">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {t.adminEditorModal.footerTotalReq}{' '}
            <strong className="font-mono text-slate-900 dark:text-white tabular-nums">
              {formatRupiah(metrics.totalRequiredAmount)}
            </strong>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold"
            >
              {t.common.close}
            </button>
            <button
              type="button"
              onClick={handleSaveEverything}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 disabled:opacity-60 text-white text-xs font-semibold"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {saving ? t.common.saving : t.adminEditorModal.saveAllBtn}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
