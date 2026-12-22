import { NextRequest, NextResponse } from 'next/server';
import { queryFirebird } from '@/lib/firebird/client';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const search = (searchParams.get('search') || '').trim().toUpperCase();
    const filter = searchParams.get('filter') || 'all'; // all | debtors | blocked
    const limit = Math.min(Number(searchParams.get('limit') || 150), 500);

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filter === 'blocked') {
      conditions.push("COALESCE(C.BLOQUEADO, 'NAO') = 'SIM'");
    } else if (filter === 'debtors') {
      conditions.push(
        "EXISTS (SELECT 1 FROM CONTAS_RECEBER CR WHERE CR.ID_CLIENTE = C.ID_CLIENTE AND CR.SITUACAO = 'ABERTO' AND (CR.VLR_CONTA - COALESCE(CR.VLR_QUITACAO, 0)) > 0)"
      );
    }

    if (search) {
      conditions.push(
        '(UPPER(C.CLIENTE) LIKE ? OR UPPER(COALESCE(C.CPF_CNPJ, \'\')) LIKE ? OR UPPER(COALESCE(C.MUNICIPIO, \'\')) LIKE ? OR UPPER(COALESCE(C.CELULAR, \'\')) LIKE ?)'
      );
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rows, totals] = await Promise.all([
      queryFirebird<Record<string, unknown>>(
        `SELECT FIRST ${limit}
          C.ID_CLIENTE, C.CLIENTE, C.CPF_CNPJ, C.FONE, C.CELULAR,
          C.EMAIL, C.MUNICIPIO, C.UF, C.STATUS, C.BLOQUEADO, C.LMTE_CREDITO, C.DT_CADASTRO,
          COALESCE(CR_AGG.SALDO_DEVEDOR, 0) AS SALDO_DEVEDOR,
          DAV_AGG.ULTIMA_COMPRA
         FROM CLIENTES C
         LEFT JOIN (
           SELECT ID_CLIENTE, SUM(VLR_CONTA - COALESCE(VLR_QUITACAO, 0)) AS SALDO_DEVEDOR
           FROM CONTAS_RECEBER
           WHERE SITUACAO = 'ABERTO'
           GROUP BY ID_CLIENTE
         ) CR_AGG ON CR_AGG.ID_CLIENTE = C.ID_CLIENTE
         LEFT JOIN (
           SELECT ID_CLIENTE, MAX(DATA_VENDA) AS ULTIMA_COMPRA
           FROM DAV
           WHERE CUPOM_CANCELADO = 'N' AND STATUS_VENDA = 'F' AND ID_CLIENTE IS NOT NULL
           GROUP BY ID_CLIENTE
         ) DAV_AGG ON DAV_AGG.ID_CLIENTE = C.ID_CLIENTE
         ${where}
         ORDER BY C.CLIENTE ASC`,
        params
      ),
      queryFirebird<{ TOTAL: number; ATIVOS: number; BLOQUEADOS: number }>(
        `SELECT COUNT(*) AS TOTAL,
         SUM(CASE WHEN COALESCE(STATUS, 'ATIVO') = 'ATIVO' THEN 1 ELSE 0 END) AS ATIVOS,
         SUM(CASE WHEN COALESCE(BLOQUEADO, 'NAO') = 'SIM' THEN 1 ELSE 0 END) AS BLOQUEADOS
         FROM CLIENTES`
      ),
    ]);

    return NextResponse.json({
      items: rows,
      summary: {
        total: Number(totals[0]?.TOTAL || 0),
        ativos: Number(totals[0]?.ATIVOS || 0),
        bloqueados: Number(totals[0]?.BLOQUEADOS || 0),
      },
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao consultar clientes no HOST.FDB' },
      { status: 500 }
    );
  }
}
