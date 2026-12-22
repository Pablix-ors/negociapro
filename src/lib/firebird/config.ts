import fs from 'fs';
import os from 'os';
import path from 'path';

export interface HostFirebirdConfig {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  updatedAt?: string;
}

function resolveDataDir(): string {
  const local = path.join(process.cwd(), 'data');
  try {
    if (!fs.existsSync(local)) fs.mkdirSync(local, { recursive: true });
    return local;
  } catch {
    const tmp = path.join(os.tmpdir(), 'hostpro-data');
    try {
      if (!fs.existsSync(tmp)) fs.mkdirSync(tmp, { recursive: true });
    } catch {}
    return tmp;
  }
}

const DATA_DIR = resolveDataDir();
const CONFIG_FILE = path.join(DATA_DIR, 'host-config.json');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

export const DEFAULT_HOST_CONFIG: HostFirebirdConfig = {
  host: process.env.FIREBIRD_HOST || '127.0.0.1',
  port: Number(process.env.FIREBIRD_PORT || 3050),
  database: process.env.FIREBIRD_DATABASE || 'c:\\TSD\\Host\\HOST.FDB',
  user: process.env.FIREBIRD_USER || 'SYSDBA',
  password: process.env.FIREBIRD_PASSWORD || 'masterkey',
};

export function ensureDataDirs() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
  } catch {}
}

export function getHostConfig(): HostFirebirdConfig {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const raw = fs.readFileSync(CONFIG_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      return {
        host: parsed.host || DEFAULT_HOST_CONFIG.host,
        port: Number(parsed.port || DEFAULT_HOST_CONFIG.port),
        database: parsed.database || DEFAULT_HOST_CONFIG.database,
        user: parsed.user || DEFAULT_HOST_CONFIG.user,
        password: parsed.password || DEFAULT_HOST_CONFIG.password,
        updatedAt: parsed.updatedAt,
      };
    }
  } catch (err) {
    console.error('Erro ao ler host-config.json:', err);
  }
  return { ...DEFAULT_HOST_CONFIG };
}

export function saveHostConfig(config: HostFirebirdConfig): HostFirebirdConfig {
  ensureDataDirs();
  const toSave: HostFirebirdConfig = {
    host: config.host.trim() || '127.0.0.1',
    port: Number(config.port) || 3050,
    database: config.database.trim(),
    user: config.user.trim() || 'SYSDBA',
    password: config.password || 'masterkey',
    updatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(toSave, null, 2), 'utf-8');
  return toSave;
}
