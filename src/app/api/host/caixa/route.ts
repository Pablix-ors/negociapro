import { NextRequest, NextResponse } from 'next/server';
import { queryFirebird } from '@/lib/firebird/client';

function toFbDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return '01.01.2025';
  return `${d}.${m}.${y}`;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const mode = searchParams.get('mode') || 'turnos'; // turnos | fluxo
    const dtIni = toFbDate(searchParams.get('dtIni') || new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10));
    const dtFim = toFbDate(searchParams.get('dtFim') || new Date().toISOString().slice(0, 10));
    const caixaId = searchParams.get('caixaId');

    if (caixaId) {
      const fechamentos = await queryFirebird(
        `SELECT CF.ID, CF.DESCRICAO, CF.VALOR, CF.DATA_FECHAMENTO, CF.HORA_FECHAMENTO
         FROM CAIXA_FECH_USUARIO CF
         WHERE CF.ID_CAIXA = ?
         ORDER BY CF.ID`,
        [Number(caixaId)]
      );
      return NextResponse.json({ fechamentos });
    }

    if (mode === 'fluxo') {
      const movs = await queryFirebird<{
        ID: number;
        DT_LANC: string;
        HR_LANC: string;
        HISTORICO: string;
        VALOR: number;
        SALDO: number;
        DC: string;
        TIPO_LANC: string;
        TIPO_RECIBO: string;
      }>(
        `SELECT FIRST 250 M.ID, M.DT_LANC, M.HR_LANC, M.HISTORICO, M.VALOR, M.SALDO, M.DC, M.TIPO_LANC, M.TIPO_RECIBO
         FROM FINANCEIRO_MOV M
         WHERE M.DT_LANC BETWEEN '${dtIni}' AND '${dtFim}'
         ORDER BY M.DT_LANC DESC, M.ID DESC`
      );

      let entradas = 0;
      let saidas = 0;
      for (const m of movs) {
        const v = Number(m.VALOR || 0);
        if (m.DC === 'C') entradas += v;
        else saidas += v;
      }

      return NextResponse.json({
        mode: 'fluxo',
        items: movs,
        summary: { entradas, saidas, saldo: entradas - saidas },
      });
    }

    // Default: Turnos (CAIXA_USUARIO)
    const turnos = await queryFirebird(
      `SELECT FIRST 100 CU.ID, CU.ID_USUARIO, COALESCE(U.USUARIO, 'OPERADOR') AS OPERADOR,
       CU.DATA_ABERTURA, CU.HORA_ABERTURA, CU.DATA_FECHAMENTO, CU.HORA_FECHAMENTO,
       CU.STATUS, CU.NOME_COMPUTADOR,
       (SELECT COALESCE(SUM(CF.VALOR), 0) FROM CAIXA_FECH_USUARIO CF WHERE CF.ID_CAIXA = CU.ID) AS TOTAL_FECHADO
       FROM CAIXA_USUARIO CU
       LEFT JOIN USUARIO U ON U.ID = CU.ID_USUARIO
       ORDER BY CU.ID DESC`
    );

    return NextResponse.json({ mode: 'turnos', turnos });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao consultar caixa/fluxo no HOST.FDB' },
      { status: 500 }
    );
  }
}
