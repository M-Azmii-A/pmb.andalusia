import { useCallback, useEffect, useState } from 'react';
import {
  UserCog,
  UserPlus,
  Pencil,
  Trash2,
  ShieldCheck,
  ShieldAlert,
  Eye,
  EyeOff,
  Loader2,
  X,
  Check,
  Lock,
} from 'lucide-react';
import { AdminAccountView, AdminPermission } from '../../types/pmb';
import { ALL_ADMIN_PERMISSIONS } from '../../utils/metrics';
import { pmbApi } from '../../utils/api';
import { useModalA11y } from '../../utils/useModalA11y';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  MotionCard,
  MotionSection,
  WordRevealHeading,
} from '../motion/MotionPrimitives';

interface AdminAccountsTabProps {
  authToken: string;
  currentAdminId?: string;
  onNotify?: (message: string, kind?: 'success' | 'error') => void;
}

const ROLE_PRESETS: {
  id: 'fullCommittee' | 'verifier' | 'applicantOperator' | 'communications';
  permissions: AdminPermission[];
}[] = [
  {
    id: 'fullCommittee',
    permissions: ['applicants', 'verification', 'announcements', 'master', 'settings'],
  },
  {
    id: 'verifier',
    permissions: ['applicants', 'verification'],
  },
  {
    id: 'applicantOperator',
    permissions: ['applicants', 'announcements'],
  },
  {
    id: 'communications',
    permissions: ['announcements', 'settings'],
  },
];

