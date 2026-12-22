import { NextRequest, NextResponse } from 'next/server';
import { queryFirebird } from '@/lib/firebird/client';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const kind = searchParams.get('kind') || 'receber'; // receber | pagar
    const status = searchParams.get('status') || 'ABERTO'; // ABERTO | VENCIDO | QUITADO | TODOS

    if (kind === 'pagar') {
      const conds: string[] = [];
      if (status === 'ABERTO') conds.push("CP.SITUACAO = 'ABERTO'");
      else if (status === 'VENCIDO') conds.push("CP.SITUACAO = 'ABERTO' AND CP.DT_VENC < CURRENT_DATE");
      else if (status === 'QUITADO') conds.push("CP.SITUACAO <> 'ABERTO'");

      const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
      const items = await queryFirebird(
        `SELECT FIRST 150 CP.ID, CP.DT_CONTA, CP.DT_VENC, CP.DT_QUITACAO, CP.VLR_CONTA,
         CP.VLR_QUITACAO, CP.SITUACAO, CP.HISTORICO, CP.NUMERO_DOCUMENTO,
         COALESCE(F.RAZ_SOCIAL, F.FANTASIA, 'FORNECEDOR') AS PARCEIRO
         FROM CONTAS_PAGAR CP
         LEFT JOIN FORNECEDOR F ON F.ID_FORNECEDOR = CP.ID_FORNECEDOR
         ${where}
         ORDER BY CP.DT_VENC ASC, CP.ID DESC`
      );
      return NextResponse.json({ items, kind });
    }

    const conds: string[] = [];
    if (status === 'ABERTO') conds.push("CR.SITUACAO = 'ABERTO'");
    else if (status === 'VENCIDO') conds.push("CR.SITUACAO = 'ABERTO' AND CR.DT_VENC < CURRENT_DATE");
    else if (status === 'QUITADO') conds.push("CR.SITUACAO <> 'ABERTO'");

    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const items = await queryFirebird(
      `SELECT FIRST 150 CR.ID, CR.DT_CONTA, CR.DT_VENC, CR.DT_QUITACAO, CR.VLR_CONTA,
       CR.VLR_QUITACAO, CR.SITUACAO, CR.HISTORICO, CR.NUMERO_DOCUMENTO,
       COALESCE(C.CLIENTE, 'CLIENTE') AS PARCEIRO
       FROM CONTAS_RECEBER CR
       LEFT JOIN CLIENTES C ON C.ID_CLIENTE = CR.ID_CLIENTE
       ${where}
       ORDER BY CR.DT_VENC ASC, CR.ID DESC`
    );
    return NextResponse.json({ items, kind });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao consultar financeiro no HOST.FDB' },
      { status: 500 }
    );
  }
}
