'use client';

import React from 'react';
import Link from 'next/link';
import {
  Database,
  TrendingUp,
  BarChart3,
  Tag,
  ClipboardCheck,
  Wallet,
  Truck,
  Printer,
  ArrowRight,
  CheckCircle2,
  Package,
  Users,
  ShoppingCart,
} from 'lucide-react';

const FEATURES = [
  {
    icon: Database,
    title: 'Conexão Direta HOST.FDB',
    desc: 'Informe o caminho ou envie o arquivo HOST.FDB e puxe empresa, produtos, clientes, vendas e financeiro em segundos.',
    color: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
  },
  {
    icon: TrendingUp,
    title: 'Dashboard Executivo',
    desc: 'Faturamento consolidado (DAV, NFC-e, NF-e e OS), ticket médio, evolução diária e ranking de vendedores e produtos.',
    color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
  },
  {
    icon: Wallet,
    title: 'Fluxo & Fechamento de Caixa',
    desc: 'Módulos R08 e R09 completos: entradas, saídas, saldo do período e conferência de turnos por operador.',
    color: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
  },
  {
    icon: Tag,
    title: 'Encartes & Promoções',
    desc: 'Crie campanhas e adicione ofertas gravando direto nas tabelas ENCARTE e ENCARTE_ITENS com cálculo de desconto.',
    color: 'text-pink-400 bg-pink-500/10 border-pink-500/20',
  },
  {
    icon: BarChart3,
    title: '11+ Relatórios Gerenciais',
    desc: 'Posição de estoque, Curva ABC, produtos sem venda, comissões por vendedor/técnico, devedores e exportação Excel.',
    color: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  },
  {
    icon: Truck,
    title: 'Expedição, Coletor & Etiquetas',
    desc: 'Acompanhe entregas pendentes (R02), conferências de coletor (P101) e imprima etiquetas de preço direto do navegador.',
    color: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-blue-600 selection:text-white relative overflow-x-hidden">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[450px] bg-gradient-to-b from-blue-600/20 via-indigo-600/10 to-transparent blur-3xl pointer-events-none -z-10" />

      {/* Header */}
      <header className="sticky top-0 z-50 backdrop-blur-md bg-slate-950/80 border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <Link href="/" className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-blue-500/25">
              <Database className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center space-x-1">
                <span className="font-black tracking-tight text-white text-xl">Host</span>
                <span className="text-blue-400 font-black text-xl">Pro</span>
              </div>
              <span className="text-[10px] text-slate-400 tracking-wider block font-semibold uppercase">
                Auxiliar & Gestão Firebird
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/host-config"
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 transition-colors"
            >
              Conectar HOST.FDB
            </Link>
            <Link
              href="/dashboard"
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white shadow-lg shadow-blue-600/25 flex items-center gap-2 transition-colors"
            >
              <span>Abrir Painel</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-14 text-center">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-300 text-xs font-bold mb-6">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>100% compatível com Firebird HOST.FDB • Tudo do AuxiliarHost + Web</span>
        </div>

        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white max-w-4xl mx-auto leading-tight">
          Coloque seu <span className="text-blue-400">HOST.FDB</span> e tenha toda a gestão e relatórios em tempo real.
        </h1>

        <p className="text-slate-400 text-base sm:text-lg max-w-2xl mx-auto mt-5">
          Dashboard gerencial, fluxo de caixa, fechamento por turno, encartes promocionais, conferência de coletor, entregas, etiquetas e exportação para Excel em uma interface moderna.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-4 mt-8">
          <Link
            href="/dashboard"
            className="px-7 py-3.5 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-black shadow-xl shadow-blue-600/25 flex items-center gap-2 transition-all"
          >
            <span>Entrar no Sistema</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/host-config"
            className="px-7 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-sm font-bold flex items-center gap-2 transition-all"
          >
            <Database className="w-4 h-4 text-blue-400" />
            <span>Selecionar Arquivo HOST.FDB</span>
          </Link>
        </div>

        {/* Quick Pills */}
        <div className="flex flex-wrap items-center justify-center gap-3 mt-10 text-xs text-slate-400">
          {[
            { icon: Package, label: 'Produtos & Estoque' },
            { icon: Users, label: 'Clientes & Devedores' },
            { icon: ShoppingCart, label: 'DAV / NFC-e / NF-e / OS' },
            { icon: ClipboardCheck, label: 'Coletor & Conferência' },
            { icon: Printer, label: 'Etiquetas & Excel' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <span
                key={item.label}
                className="px-3.5 py-2 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center gap-2 font-semibold text-slate-300"
              >
                <Icon className="w-3.5 h-3.5 text-blue-400" />
                {item.label}
              </span>
            );
          })}
        </div>
      </section>

      {/* Grid de Módulos */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 hover:border-slate-700 transition-colors"
              >
                <div className={`w-11 h-11 rounded-xl border flex items-center justify-center mb-4 ${feat.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-base font-black text-white">{feat.title}</h3>
                <p className="text-xs text-slate-400 mt-2 leading-relaxed">{feat.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      <footer className="border-t border-slate-800/80 py-6 text-center text-xs text-slate-500">
        HostPro • Sistema Local Conectado ao Banco Firebird (HOST.FDB)
      </footer>
    </div>
  );
}
