import { NextRequest, NextResponse } from 'next/server';
import { queryFirebird } from '@/lib/firebird/client';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const coletorId = searchParams.get('id');

    if (coletorId) {
      const items = await queryFirebird(
        `SELECT CI.ID, CI.ID_COLETOR, CI.ID_PRODUTO, CI.BARRAS, CI.CODIGO, CI.TIPO,
         CI.DTHR_COLETA, CI.QUANTIDADE, CI.STATUS, CI.DIFERENCA,
         P.PRODUTO, P.ESTOQUE AS ESTOQUE_SISTEMA, P.VALOR_VENDA
         FROM COLETOR_ITENS CI
         LEFT JOIN PRODUTOS P ON P.ID_PRODUTO = CI.ID_PRODUTO
         WHERE CI.ID_COLETOR = ?
         ORDER BY CI.ID DESC`,
        [Number(coletorId)]
      );
      return NextResponse.json({ items });
    }

    const coletas = await queryFirebird(
      `SELECT FIRST 50 C.ID, C.NOME, C.DTHR_REGISTRO, C.QTD_ITENS, C.STATUS, C.DEPARTAMENTO, C.DTHR_SINCRONIZACAO
       FROM COLETOR C
       ORDER BY C.ID DESC`
    );

    return NextResponse.json({ coletas });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao consultar conferência/coletor no HOST.FDB' },
      { status: 500 }
    );
  }
}
