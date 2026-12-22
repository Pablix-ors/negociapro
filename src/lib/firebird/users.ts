import fs from 'fs';
import path from 'path';
import { ensureDataDirs } from './config';

export type PermissionKey =
  | 'dashboard'
  | 'vendas'
  | 'clientes'
  | 'produtos'
  | 'encartes'
  | 'conferencia'
  | 'caixa'
  | 'entregas'
  | 'etiquetas'
  | 'financeiro'
  | 'xmls'
  | 'relatorios'
  | 'host-config'
  | 'preferencias'
  | 'usuarios';

export type UserProfilePreset =
  | 'ADMIN'
  | 'GERENTE'
  | 'FINANCEIRO'
  | 'ESTOQUE'
  | 'VENDEDOR'
  | 'PERSONALIZADO';

export interface HostUser {
  id: string;
  name: string;
  username: string;
  password: string;
  profile: UserProfilePreset;
  permissions: PermissionKey[];
  active: boolean;
  createdAt: string;
}

export const ALL_PERMISSIONS: Array<{ key: PermissionKey; label: string; group: 'Operacional' | 'Gestão' | 'Sistema' }> = [
  { key: 'dashboard', label: 'Dashboard', group: 'Gestão' },
  { key: 'vendas', label: 'Vendas & OS', group: 'Operacional' },
  { key: 'clientes', label: 'Clientes', group: 'Operacional' },
  { key: 'produtos', label: 'Produtos & Estoque', group: 'Operacional' },
  { key: 'encartes', label: 'Encartes & Promoções', group: 'Operacional' },
  { key: 'conferencia', label: 'Conferência / Coletor', group: 'Operacional' },
  { key: 'caixa', label: 'Caixa & Turnos', group: 'Gestão' },
  { key: 'entregas', label: 'Entregas / Expedição', group: 'Operacional' },
  { key: 'etiquetas', label: 'Impressão de Etiquetas', group: 'Operacional' },
  { key: 'financeiro', label: 'Financeiro (Receber/Pagar)', group: 'Gestão' },
  { key: 'xmls', label: 'XMLs Contabilidade', group: 'Gestão' },
  { key: 'relatorios', label: 'Relatórios Gerenciais', group: 'Gestão' },
  { key: 'host-config', label: 'Banco HOST.FDB', group: 'Sistema' },
  { key: 'preferencias', label: 'Contabilidade & E-mail', group: 'Sistema' },
  { key: 'usuarios', label: 'Usuários & Permissões', group: 'Sistema' },
];

export const PROFILE_PRESETS: Record<Exclude<UserProfilePreset, 'PERSONALIZADO'>, PermissionKey[]> = {
  ADMIN: ALL_PERMISSIONS.map((p) => p.key),
  GERENTE: [
    'dashboard',
    'vendas',
    'clientes',
    'produtos',
    'encartes',
    'conferencia',
    'caixa',
    'entregas',
    'etiquetas',
    'financeiro',
    'xmls',
    'relatorios',
  ],
  FINANCEIRO: ['dashboard', 'vendas', 'clientes', 'caixa', 'financeiro', 'xmls', 'relatorios'],
  ESTOQUE: ['dashboard', 'produtos', 'encartes', 'conferencia', 'entregas', 'etiquetas'],
  VENDEDOR: ['dashboard', 'vendas', 'clientes', 'produtos', 'encartes', 'etiquetas'],
};

const USERS_FILE = path.join(process.cwd(), 'data', 'host-users.json');

const DEFAULT_USERS: HostUser[] = [
  {
    id: 'admin-1',
    name: 'Administrador Host',
    username: 'admin',
    password: '123',
    profile: 'ADMIN',
    permissions: PROFILE_PRESETS.ADMIN,
    active: true,
    createdAt: new Date().toISOString(),
  },
];

export function getHostUsers(): HostUser[] {
  ensureDataDirs();
  try {
    if (fs.existsSync(USERS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(USERS_FILE, 'utf-8'));
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
    fs.writeFileSync(USERS_FILE, JSON.stringify(DEFAULT_USERS, null, 2), 'utf-8');
  } catch (err) {
    console.error('Erro ao ler host-users.json:', err);
  }
  return DEFAULT_USERS;
}

export function saveHostUsers(users: HostUser[]): HostUser[] {
  ensureDataDirs();
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), 'utf-8');
  return users;
}
