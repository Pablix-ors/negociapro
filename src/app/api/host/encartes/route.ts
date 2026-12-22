import { NextRequest, NextResponse } from 'next/server';
import { queryFirebird, executeFirebird } from '@/lib/firebird/client';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const encarteId = searchParams.get('id');

    if (encarteId) {
      const items = await queryFirebird(
        `SELECT EI.ID, EI.ID_ENCARTE, EI.ID_PRODUTO, EI.VALOR AS VALOR_PROMO,
         P.PRODUTO, P.BARRAS, P.REFERENCIA, P.VALOR_VENDA AS VALOR_ORIGINAL, P.CUSTO, P.ESTOQUE
         FROM ENCARTE_ITENS EI
         LEFT JOIN PRODUTOS P ON P.ID_PRODUTO = EI.ID_PRODUTO
         WHERE EI.ID_ENCARTE = ?
         ORDER BY P.PRODUTO`,
        [Number(encarteId)]
      );
      return NextResponse.json({ items });
    }

    const encartes = await queryFirebird(
      `SELECT E.ID, E.DESCRICAO, E.DT_INICIAL, E.DT_FINAL,
       (SELECT COUNT(*) FROM ENCARTE_ITENS EI WHERE EI.ID_ENCARTE = E.ID) AS QTD_ITENS
       FROM ENCARTE E
       ORDER BY E.DT_INICIAL DESC, E.ID DESC`
    );

    return NextResponse.json({ encartes });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao consultar encartes no HOST.FDB' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    if (body.action === 'create_encarte') {
      const { descricao, dtInicial, dtFinal } = body;
      if (!descricao || !dtInicial || !dtFinal) {
        return NextResponse.json({ error: 'Descrição e datas são obrigatórias.' }, { status: 400 });
      }
      await executeFirebird(
        'INSERT INTO ENCARTE (ID_OPERADOR, DESCRICAO, DT_INICIAL, DT_FINAL) VALUES (1, ?, ?, ?)',
        [String(descricao).trim().slice(0, 100), dtInicial, dtFinal]
      );
      return NextResponse.json({ success: true });
    }

    if (body.action === 'add_item') {
      const { idEncarte, idProduto, valor } = body;
      if (!idEncarte || !idProduto || valor === undefined) {
        return NextResponse.json({ error: 'Dados do item inválidos.' }, { status: 400 });
      }
      await executeFirebird(
        'INSERT INTO ENCARTE_ITENS (ID_ENCARTE, ID_PRODUTO, VALOR) VALUES (?, ?, ?)',
        [Number(idEncarte), Number(idProduto), Number(valor)]
      );
      return NextResponse.json({ success: true });
    }

    if (body.action === 'update_item') {
      const { idItem, valor } = body;
      await executeFirebird('UPDATE ENCARTE_ITENS SET VALOR = ? WHERE ID = ?', [
        Number(valor),
        Number(idItem),
      ]);
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao gravar encarte no HOST.FDB' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const itemId = searchParams.get('itemId');
    const encarteId = searchParams.get('encarteId');

    if (itemId) {
      await executeFirebird('DELETE FROM ENCARTE_ITENS WHERE ID = ?', [Number(itemId)]);
      return NextResponse.json({ success: true });
    }

    if (encarteId) {
      await executeFirebird('DELETE FROM ENCARTE_ITENS WHERE ID_ENCARTE = ?', [Number(encarteId)]);
      await executeFirebird('DELETE FROM ENCARTE WHERE ID = ?', [Number(encarteId)]);
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Informe itemId ou encarteId.' }, { status: 400 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao excluir registro do encarte.' },
      { status: 500 }
    );
  }
}
