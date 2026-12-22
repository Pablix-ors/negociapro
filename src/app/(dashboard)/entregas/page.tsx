'use client';

import { hostFetch } from '@/lib/hostApi';

import React, { useEffect, useState, useCallback } from 'react';
import { Truck, Eye, X, RefreshCw } from 'lucide-react';

interface Entrega {
  ID: number;
  ID_ORIGEM: number;
  TIPO_ORIGEM: string;
  DT_EMISSAO: string;
  VALOR_VENDA: number;
  SITUACAO: string;
  CLIENTE: string;
  CELULAR: string;
  MUNICIPIO: string;
  OPERADOR: string;
}

interface EntregaItem {
  ID: number;
  PRODUTO: string;
  QUANTIDADE: number;
  ENTREGUE: number;
  RETIRADA: number;
  SALDO: number;
}

const fmtBRL = (v: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);

const fmtDateBR = (iso?: string) => {
  if (!iso) return '-';
  const d = new Date(iso);
  return isNaN(d.getTime()) ? iso.slice(0, 10) : d.toLocaleDateString('pt-BR');
};

export default function EntregasPage() {
  const [status, setStatus] = useState<'TODOS' | 'PENDENTE' | 'FINALIZADO'>('TODOS');
  const [entregas, setEntregas] = useState<Entrega[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Entrega | null>(null);
  const [items, setItems] = useState<EntregaItem[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await hostFetch(`/api/host/entregas?status=${status}`, { cache: 'no-store' });
      const data = await res.json();
      setEntregas(data.entregas || []);
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    load();
  }, [load]);

  const openItems = async (e: Entrega) => {
    setSelected(e);
    setItems([]);
    const res = await hostFetch(`/api/host/entregas?id=${e.ID}`, { cache: 'no-store' });
    const data = await res.json();
    setItems(data.items || []);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-2.5">
            <Truck className="w-6 h-6 text-amber-400" />
            <span>Expedição & Entregas (R02)</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Controle de entregas e saldos pendentes nas tabelas <code className="text-amber-300">ENTREGA</code> e <code className="text-amber-300">ENTREGA_ITENS</code>.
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

      <div className="flex items-center gap-2">
        {(['TODOS', 'PENDENTE', 'FINALIZADO'] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatus(s)}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              status === s
                ? 'bg-amber-600 text-white'
                : 'bg-slate-900 text-slate-300 border border-slate-800'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px] font-bold border-b border-slate-800">
            <tr>
              <th className="px-4 py-3">ID</th>
              <th className="px-4 py-3">Origem</th>
              <th className="px-4 py-3">Data</th>
              <th className="px-4 py-3">Cliente</th>
              <th className="px-4 py-3">Cidade</th>
              <th className="px-4 py-3 text-right">Valor</th>
              <th className="px-4 py-3">Situação</th>
              <th className="px-4 py-3 text-right">Itens</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {entregas.map((e) => (
              <tr key={e.ID} className="hover:bg-slate-800/40">
                <td className="px-4 py-3 font-mono text-slate-400">#{e.ID}</td>
                <td className="px-4 py-3 text-slate-300">
                  {e.TIPO_ORIGEM || 'DAV'} #{e.ID_ORIGEM}
                </td>
                <td className="px-4 py-3 text-slate-300">{fmtDateBR(e.DT_EMISSAO)}</td>
                <td className="px-4 py-3 font-bold text-white">{e.CLIENTE}</td>
                <td className="px-4 py-3 text-slate-400">{e.MUNICIPIO || '-'}</td>
                <td className="px-4 py-3 text-right font-bold text-emerald-400">
                  {fmtBRL(e.VALOR_VENDA)}
                </td>
                <td className="px-4 py-3">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-amber-300">
                    {e.SITUACAO}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => openItems(e)}
                    className="px-2.5 py-1 rounded-lg bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Ver</span>
                  </button>
                </td>
              </tr>
            ))}
            {!loading && entregas.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                  Nenhuma entrega encontrada.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-2xl w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-black text-white">
                  Entrega #{selected.ID} — {selected.CLIENTE}
                </h3>
                <p className="text-xs text-slate-400">Situação: {selected.SITUACAO}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="divide-y divide-slate-800 text-xs max-h-80 overflow-y-auto">
              {items.map((it) => (
                <div key={it.ID} className="py-2.5 flex items-center justify-between gap-4">
                  <span className="font-bold text-white flex-1 truncate">{it.PRODUTO}</span>
                  <span className="text-slate-400">Qtd: {Number(it.QUANTIDADE)}</span>
                  <span className="text-emerald-400">Entregue: {Number(it.ENTREGUE)}</span>
                  <span className="text-amber-400 font-bold">Saldo: {Number(it.SALDO)}</span>
                </div>
              ))}
              {items.length === 0 && (
                <p className="py-6 text-center text-slate-500">Sem itens nesta entrega.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
