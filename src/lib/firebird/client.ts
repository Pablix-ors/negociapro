import Firebird from 'node-firebird';
import { getHostConfig, HostFirebirdConfig } from './config';

function toOptions(cfg: HostFirebirdConfig): Firebird.Options {
  return {
    host: cfg.host,
    port: cfg.port,
    database: cfg.database,
    user: cfg.user,
    password: cfg.password,
    lowercase_keys: false,
    role: undefined,
    pageSize: 4096,
    encoding: 'NONE',
  } as Firebird.Options;
}

function normalizeRow(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (Buffer.isBuffer(v)) {
      out[k] = v.toString('latin1').trim();
    } else if (typeof v === 'string') {
      out[k] = v.trim();
    } else if (v instanceof Date) {
      out[k] = v.toISOString();
    } else {
      out[k] = v;
    }
  }
  return out;
}

export function queryFirebird<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
  customConfig?: HostFirebirdConfig
): Promise<T[]> {
  const cfg = customConfig || getHostConfig();
  return new Promise((resolve, reject) => {
    Firebird.attach(toOptions(cfg), (attachErr, db) => {
      if (attachErr) {
        return reject(attachErr);
      }
      db.query(sql, params, (queryErr, result) => {
        try {
          db.detach();
        } catch {
          // ignore detach error
        }
        if (queryErr) {
          return reject(queryErr);
        }
        const rows = Array.isArray(result)
          ? result.map((r) => normalizeRow(r as Record<string, unknown>))
          : [];
        resolve(rows as T[]);
      });
    });
  });
}

export function executeFirebird(
  sql: string,
  params: unknown[] = [],
  customConfig?: HostFirebirdConfig
): Promise<unknown> {
  const cfg = customConfig || getHostConfig();
  return new Promise((resolve, reject) => {
    Firebird.attach(toOptions(cfg), (attachErr, db) => {
      if (attachErr) {
        return reject(attachErr);
      }
      db.query(sql, params, (queryErr, result) => {
        try {
          db.detach();
        } catch {
          // ignore detach error
        }
        if (queryErr) {
          return reject(queryErr);
        }
        resolve(result);
      });
    });
  });
}

export interface HostConnectionSummary {
  connected: boolean;
  error?: string;
  config: Omit<HostFirebirdConfig, 'password'> & { hasPassword: boolean };
  emitente?: {
    id: number;
    fantasia: string;
    razSocial: string;
    cnpj: string;
    municipio: string;
    uf: string;
    telefone: string;
    email: string;
    ender: string;
    numero: string;
    bairro: string;
    cep: string;
  };
  counts?: {
    produtos: number;
    clientes: number;
    dav: number;
    nfce: number;
    nfe: number;
    os: number;
    encartes: number;
  };
}

export async function testFirebirdConnection(
  customConfig?: HostFirebirdConfig
): Promise<HostConnectionSummary> {
  const cfg = customConfig || getHostConfig();
  const safeCfg = {
    host: cfg.host,
    port: cfg.port,
    database: cfg.database,
    user: cfg.user,
    updatedAt: cfg.updatedAt,
    hasPassword: Boolean(cfg.password),
  };

  try {
    const emitentes = await queryFirebird<Record<string, unknown>>(
      'SELECT FIRST 1 ID, FANTASIA, RAZ_SOCIAL, CNPJ, MUNICIPIO, UF, TELEFONE, EMAIL, ENDER, ENDER_NUMERO, BAIRRO, CEP FROM EMITENTE ORDER BY ID',
      [],
      cfg
    );

    const [p, c, d, nc, nf, os, enc] = await Promise.all([
      queryFirebird<{ CNT: number }>('SELECT COUNT(*) AS CNT FROM PRODUTOS', [], cfg),
      queryFirebird<{ CNT: number }>('SELECT COUNT(*) AS CNT FROM CLIENTES', [], cfg),
      queryFirebird<{ CNT: number }>('SELECT COUNT(*) AS CNT FROM DAV', [], cfg),
      queryFirebird<{ CNT: number }>('SELECT COUNT(*) AS CNT FROM NFCE', [], cfg),
      queryFirebird<{ CNT: number }>('SELECT COUNT(*) AS CNT FROM NFE', [], cfg),
      queryFirebird<{ CNT: number }>('SELECT COUNT(*) AS CNT FROM ORDEM_SERVICO', [], cfg),
      queryFirebird<{ CNT: number }>('SELECT COUNT(*) AS CNT FROM ENCARTE', [], cfg),
    ]);

    const em = emitentes[0];

    return {
      connected: true,
      config: safeCfg,
      emitente: em
        ? {
            id: Number(em.ID || 1),
            fantasia: String(em.FANTASIA || ''),
            razSocial: String(em.RAZ_SOCIAL || ''),
            cnpj: String(em.CNPJ || ''),
            municipio: String(em.MUNICIPIO || ''),
            uf: String(em.UF || ''),
            telefone: String(em.TELEFONE || ''),
            email: String(em.EMAIL || ''),
            ender: String(em.ENDER || ''),
            numero: String(em.ENDER_NUMERO || ''),
            bairro: String(em.BAIRRO || ''),
            cep: String(em.CEP || ''),
          }
        : undefined,
      counts: {
        produtos: Number(p[0]?.CNT || 0),
        clientes: Number(c[0]?.CNT || 0),
        dav: Number(d[0]?.CNT || 0),
        nfce: Number(nc[0]?.CNT || 0),
        nfe: Number(nf[0]?.CNT || 0),
        os: Number(os[0]?.CNT || 0),
        encartes: Number(enc[0]?.CNT || 0),
      },
    };
  } catch (err: unknown) {
    return {
      connected: false,
      error: err instanceof Error ? err.message : String(err),
      config: safeCfg,
    };
  }
}
