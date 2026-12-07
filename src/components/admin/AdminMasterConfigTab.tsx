import { useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  Layers,
  RefreshCw,
  Landmark,
} from 'lucide-react';
import {
  DocumentTemplate,
  FinanceTemplate,
  PaymentAccount,
  SiteConfig,
} from '../../types/pmb';
import { formatRupiah } from '../../utils/metrics';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  translateDocumentField,
  translateFinanceField,
  translateProdi,
  translateTrack,
} from '../../i18n/domainLabels';
import {
  MotionCard,
  MotionSection,
  WordRevealHeading,
} from '../motion/MotionPrimitives';

interface AdminMasterConfigTabProps {
  siteConfig: SiteConfig;
  onUpdateSiteConfig: (updater: (prev: SiteConfig) => SiteConfig) => void;
  onSyncTemplatesToApplicants: (
    docs: DocumentTemplate[],
    finances: FinanceTemplate[]
  ) => void;
}

export function AdminMasterConfigTab({
  siteConfig,
  onUpdateSiteConfig,
  onSyncTemplatesToApplicants,
}: AdminMasterConfigTabProps) {
  const { lang, t } = useLanguage();
  const [newProdi, setNewProdi] = useState('');
  const [newTrack, setNewTrack] = useState('');

  const [editListTarget, setEditListTarget] = useState<{
    key: 'prodiOptions' | 'trackOptions';
    index: number;
    value: string;
  } | null>(null);

  const [accFormOpen, setAccFormOpen] = useState(false);
  const [editingAccId, setEditingAccId] = useState<string | null>(null);
  const [accBankName, setAccBankName] = useState('');
  const [accNumber, setAccNumber] = useState('');
  const [accHolder, setAccHolder] = useState('');
  const [accNote, setAccNote] = useState('');

  const [docFormOpen, setDocFormOpen] = useState(false);
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [docName, setDocName] = useState('');
  const [docDesc, setDocDesc] = useState('');
  const [docRequired, setDocRequired] = useState(true);

  const [finFormOpen, setFinFormOpen] = useState(false);
  const [editingFinId, setEditingFinId] = useState<string | null>(null);
  const [finTitle, setFinTitle] = useState('');
  const [finCategory, setFinCategory] =
    useState<FinanceTemplate['category']>('pendaftaran');
  const [finDesc, setFinDesc] = useState('');
  const [finAmount, setFinAmount] = useState('250000');
  const [finDueDate, setFinDueDate] = useState('30 Mei 2026');
  const [finRequiredForCard, setFinRequiredForCard] = useState(true);

  const addStringOption = (
    key: 'prodiOptions' | 'trackOptions',
    val: string,
    reset: () => void
  ) => {
    const trimmed = val.trim();
    if (!trimmed) return;
    if (siteConfig[key].includes(trimmed)) return;
    onUpdateSiteConfig((prev) => ({
      ...prev,
      [key]: [...prev[key], trimmed],
    }));
    reset();
  };

  const removeStringOption = (
    key: 'prodiOptions' | 'trackOptions',
    index: number
  ) => {
    if (siteConfig[key].length <= 1) return;
    onUpdateSiteConfig((prev) => ({
      ...prev,
      [key]: prev[key].filter((_, idx) => idx !== index),
    }));
  };

  const commitListEdit = () => {
    if (!editListTarget || !editListTarget.value.trim()) {
      setEditListTarget(null);
      return;
    }
    const { key, index, value } = editListTarget;
    onUpdateSiteConfig((prev) => ({
      ...prev,
      [key]: prev[key].map((item, idx) => (idx === index ? value.trim() : item)),
    }));
    setEditListTarget(null);
  };

  const handleSavePaymentAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accBankName.trim() || !accNumber.trim() || !accHolder.trim()) return;

    const currentAccounts = siteConfig.paymentAccounts ?? [];
    const nextAccounts: PaymentAccount[] = editingAccId
      ? currentAccounts.map((acc) =>
          acc.id === editingAccId
            ? {
                ...acc,
                bankName: accBankName.trim(),
                accountNumber: accNumber.trim(),
                accountHolder: accHolder.trim(),
                note: accNote.trim() || undefined,
              }
            : acc
        )
      : [
          ...currentAccounts,
          {
            id: `acc-${Date.now()}`,
            bankName: accBankName.trim(),
            accountNumber: accNumber.trim(),
            accountHolder: accHolder.trim(),
            note: accNote.trim() || undefined,
          },
        ];

    onUpdateSiteConfig((prev) => ({
      ...prev,
      paymentAccounts: nextAccounts,
      paymentMethods: nextAccounts.map((a) => a.bankName),
    }));
    setAccFormOpen(false);
    setEditingAccId(null);
  };

  const handleDeletePaymentAccount = (accId: string) => {
    const currentAccounts = siteConfig.paymentAccounts ?? [];
    if (currentAccounts.length <= 1) return;
    const nextAccounts = currentAccounts.filter((a) => a.id !== accId);
    onUpdateSiteConfig((prev) => ({
      ...prev,
      paymentAccounts: nextAccounts,
      paymentMethods: nextAccounts.map((a) => a.bankName),
    }));
  };

  const handleSaveDocTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!docName.trim()) return;

    const nextTemplates = editingDocId
      ? siteConfig.documentTemplates.map((d) =>
          d.id === editingDocId
            ? {
                ...d,
                name: docName.trim(),
                desc: docDesc.trim() || 'Berkas persyaratan pendaftaran.',
                required: docRequired,
              }
            : d
        )
      : [
          ...siteConfig.documentTemplates,
          {
            id: `doc-${Date.now()}`,
            name: docName.trim(),
            desc: docDesc.trim() || 'Berkas persyaratan pendaftaran.',
            required: docRequired,
          },
        ];

    onUpdateSiteConfig((prev) => ({
      ...prev,
      documentTemplates: nextTemplates,
    }));
    setDocFormOpen(false);
    setEditingDocId(null);
  };

  const handleSaveFinTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!finTitle.trim()) return;
    const numericAmount = Math.max(0, Number(finAmount) || 0);

    const nextTemplates = editingFinId
      ? siteConfig.financeTemplates.map((f) =>
          f.id === editingFinId
            ? {
                ...f,
                title: finTitle.trim(),
                category: finCategory,
                description: finDesc.trim() || 'Tagihan administrasi mahasiswa baru.',
                amount: numericAmount,
                dueDate: finDueDate.trim() || '-',
                requiredForCard: finRequiredForCard,
              }
            : f
        )
      : [
          ...siteConfig.financeTemplates,
          {
            id: `fin-${Date.now()}`,
            title: finTitle.trim(),
            category: finCategory,
            description: finDesc.trim() || 'Tagihan administrasi mahasiswa baru.',
            amount: numericAmount,
            dueDate: finDueDate.trim() || '-',
            requiredForCard: finRequiredForCard,
          },
        ];

    onUpdateSiteConfig((prev) => ({
      ...prev,
      financeTemplates: nextTemplates,
    }));
    setFinFormOpen(false);
    setEditingFinId(null);
  };

  const paymentAccounts = siteConfig.paymentAccounts ?? [];

  return (
    <div className="space-y-6">
      <MotionCard
        index={0}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-teal-700 dark:text-teal-400">
            <Layers className="w-4 h-4" aria-hidden="true" />
            <span>{t.adminMaster.eyebrow}</span>
          </div>
          <WordRevealHeading
            as="h2"
            text={t.adminMaster.title}
            className="font-display text-xl font-bold text-slate-900 dark:text-white"
          />
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {t.adminMaster.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            onSyncTemplatesToApplicants(
              siteConfig.documentTemplates,
              siteConfig.financeTemplates
            )
          }
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t.adminMaster.syncBtn}</span>
        </button>
      </MotionCard>

      {/* Bank Accounts & Payment Channels CRUD */}
      <MotionSection
        index={1}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Landmark className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" aria-hidden="true" />
            <div>
              <WordRevealHeading
                as="h3"
                text={t.adminMaster.accountsTitle(paymentAccounts.length)}
                className="font-display text-base font-bold text-slate-900 dark:text-white"
              />
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t.adminMaster.accountsSub}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingAccId(null);
              setAccBankName('');
              setAccNumber('');
              setAccHolder(siteConfig.institutionShortName);
              setAccNote('');
              setAccFormOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-semibold self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.adminMaster.addAccountBtn}</span>
          </button>
        </div>

        {accFormOpen && (
          <form
            onSubmit={handleSavePaymentAccount}
            className="p-5 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                  {t.adminMaster.bankNameLabel}
                </label>
                <input
                  type="text"
                  value={accBankName}
                  onChange={(e) => setAccBankName(e.target.value)}
                  placeholder={t.adminMaster.bankNamePlaceholder}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                  {t.adminMaster.accountNumberLabel}
                </label>
                <input
                  type="text"
                  value={accNumber}
                  onChange={(e) => setAccNumber(e.target.value)}
                  placeholder={t.adminMaster.accountNumberPlaceholder}
                  className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                  {t.adminMaster.accountHolderLabel}
                </label>
                <input
                  type="text"
                  value={accHolder}
                  onChange={(e) => setAccHolder(e.target.value)}
                  placeholder={t.adminMaster.accountHolderPlaceholder}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                  {t.adminMaster.accountNoteLabel}
                </label>
                <input
                  type="text"
                  value={accNote}
                  onChange={(e) => setAccNote(e.target.value)}
                  placeholder={t.adminMaster.accountNotePlaceholder}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAccFormOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-lg bg-teal-700 dark:bg-teal-600 text-white text-xs font-semibold"
              >
                {editingAccId
                  ? t.adminMaster.saveAccountBtn
                  : t.adminMaster.addAccountSubmitBtn}
              </button>
            </div>
          </form>
        )}

        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {paymentAccounts.map((acc) => (
            <div
              key={acc.id}
              className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-900 dark:text-white text-sm">
                    {acc.bankName}
                  </span>
                  <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono font-bold text-teal-700 dark:text-teal-400 tabular-nums text-sm">
                    {acc.accountNumber}
                  </span>
                  <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-slate-700 dark:text-slate-300 font-medium">
                    {t.keuangan.accountHolderPrefix} {acc.accountHolder}
                  </span>
                </div>
                {acc.note && <p className="text-slate-500 dark:text-slate-400">{acc.note}</p>}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setEditingAccId(acc.id);
                    setAccBankName(acc.bankName);
                    setAccNumber(acc.accountNumber);
                    setAccHolder(acc.accountHolder);
                    setAccNote(acc.note || '');
                    setAccFormOpen(true);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.adminMaster.editAccountBtn}</span>
                </button>
                <button
                  type="button"
                  disabled={paymentAccounts.length <= 1}
                  onClick={() => handleDeletePaymentAccount(acc.id)}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/40 text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-30"
                  aria-label={`${t.common.delete} ${acc.bankName}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </MotionSection>

      {/* Prodi & Jalur Pendaftaran */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {(
          [
            {
              key: 'prodiOptions',
              title: t.adminMaster.prodiListTitle,
              placeholder: t.adminMaster.prodiPlaceholder,
              value: newProdi,
              setValue: setNewProdi,
            },
            {
              key: 'trackOptions',
              title: t.adminMaster.trackListTitle,
              placeholder: t.adminMaster.trackPlaceholder,
              value: newTrack,
              setValue: setNewTrack,
            },
          ] as const
        ).map((group, groupIdx) => (
          <MotionSection
            key={group.key}
            index={groupIdx + 2}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col"
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <WordRevealHeading
                as="h3"
                text={group.title}
                className="font-display text-sm font-bold text-slate-900 dark:text-white"
              />
              <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                {siteConfig[group.key].length}
              </span>
            </div>

            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
              <input
                type="text"
                value={group.value}
                onChange={(e) => group.setValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addStringOption(group.key, group.value, () => group.setValue(''));
                  }
                }}
                placeholder={group.placeholder}
                className="flex-1 min-w-0 px-3 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              />
              <button
                type="button"
                onClick={() =>
                  addStringOption(group.key, group.value, () => group.setValue(''))
                }
                className="p-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white shrink-0"
                aria-label={`${t.common.add} ${group.title}`}
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <div
              data-lenis-prevent
              className="divide-y divide-slate-100 dark:divide-slate-800 flex-1 max-h-72 overflow-y-auto"
            >
              {siteConfig[group.key].map((item, idx) => {
                const isEditing =
                  editListTarget?.key === group.key && editListTarget.index === idx;
                const displayLabel =
                  group.key === 'prodiOptions'
                    ? translateProdi(item, lang)
                    : translateTrack(item, lang);

                return (
                  <div
                    key={`${group.key}-${idx}`}
                    className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    {isEditing ? (
                      <div className="flex items-center gap-1.5 flex-1">
                        <input
                          type="text"
                          value={editListTarget.value}
                          onChange={(e) =>
                            setEditListTarget({ ...editListTarget, value: e.target.value })
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              commitListEdit();
                            }
                          }}
                          className="flex-1 min-w-0 px-2.5 py-1 text-xs bg-white dark:bg-slate-800 border border-teal-500 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={commitListEdit}
                          className="p-1 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded"
                          aria-label={t.common.save}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditListTarget(null)}
                          className="p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded"
                          aria-label={t.common.cancel}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <span className="text-slate-800 dark:text-slate-200 truncate">
                          {displayLabel}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setEditListTarget({
                                key: group.key,
                                index: idx,
                                value: item,
                              })
                            }
                            className="p-1 text-slate-400 hover:text-teal-700 dark:hover:text-teal-400 rounded"
                            aria-label={`${t.common.edit} ${displayLabel}`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={siteConfig[group.key].length <= 1}
                            onClick={() => removeStringOption(group.key, idx)}
                            className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-30 rounded"
                            aria-label={`${t.common.delete} ${displayLabel}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </MotionSection>
        ))}
      </div>

      {/* Document Templates CRUD */}
      <MotionSection
        index={4}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <WordRevealHeading
              as="h3"
              text={t.adminMaster.docTemplatesTitle(siteConfig.documentTemplates.length)}
              className="font-display text-base font-bold text-slate-900 dark:text-white"
            />
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t.adminMaster.docTemplatesSub}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingDocId(null);
              setDocName('');
              setDocDesc('');
              setDocRequired(true);
              setDocFormOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-semibold self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.adminMaster.addDocTemplateBtn}</span>
          </button>
        </div>

        {docFormOpen && (
          <form
            onSubmit={handleSaveDocTemplate}
            className="p-5 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={docName}
                onChange={(e) => setDocName(e.target.value)}
                placeholder={t.adminMaster.docNamePlaceholder}
                className="px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                required
              />
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 px-2">
                <input
                  type="checkbox"
                  checked={docRequired}
                  onChange={(e) => setDocRequired(e.target.checked)}
                  className="rounded border-slate-300 text-teal-700"
                />
                <span>{t.adminMaster.docRequiredCheckbox}</span>
              </label>
            </div>
            <input
              type="text"
              value={docDesc}
              onChange={(e) => setDocDesc(e.target.value)}
              placeholder={t.adminMaster.docDescPlaceholder}
              className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDocFormOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-lg bg-teal-700 dark:bg-teal-600 text-white text-xs font-semibold"
              >
                {editingDocId ? t.adminMaster.saveDocBtn : t.adminMaster.addDocBtn}
              </button>
            </div>
          </form>
        )}

        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {siteConfig.documentTemplates.map((doc) => {
            const displayName = translateDocumentField(doc.id, 'name', doc.name, lang);
            const displayDesc = translateDocumentField(doc.id, 'desc', doc.desc, lang);
            return (
              <div
                key={doc.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900 dark:text-white text-sm">
                      {displayName}
                    </span>
                    <span
                      className={`font-medium ${
                        doc.required
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      · {doc.required ? t.common.required : t.common.optional}
                    </span>
                  </div>
                  <p className="text-slate-500 dark:text-slate-400">{displayDesc}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingDocId(doc.id);
                      setDocName(doc.name);
                      setDocDesc(doc.desc);
                      setDocRequired(doc.required);
                      setDocFormOpen(true);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.common.edit}</span>
                  </button>
                  <button
                    type="button"
                    disabled={siteConfig.documentTemplates.length <= 1}
                    onClick={() =>
                      onUpdateSiteConfig((prev) => ({
                        ...prev,
                        documentTemplates: prev.documentTemplates.filter(
                          (d) => d.id !== doc.id
                        ),
                      }))
                    }
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/40 text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-30"
                    aria-label={`${t.common.delete} ${displayName}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </MotionSection>

      {/* Finance Templates CRUD */}
      <MotionSection
        index={5}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <WordRevealHeading
              as="h3"
              text={t.adminMaster.finTemplatesTitle(siteConfig.financeTemplates.length)}
              className="font-display text-base font-bold text-slate-900 dark:text-white"
            />
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t.adminMaster.finTemplatesSub}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingFinId(null);
              setFinTitle('');
              setFinCategory('pendaftaran');
              setFinDesc('');
              setFinAmount('250000');
              setFinDueDate(siteConfig.deadlineDate);
              setFinRequiredForCard(true);
              setFinFormOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-semibold self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.adminMaster.addFinTemplateBtn}</span>
          </button>
        </div>

        {finFormOpen && (
          <form
            onSubmit={handleSaveFinTemplate}
            className="p-5 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={finTitle}
                onChange={(e) => setFinTitle(e.target.value)}
                placeholder={t.adminMaster.finTitlePlaceholder}
                className="px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                required
              />
              <input
                type="number"
                min={0}
                value={finAmount}
                onChange={(e) => setFinAmount(e.target.value)}
                placeholder={t.adminMaster.finAmountPlaceholder}
                className="px-3 py-2 text-xs font-mono tabular-nums bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                required
              />
              <input
                type="text"
                value={finDueDate}
                onChange={(e) => setFinDueDate(e.target.value)}
                placeholder={t.adminMaster.finDuePlaceholder}
                className="px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
              <select
                value={finCategory}
                onChange={(e) =>
                  setFinCategory(e.target.value as FinanceTemplate['category'])
                }
                className="px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              >
                <option value="pendaftaran">{t.adminMaster.finCatReg}</option>
                <option value="kesehatan">{t.adminMaster.finCatHealth}</option>
                <option value="daftar_ulang">{t.adminMaster.finCatReReg}</option>
              </select>

              <input
                type="text"
                value={finDesc}
                onChange={(e) => setFinDesc(e.target.value)}
                placeholder={t.adminMaster.finDescPlaceholder}
                className="px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              />

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 px-1">
                <input
                  type="checkbox"
                  checked={finRequiredForCard}
                  onChange={(e) => setFinRequiredForCard(e.target.checked)}
                  className="rounded border-slate-300 text-teal-700"
                />
                <span>{t.adminMaster.finReqCardCheckbox}</span>
              </label>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFinFormOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-lg bg-teal-700 dark:bg-teal-600 text-white text-xs font-semibold"
              >
                {editingFinId ? t.adminMaster.saveFinBtn : t.adminMaster.addFinBtn}
              </button>
            </div>
          </form>
        )}

        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {siteConfig.financeTemplates.map((fin) => {
            const displayTitle = translateFinanceField(
              fin.id,
              'title',
              fin.title,
              lang
            );
            const displayDesc = translateFinanceField(
              fin.id,
              'desc',
              fin.description,
              lang
            );
            return (
              <div
                key={fin.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900 dark:text-white text-sm">
                      {displayTitle}
                    </span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                      · {formatRupiah(fin.amount)}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      ·{' '}
                      {fin.requiredForCard
                        ? t.adminEditorModal.reqForCard
                        : t.adminMaster.postGradTag}{' '}
                      · {t.adminMaster.duePrefix} {fin.dueDate}
                    </span>
                  </div>
                  <p className="text-slate-500 dark:text-slate-400">{displayDesc}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingFinId(fin.id);
                      setFinTitle(fin.title);
                      setFinCategory(fin.category);
                      setFinDesc(fin.description);
                      setFinAmount(String(fin.amount));
                      setFinDueDate(fin.dueDate);
                      setFinRequiredForCard(fin.requiredForCard);
                      setFinFormOpen(true);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.common.edit}</span>
                  </button>
                  <button
                    type="button"
                    disabled={siteConfig.financeTemplates.length <= 1}
                    onClick={() =>
                      onUpdateSiteConfig((prev) => ({
                        ...prev,
                        financeTemplates: prev.financeTemplates.filter(
                          (f) => f.id !== fin.id
                        ),
                      }))
                    }
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/40 text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-30"
                    aria-label={`${t.common.delete} ${displayTitle}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </MotionSection>

    </div>
  );
}
