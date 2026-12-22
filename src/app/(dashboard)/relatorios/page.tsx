'use client';

import { hostFetch } from '@/lib/hostApi';

import React, { useEffect, useState, useCallback } from 'react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { BarChart3, Download, FileText, Printer, RefreshCw } from 'lucide-react';

const REPORT_TYPES = [
  { id: 'estoque_posicao', label: 'Posição Atual de Estoque', desc: 'Custo total, valor de venda e estoque mínimo' },
  { id: 'produtos_sem_venda', label: 'Produtos Sem Vendas no Período', desc: 'Identifica capital parado no estoque' },
  { id: 'produtos_novos', label: 'Produtos Novos Cadastrados', desc: 'Itens cadastrados no intervalo de datas' },
  { id: 'curva_abc', label: 'Curva ABC de Produtos', desc: 'Ranking de faturamento por classe A (80%), B (15%) e C (5%)' },
  { id: 'comissoes_vendedor', label: 'Comissões por Vendedor (R04)', desc: 'Total vendido e comissão estimada por vendedor' },
  { id: 'comissao_produto_vendedor', label: 'Comissão de Produto por Vendedor (R04)', desc: 'Detalhamento item a item vendido por vendedor' },
  { id: 'comissao_produto_tecnico', label: 'Comissão de Produto por Técnico (R04)', desc: 'Peças e serviços executados por técnico nas OS' },
  { id: 'vendas_por_forma_pgto', label: 'Vendas por Forma de Pagamento (R01)', desc: 'Resumo consolidado por tipo de pagamento' },
  { id: 'xml_notas', label: 'Notas Fiscais NFC-e / NF-e (P104)', desc: 'Relação de notas emitidas no período para conferência/XML' },
  { id: 'clientes_devedores', label: 'Clientes Devedores (R05)', desc: 'Saldo em aberto e título mais antigo em Contas a Receber' },
  { id: 'clientes_inativos', label: 'Clientes Sem Compras no Período', desc: 'Base para reativação comercial' },
];

export default function RelatoriosPage() {
  const [report, setReport] = useState('estoque_posicao');
  const [dtIni, setDtIni] = useState(
    new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10)
  );
  const [dtFim, setDtFim] = useState(new Date().toISOString().slice(0, 10));
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await hostFetch(`/api/host/reports?report=${report}&dtIni=${dtIni}&dtFim=${dtFim}`,
        { cache: 'no-store' }
      );
      const data = await res.json();
      setRows(data.rows || []);
    } finally {
      setLoading(false);
    }
  }, [report, dtIni, dtFim]);

  useEffect(() => {
    load();
  }, [load]);

  const columns = rows.length > 0 ? Object.keys(rows[0]) : [];

  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Relatorio');
    XLSX.writeFile(wb, `relatorio_${report}_${dtIni}_${dtFim}.xlsx`);
  };

  const exportPDF = () => {
    const doc = new jsPDF({ orientation: columns.length > 6 ? 'landscape' : 'portrait' });
    const title = REPORT_TYPES.find((r) => r.id === report)?.label || 'Relatório HostPro';

    doc.setFontSize(14);
    doc.text(`HostPro - ${title}`, 14, 15);
    doc.setFontSize(9);
    doc.setTextColor(100);
    doc.text(`Período: ${dtIni} até ${dtFim} • Total de registros: ${rows.length}`, 14, 21);

    const body = rows.map((row) =>
      columns.map((col) => {
        const val = row[col];
        if (typeof val === 'number') {
          return Number.isInteger(val)
            ? val.toLocaleString('pt-BR')
            : val.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        }
        return String(val ?? '-');
      })
    );

    autoTable(doc, {
      startY: 26,
      head: [columns],
      body,
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [37, 99, 235] },
    });

    doc.save(`relatorio_${report}_${dtIni}_${dtFim}.pdf`);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-2.5">
            <BarChart3 className="w-6 h-6 text-blue-400" />
            <span>Relatórios Gerenciais (Estilo AuxiliarHost)</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Consultas diretas no <code className="text-blue-300">HOST.FDB</code> com exportação para Excel e impressão.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportExcel}
            disabled={rows.length === 0}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>Excel</span>
          </button>
          <button
            type="button"
            onClick={exportPDF}
            disabled={rows.length === 0}
            className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <FileText className="w-4 h-4" />
            <span>PDF</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 flex items-center gap-2 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Imprimir</span>
          </button>
        </div>
      </div>

      {/* Seletor de Relatório + Datas */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
        <div className="md:col-span-2">
          <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
            Modelo de Relatório
          </label>
          <select
            value={report}
            onChange={(e) => setReport(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
          >
            {REPORT_TYPES.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Data Inicial</label>
          <input
            type="date"
            value={dtIni}
            onChange={(e) => setDtIni(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
          />
        </div>

        <div className="flex gap-2 items-end">
          <div className="flex-1">
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Data Final</label>
            <input
              type="date"
              value={dtFim}
              onChange={(e) => setDtFim(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
            />
          </div>
          <button
            type="button"
            onClick={load}
            className="px-3.5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Resultado */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <span>{REPORT_TYPES.find((r) => r.id === report)?.desc}</span>
          <span className="font-bold text-white">{rows.length} registros</span>
        </div>
        <div className="overflow-x-auto max-h-[600px]">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/90 text-slate-400 uppercase text-[10px] font-bold border-b border-slate-800 sticky top-0">
              <tr>
                {columns.map((col) => (
                  <th key={col} className="px-4 py-3 whitespace-nowrap">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {rows.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-800/40">
                  {columns.map((col) => {
                    const val = row[col];
                    const formatted =
                      typeof val === 'number'
                        ? Number.isInteger(val)
                          ? val.toLocaleString('pt-BR')
                          : val.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                        : String(val ?? '-');
                    return (
                      <td key={col} className="px-4 py-2.5 whitespace-nowrap text-slate-200">
                        {formatted}
                      </td>
                    );
                  })}
                </tr>
              ))}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={Math.max(columns.length, 1)} className="px-4 py-10 text-center text-slate-500">
                    Nenhum registro encontrado para este relatório no período.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
