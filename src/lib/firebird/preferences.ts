import fs from 'fs';
import path from 'path';
import { ensureDataDirs, getHostConfig } from './config';

export interface HostPreferences {
  accountingName: string;
  accountingEmail: string;
  xmlBaseDir: string;
  resendApiKey: string;
  senderEmail: string;
  defaultDashboardDays: number;
  lowStockAlert: boolean;
}

const PREFS_FILE = path.join(process.cwd(), 'data', 'host-preferences.json');

export function getDefaultXmlDir(): string {
  const cfg = getHostConfig();
  if (cfg.database && cfg.database.includes('\\')) {
    return path.dirname(cfg.database);
  }
  return 'c:\\TSD\\Host';
}

export function getHostPreferences(): HostPreferences {
  const fallback: HostPreferences = {
    accountingName: 'Contabilidade',
    accountingEmail: '',
    xmlBaseDir: getDefaultXmlDir(),
    resendApiKey: process.env.RESEND_API_KEY || '',
    senderEmail: process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev',
    defaultDashboardDays: 30,
    lowStockAlert: true,
  };

  try {
    if (fs.existsSync(PREFS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(PREFS_FILE, 'utf-8'));
      return { ...fallback, ...parsed };
    }
  } catch (err) {
    console.error('Erro ao ler host-preferences.json:', err);
  }
  return fallback;
}

export function saveHostPreferences(prefs: Partial<HostPreferences>): HostPreferences {
  ensureDataDirs();
  const current = getHostPreferences();
  const next: HostPreferences = {
    ...current,
    ...prefs,
    defaultDashboardDays: Number(prefs.defaultDashboardDays ?? current.defaultDashboardDays) || 30,
    lowStockAlert: prefs.lowStockAlert !== undefined ? Boolean(prefs.lowStockAlert) : current.lowStockAlert,
  };
  fs.writeFileSync(PREFS_FILE, JSON.stringify(next, null, 2), 'utf-8');
  return next;
}
