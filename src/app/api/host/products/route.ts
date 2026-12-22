import { NextRequest, NextResponse } from 'next/server';
import { queryFirebird } from '@/lib/firebird/client';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const search = (searchParams.get('search') || '').trim().toUpperCase();
    const filter = searchParams.get('filter') || 'all'; // all | low_stock | inactive
    const limit = Math.min(Number(searchParams.get('limit') || 150), 500);

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filter === 'low_stock') {
      conditions.push('COALESCE(P.ESTOQUE, 0) <= COALESCE(P.MINIMO, 0) AND COALESCE(P.MINIMO, 0) > 0');
    } else if (filter === 'inactive') {
      conditions.push("COALESCE(P.STATUS, 'ATIVO') <> 'ATIVO'");
    } else if (filter === 'active') {
      conditions.push("COALESCE(P.STATUS, 'ATIVO') = 'ATIVO'");
    }

    if (search) {
      conditions.push(
        '(UPPER(P.PRODUTO) LIKE ? OR UPPER(COALESCE(P.BARRAS, \'\')) LIKE ? OR UPPER(COALESCE(P.REFERENCIA, \'\')) LIKE ? OR CAST(P.ID_PRODUTO AS VARCHAR(20)) = ?)'
      );
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, search);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rows, totals] = await Promise.all([
      queryFirebird<Record<string, unknown>>(
        `SELECT FIRST ${limit}
          P.ID_PRODUTO, P.PRODUTO, P.BARRAS, P.GTIN, P.REFERENCIA,
          P.ESTOQUE, P.MINIMO, P.VALOR_VENDA, P.VALOR_COMPRA, P.CUSTO,
          P.MARGEM, P.VALOR_ATACADO, P.NCM, P.CEST, P.UNIDADE_COMECIAL,
          P.STATUS, P.DT_CADASTRO, P.COMISSAO_VISTA, P.COMISSAO_PRAZO
         FROM PRODUTOS P
         ${where}
         ORDER BY P.PRODUTO ASC`,
        params
      ),
      queryFirebird<{ TOTAL: number; ATIVOS: number; BAIXO: number }>(
        `SELECT COUNT(*) AS TOTAL,
         SUM(CASE WHEN COALESCE(STATUS, 'ATIVO') = 'ATIVO' THEN 1 ELSE 0 END) AS ATIVOS,
         SUM(CASE WHEN COALESCE(ESTOQUE, 0) <= COALESCE(MINIMO, 0) AND COALESCE(MINIMO, 0) > 0 THEN 1 ELSE 0 END) AS BAIXO
         FROM PRODUTOS`
      ),
    ]);

    return NextResponse.json({
      items: rows,
      summary: {
        total: Number(totals[0]?.TOTAL || 0),
        ativos: Number(totals[0]?.ATIVOS || 0),
        estoqueBaixo: Number(totals[0]?.BAIXO || 0),
      },
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao consultar produtos no HOST.FDB' },
      { status: 500 }
    );
  }
}
