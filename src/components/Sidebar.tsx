import {
  LayoutDashboard,
  UserRound,
  FileCheck2,
  Wallet,
  GitCommitHorizontal,
  IdCard,
  Megaphone,
  RotateCcw,
  HeartPulse,
  Users,
  Sliders,
  Layers,
  LogOut,
  X,
  Home,
  CreditCard,
  FileText,
  UserCog,
} from 'lucide-react';
import {
  AdminPermission,
  AdmissionMetrics,
  AdminTabId,
  SiteConfig,
  TabId,
  UserRole,
} from '../types/pmb';
import { useLanguage } from '../i18n/LanguageContext';
import { getPublicFileUrl } from '../utils/api';
import { hasAdminPermission } from '../utils/metrics';

interface SidebarProps {
  activeRole: UserRole;
  activeTab: TabId;
  activeAdminTab: AdminTabId;
  verificationFocus?: 'all' | 'docs' | 'payments';
  permissions?: AdminPermission[];
  isSuperAdmin?: boolean;
  onSelectTab: (tab: TabId) => void;
  onSelectAdminTab: (
    tab: AdminTabId,
    focus?: 'all' | 'docs' | 'payments'
  ) => void;
  siteConfig: SiteConfig;
  metrics?: AdmissionMetrics;
  totalApplicants: number;
  pendingDocsCount?: number;
  pendingBillsCount?: number;
  isOpen: boolean;
  onClose: () => void;
  onLogout: () => void;
  onRequestReset?: () => void;
}

const STUDENT_NAV_ICONS: {
  id: TabId;
  icon: typeof LayoutDashboard;
}[] = [
  { id: 'dashboard', icon: LayoutDashboard },
  { id: 'datadiri', icon: UserRound },
  { id: 'dokumen', icon: FileCheck2 },
  { id: 'keuangan', icon: Wallet },
  { id: 'progres', icon: GitCommitHorizontal },
  { id: 'cetakkartu', icon: IdCard },
  { id: 'pengumuman', icon: Megaphone },
];