export function AdminAccountsTab({
  authToken,
  currentAdminId,
  onNotify,
}: AdminAccountsTabProps) {
  const { t } = useLanguage();
  const [accounts, setAccounts] = useState<AdminAccountView[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<AdminAccountView | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [selectedPermissions, setSelectedPermissions] = useState<AdminPermission[]>([
    'applicants',
    'verification',
  ]);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [deletingAccount, setDeletingAccount] = useState<AdminAccountView | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const fetchAccounts = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await pmbApi.adminGetAccounts(authToken);
      setAccounts(res.accounts);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : t.toasts.adminAccountError
      );
    } finally {
      setLoading(false);
    }
  }, [authToken, t.toasts.adminAccountError]);

  useEffect(() => {
    void fetchAccounts();
  }, [fetchAccounts]);

  const closeFormModal = useCallback(() => {
    if (formSubmitting) return;
    setFormOpen(false);
    setEditingAccount(null);
    setFormError(null);
  }, [formSubmitting]);

  const closeDeleteModal = useCallback(() => {
    if (deleteBusy) return;
    setDeletingAccount(null);
  }, [deleteBusy]);

  const formDialogRef = useModalA11y(formOpen, closeFormModal);
  const deleteDialogRef = useModalA11y(Boolean(deletingAccount), closeDeleteModal);

  const openCreateModal = () => {
    setEditingAccount(null);
    setNameInput('');
    setEmailInput('');
    setPasswordInput('');
    setShowPassword(false);
    setSelectedPermissions(['applicants', 'verification']);
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (account: AdminAccountView) => {
    if (account.isPrimary) return;
    setEditingAccount(account);
    setNameInput(account.name);
    setEmailInput(account.email);
    setPasswordInput('');
    setShowPassword(false);
    setSelectedPermissions([...account.permissions]);
    setFormError(null);
    setFormOpen(true);
  };

  const togglePermission = (perm: AdminPermission) => {
    setSelectedPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const applyPreset = (perms: AdminPermission[]) => {
    setSelectedPermissions([...perms]);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = nameInput.trim();
    const trimmedEmail = emailInput.trim().toLowerCase();

    if (!trimmedName || !trimmedEmail) {
      setFormError(t.adminAccounts.errRequired);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setFormError(t.adminAccounts.errEmail);
      return;
    }
    if (!editingAccount && passwordInput.length < 8) {
      setFormError(t.adminAccounts.errPasswordMin);
      return;
    }
    if (editingAccount && passwordInput.length > 0 && passwordInput.length < 8) {
      setFormError(t.adminAccounts.errPasswordMin);
      return;
    }
    if (selectedPermissions.length === 0) {
      setFormError(t.adminAccounts.errPermissionsMin);
      return;
    }

    setFormSubmitting(true);
    try {
      if (editingAccount) {
        const res = await pmbApi.adminUpdateAccount(authToken, editingAccount.id, {
          name: trimmedName,
          email: trimmedEmail,
          password: passwordInput || undefined,
          permissions: selectedPermissions,
        });
        setAccounts((prev) =>
          prev.map((a) => (a.id === res.account.id ? res.account : a))
        );
        onNotify?.(t.toasts.adminAccountUpdated(res.account.name), 'success');
      } else {
        const res = await pmbApi.adminCreateAccount(authToken, {
          name: trimmedName,
          email: trimmedEmail,
          password: passwordInput,
          permissions: selectedPermissions,
        });
        setAccounts((prev) => [...prev, res.account]);
        onNotify?.(t.toasts.adminAccountCreated(res.account.name), 'success');
      }
      setFormOpen(false);
      setEditingAccount(null);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : t.adminAccounts.errFailed;
      setFormError(msg);
      onNotify?.(msg, 'error');
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingAccount) return;
    setDeleteBusy(true);
    try {
      const target = deletingAccount;
      await pmbApi.adminDeleteAccount(authToken, target.id);
      setAccounts((prev) => prev.filter((a) => a.id !== target.id));
      setDeletingAccount(null);
      onNotify?.(t.toasts.adminAccountDeleted(target.name), 'success');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : t.toasts.adminAccountError;
      onNotify?.(msg, 'error');
    } finally {
      setDeleteBusy(false);
    }
  };

  const customAccounts = accounts.filter((a) => !a.isPrimary);

  return (
    <div className="space-y-6">
      <MotionCard
        index={0}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-teal-700 dark:text-teal-400">
            <UserCog className="w-4 h-4" aria-hidden="true" />
            <span>{t.adminAccounts.eyebrow}</span>
          </div>
          <WordRevealHeading
            as="h2"
            text={t.adminAccounts.title}
            className="font-display text-xl font-bold text-slate-900 dark:text-white"
          />
          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
            {t.adminAccounts.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-semibold shrink-0 transition-colors"
        >
          <UserPlus className="w-4 h-4" aria-hidden="true" />
          <span>{t.adminAccounts.addBtn}</span>
        </button>
      </MotionCard>

      {loadError && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300"
        >
          {loadError}
        </div>
      )}

      <MotionSection
        index={1}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
      >
        {loading ? (
          <div className="p-10 flex items-center justify-center gap-2.5 text-xs text-slate-500 dark:text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin text-teal-600" aria-hidden="true" />
            <span>{t.common.loadingModule}</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-6 whitespace-nowrap">
                    {t.adminAccounts.colAccount}
                  </th>
                  <th className="py-3.5 px-4 whitespace-nowrap">
                    {t.adminAccounts.colPermissions}
                  </th>
                  <th className="py-3.5 px-4 whitespace-nowrap">
                    {t.adminAccounts.colUpdated}
                  </th>
                  <th className="py-3.5 px-6 whitespace-nowrap text-right">
                    {t.adminAccounts.colAction}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {accounts.map((acc) => {
                  const isSelf = acc.id === currentAdminId;
                  return (
                    <tr
                      key={acc.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-4 px-6 align-top">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-slate-900 dark:text-white text-sm">
                              {acc.name}
                            </span>
                            {acc.isPrimary && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-300 text-[10px] font-semibold">
                                <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                                {t.adminAccounts.primaryBadge}
                              </span>
                            )}
                            {isSelf && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-[10px] font-semibold">
                                {t.adminAccounts.selfBadge}
                              </span>
                            )}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            {acc.email}
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-4 align-top">
                        {acc.isPrimary ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
                            <Lock className="w-3 h-3" aria-hidden="true" />
                            {t.adminAccounts.allAccessBadge}
                          </span>
                        ) : (
                          <div className="space-y-1.5 max-w-md">
                            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                              {t.adminAccounts.permissionsCount(
                                acc.permissions.length,
                                ALL_ADMIN_PERMISSIONS.length
                              )}
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {acc.permissions.map((perm) => (
                                <span
                                  key={perm}
                                  className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-medium"
                                >
                                  {t.adminAccounts.permissionItems[perm]?.label ?? perm}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </td>

                      <td className="py-4 px-4 align-top text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                        {acc.updatedAt || acc.createdAt || '-'}
                      </td>

                      <td className="py-4 px-6 align-top text-right whitespace-nowrap">
                        {!acc.isPrimary ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(acc)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{t.adminAccounts.editBtn}</span>
                            </button>

                            <button
                              type="button"
                              disabled={isSelf}
                              onClick={() => setDeletingAccount(acc)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-white dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-40 disabled:cursor-not-allowed text-red-700 dark:text-red-400 text-xs font-semibold transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{t.adminAccounts.deleteBtn}</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 dark:text-slate-500 italic">
                            —
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!loading && customAccounts.length === 0 && (
          <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 text-xs text-slate-500 dark:text-slate-400">
            {t.adminAccounts.emptyCustom}
          </div>
        )}
      </MotionSection>

      {/* Create / Edit Sub-Admin Modal */}
      {formOpen && (
        <div
          data-lenis-prevent
          className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-account-form-title"
          onClick={closeFormModal}
        >
          <div
            ref={formDialogRef}
            tabIndex={-1}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-xl focus:outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3
                id="admin-account-form-title"
                className="font-display text-base font-bold text-slate-900 dark:text-white"
              >
                {editingAccount
                  ? t.adminAccounts.modalEditTitle
                  : t.adminAccounts.modalCreateTitle}
              </h3>
              <button
                type="button"
                onClick={closeFormModal}
                disabled={formSubmitting}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label={t.adminAccounts.closeAria}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubmitForm}
              className="flex-1 overflow-y-auto p-6 space-y-5"
            >
              {formError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300"
                >
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {t.adminAccounts.nameLabel}
                  </label>
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder={t.adminAccounts.namePlaceholder}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {t.adminAccounts.emailLabel}
                  </label>
                  <input
                    type="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder={t.adminAccounts.emailPlaceholder}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                    required
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {t.adminAccounts.passwordLabel}
                    {editingAccount && (
                      <span className="ml-1.5 font-normal text-slate-500 dark:text-slate-400">
                        ({t.adminAccounts.passwordEditHint})
                      </span>
                    )}
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder={
                        editingAccount
                          ? t.adminAccounts.passwordPlaceholderEdit
                          : t.adminAccounts.passwordPlaceholderCreate
                      }
                      className="w-full pl-3 pr-10 py-2 text-xs font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                      required={!editingAccount}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      aria-label={
                        showPassword
                          ? t.adminAccounts.hidePassAria
                          : t.adminAccounts.showPassAria
                      }
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Presets */}
              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {t.adminAccounts.presetsLabel}
                </div>
                <div className="flex flex-wrap gap-2">
                  {ROLE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPreset(preset.permissions)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950/50 hover:border-teal-300 dark:hover:border-teal-700 text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors"
                    >
                      {t.adminAccounts.presets[preset.id]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Granular Permissions */}
              <div className="space-y-2">
                <div>
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {t.adminAccounts.permissionsLabel}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {t.adminAccounts.permissionsHint}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {ALL_ADMIN_PERMISSIONS.map((perm) => {
                    const checked = selectedPermissions.includes(perm);
                    const info = t.adminAccounts.permissionItems[perm];
                    return (
                      <button
                        key={perm}
                        type="button"
                        role="checkbox"
                        aria-checked={checked}
                        onClick={() => togglePermission(perm)}
                        className={`flex items-start gap-3 p-3 rounded-lg border text-left transition-colors ${
                          checked
                            ? 'border-teal-600 dark:border-teal-500 bg-teal-50/70 dark:bg-teal-950/40'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:border-slate-300 dark:hover:border-slate-600'
                        }`}
                      >
                        <span
                          className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                            checked
                              ? 'bg-teal-700 dark:bg-teal-600 border-teal-700 dark:border-teal-600 text-white'
                              : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900'
                          }`}
                        >
                          {checked && <Check className="w-3 h-3" aria-hidden="true" />}
                        </span>
                        <span className="min-w-0 space-y-0.5">
                          <span className="block text-xs font-semibold text-slate-900 dark:text-white">
                            {info.label}
                          </span>
                          <span className="block text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                            {info.desc}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={closeFormModal}
                  disabled={formSubmitting}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={formSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 disabled:opacity-50 text-white text-xs font-semibold"
                >
                  {formSubmitting && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  )}
                  <span>
                    {formSubmitting
                      ? t.adminAccounts.submitting
                      : editingAccount
                        ? t.adminAccounts.submitSave
                        : t.adminAccounts.submitCreate}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingAccount && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-admin-account-title"
          onClick={closeDeleteModal}
        >
          <div
            ref={deleteDialogRef}
            tabIndex={-1}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md p-6 space-y-5 focus:outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-lg bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h3
                  id="delete-admin-account-title"
                  className="font-display text-base font-bold text-slate-900 dark:text-white"
                >
                  {t.adminAccounts.deleteTitle}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {t.adminAccounts.deleteDesc(
                    deletingAccount.name,
                    deletingAccount.email
                  )}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deleteBusy}
                onClick={closeDeleteModal}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                disabled={deleteBusy}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-semibold"
              >
                {deleteBusy && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                )}
                <span>{t.adminAccounts.deleteConfirmBtn}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
