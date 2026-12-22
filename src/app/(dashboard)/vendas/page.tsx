'use client';

import { hostFetch } from '@/lib/hostApi';

import React, { useEffect, useState, useCallback } from 'react';
import { ShoppingCart, Search, Eye, X, RefreshCw } from 'lucide-react';

interface SaleRow {
  ID: number;
  NUMERO: number;
  DATA_VENDA: string;
  HORA_VENDA?: string;
  CLIENTE: string;
  VALOR_FINAL: number;
  DESCONTO?: number;
  VENDEDOR?: string;
  STATUS?: string;
  STATUS_VENDA?: string;
  CUPOM_CANCELADO?: string;
}

interface SaleItem {
  ID: number;
  ID_PRODUTO: number;
  PRODUTO: string;
  QUANTIDADE: number;
  VALOR_UNITARIO: number;
  TOTAL_ITEM?: number;
  VALOR_TOTAL?: number;
}

const fmtBRL = (v: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);

const fmtDateBR = (iso?: string) => {
  if (!iso) return '-';
  const d = new Date(iso);
  return isNaN(d.getTime()) ? iso.slice(0, 10) : d.toLocaleDateString('pt-BR');
};

export default function VendasPage() {
  const [type, setType] = useState<'DAV' | 'NFCE' | 'NFE' | 'OS' | 'ORCAMENTO'>('DAV');
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState<SaleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<SaleRow | null>(null);
  const [items, setItems] = useState<SaleItem[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await hostFetch(`/api/host/sales?type=${type}&search=${encodeURIComponent(search)}`,
        { cache: 'no-store' }
      );
      const data = await res.json();
      setRows(data.items || []);
    } finally {
      setLoading(false);
    }
  }, [type, search]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const openDetail = async (row: SaleRow) => {
    setSelected(row);
    setItems([]);
    const res = await hostFetch(`/api/host/sales?type=${type}&detailId=${row.ID}`, { cache: 'no-store' });
    const data = await res.json();
    setItems(data.items || []);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-2.5">
            <ShoppingCart className="w-6 h-6 text-amber-400" />
            <span>Vendas, Notas & Orçamentos (HOST.FDB)</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Consulta unificada de DAV, NFC-e, NF-e, Ordens de Serviço e Orçamentos.
          </p>
        </div>

        <button
          type="button"
          onClick={load}
          className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 flex items-center gap-2 self-start cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Atualizar</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-col md:flex-row gap-3 justify-between">
        <div className="flex items-center gap-2 flex-wrap">
          {[
            { id: 'DAV', label: 'DAV / Vendas' },
            { id: 'NFCE', label: 'NFC-e' },
            { id: 'NFE', label: 'NF-e' },
            { id: 'OS', label: 'Ordem de Serviço' },
            { id: 'ORCAMENTO', label: 'Orçamentos' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setType(t.id as typeof type)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer ${
                type === t.id
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                  : 'bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente ou número..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-sm text-white focus:outline-none focus:border-blue-500"
          />
        </div>
      </div>

      {/* Tabela */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px] font-bold border-b border-slate-800">
              <tr>
                <th className="px-4 py-3">Nº</th>
                <th className="px-4 py-3">Data</th>
                <th className="px-4 py-3">Cliente</th>
                <th className="px-4 py-3">Vendedor</th>
                <th className="px-4 py-3 text-right">Valor Final</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Itens</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {rows.map((r) => (
                <tr key={r.ID} className="hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-mono text-slate-300">#{r.NUMERO || r.ID}</td>
                  <td className="px-4 py-3 text-slate-300">
                    {fmtDateBR(r.DATA_VENDA)} {r.HORA_VENDA || ''}
                  </td>
                  <td className="px-4 py-3 font-bold text-white">{r.CLIENTE}</td>
                  <td className="px-4 py-3 text-slate-400">{r.VENDEDOR || '-'}</td>
                  <td className="px-4 py-3 text-right font-black text-emerald-400">
                    {fmtBRL(r.VALOR_FINAL)}
                  </td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-300">
                      {r.CUPOM_CANCELADO === 'S'
                        ? 'CANCELADO'
                        : r.STATUS || (r.STATUS_VENDA === 'F' ? 'FINALIZADO' : r.STATUS_VENDA || 'OK')}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {(type === 'DAV' || type === 'OS' || type === 'ORCAMENTO') && (
                      <button
                        type="button"
                        onClick={() => openDetail(r)}
                        className="px-2.5 py-1 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Ver</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    Nenhum registro encontrado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal de itens */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-2xl w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-black text-white">
                  {type} #{selected.NUMERO || selected.ID} — {selected.CLIENTE}
                </h3>
                <p className="text-xs text-slate-400">Total: {fmtBRL(selected.VALOR_FINAL)}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-slate-800 text-xs">
              {items.length === 0 ? (
                <p className="py-6 text-center text-slate-500">Carregando itens...</p>
              ) : (
                items.map((it) => (
                  <div key={it.ID} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-white truncate">{it.PRODUTO || `Produto #${it.ID_PRODUTO}`}</p>
                      <p className="text-slate-400">
                        {Number(it.QUANTIDADE).toLocaleString('pt-BR')} × {fmtBRL(it.VALOR_UNITARIO)}
                      </p>
                    </div>
                    <span className="font-black text-emerald-400 shrink-0">
                      {fmtBRL(it.TOTAL_ITEM ?? it.VALOR_TOTAL ?? 0)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
