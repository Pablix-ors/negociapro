'use client';

import { hostFetch } from '@/lib/hostApi';

import React, { useEffect, useState, useCallback } from 'react';
import { ClipboardCheck, RefreshCw } from 'lucide-react';

interface Coleta {
  ID: number;
  NOME: string;
  DTHR_REGISTRO: string;
  QTD_ITENS: number;
  STATUS: string;
  DEPARTAMENTO: string;
}

interface ColetaItem {
  ID: number;
  ID_PRODUTO: number;
  BARRAS: string;
  PRODUTO: string;
  QUANTIDADE: number;
  ESTOQUE_SISTEMA: number;
  DIFERENCA: number;
  STATUS: string;
}

export default function ConferenciaPage() {
  const [coletas, setColetas] = useState<Coleta[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [items, setItems] = useState<ColetaItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await hostFetch('/api/host/conferencia', { cache: 'no-store' });
      const data = await res.json();
      const list: Coleta[] = data.coletas || [];
      setColetas(list);
      if (list.length > 0 && !selectedId) {
        setSelectedId(list[0].ID);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!selectedId) return;
    hostFetch(`/api/host/conferencia?id=${selectedId}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setItems(d.items || []));
  }, [selectedId]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-2.5">
            <ClipboardCheck className="w-6 h-6 text-cyan-400" />
            <span>Conferência & Coletor (HOST.FDB)</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Coletas de estoque e divergências registradas nas tabelas <code className="text-cyan-300">COLETOR</code> e <code className="text-cyan-300">COLETOR_ITENS</code>.
          </p>
        </div>

        <button
          type="button"
          onClick={load}
          className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Atualizar</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-2 h-fit">
          <h2 className="text-xs font-bold uppercase text-slate-400 px-2 pb-2 border-b border-slate-800">
            Coletas Registradas ({coletas.length})
          </h2>
          {coletas.length === 0 ? (
            <p className="text-xs text-slate-500 p-4 text-center">Nenhuma coleta encontrada no banco.</p>
          ) : (
            coletas.map((c) => (
              <button
                key={c.ID}
                type="button"
                onClick={() => setSelectedId(c.ID)}
                className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                  selectedId === c.ID
                    ? 'bg-cyan-600/15 border-cyan-500/40 text-white'
                    : 'bg-slate-950/60 border-slate-800/70 text-slate-300 hover:bg-slate-800/50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold truncate">#{c.ID} — {c.NOME || 'Coleta'}</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-cyan-300">
                    {c.STATUS}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  {c.QTD_ITENS || 0} itens • {c.DEPARTAMENTO || 'Geral'}
                </p>
              </button>
            ))
          )}
        </div>

        <div className="lg:col-span-2 bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px] font-bold border-b border-slate-800">
              <tr>
                <th className="px-4 py-3">Produto</th>
                <th className="px-4 py-3">Barras</th>
                <th className="px-4 py-3 text-right">Coletado</th>
                <th className="px-4 py-3 text-right">Sistema</th>
                <th className="px-4 py-3 text-right">Diferença</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {items.map((it) => {
                const dif = Number(it.QUANTIDADE || 0) - Number(it.ESTOQUE_SISTEMA || 0);
                return (
                  <tr key={it.ID} className="hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-bold text-white">{it.PRODUTO || `Produto #${it.ID_PRODUTO}`}</td>
                    <td className="px-4 py-3 font-mono text-slate-400">{it.BARRAS || '-'}</td>
                    <td className="px-4 py-3 text-right font-bold text-cyan-400">
                      {Number(it.QUANTIDADE || 0).toLocaleString('pt-BR')}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-300">
                      {Number(it.ESTOQUE_SISTEMA || 0).toLocaleString('pt-BR')}
                    </td>
                    <td className={`px-4 py-3 text-right font-black ${dif === 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                      {dif > 0 ? `+${dif}` : dif}
                    </td>
                  </tr>
                );
              })}
              {items.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                    Selecione uma coleta para visualizar os itens.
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