export function Sidebar({
  activeRole,
  activeTab,
  activeAdminTab,
  verificationFocus = 'all',
  permissions,
  isSuperAdmin,
  onSelectTab,
  onSelectAdminTab,
  siteConfig,
  metrics,
  totalApplicants,
  pendingDocsCount = 0,
  pendingBillsCount = 0,
  isOpen,
  onClose,
  onLogout,
  onRequestReset,
}: SidebarProps) {
  const { t } = useLanguage();
  const isAdmin = activeRole === 'admin';
  const logoUrl = siteConfig.logoFileId
    ? getPublicFileUrl(siteConfig.logoFileId)
    : undefined;

  const rawAdminSections: {
    heading: string;
    items: {
      id: string;
      tab: AdminTabId;
      focus?: 'all' | 'docs' | 'payments';
      permission: AdminPermission;
      label: string;
      icon: typeof Users;
      badge?: number;
      activeMatch: boolean;
    }[];
  }[] = [
    {
      heading: t.sidebar.adminSections.registration,
      items: [
        {
          id: 'nav-applicants',
          tab: 'applicants',
          permission: 'applicants',
          label: t.sidebar.adminNav.applicants,
          icon: Users,
          badge: totalApplicants,
          activeMatch: activeAdminTab === 'applicants',
        },
        {
          id: 'nav-docs',
          tab: 'verification',
          focus: 'docs',
          permission: 'verification',
          label: t.sidebar.adminNav.docs,
          icon: FileText,
          badge: pendingDocsCount,
          activeMatch:
            activeAdminTab === 'verification' && verificationFocus !== 'payments',
        },
        {
          id: 'nav-payments',
          tab: 'verification',
          focus: 'payments',
          permission: 'verification',
          label: t.sidebar.adminNav.payments,
          icon: CreditCard,
          badge: pendingBillsCount,
          activeMatch:
            activeAdminTab === 'verification' && verificationFocus === 'payments',
        },
      ],
    },
    {
      heading: t.sidebar.adminSections.masterAndSystem,
      items: [
        {
          id: 'nav-master',
          tab: 'master',
          permission: 'master',
          label: t.sidebar.adminNav.master,
          icon: Layers,
          activeMatch: activeAdminTab === 'master',
        },
        {
          id: 'nav-announcements',
          tab: 'announcements',
          permission: 'announcements',
          label: t.sidebar.adminNav.announcements,
          icon: Megaphone,
          activeMatch: activeAdminTab === 'announcements',
        },
        {
          id: 'nav-admins',
          tab: 'admins',
          permission: 'manage_admins',
          label: t.sidebar.adminNav.admins,
          icon: UserCog,
          activeMatch: activeAdminTab === 'admins',
        },
        {
          id: 'nav-settings',
          tab: 'settings',
          permission: 'settings',
          label: t.sidebar.adminNav.settings,
          icon: Sliders,
          activeMatch: activeAdminTab === 'settings',
        },
      ],
    },
  ];

  const adminSections = rawAdminSections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) =>
        hasAdminPermission(permissions, isSuperAdmin, item.permission)
      ),
    }))
    .filter((section) => section.items.length > 0);

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-slate-950/50 z-40 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`no-print fixed top-0 bottom-0 left-0 z-50 w-[280px] flex flex-col transition-transform duration-200 ease-out lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        } ${
          isAdmin
            ? 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800'
            : 'bg-slate-900 dark:bg-slate-950 text-slate-100 border-r border-slate-800'
        }`}
      >
        {/* Brand Header */}
        <div
          className={`px-5 py-5 flex items-center justify-between gap-3 ${
            isAdmin
              ? 'border-b border-slate-100 dark:border-slate-800'
              : 'border-b border-slate-800'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            {logoUrl ? (
              <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 dark:border-slate-700 overflow-hidden flex items-center justify-center shrink-0">
                <img
                  src={logoUrl}
                  alt={siteConfig.institutionShortName}
                  className="w-full h-full object-contain p-1"
                />
              </div>
            ) : (
              <div
                className={`w-10 h-10 rounded-lg text-white flex items-center justify-center shrink-0 ${
                  isAdmin ? 'bg-teal-700 dark:bg-teal-600' : 'bg-teal-600'
                }`}
              >
                <HeartPulse className="w-5 h-5" aria-hidden="true" />
              </div>
            )}
            <div className="min-w-0">
              <div
                className={`font-display font-bold text-[15px] tracking-tight truncate ${
                  isAdmin ? 'text-slate-900 dark:text-white' : 'text-white'
                }`}
              >
                {siteConfig.institutionShortName}
              </div>
              <div
                className={`text-[11px] truncate ${
                  isAdmin
                    ? 'text-slate-500 dark:text-slate-400'
                    : 'text-slate-400'
                }`}
              >
                {isAdmin
                  ? siteConfig.institutionFullName
                  : t.sidebar.studentPortalSubtitle}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={`lg:hidden p-1.5 rounded-md ${
              isAdmin
                ? 'text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
            aria-label={t.sidebar.closeMenuAria}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation */}
        {!isAdmin && metrics ? (
          <nav
            className="flex-1 px-3 py-4 space-y-1 overflow-y-auto"
            aria-label={t.sidebar.studentMenuAria}
          >
            {STUDENT_NAV_ICONS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              let metaText = '';
              if (item.id === 'datadiri') {
                metaText = `${metrics.dataPct}%`;
              } else if (item.id === 'dokumen') {
                metaText = `${metrics.uploadedDocs}/${metrics.totalDocs}`;
              } else if (item.id === 'keuangan') {
                metaText = `${metrics.paidRequiredBillsCount}/${metrics.requiredBillsCount}`;
              } else if (item.id === 'progres') {
                metaText = `${metrics.currentStep}/6`;
              } else if (item.id === 'pengumuman') {
                metaText = `${siteConfig.announcements.length}`;
              }

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectTab(item.id);
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 ${
                    isActive
                      ? 'bg-teal-600 text-white'
                      : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="whitespace-nowrap truncate">
                      {t.sidebar.studentNav[item.id]}
                    </span>
                  </span>
                  {metaText && (
                    <span
                      className={`font-mono text-xs tabular-nums shrink-0 ${
                        isActive ? 'text-teal-100' : 'text-slate-400'
                      }`}
                    >
                      {metaText}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        ) : (
          <nav
            className="flex-1 px-3.5 py-4 space-y-5 overflow-y-auto"
            aria-label={t.sidebar.adminMenuAria}
          >
            <div>
              <button
                type="button"
                onClick={() => {
                  onSelectAdminTab('home', 'all');
                  onClose();
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                  activeAdminTab === 'home'
                    ? 'bg-teal-700 dark:bg-teal-600 text-white'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.sidebar.adminHome}</span>
              </button>
            </div>

            {adminSections.map((section) => (
              <div key={section.heading} className="space-y-1">
                <div className="px-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {section.heading}
                </div>
                <div className="space-y-0.5">
                  {section.items.map((item) => {
                    const Icon = item.icon;
                    const isQueueItem = item.tab !== 'applicants';
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onSelectAdminTab(item.tab, item.focus ?? 'all');
                          onClose();
                        }}
                        className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors ${
                          item.activeMatch
                            ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-semibold'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              item.activeMatch
                                ? 'text-teal-700 dark:text-teal-400'
                                : 'text-slate-400 dark:text-slate-500'
                            }`}
                            aria-hidden="true"
                          />
                          <span className="truncate">{item.label}</span>
                        </span>

                        {typeof item.badge === 'number' && item.badge > 0 && (
                          <span
                            className={`font-mono text-xs tabular-nums shrink-0 ${
                              item.activeMatch
                                ? 'text-teal-700 dark:text-teal-300 font-semibold'
                                : isQueueItem
                                  ? 'text-teal-700 dark:text-teal-400 font-semibold'
                                  : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        )}

        {/* Footer */}
        {isAdmin ? (
          <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div
              className={`grid gap-2 ${onRequestReset ? 'grid-cols-2' : 'grid-cols-1'}`}
            >
              <button
                type="button"
                onClick={onLogout}
                className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t.sidebar.logoutShort}</span>
              </button>
              {onRequestReset && (
                <button
                  type="button"
                  onClick={onRequestReset}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-medium transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{t.common.reset}</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="p-4 border-t border-slate-800 space-y-2.5">
            <div className="text-xs text-slate-400 space-y-1 pb-1">
              <div>
                {t.sidebar.secretariatPrefix} {siteConfig.institutionShortName}
              </div>
              <div className="text-slate-200 font-medium tabular-nums">
                WhatsApp: {siteConfig.whatsappContact}
              </div>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap">{t.sidebar.logoutFull}</span>
            </button>
          </div>
        )}
      </aside>
    </>
  );
}
