'use client';

import { hostFetch } from '@/lib/hostApi';

import React, { useEffect, useState, useCallback } from 'react';
import * as XLSX from 'xlsx';
import { Users, Search, Download, RefreshCw } from 'lucide-react';

interface HostCustomer {
  ID_CLIENTE: number;
  CLIENTE: string;
  FANTASIA: string;
  CPF_CNPJ: string;
  FONE: string;
  CELULAR: string;
  MUNICIPIO: string;
  UF: string;
  STATUS: string;
  BLOQUEADO: string;
  SALDO_DEVEDOR: number;
  ULTIMA_COMPRA: string;
}

const fmtBRL = (v: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);

const fmtDateBR = (iso?: string) => {
  if (!iso) return '-';
  const d = new Date(iso);
  return isNaN(d.getTime()) ? '-' : d.toLocaleDateString('pt-BR');
};

export default function ClientesPage() {
  const [items, setItems] = useState<HostCustomer[]>([]);
  const [summary, setSummary] = useState({ total: 0, ativos: 0, bloqueados: 0 });
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'debtors' | 'blocked'>('all');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await hostFetch(`/api/host/customers?search=${encodeURIComponent(search)}&filter=${filter}&limit=120`,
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
    XLSX.utils.book_append_sheet(wb, ws, 'Clientes');
    XLSX.writeFile(wb, `clientes_host_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-2.5">
            <Users className="w-6 h-6 text-emerald-400" />
            <span>Clientes (HOST.FDB)</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {summary.total} cadastrados • {summary.ativos} ativos • {summary.bloqueados} bloqueados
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

      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, CPF/CNPJ, cidade ou celular..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-sm text-white focus:outline-none focus:border-blue-500"
          />
        </div>
        <div className="flex items-center gap-2">
          {[
            { id: 'all', label: 'Todos' },
            { id: 'debtors', label: 'Com Saldo Devedor' },
            { id: 'blocked', label: 'Bloqueados' },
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

      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px] font-bold border-b border-slate-800">
              <tr>
                <th className="px-4 py-3">Cód</th>
                <th className="px-4 py-3">Cliente</th>
                <th className="px-4 py-3">CPF / CNPJ</th>
                <th className="px-4 py-3">Contato</th>
                <th className="px-4 py-3">Cidade / UF</th>
                <th className="px-4 py-3">Última Compra</th>
                <th className="px-4 py-3 text-right">Saldo Devedor</th>
                <th className="px-4 py-3">Situação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {items.map((c) => (
                <tr key={c.ID_CLIENTE} className="hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-mono text-slate-400">#{c.ID_CLIENTE}</td>
                  <td className="px-4 py-3 font-bold text-white max-w-xs truncate">
                    {c.CLIENTE}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-300">{c.CPF_CNPJ || '-'}</td>
                  <td className="px-4 py-3 text-slate-300">{c.CELULAR || c.FONE || '-'}</td>
                  <td className="px-4 py-3 text-slate-400">
                    {c.MUNICIPIO ? `${c.MUNICIPIO}/${c.UF}` : '-'}
                  </td>
                  <td className="px-4 py-3 text-slate-300">{fmtDateBR(c.ULTIMA_COMPRA)}</td>
                  <td className="px-4 py-3 text-right font-bold">
                    <span className={Number(c.SALDO_DEVEDOR) > 0 ? 'text-rose-400' : 'text-slate-400'}>
                      {fmtBRL(c.SALDO_DEVEDOR)}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        c.BLOQUEADO === 'SIM'
                          ? 'bg-rose-500/15 text-rose-400'
                          : 'bg-emerald-500/15 text-emerald-400'
                      }`}
                    >
                      {c.BLOQUEADO === 'SIM' ? 'BLOQUEADO' : c.STATUS || 'ATIVO'}
                    </span>
                  </td>
                </tr>
              ))}
              {!loading && items.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    Nenhum cliente encontrado.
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
