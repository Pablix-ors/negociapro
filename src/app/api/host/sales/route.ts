import { NextRequest, NextResponse } from 'next/server';
import { queryFirebird } from '@/lib/firebird/client';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const type = searchParams.get('type') || 'DAV'; // DAV | NFCE | NFE | OS | ORCAMENTO
    const search = (searchParams.get('search') || '').trim().toUpperCase();
    const detailId = searchParams.get('detailId');
    const limit = Math.min(Number(searchParams.get('limit') || 100), 300);

    if (detailId) {
      const idNum = Number(detailId);
      if (type === 'DAV') {
        const items = await queryFirebird(
          `SELECT DI.ID, DI.ITEM, DI.ID_PRODUTO, P.PRODUTO, P.BARRAS, DI.QUANTIDADE, DI.VALOR_UNITARIO, DI.DESCONTO, DI.TOTAL_ITEM
           FROM DAV_ITENS DI LEFT JOIN PRODUTOS P ON P.ID_PRODUTO = DI.ID_PRODUTO
           WHERE DI.ID_DAV = ? ORDER BY DI.ITEM`,
          [idNum]
        );
        return NextResponse.json({ items });
      }
      if (type === 'OS') {
        const items = await queryFirebird(
          `SELECT OI.ID, OI.ID_PRODUTO, P.PRODUTO, OI.QUANTIDADE, OI.VALOR_UNITARIO, OI.TOTAL_ITEM
           FROM ORDEM_SERVICO_ITENS OI LEFT JOIN PRODUTOS P ON P.ID_PRODUTO = OI.ID_PRODUTO
           WHERE OI.ID_ORDEM_SERVICO = ?`,
          [idNum]
        );
        return NextResponse.json({ items });
      }
      if (type === 'ORCAMENTO') {
        const items = await queryFirebird(
          `SELECT OI.ID, OI.ITEM, OI.ID_PRODUTO, P.PRODUTO, OI.QUANTIDADE, OI.VALOR_UNITARIO, OI.TOTAL_ITEM
           FROM ORCAMENTO_ITENS OI LEFT JOIN PRODUTOS P ON P.ID_PRODUTO = OI.ID_PRODUTO
           WHERE OI.ID_ORCAMENTO = ? ORDER BY OI.ITEM`,
          [idNum]
        );
        return NextResponse.json({ items });
      }
      return NextResponse.json({ items: [] });
    }

    if (type === 'NFCE') {
      const rows = await queryFirebird(
        `SELECT FIRST ${limit} N.ID, N.NFCE_NUMERO AS NUMERO, N.DATA_VENDA, N.HORA_VENDA,
         COALESCE(C.CLIENTE, N.NOME_CLIENTE, 'CONSUMIDOR') AS CLIENTE, N.VALOR_FINAL, N.NFCE_STATUS AS STATUS, N.IMPORTACAO_ORIGEM
         FROM NFCE N LEFT JOIN CLIENTES C ON C.ID_CLIENTE = N.ID_CLIENTE
         ${search ? 'WHERE UPPER(COALESCE(C.CLIENTE, N.NOME_CLIENTE, \'\')) LIKE ? OR CAST(N.NFCE_NUMERO AS VARCHAR(20)) = ?' : ''}
         ORDER BY N.DATA_VENDA DESC, N.ID DESC`,
        search ? [`%${search}%`, search] : []
      );
      return NextResponse.json({ items: rows, type });
    }

    if (type === 'NFE') {
      const rows = await queryFirebird(
        `SELECT FIRST ${limit} N.ID, N.NFE_NUMERO AS NUMERO, N.DATA_VENDA,
         COALESCE(C.CLIENTE, 'DESTINATARIO') AS CLIENTE, N.VALOR_FINAL, N.NFE_STATUS AS STATUS
         FROM NFE N LEFT JOIN CLIENTES C ON C.ID_CLIENTE = N.ID_CLIENTE
         ${search ? 'WHERE UPPER(COALESCE(C.CLIENTE, \'\')) LIKE ? OR CAST(N.NFE_NUMERO AS VARCHAR(20)) = ?' : ''}
         ORDER BY N.DATA_VENDA DESC, N.ID DESC`,
        search ? [`%${search}%`, search] : []
      );
      return NextResponse.json({ items: rows, type });
    }

    if (type === 'OS') {
      const rows = await queryFirebird(
        `SELECT FIRST ${limit} O.ID, O.ID AS NUMERO, O.DATA_VENDA,
         COALESCE(C.CLIENTE, 'CLIENTE') AS CLIENTE, O.VALOR_FINAL, O.SITUACAO AS STATUS, O.CANCELADO
         FROM ORDEM_SERVICO O LEFT JOIN CLIENTES C ON C.ID_CLIENTE = O.ID_CLIENTE
         ${search ? 'WHERE UPPER(COALESCE(C.CLIENTE, \'\')) LIKE ? OR CAST(O.ID AS VARCHAR(20)) = ?' : ''}
         ORDER BY O.ID DESC`,
        search ? [`%${search}%`, search] : []
      );
      return NextResponse.json({ items: rows, type });
    }

    if (type === 'ORCAMENTO') {
      const rows = await queryFirebird(
        `SELECT FIRST ${limit} O.ID, O.ID AS NUMERO, O.DATA_ORCAMENTO AS DATA_VENDA,
         COALESCE(C.CLIENTE, 'CLIENTE') AS CLIENTE, O.TOTAL AS VALOR_FINAL, O.SITUACAO AS STATUS, COALESCE(V.DESCRICAO, '') AS VENDEDOR
         FROM ORCAMENTO O
         LEFT JOIN CLIENTES C ON C.ID_CLIENTE = O.ID_CLIENTE
         LEFT JOIN VENDEDOR V ON V.ID = O.ID_VENDEDOR
         ${search ? 'WHERE UPPER(COALESCE(C.CLIENTE, \'\')) LIKE ? OR CAST(O.ID AS VARCHAR(20)) = ?' : ''}
         ORDER BY O.ID DESC`,
        search ? [`%${search}%`, search] : []
      );
      return NextResponse.json({ items: rows, type });
    }

    // Default: DAV
    const rows = await queryFirebird(
      `SELECT FIRST ${limit} D.ID, D.ID AS NUMERO, D.DATA_VENDA, D.HORA_VENDA,
       COALESCE(C.CLIENTE, D.NOME_CLIENTE, 'CONSUMIDOR') AS CLIENTE,
       D.VALOR_FINAL, D.DESCONTO, D.STATUS_VENDA, D.CUPOM_CANCELADO,
       COALESCE(V.DESCRICAO, '') AS VENDEDOR
       FROM DAV D
       LEFT JOIN CLIENTES C ON C.ID_CLIENTE = D.ID_CLIENTE
       LEFT JOIN VENDEDOR V ON V.ID = D.ID_VENDEDOR
       ${search ? 'WHERE UPPER(COALESCE(C.CLIENTE, D.NOME_CLIENTE, \'\')) LIKE ? OR CAST(D.ID AS VARCHAR(20)) = ?' : ''}
       ORDER BY D.DATA_VENDA DESC, D.ID DESC`,
      search ? [`%${search}%`, search] : []
    );
    return NextResponse.json({ items: rows, type: 'DAV' });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao consultar vendas no HOST.FDB' },
      { status: 500 }
    );
  }
}
