'use client';

import { hostFetch } from '@/lib/hostApi';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  TrendingUp,
  ShoppingCart,
  Package,
  DollarSign,
  AlertTriangle,
  Database,
  RefreshCw,
  ArrowUpRight,
  ArrowDownRight,
  Award,
  Tag,
  BarChart3,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useAuth } from '@/context/AuthContext';

interface DashboardData {
  periodDays: number;
  kpis: {
    totalRevenue: number;
    totalCount: number;
    ticketMedio: number;
    davTotal: number;
    davCount: number;
    davCost: number;
    nfceTotal: number;
    nfeTotal: number;
    osTotal: number;
    produtosAtivos: number;
    estoqueBaixo: number;
    valorEstoque: number;
    receberAberto: number;
    receberVencido: number;
    pagarAberto: number;
    pagarVencido: number;
  };
  dailySales: Array<{ DATA_VENDA: string; TOTAL: number; QTD: number }>;
  topProducts: Array<{ ID_PRODUTO: number; PRODUTO: string; QTD: number; TOTAL: number }>;
  topSellers: Array<{ VENDEDOR: string; QTD: number; TOTAL: number }>;
  recentSales: Array<{
    ID: number;
    DATA_VENDA: string;
    HORA_VENDA: string;
    NOME_CLIENTE: string;
    VALOR_FINAL: number;
    VENDEDOR: string;
  }>;
}

const fmtBRL = (v: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);

const fmtDateBR = (iso?: string) => {
  if (!iso) return '-';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString('pt-BR');
};

