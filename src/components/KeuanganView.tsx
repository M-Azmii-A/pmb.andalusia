import { useRef, useState } from 'react';
import {
  Wallet,
  Upload,
  Eye,
  Copy,
  Check,
  AlertCircle,
  Landmark,
  Save,
} from 'lucide-react';
import {
  AdmissionMetrics,
  FinanceItem,
  GraduationStatus,
  PaymentAccount,
  SiteConfig,
} from '../types/pmb';
import { formatRupiah } from '../utils/metrics';
import { StatusLabel } from './StatusLabel';
import { useLanguage } from '../i18n/LanguageContext';
import { translateFinanceField } from '../i18n/domainLabels';
import {
  MotionCard,
  MotionSection,
  WordRevealHeading,
} from './motion/MotionPrimitives';

interface KeuanganViewProps {
  finances: FinanceItem[];
  siteConfig: SiteConfig;
  metrics: AdmissionMetrics;
  graduationStatus: GraduationStatus;
  onUploadPaymentProof: (
    billId: string,
    method: string,
    file: File,
    senderAccount?: string,
    senderName?: string
  ) => void;
  onUpdatePaymentDetails: (
    billId: string,
    method: string,
    senderAccount: string,
    senderName: string
  ) => void;
  onPreviewProof: (bill: FinanceItem) => void;
}

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];

