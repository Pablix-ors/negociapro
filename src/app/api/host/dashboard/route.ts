import { NextRequest, NextResponse } from 'next/server';
import { queryFirebird } from '@/lib/firebird/client';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const days = Math.min(Math.max(Number(searchParams.get('days') || 30), 7), 365);

    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(endDate.getDate() - days);

    const fmtDate = (d: Date) =>
      `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
    const dtStart = fmtDate(startDate);
    const dtEnd = fmtDate(endDate);

    const [
      davSummary,
      nfceSummary,
      nfeSummary,
      osSummary,
      stockSummary,
      receivableSummary,
      payableSummary,
      dailySales,
      topProducts,
      topSellers,
      recentSales,
    ] = await Promise.all([
      queryFirebird<{ CNT: number; TOTAL: number; CUSTO: number }>(
        `SELECT COUNT(*) AS CNT, COALESCE(SUM(VALOR_FINAL), 0) AS TOTAL, COALESCE(SUM(TOTAL_CUSTOS), 0) AS CUSTO
         FROM DAV WHERE CUPOM_CANCELADO = 'N' AND STATUS_VENDA = 'F' AND DATA_VENDA BETWEEN '${dtStart}' AND '${dtEnd}'`
      ),
      queryFirebird<{ CNT: number; TOTAL: number }>(
        `SELECT COUNT(*) AS CNT, COALESCE(SUM(VALOR_FINAL), 0) AS TOTAL
         FROM NFCE WHERE (NFCE_STATUS = 'AUTORIZADO' OR NFCE_STATUS = 'CONTINGENCIA')
         AND COALESCE(IMPORTACAO_ORIGEM, '') NOT IN ('DAV', 'OS')
         AND DATA_VENDA BETWEEN '${dtStart}' AND '${dtEnd}'`
      ),
      queryFirebird<{ CNT: number; TOTAL: number }>(
        `SELECT COUNT(*) AS CNT, COALESCE(SUM(VALOR_FINAL), 0) AS TOTAL
         FROM NFE WHERE NFE_STATUS = 'AUTORIZADO' AND GERA_FINANCEIRO = 'S'
         AND DATA_VENDA BETWEEN '${dtStart}' AND '${dtEnd}'`
      ),
      queryFirebird<{ CNT: number; TOTAL: number }>(
        `SELECT COUNT(*) AS CNT, COALESCE(SUM(VALOR_FINAL), 0) AS TOTAL
         FROM ORDEM_SERVICO WHERE CANCELADO = 'N' AND SITUACAO = 'FINALIZADO'
         AND DATA_VENDA BETWEEN '${dtStart}' AND '${dtEnd}'`
      ),
      queryFirebird<{ TOTAL_ATIVOS: number; ESTOQUE_BAIXO: number; VALOR_ESTOQUE: number }>(
        `SELECT COUNT(*) AS TOTAL_ATIVOS,
         SUM(CASE WHEN COALESCE(ESTOQUE, 0) <= COALESCE(MINIMO, 0) AND COALESCE(MINIMO, 0) > 0 THEN 1 ELSE 0 END) AS ESTOQUE_BAIXO,
         COALESCE(SUM(CASE WHEN COALESCE(ESTOQUE, 0) > 0 THEN ESTOQUE * COALESCE(VALOR_VENDA, 0) ELSE 0 END), 0) AS VALOR_ESTOQUE
         FROM PRODUTOS WHERE COALESCE(STATUS, 'ATIVO') = 'ATIVO'`
      ),
      queryFirebird<{ ABERTO: number; VENCIDO: number }>(
        `SELECT COALESCE(SUM(VLR_CONTA - COALESCE(VLR_QUITACAO, 0)), 0) AS ABERTO,
         COALESCE(SUM(CASE WHEN DT_VENC < CURRENT_DATE THEN VLR_CONTA - COALESCE(VLR_QUITACAO, 0) ELSE 0 END), 0) AS VENCIDO
         FROM CONTAS_RECEBER WHERE SITUACAO = 'ABERTO'`
      ),
      queryFirebird<{ ABERTO: number; VENCIDO: number }>(
        `SELECT COALESCE(SUM(VLR_CONTA - COALESCE(VLR_QUITACAO, 0)), 0) AS ABERTO,
         COALESCE(SUM(CASE WHEN DT_VENC < CURRENT_DATE THEN VLR_CONTA - COALESCE(VLR_QUITACAO, 0) ELSE 0 END), 0) AS VENCIDO
         FROM CONTAS_PAGAR WHERE SITUACAO = 'ABERTO'`
      ),
      queryFirebird<{ DATA_VENDA: string; TOTAL: number; QTD: number }>(
        `SELECT DATA_VENDA, SUM(VALOR_FINAL) AS TOTAL, COUNT(*) AS QTD
         FROM DAV WHERE CUPOM_CANCELADO = 'N' AND STATUS_VENDA = 'F' AND DATA_VENDA BETWEEN '${dtStart}' AND '${dtEnd}'
         GROUP BY DATA_VENDA ORDER BY DATA_VENDA`
      ),
      queryFirebird<{ ID_PRODUTO: number; PRODUTO: string; QTD: number; TOTAL: number }>(
        `SELECT FIRST 8 DI.ID_PRODUTO, P.PRODUTO, SUM(DI.QUANTIDADE) AS QTD, SUM(DI.TOTAL_ITEM) AS TOTAL
         FROM DAV_ITENS DI
         INNER JOIN DAV D ON D.ID = DI.ID_DAV
         LEFT JOIN PRODUTOS P ON P.ID_PRODUTO = DI.ID_PRODUTO
         WHERE D.CUPOM_CANCELADO = 'N' AND D.STATUS_VENDA = 'F' AND COALESCE(DI.CANCELADO, 'N') = 'N'
         AND D.DATA_VENDA BETWEEN '${dtStart}' AND '${dtEnd}'
         GROUP BY DI.ID_PRODUTO, P.PRODUTO
         ORDER BY TOTAL DESC`
      ),
      queryFirebird<{ VENDEDOR: string; QTD: number; TOTAL: number }>(
        `SELECT FIRST 8 COALESCE(V.DESCRICAO, 'SEM VENDEDOR') AS VENDEDOR, COUNT(*) AS QTD, SUM(D.VALOR_FINAL) AS TOTAL
         FROM DAV D
         LEFT JOIN VENDEDOR V ON V.ID = D.ID_VENDEDOR
         WHERE D.CUPOM_CANCELADO = 'N' AND D.STATUS_VENDA = 'F'
         AND D.DATA_VENDA BETWEEN '${dtStart}' AND '${dtEnd}'
         GROUP BY V.DESCRICAO
         ORDER BY TOTAL DESC`
      ),
      queryFirebird<{ ID: number; DATA_VENDA: string; HORA_VENDA: string; NOME_CLIENTE: string; VALOR_FINAL: number; VENDEDOR: string }>(
        `SELECT FIRST 10 D.ID, D.DATA_VENDA, D.HORA_VENDA, COALESCE(C.CLIENTE, D.NOME_CLIENTE, 'CONSUMIDOR') AS NOME_CLIENTE,
         D.VALOR_FINAL, COALESCE(V.DESCRICAO, '') AS VENDEDOR
         FROM DAV D
         LEFT JOIN CLIENTES C ON C.ID_CLIENTE = D.ID_CLIENTE
         LEFT JOIN VENDEDOR V ON V.ID = D.ID_VENDEDOR
         WHERE D.CUPOM_CANCELADO = 'N' AND D.STATUS_VENDA = 'F'
         ORDER BY D.DATA_VENDA DESC, D.ID DESC`
      ),
    ]);

    const totalRevenue =
      Number(davSummary[0]?.TOTAL || 0) +
      Number(nfceSummary[0]?.TOTAL || 0) +
      Number(nfeSummary[0]?.TOTAL || 0) +
      Number(osSummary[0]?.TOTAL || 0);

    const totalCount =
      Number(davSummary[0]?.CNT || 0) +
      Number(nfceSummary[0]?.CNT || 0) +
      Number(nfeSummary[0]?.CNT || 0) +
      Number(osSummary[0]?.CNT || 0);

    const ticketMedio = totalCount > 0 ? totalRevenue / totalCount : 0;

    return NextResponse.json({
      periodDays: days,
      kpis: {
        totalRevenue,
        totalCount,
        ticketMedio,
        davTotal: Number(davSummary[0]?.TOTAL || 0),
        davCount: Number(davSummary[0]?.CNT || 0),
        davCost: Number(davSummary[0]?.CUSTO || 0),
        nfceTotal: Number(nfceSummary[0]?.TOTAL || 0),
        nfeTotal: Number(nfeSummary[0]?.TOTAL || 0),
        osTotal: Number(osSummary[0]?.TOTAL || 0),
        produtosAtivos: Number(stockSummary[0]?.TOTAL_ATIVOS || 0),
        estoqueBaixo: Number(stockSummary[0]?.ESTOQUE_BAIXO || 0),
        valorEstoque: Number(stockSummary[0]?.VALOR_ESTOQUE || 0),
        receberAberto: Number(receivableSummary[0]?.ABERTO || 0),
        receberVencido: Number(receivableSummary[0]?.VENCIDO || 0),
        pagarAberto: Number(payableSummary[0]?.ABERTO || 0),
        pagarVencido: Number(payableSummary[0]?.VENCIDO || 0),
      },
      dailySales,
      topProducts,
      topSellers,
      recentSales,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao carregar dashboard do HOST.FDB' },
      { status: 500 }
    );
  }
}
