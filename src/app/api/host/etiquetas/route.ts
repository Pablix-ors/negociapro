import { NextRequest, NextResponse } from 'next/server';
import { queryFirebird } from '@/lib/firebird/client';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const search = (searchParams.get('search') || '').trim().toUpperCase();

    const [modelos, produtos] = await Promise.all([
      queryFirebird('SELECT ID, DESCRICAO, PG_LARGURA, PG_COMPRIMENTO FROM ETIQUETAS ORDER BY ID'),
      queryFirebird(
        `SELECT FIRST 60 P.ID_PRODUTO, P.PRODUTO, P.BARRAS, P.REFERENCIA, P.VALOR_VENDA, P.ESTOQUE, P.UNIDADE_COMECIAL
         FROM PRODUTOS P
         WHERE COALESCE(P.STATUS, 'ATIVO') = 'ATIVO'
         ${search ? 'AND (UPPER(P.PRODUTO) LIKE ? OR UPPER(COALESCE(P.BARRAS, \'\')) LIKE ? OR UPPER(COALESCE(P.REFERENCIA, \'\')) LIKE ?)' : ''}
         ORDER BY P.PRODUTO`,
        search ? [`%${search}%`, `%${search}%`, `%${search}%`] : []
      ),
    ]);

    return NextResponse.json({ modelos, produtos });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao consultar etiquetas no HOST.FDB' },
      { status: 500 }
    );
  }
}