export function KeuanganView({
  finances,
  siteConfig,
  metrics,
  graduationStatus,
  onUploadPaymentProof,
  onUpdatePaymentDetails,
  onPreviewProof,
}: KeuanganViewProps) {
  const { lang, t } = useLanguage();
  const [selectedMethods, setSelectedMethods] = useState<Record<string, string>>({});
  const [senderAccounts, setSenderAccounts] = useState<Record<string, string>>({});
  const [senderNames, setSenderNames] = useState<Record<string, string>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const activeBillIdRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const accounts: PaymentAccount[] =
    siteConfig.paymentAccounts && siteConfig.paymentAccounts.length > 0
      ? siteConfig.paymentAccounts
      : siteConfig.paymentMethods.map((name, idx) => ({
          id: `fallback-${idx}`,
          bankName: name,
          accountNumber: '-',
          accountHolder: siteConfig.institutionShortName,
        }));

  const totalAllBills = finances.reduce((sum, b) => sum + b.amount, 0);
  const totalPaidAll = finances
    .filter((b) => b.status === 'paid')
    .reduce((sum, b) => sum + b.amount, 0);
  const remainingRequired = metrics.totalRequiredAmount - metrics.paidRequiredAmount;
  const pendingBillsCount = finances.filter((b) => b.status === 'pending').length;

  const getMethodForBill = (bill: FinanceItem) =>
    selectedMethods[bill.id] ??
    bill.paymentMethod ??
    accounts[0]?.bankName ??
    'Virtual Account';

  const getSenderAccountForBill = (bill: FinanceItem) =>
    senderAccounts[bill.id] !== undefined
      ? senderAccounts[bill.id]
      : bill.senderAccount ?? '';

  const getSenderNameForBill = (bill: FinanceItem) =>
    senderNames[bill.id] !== undefined
      ? senderNames[bill.id]
      : bill.senderName ?? '';

  const findAccountByName = (name: string): PaymentAccount | undefined =>
    accounts.find((a) => a.bankName === name);

  const handleCopyText = (key: string, value: string) => {
    navigator.clipboard?.writeText(value);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleTriggerUpload = (billId: string) => {
    setUploadError(null);
    activeBillIdRef.current = billId;
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const billId = activeBillIdRef.current;
    activeBillIdRef.current = null;
    if (!file || !billId) return;

    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    const validExt = ['pdf', 'jpg', 'jpeg', 'png'].includes(ext);
    if (!ALLOWED_TYPES.includes(file.type) && !validExt) {
      setUploadError(t.keuangan.errFormat(file.name));
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setUploadError(t.keuangan.errMaxSize(file.name));
      return;
    }

    const bill = finances.find((b) => b.id === billId);
    if (bill) {
      onUploadPaymentProof(
        billId,
        getMethodForBill(bill),
        file,
        getSenderAccountForBill(bill).trim() || undefined,
        getSenderNameForBill(bill).trim() || undefined
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Summary Card */}
      <MotionCard
        index={0}
        hoverLift={false}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <WordRevealHeading
              as="h2"
              text={t.keuangan.title}
              className="font-display text-xl font-bold text-slate-900 dark:text-white"
            />
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {t.keuangan.subtitle(siteConfig.institutionShortName)}
            </p>
          </div>
        </div>

        {/* 4-Column Finance KPI Strip */}
        <div className="border-t border-slate-200 dark:border-slate-800 pt-5 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
          <div className="py-3 sm:py-0 sm:pr-5 space-y-1">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {t.keuangan.kpiCardReqTitle}
            </div>
            <div className="font-display text-lg font-bold text-slate-900 dark:text-white tabular-nums">
              {formatRupiah(metrics.totalRequiredAmount)}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {t.keuangan.kpiBillsPaidMeta(
                metrics.paidRequiredBillsCount,
                metrics.requiredBillsCount
              )}
            </div>
          </div>

          <div className="py-3 sm:py-0 sm:px-5 space-y-1">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {t.keuangan.kpiRemainingTitle}
            </div>
            <div
              className={`font-display text-lg font-bold tabular-nums ${
                remainingRequired === 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-amber-700 dark:text-amber-400'
              }`}
            >
              {formatRupiah(remainingRequired)}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {remainingRequired === 0 ? t.keuangan.kpiAllCleared : t.keuangan.kpiPaySoon}
            </div>
          </div>

          <div className="py-3 sm:py-0 sm:px-5 space-y-1">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {t.keuangan.kpiTotalPaidTitle}
            </div>
            <div className="font-display text-lg font-bold text-slate-900 dark:text-white tabular-nums">
              {formatRupiah(totalPaidAll)}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {t.keuangan.kpiOutOfTotal(formatRupiah(totalAllBills))}
            </div>
          </div>

          <div className="py-3 sm:py-0 sm:pl-5 space-y-1.5">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {t.keuangan.kpiAdminStatusTitle}
            </div>
            <div>
              <StatusLabel
                kind={
                  metrics.isFinanceCleared
                    ? 'success'
                    : pendingBillsCount > 0
                      ? 'info'
                      : 'warning'
                }
                label={
                  metrics.isFinanceCleared
                    ? t.keuangan.statusCleared
                    : pendingBillsCount > 0
                      ? t.keuangan.statusPending
                      : t.keuangan.statusUnpaid
                }
              />
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {t.keuangan.kpiAdminSub}
            </div>
          </div>
        </div>

        {uploadError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs text-red-800 dark:text-red-200"
          >
            <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{uploadError}</span>
          </div>
        )}
      </MotionCard>

      {/* Official Destination Bank Accounts Directory */}
      <MotionSection
        index={1}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Landmark className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" aria-hidden="true" />
            <div>
              <WordRevealHeading
                as="h3"
                text={t.keuangan.accountsHeading(siteConfig.institutionShortName)}
                className="font-display text-sm font-bold text-slate-900 dark:text-white"
              />
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t.keuangan.accountsSub}
              </p>
            </div>
          </div>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800 sm:divide-y-0 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:divide-x">
          {accounts.map((acc) => {
            const copyId = `dir-${acc.id}`;
            return (
              <div key={acc.id} className="p-4 sm:p-5 space-y-1.5">
                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {acc.bankName}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-semibold text-teal-700 dark:text-teal-400 tabular-nums truncate">
                    {acc.accountNumber}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyText(copyId, acc.accountNumber)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-teal-700 dark:hover:text-teal-300 shrink-0"
                    title={t.keuangan.copyAccountTitle(acc.bankName)}
                  >
                    {copiedKey === copyId ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                        <span className="text-emerald-700 dark:text-emerald-400">
                          {t.common.copied}
                        </span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.common.copy}</span>
                      </>
                    )}
                  </button>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 truncate">
                  {t.keuangan.accountHolderPrefix} {acc.accountHolder}
                </div>
                {acc.note && (
                  <div className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
                    {acc.note}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </MotionSection>

      {/* Invoices List */}
      <MotionCard
        index={2}
        hoverLift={false}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800"
      >
        {finances.map((bill) => {
          const isLockedDaftarUlang =
            bill.category === 'daftar_ulang' && graduationStatus !== 'lulus';
          const statusProps =
            bill.status === 'paid'
              ? { kind: 'success' as const, label: t.statusLabels.billPaid }
              : bill.status === 'pending'
                ? { kind: 'warning' as const, label: t.statusLabels.billPending }
                : isLockedDaftarUlang
                  ? { kind: 'muted' as const, label: t.statusLabels.billActiveWhenPassed }
                  : { kind: 'danger' as const, label: t.statusLabels.billUnpaid };

          const activeMethod = getMethodForBill(bill);
          const matchedAccount = findAccountByName(activeMethod);
          const currentSenderAccount = getSenderAccountForBill(bill);
          const currentSenderName = getSenderNameForBill(bill);
          const billTitle = translateFinanceField(bill.id, 'title', bill.title, lang);
          const billDesc = translateFinanceField(
            bill.id,
            'desc',
            bill.description,
            lang
          );

          return (
            <div key={bill.id} className="p-6 space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="flex items-start gap-4 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${
                      bill.status === 'paid'
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400'
                        : bill.status === 'pending'
                          ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Wallet className="w-5 h-5" aria-hidden="true" />
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        {billTitle}
                      </h3>
                      <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                        ·
                      </span>
                      <span
                        className={`text-xs font-medium ${
                          bill.requiredForCard
                            ? 'text-teal-700 dark:text-teal-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {bill.requiredForCard
                          ? t.keuangan.reqForCardTag
                          : t.keuangan.reRegistrationTag}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {billDesc}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-500 dark:text-slate-400">
                      <span>
                        {t.keuangan.dueDatePrefix}{' '}
                        <strong className="text-slate-700 dark:text-slate-200 tabular-nums">
                          {bill.dueDate}
                        </strong>
                      </span>
                      <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Landmark className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                        <span>{t.keuangan.vaPrefix}</span>
                        <span className="font-mono font-medium text-slate-800 dark:text-slate-200 tabular-nums">
                          {bill.virtualAccount}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyText(bill.id, bill.virtualAccount)}
                          className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 font-medium ml-1"
                          title={t.keuangan.copyVaTitle}
                        >
                          {copiedKey === bill.id ? (
                            <>
                              <Check className="w-3 h-3" aria-hidden="true" />
                              <span>{t.common.copied}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" aria-hidden="true" />
                              <span>{t.common.copy}</span>
                            </>
                          )}
                        </button>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end justify-between gap-2 shrink-0">
                  <div className="font-display text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                    {formatRupiah(bill.amount)}
                  </div>
                  <StatusLabel kind={statusProps.kind} label={statusProps.label} />
                </div>
              </div>

              {/* Payment Controls */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                {bill.status === 'paid' ? (
                  <div className="flex flex-wrap items-center justify-between w-full gap-3">
                    <div className="text-xs text-slate-600 dark:text-slate-300 tabular-nums space-y-0.5">
                      <div>
                        {t.keuangan.paidVia}{' '}
                        <strong className="text-slate-900 dark:text-white">
                          {bill.paymentMethod || 'Virtual Account'}
                        </strong>{' '}
                        {bill.paidAt ? `${t.keuangan.onDate} ${bill.paidAt}` : ''}
                        {bill.verifiedAt
                          ? ` · ${t.keuangan.verifiedAt} ${bill.verifiedAt}`
                          : ''}
                      </div>
                      {(bill.senderAccount || bill.senderName) && (
                        <div className="text-slate-500 dark:text-slate-400">
                          {t.keuangan.senderAccountLabel}{' '}
                          <span className="font-mono text-slate-800 dark:text-slate-200">
                            {bill.senderAccount || '-'}
                          </span>
                          {bill.senderName
                            ? ` (${t.keuangan.accountHolderPrefix} ${bill.senderName})`
                            : ''}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {bill.proofFileName && (
                        <button
                          type="button"
                          onClick={() => onPreviewProof(bill)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200"
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {t.keuangan.viewProof} ({bill.proofFileName})
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                ) : isLockedDaftarUlang ? (
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {t.keuangan.reRegLockedNotice}{' '}
                    <strong className="text-slate-700 dark:text-slate-200">
                      {t.keuangan.reRegLockedBold}
                    </strong>.
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <label
                          htmlFor={`method-${bill.id}`}
                          className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300"
                        >
                          {t.keuangan.methodLabel}
                        </label>
                        <select
                          id={`method-${bill.id}`}
                          value={activeMethod}
                          onChange={(e) =>
                            setSelectedMethods((prev) => ({
                              ...prev,
                              [bill.id]: e.target.value,
                            }))
                          }
                          className="w-full px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-teal-600"
                        >
                          {accounts.map((acc) => (
                            <option key={acc.id} value={acc.bankName}>
                              {acc.bankName} ({acc.accountNumber})
                            </option>
                          ))}
                          {!accounts.some((a) => a.bankName === activeMethod) && (
                            <option value={activeMethod}>{activeMethod}</option>
                          )}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor={`sender-acc-${bill.id}`}
                          className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300"
                        >
                          {t.keuangan.senderAccLabel}
                        </label>
                        <input
                          id={`sender-acc-${bill.id}`}
                          type="text"
                          value={currentSenderAccount}
                          onChange={(e) =>
                            setSenderAccounts((prev) => ({
                              ...prev,
                              [bill.id]: e.target.value,
                            }))
                          }
                          placeholder={t.keuangan.senderAccPlaceholder}
                          className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-teal-600"
                        />
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor={`sender-name-${bill.id}`}
                          className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300"
                        >
                          {t.keuangan.senderNameLabel}
                        </label>
                        <input
                          id={`sender-name-${bill.id}`}
                          type="text"
                          value={currentSenderName}
                          onChange={(e) =>
                            setSenderNames((prev) => ({
                              ...prev,
                              [bill.id]: e.target.value,
                            }))
                          }
                          placeholder={t.keuangan.senderNamePlaceholder}
                          className="w-full px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-teal-600"
                        />
                      </div>
                    </div>

                    {matchedAccount && (
                      <div className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-2">
                        <span>{t.keuangan.transferTo}</span>
                        <strong className="text-slate-900 dark:text-white">
                          {matchedAccount.bankName}
                        </strong>
                        <span className="font-mono font-semibold text-teal-700 dark:text-teal-400 tabular-nums">
                          {matchedAccount.accountNumber}
                        </span>
                        <span>
                          ({t.keuangan.accountHolderPrefix} {matchedAccount.accountHolder})
                        </span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {bill.proofFileName && (
                          <button
                            type="button"
                            onClick={() => onPreviewProof(bill)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs text-slate-700 dark:text-slate-200"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            <span className="font-mono truncate max-w-[180px]">
                              {bill.proofFileName}
                            </span>
                          </button>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onUpdatePaymentDetails(
                              bill.id,
                              activeMethod,
                              currentSenderAccount.trim(),
                              currentSenderName.trim()
                            );
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold whitespace-nowrap transition-colors"
                        >
                          <Save className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t.keuangan.saveAccountBtn}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleTriggerUpload(bill.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-semibold whitespace-nowrap transition-colors"
                        >
                          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {bill.proofFileName
                              ? t.keuangan.replaceProofBtn
                              : t.keuangan.uploadProofBtn}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </MotionCard>

      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png"
        className="hidden"
        onChange={handleFileChange}
      />
    </div>
  );
}
