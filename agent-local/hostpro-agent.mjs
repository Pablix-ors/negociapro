/**
 * HostPro Agente Local (Ponte Firebird <-> Navegador / Cloudflare)
 * Roda na máquina Windows onde está o HOST.FDB (padrão porta 3055)
 * Permite que https://negociapro.app-br.workers.dev acesse o Firebird local com segurança.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import Firebird from 'node-firebird';
import JSZip from 'jszip';

const PORT = Number(process.env.HOSTPRO_AGENT_PORT || 3055);
const DATA_DIR = path.join(process.cwd(), 'data');
const CONFIG_FILE = path.join(DATA_DIR, 'host-config.json');
const PREFS_FILE = path.join(DATA_DIR, 'host-preferences.json');
const USERS_FILE = path.join(DATA_DIR, 'host-users.json');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function getConfig() {
  const def = {
    host: '127.0.0.1',
    port: 3050,
    database: 'c:\\TSD\\Host\\HOST.FDB',
    user: 'SYSDBA',
    password: 'masterkey',
  };
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      return { ...def, ...JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8')) };
    }
  } catch {}
  return def;
}

function saveConfig(cfg) {
  ensureDirs();
  const next = { ...getConfig(), ...cfg, updatedAt: new Date().toISOString() };
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(next, null, 2), 'utf-8');
  return next;
}

function getPrefs() {
  const cfg = getConfig();
  const def = {
    accountingName: 'Contabilidade',
    accountingEmail: '',
    xmlBaseDir: cfg.database && cfg.database.includes('\\') ? path.dirname(cfg.database) : 'c:\\TSD\\Host',
    resendApiKey: '',
    senderEmail: 'onboarding@resend.dev',
    defaultDashboardDays: 30,
    lowStockAlert: true,
  };
  try {
    if (fs.existsSync(PREFS_FILE)) {
      return { ...def, ...JSON.parse(fs.readFileSync(PREFS_FILE, 'utf-8')) };
    }
  } catch {}
  return def;
}

function savePrefs(p) {
  ensureDirs();
  const next = { ...getPrefs(), ...p };
  fs.writeFileSync(PREFS_FILE, JSON.stringify(next, null, 2), 'utf-8');
  return next;
}

function getUsers() {
  ensureDirs();
  const def = [
    {
      id: 'admin-1',
      name: 'Administrador Host',
      username: 'admin',
      password: '123',
      profile: 'ADMIN',
      permissions: [
        'dashboard','vendas','clientes','produtos','encartes','conferencia',
        'caixa','entregas','etiquetas','financeiro','xmls','relatorios',
        'host-config','preferencias','usuarios',
      ],
      active: true,
      createdAt: new Date().toISOString(),
    },
  ];
  try {
    if (fs.existsSync(USERS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(USERS_FILE, 'utf-8'));
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}
  fs.writeFileSync(USERS_FILE, JSON.stringify(def, null, 2), 'utf-8');
  return def;
}

function saveUsers(users) {
  ensureDirs();
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), 'utf-8');
  return users;
}

function normalizeRow(row) {
  const out = {};
  for (const [k, v] of Object.entries(row)) {
    if (Buffer.isBuffer(v)) out[k] = v.toString('latin1').trim();
    else if (typeof v === 'string') out[k] = v.trim();
    else if (v instanceof Date) out[k] = v.toISOString();
    else out[k] = v;
  }
  return out;
}

function queryFb(sql, params = [], customCfg) {
  const cfg = customCfg || getConfig();
  return new Promise((resolve, reject) => {
    Firebird.attach(
      {
        host: cfg.host,
        port: Number(cfg.port) || 3050,
        database: cfg.database,
        user: cfg.user,
        password: cfg.password,
        lowercase_keys: false,
        pageSize: 4096,
        encoding: 'NONE',
      },
      (err, db) => {
        if (err) return reject(err);
        db.query(sql, params, (qErr, res) => {
          try { db.detach(); } catch {}
          if (qErr) return reject(qErr);
          resolve(Array.isArray(res) ? res.map(normalizeRow) : []);
        });
      }
    );
  });
}

function toFbDate(iso) {
  const [y, m, d] = String(iso).split('-');
  if (!y || !m || !d) return '01.01.2025';
  return `${d}.${m}.${y}`;
}

async function testConnection(customCfg) {
  const cfg = customCfg || getConfig();
  const safeCfg = {
    host: cfg.host,
    port: Number(cfg.port) || 3050,
    database: cfg.database,
    user: cfg.user,
    updatedAt: cfg.updatedAt,
    hasPassword: Boolean(cfg.password),
  };
  try {
    const em = await queryFb(
      'SELECT FIRST 1 ID, FANTASIA, RAZ_SOCIAL, CNPJ, MUNICIPIO, UF, TELEFONE, EMAIL, ENDER, ENDER_NUMERO, BAIRRO, CEP FROM EMITENTE ORDER BY ID',
      [],
      cfg
    );
    const [p, c, d, nc, nf, os, enc] = await Promise.all([
      queryFb('SELECT COUNT(*) AS CNT FROM PRODUTOS', [], cfg),
      queryFb('SELECT COUNT(*) AS CNT FROM CLIENTES', [], cfg),
      queryFb('SELECT COUNT(*) AS CNT FROM DAV', [], cfg),
      queryFb('SELECT COUNT(*) AS CNT FROM NFCE', [], cfg),
      queryFb('SELECT COUNT(*) AS CNT FROM NFE', [], cfg),
      queryFb('SELECT COUNT(*) AS CNT FROM ORDEM_SERVICO', [], cfg),
      queryFb('SELECT COUNT(*) AS CNT FROM ENCARTE', [], cfg),
    ]);
    const e = em[0];
    return {
      connected: true,
      config: safeCfg,
      emitente: e
        ? {
            id: Number(e.ID || 1),
            fantasia: String(e.FANTASIA || ''),
            razSocial: String(e.RAZ_SOCIAL || ''),
            cnpj: String(e.CNPJ || ''),
            municipio: String(e.MUNICIPIO || ''),
            uf: String(e.UF || ''),
            telefone: String(e.TELEFONE || ''),
            email: String(e.EMAIL || ''),
            ender: String(e.ENDER || ''),
            numero: String(e.ENDER_NUMERO || ''),
            bairro: String(e.BAIRRO || ''),
            cep: String(e.CEP || ''),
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
  } catch (err) {
    return {
      connected: false,
      error: err instanceof Error ? err.message : String(err),
      config: safeCfg,
    };
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function setCors(req, res) {
  const origin = req.headers.origin || '*';
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
  const reqHeaders = req.headers['access-control-request-headers'];
  res.setHeader('Access-Control-Allow-Headers', reqHeaders || 'Content-Type, Authorization, Cache-Control, Pragma');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  res.setHeader('Vary', 'Origin, Access-Control-Request-Headers');
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url} (origin: ${req.headers.origin || '-'})`);
  setCors(req, res);
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  const p = url.pathname;
  const sp = url.searchParams;

  try {
    if (p === '/health' || p === '/api/host/health') {
      return sendJson(res, 200, { ok: true, agent: 'hostpro-local', port: PORT });
    }

    // /api/host/upload
    if (p === '/api/host/upload' && req.method === 'POST') {
      ensureDirs();
      const ct = req.headers['content-type'] || '';
      const rawBuf = await readBody(req);
      let fileName = 'HOST.FDB';
      let fileData = rawBuf;

      const bMatch = ct.match(/boundary=([^\s;]+)/i);
      if (bMatch) {
        const boundary = '--' + bMatch[1].replace(/^"|"$/g, '');
        const bBuf = Buffer.from(boundary);
        const startPart = rawBuf.indexOf(bBuf);
        if (startPart !== -1) {
          const headerEnd = rawBuf.indexOf(Buffer.from('\r\n\r\n'), startPart);
          if (headerEnd !== -1) {
            const headersStr = rawBuf.subarray(startPart, headerEnd).toString('utf-8');
            const fnMatch = headersStr.match(/filename="([^"]+)"/i);
            if (fnMatch) fileName = path.basename(fnMatch[1]).replace(/[^a-zA-Z0-9._-]/g, '_');
            const dataStart = headerEnd + 4;
            const nextBoundary = rawBuf.indexOf(Buffer.from('\r\n' + boundary), dataStart);
            fileData = nextBoundary !== -1 ? rawBuf.subarray(dataStart, nextBoundary) : rawBuf.subarray(dataStart);
          }
        }
      }

      const targetPath = path.join(UPLOADS_DIR, fileName || 'HOST.FDB');
      fs.writeFileSync(targetPath, fileData);

      const cur = getConfig();
      const next = { ...cur, database: targetPath };
      const test = await testConnection(next);
      if (!test.connected) {
        return sendJson(res, 400, {
          error: `Arquivo salvo em ${targetPath}, mas o Firebird não conseguiu abrir: ${test.error}`,
          summary: test,
        });
      }
      saveConfig(next);
      return sendJson(res, 200, test);
    }

    // /api/host/config
    if (p === '/api/host/config') {
      if (req.method === 'GET') {
        return sendJson(res, 200, await testConnection());
      }
      const body = JSON.parse((await readBody(req)).toString('utf-8') || '{}');
      const cur = getConfig();
      const next = {
        host: body.host ?? cur.host,
        port: Number(body.port ?? cur.port),
        database: body.database ?? cur.database,
        user: body.user ?? cur.user,
        password: body.password ? body.password : cur.password,
      };
      const test = await testConnection(next);
      if (!test.connected) return sendJson(res, 400, { error: test.error, summary: test });
      if (req.method === 'POST') saveConfig(next);
      return sendJson(res, 200, test);
    }

    // /api/host/dashboard
    if (p === '/api/host/dashboard') {
      const days = Math.min(Math.max(Number(sp.get('days') || 30), 7), 365);
      const endDate = new Date();
      const startDate = new Date();
      startDate.setDate(endDate.getDate() - days);
      const fmt = (d) =>
        `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
      const dtStart = fmt(startDate);
      const dtEnd = fmt(endDate);

      const [davS, nfceS, nfeS, osS, stS, recS, pagS, dailySales, topProducts, topSellers, recentSales] =
        await Promise.all([
          queryFb(`SELECT COUNT(*) AS CNT, COALESCE(SUM(VALOR_FINAL),0) AS TOTAL, COALESCE(SUM(TOTAL_CUSTOS),0) AS CUSTO FROM DAV WHERE CUPOM_CANCELADO='N' AND STATUS_VENDA='F' AND DATA_VENDA BETWEEN '${dtStart}' AND '${dtEnd}'`),
          queryFb(`SELECT COUNT(*) AS CNT, COALESCE(SUM(VALOR_FINAL),0) AS TOTAL FROM NFCE WHERE (NFCE_STATUS='AUTORIZADO' OR NFCE_STATUS='CONTINGENCIA') AND COALESCE(IMPORTACAO_ORIGEM,'') NOT IN ('DAV','OS') AND DATA_VENDA BETWEEN '${dtStart}' AND '${dtEnd}'`),
          queryFb(`SELECT COUNT(*) AS CNT, COALESCE(SUM(VALOR_FINAL),0) AS TOTAL FROM NFE WHERE NFE_STATUS='AUTORIZADO' AND GERA_FINANCEIRO='S' AND DATA_VENDA BETWEEN '${dtStart}' AND '${dtEnd}'`),
          queryFb(`SELECT COUNT(*) AS CNT, COALESCE(SUM(VALOR_FINAL),0) AS TOTAL FROM ORDEM_SERVICO WHERE CANCELADO='N' AND SITUACAO='FINALIZADO' AND DATA_VENDA BETWEEN '${dtStart}' AND '${dtEnd}'`),
          queryFb(`SELECT COUNT(*) AS TOTAL_ATIVOS, SUM(CASE WHEN COALESCE(ESTOQUE,0)<=COALESCE(MINIMO,0) AND COALESCE(MINIMO,0)>0 THEN 1 ELSE 0 END) AS ESTOQUE_BAIXO, COALESCE(SUM(CASE WHEN COALESCE(ESTOQUE,0)>0 THEN ESTOQUE*COALESCE(VALOR_VENDA,0) ELSE 0 END),0) AS VALOR_ESTOQUE FROM PRODUTOS WHERE COALESCE(STATUS,'ATIVO')='ATIVO'`),
          queryFb(`SELECT COALESCE(SUM(VLR_CONTA-COALESCE(VLR_QUITACAO,0)),0) AS ABERTO, COALESCE(SUM(CASE WHEN DT_VENC<CURRENT_DATE THEN VLR_CONTA-COALESCE(VLR_QUITACAO,0) ELSE 0 END),0) AS VENCIDO FROM CONTAS_RECEBER WHERE SITUACAO='ABERTO'`),
          queryFb(`SELECT COALESCE(SUM(VLR_CONTA-COALESCE(VLR_QUITACAO,0)),0) AS ABERTO, COALESCE(SUM(CASE WHEN DT_VENC<CURRENT_DATE THEN VLR_CONTA-COALESCE(VLR_QUITACAO,0) ELSE 0 END),0) AS VENCIDO FROM CONTAS_PAGAR WHERE SITUACAO='ABERTO'`),
          queryFb(`SELECT DATA_VENDA, SUM(VALOR_FINAL) AS TOTAL, COUNT(*) AS QTD FROM DAV WHERE CUPOM_CANCELADO='N' AND STATUS_VENDA='F' AND DATA_VENDA BETWEEN '${dtStart}' AND '${dtEnd}' GROUP BY DATA_VENDA ORDER BY DATA_VENDA`),
          queryFb(`SELECT FIRST 8 DI.ID_PRODUTO, P.PRODUTO, SUM(DI.QUANTIDADE) AS QTD, SUM(DI.TOTAL_ITEM) AS TOTAL FROM DAV_ITENS DI INNER JOIN DAV D ON D.ID=DI.ID_DAV LEFT JOIN PRODUTOS P ON P.ID_PRODUTO=DI.ID_PRODUTO WHERE D.CUPOM_CANCELADO='N' AND D.STATUS_VENDA='F' AND COALESCE(DI.CANCELADO,'N')='N' AND D.DATA_VENDA BETWEEN '${dtStart}' AND '${dtEnd}' GROUP BY DI.ID_PRODUTO, P.PRODUTO ORDER BY TOTAL DESC`),
          queryFb(`SELECT FIRST 8 COALESCE(V.DESCRICAO,'SEM VENDEDOR') AS VENDEDOR, COUNT(*) AS QTD, SUM(D.VALOR_FINAL) AS TOTAL FROM DAV D LEFT JOIN VENDEDOR V ON V.ID=D.ID_VENDEDOR WHERE D.CUPOM_CANCELADO='N' AND D.STATUS_VENDA='F' AND D.DATA_VENDA BETWEEN '${dtStart}' AND '${dtEnd}' GROUP BY V.DESCRICAO ORDER BY TOTAL DESC`),
          queryFb(`SELECT FIRST 10 D.ID, D.DATA_VENDA, D.HORA_VENDA, COALESCE(C.CLIENTE, D.NOME_CLIENTE, 'CONSUMIDOR') AS NOME_CLIENTE, D.VALOR_FINAL, COALESCE(V.DESCRICAO,'') AS VENDEDOR FROM DAV D LEFT JOIN CLIENTES C ON C.ID_CLIENTE=D.ID_CLIENTE LEFT JOIN VENDEDOR V ON V.ID=D.ID_VENDEDOR WHERE D.CUPOM_CANCELADO='N' AND D.STATUS_VENDA='F' ORDER BY D.DATA_VENDA DESC, D.ID DESC`),
        ]);

      const totalRevenue = Number(davS[0]?.TOTAL||0)+Number(nfceS[0]?.TOTAL||0)+Number(nfeS[0]?.TOTAL||0)+Number(osS[0]?.TOTAL||0);
      const totalCount = Number(davS[0]?.CNT||0)+Number(nfceS[0]?.CNT||0)+Number(nfeS[0]?.CNT||0)+Number(osS[0]?.CNT||0);
      return sendJson(res, 200, {
        periodDays: days,
        kpis: {
          totalRevenue,
          totalCount,
          ticketMedio: totalCount > 0 ? totalRevenue / totalCount : 0,
          davTotal: Number(davS[0]?.TOTAL || 0),
          davCount: Number(davS[0]?.CNT || 0),
          davCost: Number(davS[0]?.CUSTO || 0),
          nfceTotal: Number(nfceS[0]?.TOTAL || 0),
          nfeTotal: Number(nfeS[0]?.TOTAL || 0),
          osTotal: Number(osS[0]?.TOTAL || 0),
          produtosAtivos: Number(stS[0]?.TOTAL_ATIVOS || 0),
          estoqueBaixo: Number(stS[0]?.ESTOQUE_BAIXO || 0),
          valorEstoque: Number(stS[0]?.VALOR_ESTOQUE || 0),
          receberAberto: Number(recS[0]?.ABERTO || 0),
          receberVencido: Number(recS[0]?.VENCIDO || 0),
          pagarAberto: Number(pagS[0]?.ABERTO || 0),
          pagarVencido: Number(pagS[0]?.VENCIDO || 0),
        },
        dailySales,
        topProducts,
        topSellers,
        recentSales,
      });
    }

    // /api/host/products
    if (p === '/api/host/products') {
      const search = (sp.get('search') || '').trim().toUpperCase();
      const filter = sp.get('filter') || 'all';
      const limit = Math.min(Number(sp.get('limit') || 150), 500);
      const conds = [];
      const params = [];
      if (filter === 'low_stock') conds.push('COALESCE(P.ESTOQUE,0)<=COALESCE(P.MINIMO,0) AND COALESCE(P.MINIMO,0)>0');
      else if (filter === 'inactive') conds.push("COALESCE(P.STATUS,'ATIVO')<>'ATIVO'");
      else if (filter === 'active') conds.push("COALESCE(P.STATUS,'ATIVO')='ATIVO'");
      if (search) {
        conds.push("(UPPER(P.PRODUTO) LIKE ? OR UPPER(COALESCE(P.BARRAS,'')) LIKE ? OR UPPER(COALESCE(P.REFERENCIA,'')) LIKE ? OR CAST(P.ID_PRODUTO AS VARCHAR(20))=?)");
        params.push(`%${search}%`, `%${search}%`, `%${search}%`, search);
      }
      const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
      const [items, totals] = await Promise.all([
        queryFb(`SELECT FIRST ${limit} P.ID_PRODUTO, P.PRODUTO, P.BARRAS, P.GTIN, P.REFERENCIA, P.ESTOQUE, P.MINIMO, P.VALOR_VENDA, P.VALOR_COMPRA, P.CUSTO, P.MARGEM, P.VALOR_ATACADO, P.NCM, P.CEST, P.UNIDADE_COMECIAL, P.STATUS, P.DT_CADASTRO, P.COMISSAO_VISTA, P.COMISSAO_PRAZO FROM PRODUTOS P ${where} ORDER BY P.PRODUTO ASC`, params),
        queryFb(`SELECT COUNT(*) AS TOTAL, SUM(CASE WHEN COALESCE(STATUS,'ATIVO')='ATIVO' THEN 1 ELSE 0 END) AS ATIVOS, SUM(CASE WHEN COALESCE(ESTOQUE,0)<=COALESCE(MINIMO,0) AND COALESCE(MINIMO,0)>0 THEN 1 ELSE 0 END) AS BAIXO FROM PRODUTOS`),
      ]);
      return sendJson(res, 200, {
        items,
        summary: { total: Number(totals[0]?.TOTAL||0), ativos: Number(totals[0]?.ATIVOS||0), estoqueBaixo: Number(totals[0]?.BAIXO||0) },
      });
    }

    // /api/host/customers
    if (p === '/api/host/customers') {
      const search = (sp.get('search') || '').trim().toUpperCase();
      const filter = sp.get('filter') || 'all';
      const limit = Math.min(Number(sp.get('limit') || 120), 500);
      const conds = [];
      const params = [];
      if (filter === 'blocked') conds.push("COALESCE(C.BLOQUEADO,'NAO')='SIM'");
      else if (filter === 'debtors') conds.push("EXISTS (SELECT 1 FROM CONTAS_RECEBER CR WHERE CR.ID_CLIENTE=C.ID_CLIENTE AND CR.SITUACAO='ABERTO' AND (CR.VLR_CONTA-COALESCE(CR.VLR_QUITACAO,0))>0)");
      if (search) {
        conds.push("(UPPER(C.CLIENTE) LIKE ? OR UPPER(COALESCE(C.CPF_CNPJ,'')) LIKE ? OR UPPER(COALESCE(C.MUNICIPIO,'')) LIKE ? OR UPPER(COALESCE(C.CELULAR,'')) LIKE ?)");
        params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
      }
      const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
      const [items, totals] = await Promise.all([
        queryFb(
          `SELECT FIRST ${limit} C.ID_CLIENTE, C.CLIENTE, C.CPF_CNPJ, C.FONE, C.CELULAR, C.EMAIL, C.MUNICIPIO, C.UF, C.STATUS, C.BLOQUEADO, C.LMTE_CREDITO, C.DT_CADASTRO, COALESCE(CR_AGG.SALDO_DEVEDOR,0) AS SALDO_DEVEDOR, DAV_AGG.ULTIMA_COMPRA
           FROM CLIENTES C
           LEFT JOIN (SELECT ID_CLIENTE, SUM(VLR_CONTA-COALESCE(VLR_QUITACAO,0)) AS SALDO_DEVEDOR FROM CONTAS_RECEBER WHERE SITUACAO='ABERTO' GROUP BY ID_CLIENTE) CR_AGG ON CR_AGG.ID_CLIENTE=C.ID_CLIENTE
           LEFT JOIN (SELECT ID_CLIENTE, MAX(DATA_VENDA) AS ULTIMA_COMPRA FROM DAV WHERE CUPOM_CANCELADO='N' AND STATUS_VENDA='F' AND ID_CLIENTE IS NOT NULL GROUP BY ID_CLIENTE) DAV_AGG ON DAV_AGG.ID_CLIENTE=C.ID_CLIENTE
           ${where} ORDER BY C.CLIENTE ASC`,
          params
        ),
        queryFb(`SELECT COUNT(*) AS TOTAL, SUM(CASE WHEN COALESCE(STATUS,'ATIVO')='ATIVO' THEN 1 ELSE 0 END) AS ATIVOS, SUM(CASE WHEN COALESCE(BLOQUEADO,'NAO')='SIM' THEN 1 ELSE 0 END) AS BLOQUEADOS FROM CLIENTES`),
      ]);
      return sendJson(res, 200, {
        items,
        summary: { total: Number(totals[0]?.TOTAL||0), ativos: Number(totals[0]?.ATIVOS||0), bloqueados: Number(totals[0]?.BLOQUEADOS||0) },
      });
    }

    // /api/host/sales
    if (p === '/api/host/sales') {
      const type = sp.get('type') || 'DAV';
      const search = (sp.get('search') || '').trim().toUpperCase();
      const detailId = sp.get('detailId');
      const limit = Math.min(Number(sp.get('limit') || 100), 300);

      if (detailId) {
        const idNum = Number(detailId);
        if (type === 'DAV') return sendJson(res, 200, { items: await queryFb('SELECT DI.ID, DI.ITEM, DI.ID_PRODUTO, P.PRODUTO, P.BARRAS, DI.QUANTIDADE, DI.VALOR_UNITARIO, DI.DESCONTO, DI.TOTAL_ITEM FROM DAV_ITENS DI LEFT JOIN PRODUTOS P ON P.ID_PRODUTO=DI.ID_PRODUTO WHERE DI.ID_DAV=? ORDER BY DI.ITEM', [idNum]) });
        if (type === 'OS') return sendJson(res, 200, { items: await queryFb('SELECT OI.ID, OI.ID_PRODUTO, P.PRODUTO, OI.QUANTIDADE, OI.VALOR_UNITARIO, OI.TOTAL_ITEM FROM ORDEM_SERVICO_ITENS OI LEFT JOIN PRODUTOS P ON P.ID_PRODUTO=OI.ID_PRODUTO WHERE OI.ID_ORDEM_SERVICO=?', [idNum]) });
        if (type === 'ORCAMENTO') return sendJson(res, 200, { items: await queryFb('SELECT OI.ID, OI.ITEM, OI.ID_PRODUTO, P.PRODUTO, OI.QUANTIDADE, OI.VALOR_UNITARIO, OI.TOTAL_ITEM FROM ORCAMENTO_ITENS OI LEFT JOIN PRODUTOS P ON P.ID_PRODUTO=OI.ID_PRODUTO WHERE OI.ID_ORCAMENTO=? ORDER BY OI.ITEM', [idNum]) });
        return sendJson(res, 200, { items: [] });
      }
      if (type === 'NFCE') return sendJson(res, 200, { type, items: await queryFb(`SELECT FIRST ${limit} N.ID, N.NFCE_NUMERO AS NUMERO, N.DATA_VENDA, N.HORA_VENDA, COALESCE(C.CLIENTE, N.NOME_CLIENTE, 'CONSUMIDOR') AS CLIENTE, N.VALOR_FINAL, N.NFCE_STATUS AS STATUS FROM NFCE N LEFT JOIN CLIENTES C ON C.ID_CLIENTE=N.ID_CLIENTE ${search ? "WHERE UPPER(COALESCE(C.CLIENTE, N.NOME_CLIENTE, '')) LIKE ? OR CAST(N.NFCE_NUMERO AS VARCHAR(20))=?" : ''} ORDER BY N.DATA_VENDA DESC, N.ID DESC`, search ? [`%${search}%`, search] : []) });
      if (type === 'NFE') return sendJson(res, 200, { type, items: await queryFb(`SELECT FIRST ${limit} N.ID, N.NFE_NUMERO AS NUMERO, N.DATA_VENDA, COALESCE(C.CLIENTE, 'DESTINATARIO') AS CLIENTE, N.VALOR_FINAL, N.NFE_STATUS AS STATUS FROM NFE N LEFT JOIN CLIENTES C ON C.ID_CLIENTE=N.ID_CLIENTE ${search ? "WHERE UPPER(COALESCE(C.CLIENTE, '')) LIKE ? OR CAST(N.NFE_NUMERO AS VARCHAR(20))=?" : ''} ORDER BY N.DATA_VENDA DESC, N.ID DESC`, search ? [`%${search}%`, search] : []) });
      if (type === 'OS') return sendJson(res, 200, { type, items: await queryFb(`SELECT FIRST ${limit} O.ID, O.ID AS NUMERO, O.DATA_VENDA, COALESCE(C.CLIENTE, 'CLIENTE') AS CLIENTE, O.VALOR_FINAL, O.SITUACAO AS STATUS FROM ORDEM_SERVICO O LEFT JOIN CLIENTES C ON C.ID_CLIENTE=O.ID_CLIENTE ${search ? "WHERE UPPER(COALESCE(C.CLIENTE, '')) LIKE ? OR CAST(O.ID AS VARCHAR(20))=?" : ''} ORDER BY O.ID DESC`, search ? [`%${search}%`, search] : []) });
      if (type === 'ORCAMENTO') return sendJson(res, 200, { type, items: await queryFb(`SELECT FIRST ${limit} O.ID, O.ID AS NUMERO, O.DATA_ORCAMENTO AS DATA_VENDA, COALESCE(C.CLIENTE, 'CLIENTE') AS CLIENTE, O.TOTAL AS VALOR_FINAL, O.SITUACAO AS STATUS, COALESCE(V.DESCRICAO,'') AS VENDEDOR FROM ORCAMENTO O LEFT JOIN CLIENTES C ON C.ID_CLIENTE=O.ID_CLIENTE LEFT JOIN VENDEDOR V ON V.ID=O.ID_VENDEDOR ${search ? "WHERE UPPER(COALESCE(C.CLIENTE, '')) LIKE ? OR CAST(O.ID AS VARCHAR(20))=?" : ''} ORDER BY O.ID DESC`, search ? [`%${search}%`, search] : []) });
      return sendJson(res, 200, { type: 'DAV', items: await queryFb(`SELECT FIRST ${limit} D.ID, D.ID AS NUMERO, D.DATA_VENDA, D.HORA_VENDA, COALESCE(C.CLIENTE, D.NOME_CLIENTE, 'CONSUMIDOR') AS CLIENTE, D.VALOR_FINAL, D.DESCONTO, D.STATUS_VENDA, D.CUPOM_CANCELADO, COALESCE(V.DESCRICAO,'') AS VENDEDOR FROM DAV D LEFT JOIN CLIENTES C ON C.ID_CLIENTE=D.ID_CLIENTE LEFT JOIN VENDEDOR V ON V.ID=D.ID_VENDEDOR ${search ? "WHERE UPPER(COALESCE(C.CLIENTE, D.NOME_CLIENTE, '')) LIKE ? OR CAST(D.ID AS VARCHAR(20))=?" : ''} ORDER BY D.DATA_VENDA DESC, D.ID DESC`, search ? [`%${search}%`, search] : []) });
    }

    // /api/host/financeiro
    if (p === '/api/host/financeiro') {
      const kind = sp.get('kind') || 'receber';
      const status = sp.get('status') || 'ABERTO';
      const conds = [];
      if (kind === 'pagar') {
        if (status === 'ABERTO') conds.push("CP.SITUACAO='ABERTO'");
        else if (status === 'VENCIDO') conds.push("CP.SITUACAO='ABERTO' AND CP.DT_VENC<CURRENT_DATE");
        else if (status === 'QUITADO') conds.push("CP.SITUACAO<>'ABERTO'");
        const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
        return sendJson(res, 200, { kind, items: await queryFb(`SELECT FIRST 150 CP.ID, CP.DT_CONTA, CP.DT_VENC, CP.DT_QUITACAO, CP.VLR_CONTA, CP.VLR_QUITACAO, CP.SITUACAO, CP.HISTORICO, CP.NUMERO_DOCUMENTO, COALESCE(F.RAZ_SOCIAL, F.FANTASIA, 'FORNECEDOR') AS PARCEIRO FROM CONTAS_PAGAR CP LEFT JOIN FORNECEDOR F ON F.ID_FORNECEDOR=CP.ID_FORNECEDOR ${where} ORDER BY CP.DT_VENC ASC, CP.ID DESC`) });
      }
      if (status === 'ABERTO') conds.push("CR.SITUACAO='ABERTO'");
      else if (status === 'VENCIDO') conds.push("CR.SITUACAO='ABERTO' AND CR.DT_VENC<CURRENT_DATE");
      else if (status === 'QUITADO') conds.push("CR.SITUACAO<>'ABERTO'");
      const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
      return sendJson(res, 200, { kind, items: await queryFb(`SELECT FIRST 150 CR.ID, CR.DT_CONTA, CR.DT_VENC, CR.DT_QUITACAO, CR.VLR_CONTA, CR.VLR_QUITACAO, CR.SITUACAO, CR.HISTORICO, CR.NUMERO_DOCUMENTO, COALESCE(C.CLIENTE, 'CLIENTE') AS PARCEIRO FROM CONTAS_RECEBER CR LEFT JOIN CLIENTES C ON C.ID_CLIENTE=CR.ID_CLIENTE ${where} ORDER BY CR.DT_VENC ASC, CR.ID DESC`) });
    }

    // /api/host/encartes
    if (p === '/api/host/encartes') {
      if (req.method === 'GET') {
        const id = sp.get('id');
        if (id) return sendJson(res, 200, { items: await queryFb('SELECT EI.ID, EI.ID_ENCARTE, EI.ID_PRODUTO, EI.VALOR AS VALOR_PROMO, P.PRODUTO, P.BARRAS, P.REFERENCIA, P.VALOR_VENDA AS VALOR_ORIGINAL, P.CUSTO, P.ESTOQUE FROM ENCARTE_ITENS EI LEFT JOIN PRODUTOS P ON P.ID_PRODUTO=EI.ID_PRODUTO WHERE EI.ID_ENCARTE=? ORDER BY P.PRODUTO', [Number(id)]) });
        return sendJson(res, 200, { encartes: await queryFb('SELECT E.ID, E.DESCRICAO, E.DT_INICIAL, E.DT_FINAL, (SELECT COUNT(*) FROM ENCARTE_ITENS EI WHERE EI.ID_ENCARTE=E.ID) AS QTD_ITENS FROM ENCARTE E ORDER BY E.DT_INICIAL DESC, E.ID DESC') });
      }
      if (req.method === 'POST') {
        const body = JSON.parse((await readBody(req)).toString('utf-8') || '{}');
        if (body.action === 'create_encarte') await queryFb('INSERT INTO ENCARTE (ID_OPERADOR, DESCRICAO, DT_INICIAL, DT_FINAL) VALUES (1, ?, ?, ?)', [String(body.descricao).trim().slice(0, 100), body.dtInicial, body.dtFinal]);
        else if (body.action === 'add_item') await queryFb('INSERT INTO ENCARTE_ITENS (ID_ENCARTE, ID_PRODUTO, VALOR) VALUES (?, ?, ?)', [Number(body.idEncarte), Number(body.idProduto), Number(body.valor)]);
        else if (body.action === 'update_item') await queryFb('UPDATE ENCARTE_ITENS SET VALOR=? WHERE ID=?', [Number(body.valor), Number(body.idItem)]);
        return sendJson(res, 200, { success: true });
      }
      if (req.method === 'DELETE') {
        const itemId = sp.get('itemId');
        const encarteId = sp.get('encarteId');
        if (itemId) await queryFb('DELETE FROM ENCARTE_ITENS WHERE ID=?', [Number(itemId)]);
        else if (encarteId) {
          await queryFb('DELETE FROM ENCARTE_ITENS WHERE ID_ENCARTE=?', [Number(encarteId)]);
          await queryFb('DELETE FROM ENCARTE WHERE ID=?', [Number(encarteId)]);
        }
        return sendJson(res, 200, { success: true });
      }
    }

    // /api/host/conferencia
    if (p === '/api/host/conferencia') {
      const id = sp.get('id');
      if (id) return sendJson(res, 200, { items: await queryFb('SELECT CI.ID, CI.ID_COLETOR, CI.ID_PRODUTO, CI.BARRAS, CI.CODIGO, CI.TIPO, CI.DTHR_COLETA, CI.QUANTIDADE, CI.STATUS, CI.DIFERENCA, P.PRODUTO, P.ESTOQUE AS ESTOQUE_SISTEMA, P.VALOR_VENDA FROM COLETOR_ITENS CI LEFT JOIN PRODUTOS P ON P.ID_PRODUTO=CI.ID_PRODUTO WHERE CI.ID_COLETOR=? ORDER BY CI.ID DESC', [Number(id)]) });
      return sendJson(res, 200, { coletas: await queryFb('SELECT FIRST 50 C.ID, C.NOME, C.DTHR_REGISTRO, C.QTD_ITENS, C.STATUS, C.DEPARTAMENTO, C.DTHR_SINCRONIZACAO FROM COLETOR C ORDER BY C.ID DESC') });
    }

    // /api/host/caixa
    if (p === '/api/host/caixa') {
      const mode = sp.get('mode') || 'turnos';
      const dtIni = toFbDate(sp.get('dtIni') || new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10));
      const dtFim = toFbDate(sp.get('dtFim') || new Date().toISOString().slice(0, 10));
      const caixaId = sp.get('caixaId');
      if (caixaId) return sendJson(res, 200, { fechamentos: await queryFb('SELECT CF.ID, CF.DESCRICAO, CF.VALOR, CF.DATA_FECHAMENTO, CF.HORA_FECHAMENTO FROM CAIXA_FECH_USUARIO CF WHERE CF.ID_CAIXA=? ORDER BY CF.ID', [Number(caixaId)]) });
      if (mode === 'fluxo') {
        const movs = await queryFb(`SELECT FIRST 250 M.ID, M.DT_LANC, M.HR_LANC, M.HISTORICO, M.VALOR, M.SALDO, M.DC, M.TIPO_LANC, M.TIPO_RECIBO FROM FINANCEIRO_MOV M WHERE M.DT_LANC BETWEEN '${dtIni}' AND '${dtFim}' ORDER BY M.DT_LANC DESC, M.ID DESC`);
        let entradas = 0, saidas = 0;
        for (const m of movs) { const v = Number(m.VALOR || 0); if (m.DC === 'C') entradas += v; else saidas += v; }
        return sendJson(res, 200, { mode: 'fluxo', items: movs, summary: { entradas, saidas, saldo: entradas - saidas } });
      }
      return sendJson(res, 200, { mode: 'turnos', turnos: await queryFb(`SELECT FIRST 100 CU.ID, CU.ID_USUARIO, COALESCE(U.USUARIO,'OPERADOR') AS OPERADOR, CU.DATA_ABERTURA, CU.HORA_ABERTURA, CU.DATA_FECHAMENTO, CU.HORA_FECHAMENTO, CU.STATUS, CU.NOME_COMPUTADOR, (SELECT COALESCE(SUM(CF.VALOR),0) FROM CAIXA_FECH_USUARIO CF WHERE CF.ID_CAIXA=CU.ID) AS TOTAL_FECHADO FROM CAIXA_USUARIO CU LEFT JOIN USUARIO U ON U.ID=CU.ID_USUARIO ORDER BY CU.ID DESC`) });
    }

    // /api/host/entregas
    if (p === '/api/host/entregas') {
      const id = sp.get('id');
      const status = sp.get('status') || 'TODOS';
      if (id) return sendJson(res, 200, { items: await queryFb('SELECT EI.ID, EI.ITEM, EI.ID_PRODUTO, P.PRODUTO, P.BARRAS, EI.QUANTIDADE, EI.VALOR_UNITARIO, EI.TOTAL_ITEM, EI.ENTREGUE, EI.RETIRADA, EI.SALDO FROM ENTREGA_ITENS EI LEFT JOIN PRODUTOS P ON P.ID_PRODUTO=EI.ID_PRODUTO WHERE EI.ID_ENTREGA=? ORDER BY EI.ITEM', [Number(id)]) });
      const where = status !== 'TODOS' ? 'WHERE E.SITUACAO=?' : '';
      return sendJson(res, 200, { entregas: await queryFb(`SELECT FIRST 120 E.ID, E.ID_ORIGEM, E.TIPO_ORIGEM, E.DT_EMISSAO, E.DT_VENDA, E.VALOR_VENDA, E.SITUACAO, E.HISTORICO, E.OPERADOR, E.OBSERVACOES, COALESCE(C.CLIENTE,'CLIENTE') AS CLIENTE, C.CELULAR, C.MUNICIPIO FROM ENTREGA E LEFT JOIN CLIENTES C ON C.ID_CLIENTE=E.ID_CLIENTE ${where} ORDER BY E.ID DESC`, status !== 'TODOS' ? [status] : []) });
    }

    // /api/host/etiquetas
    if (p === '/api/host/etiquetas') {
      const search = (sp.get('search') || '').trim().toUpperCase();
      const [modelos, produtos] = await Promise.all([
        queryFb('SELECT ID, DESCRICAO, PG_LARGURA, PG_COMPRIMENTO FROM ETIQUETAS ORDER BY ID'),
        queryFb(`SELECT FIRST 60 P.ID_PRODUTO, P.PRODUTO, P.BARRAS, P.REFERENCIA, P.VALOR_VENDA, P.ESTOQUE, P.UNIDADE_COMECIAL FROM PRODUTOS P WHERE COALESCE(P.STATUS,'ATIVO')='ATIVO' ${search ? "AND (UPPER(P.PRODUTO) LIKE ? OR UPPER(COALESCE(P.BARRAS,'')) LIKE ? OR UPPER(COALESCE(P.REFERENCIA,'')) LIKE ?)" : ''} ORDER BY P.PRODUTO`, search ? [`%${search}%`, `%${search}%`, `%${search}%`] : []),
      ]);
      return sendJson(res, 200, { modelos, produtos });
    }

    // /api/host/notifications
    if (p === '/api/host/notifications') {
      const now = new Date();
      const year = now.getFullYear(), month = now.getMonth() + 1, mm = String(month).padStart(2, '0');
      const lastDay = new Date(year, month, 0).getDate();
      const dtIni = `01.${mm}.${year}`, dtFim = `${String(lastDay).padStart(2, '0')}.${mm}.${year}`;
      const [pagV, pagH, recV, recH, xmlC, estB] = await Promise.all([
        queryFb("SELECT COUNT(*) AS QTD, COALESCE(SUM(VLR_CONTA-COALESCE(VLR_QUITACAO,0)),0) AS TOTAL FROM CONTAS_PAGAR WHERE SITUACAO='ABERTO' AND DT_VENC<CURRENT_DATE"),
        queryFb("SELECT COUNT(*) AS QTD, COALESCE(SUM(VLR_CONTA-COALESCE(VLR_QUITACAO,0)),0) AS TOTAL FROM CONTAS_PAGAR WHERE SITUACAO='ABERTO' AND DT_VENC BETWEEN CURRENT_DATE AND CURRENT_DATE+3"),
        queryFb("SELECT COUNT(*) AS QTD, COALESCE(SUM(VLR_CONTA-COALESCE(VLR_QUITACAO,0)),0) AS TOTAL FROM CONTAS_RECEBER WHERE SITUACAO='ABERTO' AND DT_VENC<CURRENT_DATE"),
        queryFb("SELECT COUNT(*) AS QTD, COALESCE(SUM(VLR_CONTA-COALESCE(VLR_QUITACAO,0)),0) AS TOTAL FROM CONTAS_RECEBER WHERE SITUACAO='ABERTO' AND DT_VENC BETWEEN CURRENT_DATE AND CURRENT_DATE+3"),
        queryFb(`SELECT (SELECT COUNT(*) FROM NFCE WHERE COALESCE(NFCE_DATA_EMISSAO,DATA_VENDA) BETWEEN '${dtIni}' AND '${dtFim}') AS QTD_NFCE, (SELECT COUNT(*) FROM NFE WHERE COALESCE(NFE_DATA_EMISSAO,DATA_VENDA) BETWEEN '${dtIni}' AND '${dtFim}') AS QTD_NFE FROM RDB$DATABASE`),
        queryFb("SELECT COUNT(*) AS QTD FROM PRODUTOS WHERE COALESCE(STATUS,'ATIVO')='ATIVO' AND COALESCE(MINIMO,0)>0 AND COALESCE(ESTOQUE,0)<=COALESCE(MINIMO,0)"),
      ]);
      const brl = (v) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);
      const notifications = [];
      const ts = now.toISOString();
      if (Number(pagV[0]?.QTD||0) > 0) notifications.push({ id: `pagar-vencido-${pagV[0].QTD}`, type: 'PAGAR_VENCIDO', severity: 'danger', title: `${pagV[0].QTD} Conta(s) a Pagar Vencida(s)`, message: `Total em atraso: ${brl(pagV[0].TOTAL)}.`, link: '/financeiro', timestamp: ts });
      if (Number(pagH[0]?.QTD||0) > 0) notifications.push({ id: `pagar-hoje-${pagH[0].QTD}`, type: 'PAGAR_HOJE', severity: 'warning', title: `${pagH[0].QTD} Conta(s) a Pagar até 3 dias`, message: `Vencimentos próximos: ${brl(pagH[0].TOTAL)}.`, link: '/financeiro', timestamp: ts });
      if (Number(recV[0]?.QTD||0) > 0) notifications.push({ id: `receber-vencido-${recV[0].QTD}`, type: 'RECEBER_VENCIDO', severity: 'warning', title: `${recV[0].QTD} Título(s) de Clientes Vencido(s)`, message: `Total em atraso: ${brl(recV[0].TOTAL)}.`, link: '/financeiro', timestamp: ts });
      if (Number(recH[0]?.QTD||0) > 0) notifications.push({ id: `receber-hoje-${recH[0].QTD}`, type: 'RECEBER_HOJE', severity: 'info', title: `${recH[0].QTD} Recebimento(s) Próximo(s)`, message: `Vencimento até 3 dias: ${brl(recH[0].TOTAL)}.`, link: '/financeiro', timestamp: ts });
      const totXml = Number(xmlC[0]?.QTD_NFCE||0) + Number(xmlC[0]?.QTD_NFE||0);
      if (totXml > 0) notifications.push({ id: `xml-mes-${year}-${mm}-${totXml}`, type: 'XML_MENSAL', severity: 'info', title: `XMLs de ${mm}/${year} prontos para Contabilidade`, message: `${totXml} nota(s) emitida(s). Clique para baixar ou enviar.`, link: '/xmls', timestamp: ts });
      if (Number(estB[0]?.QTD||0) > 0) notifications.push({ id: `estoque-baixo-${estB[0].QTD}`, type: 'ESTOQUE_BAIXO', severity: 'warning', title: `${estB[0].QTD} Produto(s) com Estoque Baixo`, message: 'Itens abaixo do estoque mínimo.', link: '/produtos', timestamp: ts });
      return sendJson(res, 200, { notifications });
    }

    // /api/host/preferences
    if (p === '/api/host/preferences') {
      if (req.method === 'GET') {
        const pr = getPrefs();
        return sendJson(res, 200, { ...pr, hasResendKey: Boolean(pr.resendApiKey), resendApiKey: pr.resendApiKey ? '••••••••' : '' });
      }
      const body = JSON.parse((await readBody(req)).toString('utf-8') || '{}');
      const cur = getPrefs();
      const saved = savePrefs({
        ...body,
        resendApiKey: body.resendApiKey && body.resendApiKey !== '••••••••' ? body.resendApiKey : cur.resendApiKey,
      });
      return sendJson(res, 200, { ...saved, hasResendKey: Boolean(saved.resendApiKey), resendApiKey: saved.resendApiKey ? '••••••••' : '' });
    }

    // /api/host/users
    if (p === '/api/host/users') {
      const users = getUsers();
      if (req.method === 'GET') return sendJson(res, 200, { users });
      if (req.method === 'POST') {
        const body = JSON.parse((await readBody(req)).toString('utf-8') || '{}');
        if (body.action === 'login') {
          const found = users.find((u) => u.username.toLowerCase() === String(body.username||'').trim().toLowerCase() && u.password === body.password);
          if (!found) return sendJson(res, 401, { error: 'Usuário ou senha inválidos.' });
          return sendJson(res, 200, { user: found });
        }
        if (body.id) {
          const idx = users.findIndex((u) => u.id === body.id);
          if (idx === -1) return sendJson(res, 404, { error: 'Não encontrado.' });
          users[idx] = { ...users[idx], name: body.name, username: body.username, password: body.password || users[idx].password, profile: body.profile, permissions: body.permissions, active: body.active };
          return sendJson(res, 200, { user: users[idx], users: saveUsers(users) });
        }
        const nu = { id: `usr-${Date.now()}`, name: body.name, username: body.username, password: body.password, profile: body.profile, permissions: body.permissions || [], active: body.active !== false, createdAt: new Date().toISOString() };
        return sendJson(res, 200, { user: nu, users: saveUsers([...users, nu]) });
      }
      if (req.method === 'DELETE') {
        const id = sp.get('id');
        return sendJson(res, 200, { users: saveUsers(users.filter((u) => u.id !== id)) });
      }
    }

    // /api/host/reports
    if (p === '/api/host/reports') {
      const report = sp.get('report') || 'estoque_posicao';
      const dtIni = toFbDate(sp.get('dtIni') || new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10));
      const dtFim = toFbDate(sp.get('dtFim') || new Date().toISOString().slice(0, 10));
      if (report === 'estoque_posicao') return sendJson(res, 200, { report, rows: await queryFb("SELECT P.ID_PRODUTO AS CODIGO, P.BARRAS, P.PRODUTO, P.UNIDADE_COMECIAL AS UN, COALESCE(P.ESTOQUE,0) AS ESTOQUE, COALESCE(P.MINIMO,0) AS MINIMO, COALESCE(P.CUSTO,0) AS CUSTO, COALESCE(P.VALOR_VENDA,0) AS VALOR_VENDA, (COALESCE(P.ESTOQUE,0)*COALESCE(P.CUSTO,0)) AS TOTAL_CUSTO, (COALESCE(P.ESTOQUE,0)*COALESCE(P.VALOR_VENDA,0)) AS TOTAL_VENDA FROM PRODUTOS P WHERE COALESCE(P.STATUS,'ATIVO')='ATIVO' ORDER BY P.PRODUTO") });
      if (report === 'produtos_sem_venda') return sendJson(res, 200, { report, rows: await queryFb(`SELECT P.ID_PRODUTO AS CODIGO, P.BARRAS, P.PRODUTO, COALESCE(P.ESTOQUE,0) AS ESTOQUE, COALESCE(P.VALOR_VENDA,0) AS VALOR_VENDA, (COALESCE(P.ESTOQUE,0)*COALESCE(P.CUSTO,0)) AS CAPITAL_PARADO FROM PRODUTOS P WHERE COALESCE(P.STATUS,'ATIVO')='ATIVO' AND NOT EXISTS (SELECT 1 FROM DAV_ITENS DI INNER JOIN DAV D ON D.ID=DI.ID_DAV WHERE DI.ID_PRODUTO=P.ID_PRODUTO AND D.CUPOM_CANCELADO='N' AND D.STATUS_VENDA='F' AND COALESCE(DI.CANCELADO,'N')='N' AND D.DATA_VENDA BETWEEN '${dtIni}' AND '${dtFim}') ORDER BY CAPITAL_PARADO DESC, P.PRODUTO`) });
      if (report === 'produtos_novos') return sendJson(res, 200, { report, rows: await queryFb(`SELECT P.ID_PRODUTO AS CODIGO, P.BARRAS, P.PRODUTO, P.DT_CADASTRO, COALESCE(P.ESTOQUE,0) AS ESTOQUE, COALESCE(P.CUSTO,0) AS CUSTO, COALESCE(P.VALOR_VENDA,0) AS VALOR_VENDA FROM PRODUTOS P WHERE P.DT_CADASTRO BETWEEN '${dtIni}' AND '${dtFim}' ORDER BY P.DT_CADASTRO DESC, P.PRODUTO`) });
      if (report === 'comissoes_vendedor') return sendJson(res, 200, { report, rows: await queryFb(`SELECT COALESCE(V.ID,0) AS ID_VENDEDOR, COALESCE(V.DESCRICAO,'SEM VENDEDOR') AS VENDEDOR, COUNT(D.ID) AS QTD_VENDAS, COALESCE(SUM(D.VALOR_FINAL),0) AS TOTAL_VENDIDO, COALESCE(V.AVISTA,0) AS PERC_AVISTA, COALESCE(SUM(D.VALOR_FINAL*COALESCE(V.AVISTA,0)/100),0) AS COMISSAO_ESTIMADA FROM DAV D LEFT JOIN VENDEDOR V ON V.ID=D.ID_VENDEDOR WHERE D.CUPOM_CANCELADO='N' AND D.STATUS_VENDA='F' AND D.DATA_VENDA BETWEEN '${dtIni}' AND '${dtFim}' GROUP BY V.ID, V.DESCRICAO, V.AVISTA ORDER BY TOTAL_VENDIDO DESC`) });
      if (report === 'comissao_produto_vendedor') return sendJson(res, 200, { report, rows: await queryFb(`SELECT COALESCE(V.DESCRICAO,'SEM VENDEDOR') AS VENDEDOR, P.ID_PRODUTO AS CODIGO, P.PRODUTO, SUM(DI.QUANTIDADE) AS QTD, SUM(DI.TOTAL_ITEM) AS TOTAL_VENDIDO, COALESCE(P.COMISSAO_VISTA,0) AS PERC_COMISSAO, SUM(DI.TOTAL_ITEM*COALESCE(P.COMISSAO_VISTA,0)/100) AS COMISSAO FROM DAV_ITENS DI INNER JOIN DAV D ON D.ID=DI.ID_DAV LEFT JOIN VENDEDOR V ON V.ID=D.ID_VENDEDOR LEFT JOIN PRODUTOS P ON P.ID_PRODUTO=DI.ID_PRODUTO WHERE D.CUPOM_CANCELADO='N' AND D.STATUS_VENDA='F' AND COALESCE(DI.CANCELADO,'N')='N' AND D.DATA_VENDA BETWEEN '${dtIni}' AND '${dtFim}' GROUP BY V.DESCRICAO, P.ID_PRODUTO, P.PRODUTO, P.COMISSAO_VISTA ORDER BY TOTAL_VENDIDO DESC`) });
      if (report === 'comissao_produto_tecnico') return sendJson(res, 200, { report, rows: await queryFb(`SELECT COALESCE(U.USUARIO,'TECNICO #'||CAST(OIT.ID_TECNICO AS VARCHAR(10))) AS TECNICO, P.ID_PRODUTO AS CODIGO, COALESCE(P.PRODUTO,'SERVICO/PECA') AS PRODUTO, SUM(OI.QUANTIDADE) AS QTD, SUM(OI.TOTAL_ITEM) AS TOTAL_OS FROM ORDEM_SERVICO_ITEM_TECNICOS OIT INNER JOIN ORDEM_SERVICO_ITENS OI ON OI.ID=OIT.ID_ORDEM_SERVICO_ITEM INNER JOIN ORDEM_SERVICO O ON O.ID=OI.ID_ORDEM_SERVICO LEFT JOIN PRODUTOS P ON P.ID_PRODUTO=OI.ID_PRODUTO LEFT JOIN USUARIO U ON U.ID=OIT.ID_TECNICO WHERE O.CANCELADO='N' AND O.SITUACAO='FINALIZADO' AND O.DATA_VENDA BETWEEN '${dtIni}' AND '${dtFim}' GROUP BY U.USUARIO, OIT.ID_TECNICO, P.ID_PRODUTO, P.PRODUTO ORDER BY TOTAL_OS DESC`) });
      if (report === 'vendas_por_forma_pgto') return sendJson(res, 200, { report, rows: await queryFb(`SELECT TP.ID_TIPO_PAGAMENTO, COUNT(DISTINCT TP.ID_VENDA_CABECALHO) AS QTD_VENDAS, SUM(TP.VALOR) AS TOTAL_RECEBIDO FROM DAV_TOTAL_TIPO_PGTO TP INNER JOIN DAV D ON D.ID=TP.ID_VENDA_CABECALHO WHERE D.CUPOM_CANCELADO='N' AND D.STATUS_VENDA='F' AND COALESCE(TP.ESTORNO,'N')='N' AND D.DATA_VENDA BETWEEN '${dtIni}' AND '${dtFim}' GROUP BY TP.ID_TIPO_PAGAMENTO ORDER BY TOTAL_RECEBIDO DESC`) });
      if (report === 'xml_notas') return sendJson(res, 200, { report, rows: await queryFb(`SELECT 'NFCE' AS MODELO, N.ID, N.NFCE_NUMERO AS NUMERO, N.DATA_VENDA, COALESCE(C.CLIENTE,N.NOME_CLIENTE,'CONSUMIDOR') AS CLIENTE, N.VALOR_FINAL, N.NFCE_STATUS AS STATUS FROM NFCE N LEFT JOIN CLIENTES C ON C.ID_CLIENTE=N.ID_CLIENTE WHERE N.DATA_VENDA BETWEEN '${dtIni}' AND '${dtFim}' UNION ALL SELECT 'NFE' AS MODELO, N2.ID, N2.NFE_NUMERO AS NUMERO, N2.DATA_VENDA, COALESCE(C2.CLIENTE,'DESTINATARIO') AS CLIENTE, N2.VALOR_FINAL, N2.NFE_STATUS AS STATUS FROM NFE N2 LEFT JOIN CLIENTES C2 ON C2.ID_CLIENTE=N2.ID_CLIENTE WHERE N2.DATA_VENDA BETWEEN '${dtIni}' AND '${dtFim}' ORDER BY 4 DESC, 2 DESC`) });
      if (report === 'clientes_devedores') return sendJson(res, 200, { report, rows: await queryFb("SELECT C.ID_CLIENTE AS CODIGO, C.CLIENTE, C.CPF_CNPJ, C.CELULAR, C.MUNICIPIO, COUNT(CR.ID) AS QTD_TITULOS, SUM(CR.VLR_CONTA-COALESCE(CR.VLR_QUITACAO,0)) AS SALDO_DEVEDOR, MIN(CR.DT_VENC) AS VENCIMENTO_MAIS_ANTIGO FROM CONTAS_RECEBER CR INNER JOIN CLIENTES C ON C.ID_CLIENTE=CR.ID_CLIENTE WHERE CR.SITUACAO='ABERTO' AND (CR.VLR_CONTA-COALESCE(CR.VLR_QUITACAO,0))>0 GROUP BY C.ID_CLIENTE, C.CLIENTE, C.CPF_CNPJ, C.CELULAR, C.MUNICIPIO ORDER BY SALDO_DEVEDOR DESC") });
      if (report === 'clientes_inativos') return sendJson(res, 200, { report, rows: await queryFb(`SELECT FIRST 300 C.ID_CLIENTE AS CODIGO, C.CLIENTE, C.CELULAR, C.MUNICIPIO, (SELECT MAX(D.DATA_VENDA) FROM DAV D WHERE D.ID_CLIENTE=C.ID_CLIENTE AND D.CUPOM_CANCELADO='N' AND D.STATUS_VENDA='F') AS ULTIMA_COMPRA FROM CLIENTES C WHERE COALESCE(C.STATUS,'ATIVO')='ATIVO' AND NOT EXISTS (SELECT 1 FROM DAV D WHERE D.ID_CLIENTE=C.ID_CLIENTE AND D.CUPOM_CANCELADO='N' AND D.STATUS_VENDA='F' AND D.DATA_VENDA BETWEEN '${dtIni}' AND '${dtFim}') ORDER BY C.CLIENTE`) });
      if (report === 'curva_abc') {
        const rows = await queryFb(`SELECT DI.ID_PRODUTO AS CODIGO, COALESCE(P.PRODUTO,'PRODUTO') AS PRODUTO, SUM(DI.QUANTIDADE) AS QTD_VENDIDA, SUM(DI.TOTAL_ITEM) AS TOTAL_VENDIDO FROM DAV_ITENS DI INNER JOIN DAV D ON D.ID=DI.ID_DAV LEFT JOIN PRODUTOS P ON P.ID_PRODUTO=DI.ID_PRODUTO WHERE D.CUPOM_CANCELADO='N' AND D.STATUS_VENDA='F' AND COALESCE(DI.CANCELADO,'N')='N' AND D.DATA_VENDA BETWEEN '${dtIni}' AND '${dtFim}' GROUP BY DI.ID_PRODUTO, P.PRODUTO ORDER BY TOTAL_VENDIDO DESC`);
        const grand = rows.reduce((a, r) => a + Number(r.TOTAL_VENDIDO || 0), 0);
        let acc = 0;
        return sendJson(res, 200, { report, rows: rows.map((r) => { const v = Number(r.TOTAL_VENDIDO||0); const pct = grand>0?(v/grand)*100:0; acc += pct; return { ...r, PARTICIPACAO_PCT: Number(pct.toFixed(2)), ACUMULADO_PCT: Number(acc.toFixed(2)), CLASSE: acc<=80?'A':acc<=95?'B':'C' }; }) });
      }
    }

    // /api/host/xmls
    if (p === '/api/host/xmls') {
      const now = new Date();
      const year = Number(sp.get('year') || now.getFullYear());
      const month = Number(sp.get('month') || now.getMonth() + 1);
      const modelo = (sp.get('modelo') || 'TODOS').toUpperCase();
      const mm = String(month).padStart(2, '0');
      const lastDay = new Date(year, month, 0).getDate();
      const dtIni = `01.${mm}.${year}`, dtFim = `${String(lastDay).padStart(2, '0')}.${mm}.${year}`;
      const prefs = getPrefs();
      const qList = [];
      if (modelo === 'TODOS' || modelo === 'NFCE') qList.push(queryFb(`SELECT 'NFCE' AS MODELO, N.ID, N.NFCE_NUMERO AS NUMERO, COALESCE(N.NFCE_DATA_EMISSAO,N.DATA_VENDA) AS DATA_EMISSAO, COALESCE(N.NFCE_CHAVE_ACESSO,'') AS CHAVE_ACESSO, COALESCE(N.VALOR_FINAL,0) AS VALOR_FINAL, COALESCE(N.NFCE_STATUS,'') AS STATUS, COALESCE(C.CLIENTE,N.NOME_CLIENTE,'CONSUMIDOR') AS CLIENTE FROM NFCE N LEFT JOIN CLIENTES C ON C.ID_CLIENTE=N.ID_CLIENTE WHERE COALESCE(N.NFCE_DATA_EMISSAO,N.DATA_VENDA) BETWEEN '${dtIni}' AND '${dtFim}' ORDER BY 3 ASC`));
      if (modelo === 'TODOS' || modelo === 'NFE') qList.push(queryFb(`SELECT 'NFE' AS MODELO, N.ID, N.NFE_NUMERO AS NUMERO, COALESCE(N.NFE_DATA_EMISSAO,N.DATA_VENDA) AS DATA_EMISSAO, COALESCE(N.NFE_CHAVE_ACESSO,'') AS CHAVE_ACESSO, COALESCE(N.VALOR_FINAL,0) AS VALOR_FINAL, COALESCE(N.NFE_STATUS,'') AS STATUS, COALESCE(C.CLIENTE,'DESTINATARIO') AS CLIENTE FROM NFE N LEFT JOIN CLIENTES C ON C.ID_CLIENTE=N.ID_CLIENTE WHERE COALESCE(N.NFE_DATA_EMISSAO,N.DATA_VENDA) BETWEEN '${dtIni}' AND '${dtFim}' ORDER BY 3 ASC`));
      const notas = (await Promise.all(qList)).flat();
      const xmlFiles = [];
      const walk = (d, depth = 0) => {
        if (depth > 4 || !fs.existsSync(d)) return;
        for (const e of fs.readdirSync(d, { withFileTypes: true })) {
          const full = path.join(d, e.name);
          if (e.isDirectory()) walk(full, depth + 1);
          else if (e.isFile() && e.name.toLowerCase().endsWith('.xml')) xmlFiles.push(full);
        }
      };
      for (const sub of ['XML', 'XML_NFCe', 'XML_NFSe', 'XML_MDFe', 'XML_CTE', 'XML_Fornecedores']) walk(path.join(prefs.xmlBaseDir, sub));
      const matched = new Set();
      const ymDash = `${year}-${mm}`, ymCompact = `${year}${mm}`;
      for (const fp of xmlFiles) {
        if (fp.includes(ymCompact) || fp.includes(ymDash)) matched.add(fp);
        else { try { const st = fs.statSync(fp); if (`${st.mtime.getFullYear()}-${String(st.mtime.getMonth()+1).padStart(2,'0')}` === ymDash) matched.add(fp); } catch {} }
      }
      if (sp.get('download') === 'zip') {
        const zip = new JSZip();
        const folder = zip.folder('XMLs');
        for (const fp of matched) { try { folder.file(path.basename(fp), fs.readFileSync(fp)); } catch {} }
        const buf = await zip.generateAsync({ type: 'nodebuffer' });
        res.writeHead(200, { 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="XMLs_${year}_${mm}.zip"` });
        return res.end(buf);
      }
      return sendJson(res, 200, { year, month, modelo, totalNotas: notas.length, totalXmlsEncontrados: matched.size, xmlBaseDir: prefs.xmlBaseDir, notas });
    }

    return sendJson(res, 404, { error: 'Rota não encontrada no Agente Local.' });
  } catch (err) {
    return sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log('========================================================');
  console.log(`  HostPro Agente Local rodando em http://127.0.0.1:${PORT}`);
  console.log(`  Banco configurado: ${getConfig().database}`);
  console.log('  Mantenha esta janela aberta para usar o HostPro.');
  console.log('========================================================');

  // Se executado como .exe standalone (sem o .bat), sobe o Túnel HTTPS automaticamente
  if (process.env.HOSTPRO_NO_TUNNEL !== '1') {
    const cfPath = path.join(process.cwd(), 'cloudflared.exe');
    const cfAlt = path.join(process.cwd(), 'agent-local', 'cloudflared.exe');
    const bin = fs.existsSync(cfPath) ? cfPath : fs.existsSync(cfAlt) ? cfAlt : null;
    if (bin) {
      console.log('Iniciando Tunel HTTPS Cloudflare...');
      const tun = spawn(bin, ['tunnel', '--url', `http://127.0.0.1:${PORT}`], { stdio: 'inherit' });
      tun.on('error', (e) => console.error('Erro no tunel:', e.message));
    }
  }
});
