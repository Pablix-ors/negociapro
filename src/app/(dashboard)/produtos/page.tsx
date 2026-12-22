'use client';

import { hostFetch } from '@/lib/hostApi';

import React, { useEffect, useState, useCallback } from 'react';
import * as XLSX from 'xlsx';
import { Package, Search, Download, AlertTriangle, RefreshCw } from 'lucide-react';

interface HostProduct {
  ID_PRODUTO: number;
  PRODUTO: string;
  BARRAS: string;
  REFERENCIA: string;
  ESTOQUE: number;
  MINIMO: number;
  VALOR_VENDA: number;
  CUSTO: number;
  MARGEM: number;
  NCM: string;
  UNIDADE_COMECIAL: string;
  STATUS: string;
}

const fmtBRL = (v: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);

export default function ProdutosPage() {
  const [items, setItems] = useState<HostProduct[]>([]);
  const [summary, setSummary] = useState({ total: 0, ativos: 0, estoqueBaixo: 0 });
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'low_stock' | 'inactive'>('all');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await hostFetch(`/api/host/products?search=${encodeURIComponent(search)}&filter=${filter}&limit=500`,
        { cache: 'no-store' }
      );
      const data = await res.json();
      setItems(data.items || []);
      if (data.summary) setSummary(data.summary);
    } finally {
      setLoading(false);
    }
  }, [search, filter]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(items);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Produtos');
    XLSX.writeFile(wb, `produtos_host_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-2.5">
            <Package className="w-6 h-6 text-blue-400" />
            <span>Produtos & Estoque (HOST.FDB)</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {summary.total} cadastrados • {summary.ativos} ativos •{' '}
            <span className="text-amber-400 font-bold">{summary.estoqueBaixo} abaixo do mínimo</span>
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

      {/* Filtros e Busca */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, código de barras, referência ou ID..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-sm text-white focus:outline-none focus:border-blue-500"
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {[
            { id: 'all', label: 'Todos' },
            { id: 'active', label: 'Ativos' },
            { id: 'low_stock', label: 'Estoque Baixo' },
            { id: 'inactive', label: 'Inativos' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id as typeof filter)}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-bold cursor-pointer ${
                filter === f.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tabela */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px] font-bold border-b border-slate-800">
              <tr>
                <th className="px-4 py-3">Cód</th>
                <th className="px-4 py-3">Produto</th>
                <th className="px-4 py-3">Barras / Ref</th>
                <th className="px-4 py-3 text-right">Estoque</th>
                <th className="px-4 py-3 text-right">Custo</th>
                <th className="px-4 py-3 text-right">Venda</th>
                <th className="px-4 py-3 text-right">Margem</th>
                <th className="px-4 py-3">NCM</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {items.map((p) => {
                const isLow = Number(p.MINIMO) > 0 && Number(p.ESTOQUE) <= Number(p.MINIMO);
                return (
                  <tr key={p.ID_PRODUTO} className="hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-mono text-slate-400">#{p.ID_PRODUTO}</td>
                    <td className="px-4 py-3 font-bold text-white max-w-xs truncate">{p.PRODUTO}</td>
                    <td className="px-4 py-3 text-slate-400 font-mono">
                      {p.BARRAS || p.REFERENCIA || '-'}
                    </td>
                    <td className="px-4 py-3 text-right font-bold">
                      <span className={isLow ? 'text-amber-400 inline-flex items-center gap-1' : 'text-slate-200'}>
                        {isLow && <AlertTriangle className="w-3 h-3" />}
                        {Number(p.ESTOQUE || 0).toLocaleString('pt-BR')} {p.UNIDADE_COMECIAL || 'UN'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-slate-400">{fmtBRL(p.CUSTO)}</td>
                    <td className="px-4 py-3 text-right font-bold text-emerald-400">
                      {fmtBRL(p.VALOR_VENDA)}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-300">
                      {Number(p.MARGEM || 0).toFixed(1)}%
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-400">{p.NCM || '-'}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          p.STATUS === 'ATIVO'
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : 'bg-slate-700 text-slate-300'
                        }`}
                      >
                        {p.STATUS || 'ATIVO'}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {!loading && items.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-slate-500">
                    Nenhum produto encontrado.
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
