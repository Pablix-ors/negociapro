'use client';

import { hostFetch, getHostApiUrl } from '@/lib/hostApi';

import React, { useEffect, useState, useCallback } from 'react';
import {
  FileArchive,
  Mail,
  Download,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Send,
} from 'lucide-react';

interface NotaXml {
  MODELO: string;
  ID: number;
  NUMERO: number;
  DATA_EMISSAO: string;
  CHAVE_ACESSO: string;
  VALOR_FINAL: number;
  STATUS: string;
  CLIENTE: string;
  XML_ENCONTRADO: boolean;
  XML_ARQUIVO: string | null;
}

const MESES = [
  { id: 1, label: '01 - Janeiro' },
  { id: 2, label: '02 - Fevereiro' },
  { id: 3, label: '03 - Março' },
  { id: 4, label: '04 - Abril' },
  { id: 5, label: '05 - Maio' },
  { id: 6, label: '06 - Junho' },
  { id: 7, label: '07 - Julho' },
  { id: 8, label: '08 - Agosto' },
  { id: 9, label: '09 - Setembro' },
  { id: 10, label: '10 - Outubro' },
  { id: 11, label: '11 - Novembro' },
  { id: 12, label: '12 - Dezembro' },
];

const fmtBRL = (v: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);

const fmtDateBR = (iso?: string) => {
  if (!iso) return '-';
  const d = new Date(iso);
  return isNaN(d.getTime()) ? iso.slice(0, 10) : d.toLocaleDateString('pt-BR');
};

export default function XmlsContabilidadePage() {
  const now = new Date();
  const [month, setMonth] = useState<number>(now.getMonth() + 1);
  const [year, setYear] = useState<number>(now.getFullYear());
  const [modelo, setModelo] = useState<'TODOS' | 'NFCE' | 'NFE'>('TODOS');
  const [email, setEmail] = useState<string>('');
  const [xmlBaseDir, setXmlBaseDir] = useState<string>('');

  const [notas, setNotas] = useState<NotaXml[]>([]);
  const [totalXmls, setTotalXmls] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [sending, setSending] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    hostFetch('/api/host/preferences', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (d.accountingEmail) setEmail(d.accountingEmail);
      })
      .catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const res = await hostFetch(`/api/host/xmls?year=${year}&month=${month}&modelo=${modelo}`, {
        cache: 'no-store',
      });
      const data = await res.json();
      setNotas(data.notas || []);
      setTotalXmls(Number(data.totalXmlsEncontrados || 0));
      setXmlBaseDir(data.xmlBaseDir || '');
    } finally {
      setLoading(false);
    }
  }, [year, month, modelo]);

  useEffect(() => {
    load();
  }, [load]);

  const handleDownloadZip = () => {
    window.location.href = getHostApiUrl(`/api/host/xmls?year=${year}&month=${month}&modelo=${modelo}&download=zip`);
  };

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setFeedback(null);
    try {
      const res = await hostFetch('/api/host/xmls', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ year, month, modelo, email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Falha ao enviar XMLs.' });
      } else {
        setFeedback({
          type: 'success',
          text: `Pacote enviado com sucesso para ${data.email} (${data.totalXmls} XMLs e ${data.totalNotas} notas)!`,
        });
      }
    } catch {
      setFeedback({ type: 'error', text: 'Erro de comunicação ao enviar e-mail.' });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-2.5">
            <FileArchive className="w-6 h-6 text-blue-400" />
            <span>Envio de XMLs para Contabilidade (P104)</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Escolha o mês de competência, baixe todos os XMLs em <code className="text-blue-300">.ZIP</code> ou envie direto por e-mail para o contador.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadZip}
          className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-2 shadow-lg shadow-emerald-600/20 cursor-pointer self-start"
        >
          <Download className="w-4 h-4" />
          <span>Baixar .ZIP do Mês ({String(month).padStart(2, '0')}/{year})</span>
        </button>
      </div>

      {/* Filtros do Mês e Envio por E-mail */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-4">
          <h2 className="text-xs font-bold uppercase text-slate-400">Competência & Modelo</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">Mês</label>
              <select
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
              >
                {MESES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">Ano</label>
              <input
                type="number"
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">Modelo</label>
              <select
                value={modelo}
                onChange={(e) => setModelo(e.target.value as typeof modelo)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
              >
                <option value="TODOS">Todos (NFC-e + NF-e)</option>
                <option value="NFCE">Somente NFC-e</option>
                <option value="NFE">Somente NF-e</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-xs text-slate-400">
            <span>
              Pasta XML: <code className="text-slate-300">{xmlBaseDir || 'c:\\TSD\\Host'}</code>
            </span>
            <button
              type="button"
              onClick={load}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Atualizar</span>
            </button>
          </div>
        </div>

        {/* Enviar por E-mail */}
        <form
          onSubmit={handleSendEmail}
          className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-4"
        >
          <h2 className="text-xs font-bold uppercase text-slate-400 flex items-center gap-2">
            <Mail className="w-4 h-4 text-blue-400" />
            <span>Enviar Pacote .ZIP por E-mail</span>
          </h2>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="contabilidade@escritorio.com.br"
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-blue-500"
              required
            />
            <button
              type="submit"
              disabled={sending}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              <span>{sending ? 'Enviando...' : 'Enviar para Contabilidade'}</span>
            </button>
          </div>

          <p className="text-[11px] text-slate-400">
            Resumo encontrado: <strong className="text-white">{notas.length} notas</strong> no banco •{' '}
            <strong className="text-emerald-400">{totalXmls} arquivos .XML</strong> localizados no disco para compactação.
          </p>
        </form>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl text-xs font-bold border flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Lista de Notas do Mês */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px] font-bold border-b border-slate-800">
              <tr>
                <th className="px-4 py-3">Modelo</th>
                <th className="px-4 py-3">Número</th>
                <th className="px-4 py-3">Emissão</th>
                <th className="px-4 py-3">Cliente / Destinatário</th>
                <th className="px-4 py-3">Chave de Acesso</th>
                <th className="px-4 py-3 text-right">Valor</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">XML no Disco</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {notas.map((n) => (
                <tr key={`${n.MODELO}-${n.ID}`} className="hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-bold text-blue-400">{n.MODELO}</td>
                  <td className="px-4 py-3 font-mono text-white">{n.NUMERO}</td>
                  <td className="px-4 py-3 text-slate-300">{fmtDateBR(n.DATA_EMISSAO)}</td>
                  <td className="px-4 py-3 font-bold text-white max-w-xs truncate">{n.CLIENTE}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-400">
                    {n.CHAVE_ACESSO || '-'}
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-emerald-400">
                    {fmtBRL(n.VALOR_FINAL)}
                  </td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-300">
                      {n.STATUS || '-'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        n.XML_ENCONTRADO
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-amber-500/15 text-amber-400'
                      }`}
                    >
                      {n.XML_ENCONTRADO ? 'Encontrado' : 'Não localizado'}
                    </span>
                  </td>
                </tr>
              ))}
              {!loading && notas.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    Nenhuma nota fiscal encontrada em {String(month).padStart(2, '0')}/{year}.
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
