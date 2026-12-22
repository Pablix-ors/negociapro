'use client';

import { hostFetch } from '@/lib/hostApi';

import React, { useEffect, useState, useCallback } from 'react';
import * as XLSX from 'xlsx';
import { Tag, Plus, Trash2, Search, Download, Check, Calendar } from 'lucide-react';

interface Encarte {
  ID: number;
  DESCRICAO: string;
  DT_INICIAL: string;
  DT_FINAL: string;
  QTD_ITENS: number;
}

interface EncarteItem {
  ID: number;
  ID_ENCARTE: number;
  ID_PRODUTO: number;
  VALOR_PROMO: number;
  PRODUTO: string;
  BARRAS: string;
  VALOR_ORIGINAL: number;
  CUSTO: number;
  ESTOQUE: number;
}

interface SearchProduct {
  ID_PRODUTO: number;
  PRODUTO: string;
  BARRAS: string;
  VALOR_VENDA: number;
  ESTOQUE: number;
}

const fmtBRL = (v: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);

const fmtDateBR = (iso?: string) => {
  if (!iso) return '-';
  const d = new Date(iso);
  return isNaN(d.getTime()) ? iso.slice(0, 10) : d.toLocaleDateString('pt-BR');
};

export default function EncartesPage() {
  const [encartes, setEncartes] = useState<Encarte[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [items, setItems] = useState<EncarteItem[]>([]);

  // Novo encarte
  const [showNew, setShowNew] = useState(false);
  const [descricao, setDescricao] = useState('');
  const [dtInicial, setDtInicial] = useState(new Date().toISOString().slice(0, 10));
  const [dtFinal, setDtFinal] = useState(
    new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10)
  );

  // Busca produto para adicionar
  const [prodSearch, setProdSearch] = useState('');
  const [prodResults, setProdResults] = useState<SearchProduct[]>([]);
  const [promoPrice, setPromoPrice] = useState<Record<number, string>>({});

  const loadEncartes = useCallback(async () => {
    const res = await hostFetch('/api/host/encartes', { cache: 'no-store' });
    const data = await res.json();
    const list: Encarte[] = data.encartes || [];
    setEncartes(list);
    if (list.length > 0 && !selectedId) {
      setSelectedId(list[0].ID);
    }
  }, [selectedId]);

  const loadItems = useCallback(async (id: number) => {
    const res = await hostFetch(`/api/host/encartes?id=${id}`, { cache: 'no-store' });
    const data = await res.json();
    setItems(data.items || []);
  }, []);

  useEffect(() => {
    loadEncartes();
  }, [loadEncartes]);

  useEffect(() => {
    if (selectedId) loadItems(selectedId);
  }, [selectedId, loadItems]);

  useEffect(() => {
    if (!prodSearch.trim()) {
      setProdResults([]);
      return;
    }
    const t = setTimeout(async () => {
      const res = await hostFetch(`/api/host/products?search=${encodeURIComponent(prodSearch)}&limit=12`);
      const data = await res.json();
      setProdResults(data.items || []);
    }, 250);
    return () => clearTimeout(t);
  }, [prodSearch]);

  const createEncarte = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!descricao.trim()) return;
    await hostFetch('/api/host/encartes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'create_encarte',
        descricao,
        dtInicial,
        dtFinal,
      }),
    });
    setDescricao('');
    setShowNew(false);
    await loadEncartes();
  };

  const addItem = async (prod: SearchProduct) => {
    if (!selectedId) return;
    const val = Number((promoPrice[prod.ID_PRODUTO] ?? String(prod.VALOR_VENDA)).replace(',', '.'));
    await hostFetch('/api/host/encartes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'add_item',
        idEncarte: selectedId,
        idProduto: prod.ID_PRODUTO,
        valor: val,
      }),
    });
    setProdSearch('');
    setProdResults([]);
    await loadItems(selectedId);
    await loadEncartes();
  };

  const removeItem = async (itemId: number) => {
    await hostFetch(`/api/host/encartes?itemId=${itemId}`, { method: 'DELETE' });
    if (selectedId) await loadItems(selectedId);
    await loadEncartes();
  };

  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(items);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Encarte');
    XLSX.writeFile(wb, `encarte_${selectedId || 'host'}.xlsx`);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-2.5">
            <Tag className="w-6 h-6 text-pink-400" />
            <span>Encartes & Promoções (HOST.FDB)</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Crie e gerencie campanhas de ofertas gravando direto nas tabelas <code className="text-pink-300">ENCARTE</code> e <code className="text-pink-300">ENCARTE_ITENS</code>.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {selectedId && (
            <button
              type="button"
              onClick={exportExcel}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Exportar Itens</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowNew(!showNew)}
            className="px-4 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Novo Encarte</span>
          </button>
        </div>
      </div>

      {showNew && (
        <form
          onSubmit={createEncarte}
          className="bg-slate-900/90 border border-pink-500/30 rounded-2xl p-5 grid grid-cols-1 md:grid-cols-4 gap-4 items-end"
        >
          <div className="md:col-span-2">
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
              Descrição do Encarte
            </label>
            <input
              type="text"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Ex: OFERTAS DA SEMANA"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
              required
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Data Inicial</label>
            <input
              type="date"
              value={dtInicial}
              onChange={(e) => setDtInicial(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
            />
          </div>
          <div className="flex gap-2 items-end">
            <div className="flex-1">
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Data Final</label>
              <input
                type="date"
                value={dtFinal}
                onChange={(e) => setDtFinal(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-xs font-bold cursor-pointer"
            >
              Salvar
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Lista de encartes */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-2 h-fit">
          <h2 className="text-xs font-bold uppercase text-slate-400 px-2 pb-2 border-b border-slate-800">
            Campanhas Cadastradas ({encartes.length})
          </h2>
          {encartes.map((enc) => (
            <button
              key={enc.ID}
              type="button"
              onClick={() => setSelectedId(enc.ID)}
              className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                selectedId === enc.ID
                  ? 'bg-pink-600/15 border-pink-500/40 text-white'
                  : 'bg-slate-950/60 border-slate-800/70 text-slate-300 hover:bg-slate-800/50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold truncate">{enc.DESCRICAO}</span>
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-slate-800 text-pink-300">
                  {enc.QTD_ITENS} itens
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                {fmtDateBR(enc.DT_INICIAL)} até {fmtDateBR(enc.DT_FINAL)}
              </p>
            </button>
          ))}
        </div>

        {/* Itens do encarte selecionado */}
        <div className="lg:col-span-2 space-y-4">
          {selectedId && (
            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={prodSearch}
                  onChange={(e) => setProdSearch(e.target.value)}
                  placeholder="Adicionar produto ao encarte (digite nome ou barras)..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-pink-500"
                />
              </div>

              {prodResults.length > 0 && (
                <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl bg-slate-950 max-h-60 overflow-y-auto">
                  {prodResults.map((p) => (
                    <div key={p.ID_PRODUTO} className="p-3 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-white truncate">{p.PRODUTO}</p>
                        <p className="text-slate-400">
                          Atual: {fmtBRL(p.VALOR_VENDA)} • Estoque: {Number(p.ESTOQUE || 0)}
                        </p>
                      </div>
                      <input
                        type="text"
                        placeholder={String(Number(p.VALOR_VENDA || 0).toFixed(2))}
                        value={promoPrice[p.ID_PRODUTO] ?? ''}
                        onChange={(e) =>
                          setPromoPrice((prev) => ({ ...prev, [p.ID_PRODUTO]: e.target.value }))
                        }
                        className="w-24 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white text-right font-bold"
                      />
                      <button
                        type="button"
                        onClick={() => addItem(p)}
                        className="px-3 py-1.5 rounded-lg bg-pink-600 hover:bg-pink-500 text-white font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Incluir</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px] font-bold border-b border-slate-800">
                <tr>
                  <th className="px-4 py-3">Produto</th>
                  <th className="px-4 py-3 text-right">Preço Normal</th>
                  <th className="px-4 py-3 text-right">Preço Encarte</th>
                  <th className="px-4 py-3 text-right">Desconto</th>
                  <th className="px-4 py-3 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {items.map((it) => {
                  const orig = Number(it.VALOR_ORIGINAL || 0);
                  const promo = Number(it.VALOR_PROMO || 0);
                  const desc = orig > 0 ? ((orig - promo) / orig) * 100 : 0;
                  return (
                    <tr key={it.ID} className="hover:bg-slate-800/40">
                      <td className="px-4 py-3">
                        <p className="font-bold text-white">{it.PRODUTO}</p>
                        <p className="text-[11px] text-slate-400 font-mono">{it.BARRAS || `#${it.ID_PRODUTO}`}</p>
                      </td>
                      <td className="px-4 py-3 text-right text-slate-400 line-through">{fmtBRL(orig)}</td>
                      <td className="px-4 py-3 text-right font-black text-pink-400">{fmtBRL(promo)}</td>
                      <td className="px-4 py-3 text-right text-emerald-400 font-bold">
                        {desc > 0 ? `-${desc.toFixed(1)}%` : '0%'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => removeItem(it.ID)}
                          className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {items.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                      Nenhum item neste encarte.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
