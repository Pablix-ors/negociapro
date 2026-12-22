'use client';

import { hostFetch } from '@/lib/hostApi';

import React, { useEffect, useState } from 'react';
import { Printer, Search, Plus, Trash2, Tag } from 'lucide-react';

interface ProdLabel {
  ID_PRODUTO: number;
  PRODUTO: string;
  BARRAS: string;
  REFERENCIA: string;
  VALOR_VENDA: number;
}

interface QueueItem extends ProdLabel {
  qty: number;
}

const fmtBRL = (v: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);

export default function EtiquetasPage() {
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<ProdLabel[]>([]);
  const [queue, setQueue] = useState<QueueItem[]>([]);

  useEffect(() => {
    const t = setTimeout(async () => {
      const res = await hostFetch(`/api/host/etiquetas?search=${encodeURIComponent(search)}`, {
        cache: 'no-store',
      });
      const data = await res.json();
      setResults(data.produtos || []);
    }, 250);
    return () => clearTimeout(t);
  }, [search]);

  const addToQueue = (p: ProdLabel) => {
    setQueue((prev) => {
      const existing = prev.find((i) => i.ID_PRODUTO === p.ID_PRODUTO);
      if (existing) {
        return prev.map((i) => (i.ID_PRODUTO === p.ID_PRODUTO ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { ...p, qty: 1 }];
    });
  };

  const expandedLabels = queue.flatMap((item) =>
    Array.from({ length: Math.min(item.qty, 100) }, (_, idx) => ({ ...item, key: `${item.ID_PRODUTO}-${idx}` }))
  );

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-2.5">
            <Tag className="w-6 h-6 text-cyan-400" />
            <span>Impressão de Etiquetas (HOST.FDB)</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Selecione os produtos do estoque, defina a quantidade de etiquetas e imprima.
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          disabled={expandedLabels.length === 0}
          className="px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <Printer className="w-4 h-4" />
          <span>Imprimir ({expandedLabels.length} etiquetas)</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 print:hidden">
        {/* Busca */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar produto por nome, barras ou referência..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
            />
          </div>
          <div className="divide-y divide-slate-800 max-h-80 overflow-y-auto text-xs">
            {results.map((p) => (
              <div key={p.ID_PRODUTO} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-bold text-white truncate">{p.PRODUTO}</p>
                  <p className="text-slate-400 font-mono">
                    {p.BARRAS || p.REFERENCIA || `#${p.ID_PRODUTO}`} • {fmtBRL(p.VALOR_VENDA)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => addToQueue(p)}
                  className="px-3 py-1.5 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-300 font-bold flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Adicionar</span>
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Fila */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3">
          <h2 className="text-xs font-bold uppercase text-slate-400">Fila de Impressão</h2>
          <div className="divide-y divide-slate-800 max-h-80 overflow-y-auto text-xs">
            {queue.map((q) => (
              <div key={q.ID_PRODUTO} className="py-2.5 flex items-center justify-between gap-3">
                <span className="font-bold text-white truncate flex-1">{q.PRODUTO}</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={q.qty}
                  onChange={(e) =>
                    setQueue((prev) =>
                      prev.map((i) =>
                        i.ID_PRODUTO === q.ID_PRODUTO ? { ...i, qty: Math.max(1, Number(e.target.value)) } : i
                      )
                    )
                  }
                  className="w-16 px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-white text-center font-bold"
                />
                <button
                  type="button"
                  onClick={() => setQueue((prev) => prev.filter((i) => i.ID_PRODUTO !== q.ID_PRODUTO))}
                  className="p-1.5 rounded-lg bg-rose-500/10 text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            {queue.length === 0 && (
              <p className="py-10 text-center text-slate-500">Adicione produtos à fila para visualizar as etiquetas.</p>
            )}
          </div>
        </div>
      </div>

      {/* Pré-visualização / Área de Impressão */}
      {expandedLabels.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 print:grid-cols-3 print:gap-2">
          {expandedLabels.map((lbl) => (
            <div
              key={lbl.key}
              className="bg-white text-slate-900 rounded-xl p-3 border border-slate-300 flex flex-col justify-between min-h-[110px] print:rounded-none print:border-slate-400"
            >
              <p className="text-[11px] font-bold leading-tight line-clamp-2 uppercase">{lbl.PRODUTO}</p>
              <div className="flex items-end justify-between mt-2 pt-2 border-t border-slate-200">
                <span className="text-[10px] font-mono text-slate-600">
                  {lbl.BARRAS || lbl.REFERENCIA || `#${lbl.ID_PRODUTO}`}
                </span>
                <span className="text-lg font-black text-slate-950">{fmtBRL(lbl.VALOR_VENDA)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
