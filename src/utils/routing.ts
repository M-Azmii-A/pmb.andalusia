import type { AdminTabId, Language, TabId } from '../types/pmb';
import { idDict } from '../i18n/id';
import { enDict } from '../i18n/en';
import { zhDict } from '../i18n/zh';

export type VerificationFocus = 'all' | 'docs' | 'payments';

export type ParsedRoute =
  | { kind: 'login' }
  | { kind: 'student'; tab: TabId }
  | { kind: 'admin'; tab: AdminTabId; verificationFocus: VerificationFocus };

const STUDENT_PATH_MAP: Record<TabId, string> = {
  dashboard: '/dashboard',
  datadiri: '/datadiri',
  dokumen: '/dokumen',
  keuangan: '/keuangan',
  progres: '/progres',
  cetakkartu: '/cetakkartu',
  pengumuman: '/pengumuman',
};

const ADMIN_PATH_MAP: Record<AdminTabId, string> = {
  home: '/admin',
  applicants: '/admin/pendaftar',
  verification: '/admin/verifikasi',
  announcements: '/admin/pengumuman',
  master: '/admin/master',
  admins: '/admin/kelola-admin',
  settings: '/admin/pengaturan',
};

export function routeToPath(route: ParsedRoute): string {
  if (route.kind === 'login') return '/login';
  if (route.kind === 'student') return STUDENT_PATH_MAP[route.tab] ?? '/dashboard';
  if (route.tab === 'verification') {
    if (route.verificationFocus === 'docs') return '/admin/verifikasi/dokumen';
    if (route.verificationFocus === 'payments') return '/admin/verifikasi/pembayaran';
    return '/admin/verifikasi';
  }
  return ADMIN_PATH_MAP[route.tab] ?? '/admin';
}

export function parsePathname(pathname: string): ParsedRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/login') return { kind: 'login' };

  for (const [tab, p] of Object.entries(STUDENT_PATH_MAP) as [TabId, string][]) {
    if (clean === p) return { kind: 'student', tab };
  }

  if (clean === '/admin/verifikasi/dokumen') {
    return { kind: 'admin', tab: 'verification', verificationFocus: 'docs' };
  }
  if (clean === '/admin/verifikasi/pembayaran') {
    return { kind: 'admin', tab: 'verification', verificationFocus: 'payments' };
  }

  for (const [tab, p] of Object.entries(ADMIN_PATH_MAP) as [
    AdminTabId,
    string,
  ][]) {
    if (clean === p) {
      return { kind: 'admin', tab, verificationFocus: 'all' };
    }
  }

  return { kind: 'login' };
}

export const STUDENT_TAB_TITLES: Record<TabId, string> = idDict.routing.studentTitles;

export const ADMIN_TAB_TITLES: Record<AdminTabId, string> = idDict.routing.adminTitles;

const ROUTING_DICTS = { id: idDict.routing, en: enDict.routing, zh: zhDict.routing };

export function getStudentTabTitle(tab: TabId, lang: Language = 'id'): string {
  return ROUTING_DICTS[lang].studentTitles[tab];
}

export function getAdminTabTitle(tab: AdminTabId, lang: Language = 'id'): string {
  return ROUTING_DICTS[lang].adminTitles[tab];
}