export default function DashboardPage() {
  const { company, hostConnected, hostDatabase } = useAuth();
  const [days, setDays] = useState<number>(30);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');

  const load = useCallback(async (period: number) => {
    setLoading(true);
    setError('');
    try {
      const res = await hostFetch(`/api/host/dashboard?days=${period}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Não foi possível carregar os dados do HOST.FDB.');
      } else {
        setData(json);
      }
    } catch {
      setError('Falha de comunicação com o servidor local.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(days);
  }, [days, load]);

  const chartData = (data?.dailySales || []).map((d) => ({
    date: fmtDateBR(d.DATA_VENDA),
    total: Number(d.TOTAL || 0),
    qtd: Number(d.QTD || 0),
  }));

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-black text-white tracking-tight">
              Painel Gerencial Host
            </h1>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                hostConnected
                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                  : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
              }`}
            >
              {hostConnected ? 'HOST.FDB Ao Vivo' : 'Desconectado'}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            {company?.trade_name || company?.name} • Banco: <code className="text-blue-300">{hostDatabase || 'Não configurado'}</code>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[7, 30, 90, 365].map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setDays(p)}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                days === p
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25'
                  : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
              }`}
            >
              {p === 365 ? '1 Ano' : `${p} Dias`}
            </button>
          ))}
          <button
            type="button"
            onClick={() => load(days)}
            className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Atualizar</span>
          </button>
          <Link
            href="/host-config"
            className="px-3 py-2 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 text-xs font-bold flex items-center gap-1.5"
          >
            <Database className="w-3.5 h-3.5" />
            <span>Trocar HOST.FDB</span>
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-950/40 border border-rose-800/60 text-rose-200 text-xs flex items-center justify-between">
          <span>{error}</span>
          <Link href="/host-config" className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold">
            Configurar HOST.FDB
          </Link>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-400 text-xs font-bold">
            <span>Faturamento ({days}d)</span>
            <TrendingUp className="w-4 h-4 text-blue-400" />
          </div>
          <p className="text-2xl font-black text-white mt-2">
            {fmtBRL(data?.kpis.totalRevenue || 0)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            {data?.kpis.totalCount || 0} documentos • Ticket {fmtBRL(data?.kpis.ticketMedio || 0)}
          </p>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-400 text-xs font-bold">
            <span>Estoque Ativo</span>
            <Package className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-black text-white mt-2">
            {fmtBRL(data?.kpis.valorEstoque || 0)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
            <span>{data?.kpis.produtosAtivos || 0} produtos</span>
            {(data?.kpis.estoqueBaixo || 0) > 0 && (
              <span className="text-amber-400 font-bold flex items-center gap-0.5 ml-1">
                <AlertTriangle className="w-3 h-3" /> {data?.kpis.estoqueBaixo} abaixo do mínimo
              </span>
            )}
          </p>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-400 text-xs font-bold">
            <span>Contas a Receber</span>
            <ArrowUpRight className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-black text-emerald-400 mt-2">
            {fmtBRL(data?.kpis.receberAberto || 0)}
          </p>
          <p className="text-[11px] text-rose-400 mt-1 font-semibold">
            Vencido: {fmtBRL(data?.kpis.receberVencido || 0)}
          </p>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-400 text-xs font-bold">
            <span>Contas a Pagar</span>
            <ArrowDownRight className="w-4 h-4 text-rose-400" />
          </div>
          <p className="text-2xl font-black text-rose-400 mt-2">
            {fmtBRL(data?.kpis.pagarAberto || 0)}
          </p>
          <p className="text-[11px] text-amber-400 mt-1 font-semibold">
            Vencido: {fmtBRL(data?.kpis.pagarVencido || 0)}
          </p>
        </div>
      </div>

      {/* Atalhos Rápidos AuxiliarHost */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Link
          href="/encartes"
          className="p-4 rounded-2xl bg-slate-900/70 hover:bg-slate-800/80 border border-slate-800 flex items-center gap-3 transition-colors"
        >
          <div className="w-10 h-10 rounded-xl bg-pink-500/15 text-pink-400 flex items-center justify-center">
            <Tag className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-bold text-white">Encartes & Promoções</p>
            <p className="text-[11px] text-slate-400">Criar e editar ofertas</p>
          </div>
        </Link>

        <Link
          href="/relatorios"
          className="p-4 rounded-2xl bg-slate-900/70 hover:bg-slate-800/80 border border-slate-800 flex items-center gap-3 transition-colors"
        >
          <div className="w-10 h-10 rounded-xl bg-blue-500/15 text-blue-400 flex items-center justify-center">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-bold text-white">Relatórios AuxiliarHost</p>
            <p className="text-[11px] text-slate-400">Curva ABC, Sem venda, Comissões</p>
          </div>
        </Link>

        <Link
          href="/produtos"
          className="p-4 rounded-2xl bg-slate-900/70 hover:bg-slate-800/80 border border-slate-800 flex items-center gap-3 transition-colors"
        >
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-bold text-white">Produtos & Estoque</p>
            <p className="text-[11px] text-slate-400">Preços, margens e NCM</p>
          </div>
        </Link>

        <Link
          href="/vendas"
          className="p-4 rounded-2xl bg-slate-900/70 hover:bg-slate-800/80 border border-slate-800 flex items-center gap-3 transition-colors"
        >
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center">
            <ShoppingCart className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-bold text-white">DAV / NFC-e / NF-e / OS</p>
            <p className="text-[11px] text-slate-400">Consultar vendas e itens</p>
          </div>
        </Link>
      </div>

      {/* Gráfico + Ranking */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-slate-900/80 border border-slate-800 rounded-2xl p-5">
          <h2 className="text-sm font-bold text-white mb-4">Evolução de Vendas (DAV)</h2>
          <div className="h-72">
            {chartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                Sem vendas registradas nos últimos {days} dias.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="date" stroke="#64748b" fontSize={11} />
                  <YAxis stroke="#64748b" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#1e293b',
                      borderRadius: 12,
                      fontSize: 12,
                    }}
                    formatter={(val) => [fmtBRL(Number(val)), 'Faturamento']}
                  />
                  <Area
                    type="monotone"
                    dataKey="total"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#revGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Ranking Vendedores */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5">
          <h2 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-400" />
            <span>Top Vendedores ({days}d)</span>
          </h2>
          <div className="space-y-3">
            {(data?.topSellers || []).length === 0 ? (
              <p className="text-xs text-slate-500">Nenhuma venda no período.</p>
            ) : (
              data?.topSellers.map((s, idx) => (
                <div
                  key={`${s.VENDEDOR}-${idx}`}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-950/60 border border-slate-800/70"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{s.VENDEDOR}</p>
                    <p className="text-[11px] text-slate-400">{s.QTD} vendas</p>
                  </div>
                  <span className="text-xs font-black text-emerald-400">{fmtBRL(s.TOTAL)}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Top Produtos + Últimas Vendas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5">
          <h2 className="text-sm font-bold text-white mb-4">Produtos Mais Vendidos ({days}d)</h2>
          <div className="space-y-2">
            {(data?.topProducts || []).length === 0 ? (
              <p className="text-xs text-slate-500">Sem itens vendidos no período.</p>
            ) : (
              data?.topProducts.map((p) => (
                <div
                  key={p.ID_PRODUTO}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-950/60 border border-slate-800/70"
                >
                  <div className="min-w-0 pr-3">
                    <p className="text-xs font-bold text-white truncate">{p.PRODUTO}</p>
                    <p className="text-[11px] text-slate-400">Qtd: {Number(p.QTD).toLocaleString('pt-BR')}</p>
                  </div>
                  <span className="text-xs font-black text-blue-400 shrink-0">{fmtBRL(p.TOTAL)}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5">
          <h2 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-emerald-400" />
            <span>Últimas Vendas (DAV)</span>
          </h2>
          <div className="space-y-2">
            {(data?.recentSales || []).length === 0 ? (
              <p className="text-xs text-slate-500">Nenhuma venda registrada.</p>
            ) : (
              data?.recentSales.map((v) => (
                <div
                  key={v.ID}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-950/60 border border-slate-800/70"
                >
                  <div className="min-w-0 pr-3">
                    <p className="text-xs font-bold text-white truncate">
                      #{v.ID} — {v.NOME_CLIENTE}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {fmtDateBR(v.DATA_VENDA)} {v.HORA_VENDA} {v.VENDEDOR ? `• ${v.VENDEDOR}` : ''}
                    </p>
                  </div>
                  <span className="text-xs font-black text-emerald-400 shrink-0">{fmtBRL(v.VALOR_FINAL)}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
