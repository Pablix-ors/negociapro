import { NextRequest, NextResponse } from 'next/server';
import { queryFirebird } from '@/lib/firebird/client';

function toFbDate(iso: string): string {
  // YYYY-MM-DD -> DD.MM.YYYY
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return '01.01.2025';
  return `${d}.${m}.${y}`;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const report = searchParams.get('report') || 'estoque_posicao';
    const dtIni = toFbDate(searchParams.get('dtIni') || new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10));
    const dtFim = toFbDate(searchParams.get('dtFim') || new Date().toISOString().slice(0, 10));

    if (report === 'estoque_posicao') {
      const rows = await queryFirebird(
        `SELECT P.ID_PRODUTO AS CODIGO, P.BARRAS, P.PRODUTO, P.UNIDADE_COMECIAL AS UN,
         COALESCE(P.ESTOQUE, 0) AS ESTOQUE, COALESCE(P.MINIMO, 0) AS MINIMO,
         COALESCE(P.CUSTO, 0) AS CUSTO, COALESCE(P.VALOR_VENDA, 0) AS VALOR_VENDA,
         (COALESCE(P.ESTOQUE, 0) * COALESCE(P.CUSTO, 0)) AS TOTAL_CUSTO,
         (COALESCE(P.ESTOQUE, 0) * COALESCE(P.VALOR_VENDA, 0)) AS TOTAL_VENDA
         FROM PRODUTOS P
         WHERE COALESCE(P.STATUS, 'ATIVO') = 'ATIVO'
         ORDER BY P.PRODUTO`
      );
      return NextResponse.json({ report, rows });
    }

    if (report === 'produtos_sem_venda') {
      const rows = await queryFirebird(
        `SELECT P.ID_PRODUTO AS CODIGO, P.BARRAS, P.PRODUTO,
         COALESCE(P.ESTOQUE, 0) AS ESTOQUE, COALESCE(P.VALOR_VENDA, 0) AS VALOR_VENDA,
         (COALESCE(P.ESTOQUE, 0) * COALESCE(P.CUSTO, 0)) AS CAPITAL_PARADO
         FROM PRODUTOS P
         WHERE COALESCE(P.STATUS, 'ATIVO') = 'ATIVO'
         AND NOT EXISTS (
           SELECT 1 FROM DAV_ITENS DI
           INNER JOIN DAV D ON D.ID = DI.ID_DAV
           WHERE DI.ID_PRODUTO = P.ID_PRODUTO
           AND D.CUPOM_CANCELADO = 'N' AND D.STATUS_VENDA = 'F'
           AND COALESCE(DI.CANCELADO, 'N') = 'N'
           AND D.DATA_VENDA BETWEEN '${dtIni}' AND '${dtFim}'
         )
         ORDER BY CAPITAL_PARADO DESC, P.PRODUTO`
      );
      return NextResponse.json({ report, rows });
    }

    if (report === 'produtos_novos') {
      const rows = await queryFirebird(
        `SELECT P.ID_PRODUTO AS CODIGO, P.BARRAS, P.PRODUTO, P.DT_CADASTRO,
         COALESCE(P.ESTOQUE, 0) AS ESTOQUE, COALESCE(P.CUSTO, 0) AS CUSTO, COALESCE(P.VALOR_VENDA, 0) AS VALOR_VENDA
         FROM PRODUTOS P
         WHERE P.DT_CADASTRO BETWEEN '${dtIni}' AND '${dtFim}'
         ORDER BY P.DT_CADASTRO DESC, P.PRODUTO`
      );
      return NextResponse.json({ report, rows });
    }

    if (report === 'comissoes_vendedor') {
      const rows = await queryFirebird(
        `SELECT COALESCE(V.ID, 0) AS ID_VENDEDOR,
         COALESCE(V.DESCRICAO, 'SEM VENDEDOR') AS VENDEDOR,
         COUNT(D.ID) AS QTD_VENDAS,
         COALESCE(SUM(D.VALOR_FINAL), 0) AS TOTAL_VENDIDO,
         COALESCE(V.AVISTA, 0) AS PERC_AVISTA,
         COALESCE(SUM(D.VALOR_FINAL * COALESCE(V.AVISTA, 0) / 100), 0) AS COMISSAO_ESTIMADA
         FROM DAV D
         LEFT JOIN VENDEDOR V ON V.ID = D.ID_VENDEDOR
         WHERE D.CUPOM_CANCELADO = 'N' AND D.STATUS_VENDA = 'F'
         AND D.DATA_VENDA BETWEEN '${dtIni}' AND '${dtFim}'
         GROUP BY V.ID, V.DESCRICAO, V.AVISTA
         ORDER BY TOTAL_VENDIDO DESC`
      );
      return NextResponse.json({ report, rows });
    }

    if (report === 'clientes_devedores') {
      const rows = await queryFirebird(
        `SELECT C.ID_CLIENTE AS CODIGO, C.CLIENTE, C.CPF_CNPJ, C.CELULAR, C.MUNICIPIO,
         COUNT(CR.ID) AS QTD_TITULOS,
         SUM(CR.VLR_CONTA - COALESCE(CR.VLR_QUITACAO, 0)) AS SALDO_DEVEDOR,
         MIN(CR.DT_VENC) AS VENCIMENTO_MAIS_ANTIGO
         FROM CONTAS_RECEBER CR
         INNER JOIN CLIENTES C ON C.ID_CLIENTE = CR.ID_CLIENTE
         WHERE CR.SITUACAO = 'ABERTO'
         AND (CR.VLR_CONTA - COALESCE(CR.VLR_QUITACAO, 0)) > 0
         GROUP BY C.ID_CLIENTE, C.CLIENTE, C.CPF_CNPJ, C.CELULAR, C.MUNICIPIO
         ORDER BY SALDO_DEVEDOR DESC`
      );
      return NextResponse.json({ report, rows });
    }

    if (report === 'clientes_inativos') {
      const rows = await queryFirebird(
        `SELECT FIRST 300 C.ID_CLIENTE AS CODIGO, C.CLIENTE, C.CELULAR, C.MUNICIPIO,
         (SELECT MAX(D.DATA_VENDA) FROM DAV D WHERE D.ID_CLIENTE = C.ID_CLIENTE AND D.CUPOM_CANCELADO = 'N' AND D.STATUS_VENDA = 'F') AS ULTIMA_COMPRA
         FROM CLIENTES C
         WHERE COALESCE(C.STATUS, 'ATIVO') = 'ATIVO'
         AND NOT EXISTS (
           SELECT 1 FROM DAV D
           WHERE D.ID_CLIENTE = C.ID_CLIENTE
           AND D.CUPOM_CANCELADO = 'N' AND D.STATUS_VENDA = 'F'
           AND D.DATA_VENDA BETWEEN '${dtIni}' AND '${dtFim}'
         )
         ORDER BY C.CLIENTE`
      );
      return NextResponse.json({ report, rows });
    }

    if (report === 'curva_abc') {
      const rows = await queryFirebird<Record<string, unknown>>(
        `SELECT DI.ID_PRODUTO AS CODIGO, COALESCE(P.PRODUTO, 'PRODUTO') AS PRODUTO,
         SUM(DI.QUANTIDADE) AS QTD_VENDIDA,
         SUM(DI.TOTAL_ITEM) AS TOTAL_VENDIDO
         FROM DAV_ITENS DI
         INNER JOIN DAV D ON D.ID = DI.ID_DAV
         LEFT JOIN PRODUTOS P ON P.ID_PRODUTO = DI.ID_PRODUTO
         WHERE D.CUPOM_CANCELADO = 'N' AND D.STATUS_VENDA = 'F' AND COALESCE(DI.CANCELADO, 'N') = 'N'
         AND D.DATA_VENDA BETWEEN '${dtIni}' AND '${dtFim}'
         GROUP BY DI.ID_PRODUTO, P.PRODUTO
         ORDER BY TOTAL_VENDIDO DESC`
      );
      const grandTotal = rows.reduce((acc, r) => acc + Number(r.TOTAL_VENDIDO || 0), 0);
      let accPct = 0;
      const enriched = rows.map((r) => {
        const val = Number(r.TOTAL_VENDIDO || 0);
        const pct = grandTotal > 0 ? (val / grandTotal) * 100 : 0;
        accPct += pct;
        const classe = accPct <= 80 ? 'A' : accPct <= 95 ? 'B' : 'C';
        return {
          ...r,
          PARTICIPACAO_PCT: Number(pct.toFixed(2)),
          ACUMULADO_PCT: Number(accPct.toFixed(2)),
          CLASSE: classe,
        };
      });
      return NextResponse.json({ report, rows: enriched });
    }

    if (report === 'comissao_produto_vendedor') {
      const rows = await queryFirebird(
        `SELECT COALESCE(V.DESCRICAO, 'SEM VENDEDOR') AS VENDEDOR,
         P.ID_PRODUTO AS CODIGO, P.PRODUTO,
         SUM(DI.QUANTIDADE) AS QTD,
         SUM(DI.TOTAL_ITEM) AS TOTAL_VENDIDO,
         COALESCE(P.COMISSAO_VISTA, 0) AS PERC_COMISSAO,
         SUM(DI.TOTAL_ITEM * COALESCE(P.COMISSAO_VISTA, 0) / 100) AS COMISSAO
         FROM DAV_ITENS DI
         INNER JOIN DAV D ON D.ID = DI.ID_DAV
         LEFT JOIN VENDEDOR V ON V.ID = D.ID_VENDEDOR
         LEFT JOIN PRODUTOS P ON P.ID_PRODUTO = DI.ID_PRODUTO
         WHERE D.CUPOM_CANCELADO = 'N' AND D.STATUS_VENDA = 'F' AND COALESCE(DI.CANCELADO, 'N') = 'N'
         AND D.DATA_VENDA BETWEEN '${dtIni}' AND '${dtFim}'
         GROUP BY V.DESCRICAO, P.ID_PRODUTO, P.PRODUTO, P.COMISSAO_VISTA
         ORDER BY TOTAL_VENDIDO DESC`
      );
      return NextResponse.json({ report, rows });
    }

    if (report === 'comissao_produto_tecnico') {
      const rows = await queryFirebird(
        `SELECT COALESCE(U.USUARIO, 'TECNICO #' || CAST(OIT.ID_TECNICO AS VARCHAR(10))) AS TECNICO,
         P.ID_PRODUTO AS CODIGO, COALESCE(P.PRODUTO, 'SERVICO/PECA') AS PRODUTO,
         SUM(OI.QUANTIDADE) AS QTD,
         SUM(OI.TOTAL_ITEM) AS TOTAL_OS
         FROM ORDEM_SERVICO_ITEM_TECNICOS OIT
         INNER JOIN ORDEM_SERVICO_ITENS OI ON OI.ID = OIT.ID_ORDEM_SERVICO_ITEM
         INNER JOIN ORDEM_SERVICO O ON O.ID = OI.ID_ORDEM_SERVICO
         LEFT JOIN PRODUTOS P ON P.ID_PRODUTO = OI.ID_PRODUTO
         LEFT JOIN USUARIO U ON U.ID = OIT.ID_TECNICO
         WHERE O.CANCELADO = 'N' AND O.SITUACAO = 'FINALIZADO'
         AND O.DATA_VENDA BETWEEN '${dtIni}' AND '${dtFim}'
         GROUP BY U.USUARIO, OIT.ID_TECNICO, P.ID_PRODUTO, P.PRODUTO
         ORDER BY TOTAL_OS DESC`
      );
      return NextResponse.json({ report, rows });
    }

    if (report === 'vendas_por_forma_pgto') {
      const rows = await queryFirebird(
        `SELECT TP.ID_TIPO_PAGAMENTO,
         COUNT(DISTINCT TP.ID_VENDA_CABECALHO) AS QTD_VENDAS,
         SUM(TP.VALOR) AS TOTAL_RECEBIDO
         FROM DAV_TOTAL_TIPO_PGTO TP
         INNER JOIN DAV D ON D.ID = TP.ID_VENDA_CABECALHO
         WHERE D.CUPOM_CANCELADO = 'N' AND D.STATUS_VENDA = 'F' AND COALESCE(TP.ESTORNO, 'N') = 'N'
         AND D.DATA_VENDA BETWEEN '${dtIni}' AND '${dtFim}'
         GROUP BY TP.ID_TIPO_PAGAMENTO
         ORDER BY TOTAL_RECEBIDO DESC`
      );
      return NextResponse.json({ report, rows });
    }

    if (report === 'xml_notas') {
      const rows = await queryFirebird(
        `SELECT 'NFCE' AS MODELO, N.ID, N.NFCE_NUMERO AS NUMERO, N.DATA_VENDA,
         COALESCE(C.CLIENTE, N.NOME_CLIENTE, 'CONSUMIDOR') AS CLIENTE,
         N.VALOR_FINAL, N.NFCE_STATUS AS STATUS
         FROM NFCE N LEFT JOIN CLIENTES C ON C.ID_CLIENTE = N.ID_CLIENTE
         WHERE N.DATA_VENDA BETWEEN '${dtIni}' AND '${dtFim}'
         UNION ALL
         SELECT 'NFE' AS MODELO, N2.ID, N2.NFE_NUMERO AS NUMERO, N2.DATA_VENDA,
         COALESCE(C2.CLIENTE, 'DESTINATARIO') AS CLIENTE,
         N2.VALOR_FINAL, N2.NFE_STATUS AS STATUS
         FROM NFE N2 LEFT JOIN CLIENTES C2 ON C2.ID_CLIENTE = N2.ID_CLIENTE
         WHERE N2.DATA_VENDA BETWEEN '${dtIni}' AND '${dtFim}'
         ORDER BY 4 DESC, 2 DESC`
      );
      return NextResponse.json({ report, rows });
    }

    return NextResponse.json({ error: 'Relatório não encontrado.' }, { status: 400 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao gerar relatório do HOST.FDB' },
      { status: 500 }
    );
  }
}
