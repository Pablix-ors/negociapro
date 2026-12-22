import { NextResponse } from 'next/server';
import { queryFirebird } from '@/lib/firebird/client';

export interface HostNotification {
  id: string;
  type: 'PAGAR_VENCIDO' | 'PAGAR_HOJE' | 'RECEBER_VENCIDO' | 'RECEBER_HOJE' | 'XML_MENSAL' | 'ESTOQUE_BAIXO';
  severity: 'danger' | 'warning' | 'info';
  title: string;
  message: string;
  link: string;
  timestamp: string;
}

const fmtBRL = (v: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);

export async function GET() {
  try {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const mm = String(month).padStart(2, '0');
    const lastDay = new Date(year, month, 0).getDate();
    const dtIni = `01.${mm}.${year}`;
    const dtFim = `${String(lastDay).padStart(2, '0')}.${mm}.${year}`;

    const [pagarVenc, pagarHoje, receberVenc, receberHoje, xmlCounts, estoqueBaixo] =
      await Promise.all([
        queryFirebird<{ QTD: number; TOTAL: number }>(
          `SELECT COUNT(*) AS QTD, COALESCE(SUM(VLR_CONTA - COALESCE(VLR_QUITACAO, 0)), 0) AS TOTAL
           FROM CONTAS_PAGAR
           WHERE SITUACAO = 'ABERTO' AND DT_VENC < CURRENT_DATE`
        ),
        queryFirebird<{ QTD: number; TOTAL: number }>(
          `SELECT COUNT(*) AS QTD, COALESCE(SUM(VLR_CONTA - COALESCE(VLR_QUITACAO, 0)), 0) AS TOTAL
           FROM CONTAS_PAGAR
           WHERE SITUACAO = 'ABERTO' AND DT_VENC BETWEEN CURRENT_DATE AND CURRENT_DATE + 3`
        ),
        queryFirebird<{ QTD: number; TOTAL: number }>(
          `SELECT COUNT(*) AS QTD, COALESCE(SUM(VLR_CONTA - COALESCE(VLR_QUITACAO, 0)), 0) AS TOTAL
           FROM CONTAS_RECEBER
           WHERE SITUACAO = 'ABERTO' AND DT_VENC < CURRENT_DATE`
        ),
        queryFirebird<{ QTD: number; TOTAL: number }>(
          `SELECT COUNT(*) AS QTD, COALESCE(SUM(VLR_CONTA - COALESCE(VLR_QUITACAO, 0)), 0) AS TOTAL
           FROM CONTAS_RECEBER
           WHERE SITUACAO = 'ABERTO' AND DT_VENC BETWEEN CURRENT_DATE AND CURRENT_DATE + 3`
        ),
        queryFirebird<{ QTD_NFCE: number; QTD_NFE: number }>(
          `SELECT
            (SELECT COUNT(*) FROM NFCE WHERE COALESCE(NFCE_DATA_EMISSAO, DATA_VENDA) BETWEEN '${dtIni}' AND '${dtFim}') AS QTD_NFCE,
            (SELECT COUNT(*) FROM NFE WHERE COALESCE(NFE_DATA_EMISSAO, DATA_VENDA) BETWEEN '${dtIni}' AND '${dtFim}') AS QTD_NFE
           FROM RDB$DATABASE`
        ),
        queryFirebird<{ QTD: number }>(
          `SELECT COUNT(*) AS QTD
           FROM PRODUTOS
           WHERE COALESCE(STATUS, 'ATIVO') = 'ATIVO'
           AND COALESCE(MINIMO, 0) > 0 AND COALESCE(ESTOQUE, 0) <= COALESCE(MINIMO, 0)`
        ),
      ]);

    const notifications: HostNotification[] = [];
    const ts = now.toISOString();

    const pVencQtd = Number(pagarVenc[0]?.QTD || 0);
    const pVencTot = Number(pagarVenc[0]?.TOTAL || 0);
    if (pVencQtd > 0) {
      notifications.push({
        id: `pagar-vencido-${pVencQtd}-${Math.round(pVencTot)}`,
        type: 'PAGAR_VENCIDO',
        severity: 'danger',
        title: `${pVencQtd} Conta(s) a Pagar Vencida(s)`,
        message: `Total em atraso: ${fmtBRL(pVencTot)}. Verifique o financeiro para evitar juros.`,
        link: '/financeiro',
        timestamp: ts,
      });
    }

    const pHojeQtd = Number(pagarHoje[0]?.QTD || 0);
    const pHojeTot = Number(pagarHoje[0]?.TOTAL || 0);
    if (pHojeQtd > 0) {
      notifications.push({
        id: `pagar-hoje-${pHojeQtd}-${Math.round(pHojeTot)}`,
        type: 'PAGAR_HOJE',
        severity: 'warning',
        title: `${pHojeQtd} Conta(s) a Pagar até 3 dias`,
        message: `Vencimentos próximos totalizando ${fmtBRL(pHojeTot)}.`,
        link: '/financeiro',
        timestamp: ts,
      });
    }

    const rVencQtd = Number(receberVenc[0]?.QTD || 0);
    const rVencTot = Number(receberVenc[0]?.TOTAL || 0);
    if (rVencQtd > 0) {
      notifications.push({
        id: `receber-vencido-${rVencQtd}-${Math.round(rVencTot)}`,
        type: 'RECEBER_VENCIDO',
        severity: 'warning',
        title: `${rVencQtd} Título(s) de Clientes Vencido(s)`,
        message: `Total a receber em atraso: ${fmtBRL(rVencTot)}.`,
        link: '/financeiro',
        timestamp: ts,
      });
    }

    const rHojeQtd = Number(receberHoje[0]?.QTD || 0);
    const rHojeTot = Number(receberHoje[0]?.TOTAL || 0);
    if (rHojeQtd > 0) {
      notifications.push({
        id: `receber-hoje-${rHojeQtd}-${Math.round(rHojeTot)}`,
        type: 'RECEBER_HOJE',
        severity: 'info',
        title: `${rHojeQtd} Recebimento(s) Próximo(s)`,
        message: `Clientes com vencimento até 3 dias: ${fmtBRL(rHojeTot)}.`,
        link: '/financeiro',
        timestamp: ts,
      });
    }

    const qtdNfce = Number(xmlCounts[0]?.QTD_NFCE || 0);
    const qtdNfe = Number(xmlCounts[0]?.QTD_NFE || 0);
    const totalNotas = qtdNfce + qtdNfe;
    if (totalNotas > 0) {
      notifications.push({
        id: `xml-mes-${year}-${mm}-${totalNotas}`,
        type: 'XML_MENSAL',
        severity: 'info',
        title: `XMLs de ${mm}/${year} prontos para Contabilidade`,
        message: `${totalNotas} nota(s) emitida(s) (${qtdNfce} NFC-e, ${qtdNfe} NF-e). Clique para baixar ou enviar.`,
        link: '/xmls',
        timestamp: ts,
      });
    }

    const estQtd = Number(estoqueBaixo[0]?.QTD || 0);
    if (estQtd > 0) {
      notifications.push({
        id: `estoque-baixo-${estQtd}`,
        type: 'ESTOQUE_BAIXO',
        severity: 'warning',
        title: `${estQtd} Produto(s) com Estoque Baixo`,
        message: `Itens atingiram ou ficaram abaixo do estoque mínimo cadastrado.`,
        link: '/produtos',
        timestamp: ts,
      });
    }

    return NextResponse.json({ notifications });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        notifications: [],
        error: err instanceof Error ? err.message : 'Erro ao gerar notificações.',
      },
      { status: 500 }
    );
  }
}
