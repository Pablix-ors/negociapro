import { NextRequest, NextResponse } from 'next/server';
import { queryFirebird } from '@/lib/firebird/client';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const entregaId = searchParams.get('id');
    const status = searchParams.get('status') || 'TODOS';

    if (entregaId) {
      const items = await queryFirebird(
        `SELECT EI.ID, EI.ITEM, EI.ID_PRODUTO, P.PRODUTO, P.BARRAS,
         EI.QUANTIDADE, EI.VALOR_UNITARIO, EI.TOTAL_ITEM, EI.ENTREGUE, EI.RETIRADA, EI.SALDO
         FROM ENTREGA_ITENS EI
         LEFT JOIN PRODUTOS P ON P.ID_PRODUTO = EI.ID_PRODUTO
         WHERE EI.ID_ENTREGA = ?
         ORDER BY EI.ITEM`,
        [Number(entregaId)]
      );
      return NextResponse.json({ items });
    }

    const where = status !== 'TODOS' ? `WHERE E.SITUACAO = ?` : '';
    const params = status !== 'TODOS' ? [status] : [];

    const entregas = await queryFirebird(
      `SELECT FIRST 120 E.ID, E.ID_ORIGEM, E.TIPO_ORIGEM, E.DT_EMISSAO, E.DT_VENDA,
       E.VALOR_VENDA, E.SITUACAO, E.HISTORICO, E.OPERADOR, E.OBSERVACOES,
       COALESCE(C.CLIENTE, 'CLIENTE') AS CLIENTE, C.CELULAR, C.MUNICIPIO
       FROM ENTREGA E
       LEFT JOIN CLIENTES C ON C.ID_CLIENTE = E.ID_CLIENTE
       ${where}
       ORDER BY E.ID DESC`,
      params
    );

    return NextResponse.json({ entregas });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao consultar entregas no HOST.FDB' },
      { status: 500 }
    );
  }
}
