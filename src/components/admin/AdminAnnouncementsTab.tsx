import { useRef, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Save,
  X,
  Megaphone,
  FileText,
  Upload,
  Loader2,
} from 'lucide-react';
import { AnnouncementItem } from '../../types/pmb';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  translateAnnouncement,
  translateAnnouncementCategory,
} from '../../i18n/domainLabels';
import { MotionCard, WordRevealHeading } from '../motion/MotionPrimitives';

interface AdminAnnouncementsTabProps {
  announcements: AnnouncementItem[];
  institutionShortName: string;
  onUpdateAnnouncements: (next: AnnouncementItem[]) => void;
  onUploadPdf?: (file: File) => Promise<{
    fileId: string;
    fileName: string;
    fileSize: string;
  } | null>;
}

const ANNOUNCEMENT_CATEGORIES = ['Administrasi', 'Jadwal Seleksi', 'Kelulusan'];

export function AdminAnnouncementsTab({
  announcements,
  institutionShortName,
  onUpdateAnnouncements,
  onUploadPdf,
}: AdminAnnouncementsTabProps) {
  const { lang, t } = useLanguage();
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [dateInput, setDateInput] = useState('');
  const [categoryInput, setCategoryInput] = useState('Administrasi');
  const [titleInput, setTitleInput] = useState('');
  const [descInput, setDescInput] = useState('');
  const [pdfFileId, setPdfFileId] = useState<string | undefined>(undefined);
  const [pdfFileName, setPdfFileName] = useState<string | undefined>(undefined);
  const [pdfFileSize, setPdfFileSize] = useState<string | undefined>(undefined);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const openCreateForm = () => {
    setEditingId(null);
    setDateInput(
      new Date().toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    );
    setCategoryInput('Administrasi');
    setTitleInput('');
    setDescInput('');
    setPdfFileId(undefined);
    setPdfFileName(undefined);
    setPdfFileSize(undefined);
    setErrorMsg(null);
    setFormOpen(true);
  };

  const openEditForm = (item: AnnouncementItem) => {
    setEditingId(item.id);
    setDateInput(item.date);
    setCategoryInput(item.category || 'Administrasi');
    setTitleInput(item.title);
    setDescInput(item.description);
    setPdfFileId(item.pdfFileId);
    setPdfFileName(item.pdfFileName);
    setPdfFileSize(item.pdfFileSize);
    setErrorMsg(null);
    setFormOpen(true);
  };

  const handlePdfChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onUploadPdf) return;
    setUploadingPdf(true);
    setErrorMsg(null);
    try {
      const uploaded = await onUploadPdf(file);
      if (uploaded) {
        setPdfFileId(uploaded.fileId);
        setPdfFileName(uploaded.fileName);
        setPdfFileSize(uploaded.fileSize);
      }
    } finally {
      setUploadingPdf(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleInput.trim() || !descInput.trim() || !dateInput.trim()) {
      setErrorMsg(t.adminAnnouncements.errRequired);
      return;
    }

    if (editingId) {
      onUpdateAnnouncements(
        announcements.map((a) =>
          a.id === editingId
            ? {
                ...a,
                date: dateInput.trim(),
                category: categoryInput,
                title: titleInput.trim(),
                description: descInput.trim(),
                pdfFileId,
                pdfFileName,
                pdfFileSize,
              }
            : a
        )
      );
    } else {
      const created: AnnouncementItem = {
        id: `ann-${Date.now()}`,
        date: dateInput.trim(),
        category: categoryInput,
        title: titleInput.trim(),
        description: descInput.trim(),
        pdfFileId,
        pdfFileName,
        pdfFileSize,
      };
      onUpdateAnnouncements([created, ...announcements]);
    }
    setFormOpen(false);
    setEditingId(null);
  };

  return (
    <div className="space-y-6">
      <MotionCard
        index={0}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="space-y-1">
          <WordRevealHeading
            as="h2"
            text={t.adminAnnouncements.title(institutionShortName)}
            className="font-display text-xl font-bold text-slate-900 dark:text-white"
          />
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {t.adminAnnouncements.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>{t.adminAnnouncements.addBtn}</span>
        </button>
      </MotionCard>

      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              {editingId
                ? t.adminAnnouncements.formEditTitle
                : t.adminAnnouncements.formCreateTitle}
            </h3>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label={t.adminAnnouncements.closeFormAria}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="ann-date"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                {t.adminAnnouncements.dateLabel}
              </label>
              <input
                id="ann-date"
                type="text"
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                placeholder={t.adminAnnouncements.datePlaceholder}
                className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="ann-category"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                {t.adminAnnouncements.categoryLabel}
              </label>
              <select
                id="ann-category"
                value={categoryInput}
                onChange={(e) => setCategoryInput(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              >
                {ANNOUNCEMENT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {translateAnnouncementCategory(cat, lang)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="ann-title"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              {t.adminAnnouncements.titleLabel}
            </label>
            <input
              id="ann-title"
              type="text"
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              placeholder={t.adminAnnouncements.titlePlaceholder(
                institutionShortName
              )}
              className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="ann-desc"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              {t.adminAnnouncements.descLabel}
            </label>
            <textarea
              id="ann-desc"
              rows={3}
              value={descInput}
              onChange={(e) => setDescInput(e.target.value)}
              placeholder={t.adminAnnouncements.descPlaceholder}
              className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
            />
          </div>

          {/* Optional PDF Attachment */}
          {onUploadPdf && (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {t.adminAnnouncements.pdfLabel}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t.adminAnnouncements.pdfHint}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <input
                    ref={pdfInputRef}
                    type="file"
                    accept=".pdf,application/pdf"
                    onChange={handlePdfChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingPdf}
                    onClick={() => pdfInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 text-xs font-semibold text-slate-800 dark:text-slate-200"
                  >
                    {uploadingPdf ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {uploadingPdf
                        ? t.adminAnnouncements.uploadingPdf
                        : t.adminAnnouncements.uploadPdfBtn}
                    </span>
                  </button>
                  {pdfFileId && (
                    <button
                      type="button"
                      onClick={() => {
                        setPdfFileId(undefined);
                        setPdfFileName(undefined);
                        setPdfFileSize(undefined);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-white dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold text-red-700 dark:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.adminAnnouncements.removePdfBtn}</span>
                    </button>
                  )}
                </div>
              </div>

              {pdfFileId && pdfFileName && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs">
                  <FileText
                    className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="font-mono text-slate-800 dark:text-slate-200 truncate">
                    {pdfFileName}
                  </span>
                  {pdfFileSize && (
                    <span className="text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                      ({pdfFileSize})
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={uploadingPdf}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 disabled:opacity-50 text-white text-xs font-semibold"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {editingId
                  ? t.adminAnnouncements.saveChangesBtn
                  : t.adminAnnouncements.publishBtn}
              </span>
            </button>
          </div>
        </form>
      )}

      <MotionCard
        index={1}
        hoverLift={false}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800"
      >
        {announcements.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            {t.adminAnnouncements.emptyMsg}
          </div>
        ) : (
          announcements.map((item) => {
            const localized = translateAnnouncement(item, lang);
            return (
              <div
                key={item.id}
                className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5 font-medium text-teal-700 dark:text-teal-400 tabular-nums">
                      <Megaphone className="w-3.5 h-3.5" aria-hidden="true" />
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
                          <span>
                            {t.adminAnnouncements.pdfAttachedTag}
                            {item.pdfFileName ? `: ${item.pdfFileName}` : ''}
                          </span>
                        </span>
                      </>
                    )}
                  </div>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    {localized.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
                    {localized.description}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {confirmDeleteId === item.id ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateAnnouncements(
                            announcements.filter((a) => a.id !== item.id)
                          );
                          setConfirmDeleteId(null);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
                      >
                        {t.adminAnnouncements.confirmDeleteBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium"
                      >
                        {t.common.cancel}
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditForm(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.common.edit}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/40 hover:border-red-200 text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                        aria-label={`${t.common.delete} ${localized.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </MotionCard>
    </div>
  );
}
