'use client';

import { hostFetch } from '@/lib/hostApi';

import React, { useEffect, useState, useCallback } from 'react';
import * as XLSX from 'xlsx';
import { DollarSign, Download, RefreshCw } from 'lucide-react';

interface FinItem {
  ID: number;
  DT_CONTA: string;
  DT_VENC: string;
  DT_QUITACAO?: string;
  VLR_CONTA: number;
  VLR_QUITACAO: number;
  SITUACAO: string;
  HISTORICO: string;
  NUMERO_DOCUMENTO: string;
  PARCEIRO: string;
}

const fmtBRL = (v: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);

const fmtDateBR = (iso?: string) => {
  if (!iso) return '-';
  const d = new Date(iso);
  return isNaN(d.getTime()) ? iso.slice(0, 10) : d.toLocaleDateString('pt-BR');
};

export default function FinanceiroPage() {
  const [kind, setKind] = useState<'receber' | 'pagar'>('receber');
  const [status, setStatus] = useState<'ABERTO' | 'VENCIDO' | 'QUITADO' | 'TODOS'>('ABERTO');
  const [items, setItems] = useState<FinItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await hostFetch(`/api/host/financeiro?kind=${kind}&status=${status}`, {
        cache: 'no-store',
      });
      const data = await res.json();
      setItems(data.items || []);
    } finally {
      setLoading(false);
    }
  }, [kind, status]);

  useEffect(() => {
    load();
  }, [load]);

  const totalSaldo = items.reduce(
    (acc, r) => acc + Math.max(0, Number(r.VLR_CONTA || 0) - Number(r.VLR_QUITACAO || 0)),
    0
  );

  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(items);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, kind === 'receber' ? 'ContasReceber' : 'ContasPagar');
    XLSX.writeFile(wb, `financeiro_${kind}_${status}.xlsx`);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-2.5">
            <DollarSign className="w-6 h-6 text-emerald-400" />
            <span>Financeiro (HOST.FDB)</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {items.length} títulos exibidos • Saldo total: <strong className="text-white">{fmtBRL(totalSaldo)}</strong>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportExcel}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Exportar Excel</span>
          </button>
          <button
            type="button"
            onClick={load}
            className="px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setKind('receber')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer ${
              kind === 'receber'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-900 text-slate-300 border border-slate-800'
            }`}
          >
            Contas a Receber
          </button>
          <button
            type="button"
            onClick={() => setKind('pagar')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer ${
              kind === 'pagar'
                ? 'bg-rose-600 text-white'
                : 'bg-slate-900 text-slate-300 border border-slate-800'
            }`}
          >
            Contas a Pagar
          </button>
        </div>

        <div className="flex items-center gap-2">
          {(['ABERTO', 'VENCIDO', 'QUITADO', 'TODOS'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatus(s)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                status === s
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-900 text-slate-300 border border-slate-800'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px] font-bold border-b border-slate-800">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">{kind === 'receber' ? 'Cliente' : 'Fornecedor'}</th>
                <th className="px-4 py-3">Histórico / Doc</th>
                <th className="px-4 py-3">Vencimento</th>
                <th className="px-4 py-3 text-right">Valor</th>
                <th className="px-4 py-3 text-right">Quitado</th>
                <th className="px-4 py-3">Situação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {items.map((r) => (
                <tr key={r.ID} className="hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-mono text-slate-400">#{r.ID}</td>
                  <td className="px-4 py-3 font-bold text-white">{r.PARCEIRO}</td>
                  <td className="px-4 py-3 text-slate-300 max-w-xs truncate">
                    {r.HISTORICO || r.NUMERO_DOCUMENTO || '-'}
                  </td>
                  <td className="px-4 py-3 text-slate-300">{fmtDateBR(r.DT_VENC)}</td>
                  <td className="px-4 py-3 text-right font-bold text-white">{fmtBRL(r.VLR_CONTA)}</td>
                  <td className="px-4 py-3 text-right text-slate-400">{fmtBRL(r.VLR_QUITACAO)}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        r.SITUACAO === 'ABERTO'
                          ? 'bg-amber-500/15 text-amber-400'
                          : 'bg-emerald-500/15 text-emerald-400'
                      }`}
                    >
                      {r.SITUACAO}
                    </span>
                  </td>
                </tr>
              ))}
              {!loading && items.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    Nenhum título encontrado.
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
