'use client';

import { hostFetch } from '@/lib/hostApi';

import React, { useEffect, useState, useCallback } from 'react';
import * as XLSX from 'xlsx';
import { Wallet, ArrowUpRight, ArrowDownRight, Download, Eye, X, RefreshCw } from 'lucide-react';

interface Turno {
  ID: number;
  OPERADOR: string;
  DATA_ABERTURA: string;
  HORA_ABERTURA: string;
  DATA_FECHAMENTO: string;
  HORA_FECHAMENTO: string;
  STATUS: string;
  NOME_COMPUTADOR: string;
  TOTAL_FECHADO: number;
}

interface FechamentoItem {
  ID: number;
  DESCRICAO: string;
  VALOR: number;
}

interface FluxoItem {
  ID: number;
  DT_LANC: string;
  HR_LANC: string;
  HISTORICO: string;
  VALOR: number;
  SALDO: number;
  DC: string;
  TIPO_LANC: string;
}

const fmtBRL = (v: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);

const fmtDateBR = (iso?: string) => {
  if (!iso) return '-';
  const d = new Date(iso);
  return isNaN(d.getTime()) ? iso.slice(0, 10) : d.toLocaleDateString('pt-BR');
};

export default function CaixaPage() {
  const [mode, setMode] = useState<'turnos' | 'fluxo'>('turnos');
  const [dtIni, setDtIni] = useState(new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10));
  const [dtFim, setDtFim] = useState(new Date().toISOString().slice(0, 10));
  const [turnos, setTurnos] = useState<Turno[]>([]);
  const [fluxo, setFluxo] = useState<FluxoItem[]>([]);
  const [summary, setSummary] = useState({ entradas: 0, saidas: 0, saldo: 0 });
  const [loading, setLoading] = useState(true);

  const [selectedTurno, setSelectedTurno] = useState<Turno | null>(null);
  const [fechamentos, setFechamentos] = useState<FechamentoItem[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await hostFetch(`/api/host/caixa?mode=${mode}&dtIni=${dtIni}&dtFim=${dtFim}`, {
        cache: 'no-store',
      });
      const data = await res.json();
      if (mode === 'turnos') {
        setTurnos(data.turnos || []);
      } else {
        setFluxo(data.items || []);
        if (data.summary) setSummary(data.summary);
      }
    } finally {
      setLoading(false);
    }
  }, [mode, dtIni, dtFim]);

  useEffect(() => {
    load();
  }, [load]);

  const openTurno = async (t: Turno) => {
    setSelectedTurno(t);
    setFechamentos([]);
    const res = await hostFetch(`/api/host/caixa?caixaId=${t.ID}`, { cache: 'no-store' });
    const data = await res.json();
    setFechamentos(data.fechamentos || []);
  };

  const exportExcel = () => {
    const rows = mode === 'turnos' ? turnos : fluxo;
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, mode === 'turnos' ? 'TurnosCaixa' : 'FluxoCaixa');
    XLSX.writeFile(wb, `caixa_${mode}_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-2.5">
            <Wallet className="w-6 h-6 text-indigo-400" />
            <span>Caixa por Turno & Fluxo de Caixa (HOST.FDB)</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Módulos R08 (Fluxo de Caixa) e R09 (Fechamento de Caixa por Turno) do AuxiliarHost.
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
            onClick={() => setMode('turnos')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer ${
              mode === 'turnos'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-900 text-slate-300 border border-slate-800'
            }`}
          >
            Fechamento por Turno (R09)
          </button>
          <button
            type="button"
            onClick={() => setMode('fluxo')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer ${
              mode === 'fluxo'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-900 text-slate-300 border border-slate-800'
            }`}
          >
            Fluxo de Caixa (R08)
          </button>
        </div>

        {mode === 'fluxo' && (
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={dtIni}
              onChange={(e) => setDtIni(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white"
            />
            <span className="text-slate-500 text-xs">até</span>
            <input
              type="date"
              value={dtFim}
              onChange={(e) => setDtFim(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white"
            />
          </div>
        )}
      </div>

      {mode === 'fluxo' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4">
            <span className="text-xs text-slate-400 font-bold flex items-center gap-1">
              <ArrowUpRight className="w-4 h-4 text-emerald-400" /> Entradas
            </span>
            <p className="text-xl font-black text-emerald-400 mt-1">{fmtBRL(summary.entradas)}</p>
          </div>
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4">
            <span className="text-xs text-slate-400 font-bold flex items-center gap-1">
              <ArrowDownRight className="w-4 h-4 text-rose-400" /> Saídas
            </span>
            <p className="text-xl font-black text-rose-400 mt-1">{fmtBRL(summary.saidas)}</p>
          </div>
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4">
            <span className="text-xs text-slate-400 font-bold">Saldo do Período</span>
            <p className={`text-xl font-black mt-1 ${summary.saldo >= 0 ? 'text-blue-400' : 'text-rose-400'}`}>
              {fmtBRL(summary.saldo)}
            </p>
          </div>
        </div>
      )}

      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          {mode === 'turnos' ? (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px] font-bold border-b border-slate-800">
                <tr>
                  <th className="px-4 py-3">Caixa</th>
                  <th className="px-4 py-3">Operador</th>
                  <th className="px-4 py-3">Abertura</th>
                  <th className="px-4 py-3">Fechamento</th>
                  <th className="px-4 py-3">Terminal</th>
                  <th className="px-4 py-3 text-right">Total Fechado</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Detalhes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {turnos.map((t) => (
                  <tr key={t.ID} className="hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-mono text-slate-400">#{t.ID}</td>
                    <td className="px-4 py-3 font-bold text-white">{t.OPERADOR}</td>
                    <td className="px-4 py-3 text-slate-300">
                      {fmtDateBR(t.DATA_ABERTURA)} {String(t.HORA_ABERTURA || '').slice(11, 16)}
                    </td>
                    <td className="px-4 py-3 text-slate-300">
                      {t.DATA_FECHAMENTO ? `${fmtDateBR(t.DATA_FECHAMENTO)}` : '-'}
                    </td>
                    <td className="px-4 py-3 text-slate-400">{t.NOME_COMPUTADOR || '-'}</td>
                    <td className="px-4 py-3 text-right font-black text-emerald-400">
                      {fmtBRL(t.TOTAL_FECHADO)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-300">
                        {t.STATUS || '-'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openTurno(t)}
                        className="px-2.5 py-1 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Formas</span>
                      </button>
                    </td>
                  </tr>
                ))}
                {!loading && turnos.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                      Nenhum turno de caixa encontrado.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px] font-bold border-b border-slate-800">
                <tr>
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Data</th>
                  <th className="px-4 py-3">Histórico</th>
                  <th className="px-4 py-3">Tipo</th>
                  <th className="px-4 py-3 text-right">Valor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {fluxo.map((m) => (
                  <tr key={m.ID} className="hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-mono text-slate-400">#{m.ID}</td>
                    <td className="px-4 py-3 text-slate-300">{fmtDateBR(m.DT_LANC)}</td>
                    <td className="px-4 py-3 font-bold text-white">{m.HISTORICO || '-'}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          m.DC === 'C'
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : 'bg-rose-500/15 text-rose-400'
                        }`}
                      >
                        {m.DC === 'C' ? 'ENTRADA' : 'SAÍDA'}
                      </span>
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-black ${
                        m.DC === 'C' ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {fmtBRL(m.VALOR)}
                    </td>
                  </tr>
                ))}
                {!loading && fluxo.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                      Nenhuma movimentação no período.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {selectedTurno && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-black text-white">
                  Fechamento Caixa #{selectedTurno.ID} — {selectedTurno.OPERADOR}
                </h3>
                <p className="text-xs text-slate-400">
                  Total apurado: {fmtBRL(selectedTurno.TOTAL_FECHADO)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTurno(null)}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="divide-y divide-slate-800 text-xs">
              {fechamentos.length === 0 ? (
                <p className="py-6 text-center text-slate-500">Sem detalhamento de fechamento.</p>
              ) : (
                fechamentos.map((f) => (
                  <div key={f.ID} className="py-2.5 flex items-center justify-between">
                    <span className="font-bold text-white">{f.DESCRICAO}</span>
                    <span className="font-black text-emerald-400">{fmtBRL(f.VALOR)}</span>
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
