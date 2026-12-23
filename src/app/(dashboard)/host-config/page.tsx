'use client';

import { hostFetch, getAgentUrl, setAgentUrl, isRemoteProductionHost, DEFAULT_LOCAL_AGENT_URL } from '@/lib/hostApi';

import React, { useEffect, useState, useRef } from 'react';
import {
  Database,
  Upload,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Building2,
  Package,
  Users,
  ShoppingCart,
  Tag,
  FileText,
  Server,
  Save,
  Download,
  HelpCircle,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

interface HostSummary {
  connected: boolean;
  error?: string;
  config: {
    host: string;
    port: number;
    database: string;
    user: string;
    updatedAt?: string;
    hasPassword: boolean;
  };
  emitente?: {
    id: number;
    fantasia: string;
    razSocial: string;
    cnpj: string;
    municipio: string;
    uf: string;
    telefone: string;
    email: string;
    ender: string;
    numero: string;
    bairro: string;
    cep: string;
  };
  counts?: {
    produtos: number;
    clientes: number;
    dav: number;
    nfce: number;
    nfe: number;
    os: number;
    encartes: number;
  };
}

export default function HostConfigPage() {
  const { refreshHost } = useAuth();
  const [summary, setSummary] = useState<HostSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [host, setHost] = useState('127.0.0.1');
  const [port, setPort] = useState(3050);
  const [database, setDatabase] = useState('c:\\TSD\\Host\\HOST.FDB');
  const [user, setUser] = useState('SYSDBA');
  const [password, setPassword] = useState('');
  const [agentUrlInput, setAgentUrlInput] = useState('');
  const [isRemote, setIsRemote] = useState(false);
  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const [copiedSettingsUrl, setCopiedSettingsUrl] = useState(false);
  const [showAdvancedDb, setShowAdvancedDb] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const agentFromQuery = params.get('agent');
    if (agentFromQuery && agentFromQuery.startsWith('http')) {
      setAgentUrl(agentFromQuery);
      setAgentUrlInput(agentFromQuery);
    } else {
      setAgentUrlInput(getAgentUrl() || (isRemoteProductionHost() ? DEFAULT_LOCAL_AGENT_URL : ''));
    }
    setIsRemote(isRemoteProductionHost());
  }, []);

  const loadConfig = async () => {
    setLoading(true);
    try {
      const res = await hostFetch('/api/host/config', { cache: 'no-store' });
      const data: HostSummary = await res.json();
      setSummary(data);
      if (data.config) {
        setHost(data.config.host || '127.0.0.1');
        setPort(data.config.port || 3050);
        setDatabase(data.config.database || 'c:\\TSD\\Host\\HOST.FDB');
        setUser(data.config.user || 'SYSDBA');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setFeedback({
        type: 'error',
        text: `Não foi possível falar com a Ponte (${getAgentUrl() || 'mesma origem'}): ${msg}. Verifique se o Agente Local está rodando e se o navegador permitiu acesso à rede local.`,
      });
      if (isRemoteProductionHost()) {
        setShowPermissionModal(true);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConfig();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await hostFetch('/api/host/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ host, port: Number(port), database, user, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Falha ao conectar no HOST.FDB.' });
        if (data.summary) setSummary(data.summary);
      } else {
        setSummary(data);
        setPassword('');
        setFeedback({ type: 'success', text: 'Conexão com HOST.FDB salva e validada com sucesso!' });
        await refreshHost();
      }
    } catch {
      setFeedback({ type: 'error', text: 'Erro de rede ao salvar configuração.' });
    } finally {
      setSaving(false);
    }
  };

  const handleFileUpload = async (file: File) => {
    setUploading(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await hostFetch('/api/host/upload', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Erro ao carregar arquivo .FDB.' });
        if (data.summary) setSummary(data.summary);
      } else {
        setSummary(data);
        if (data.config?.database) setDatabase(data.config.database);
        setFeedback({ type: 'success', text: `Banco ${file.name} carregado e conectado com sucesso!` });
        await refreshHost();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setFeedback({ type: 'error', text: `Erro ao enviar o arquivo .FDB: ${msg}` });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-2.5">
            <Database className="w-6 h-6 text-blue-400" />
            <span>Conexão Banco Firebird (HOST.FDB)</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Aponte o caminho do arquivo <code className="text-blue-300">HOST.FDB</code> na sua máquina ou envie o arquivo para puxar todos os dados em tempo real.
          </p>
        </div>

        <button
          type="button"
          onClick={loadConfig}
          disabled={loading}
          className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-2 border border-slate-700 cursor-pointer self-start"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Atualizar Status</span>
        </button>
      </div>

      {/* Status Banner */}
      {summary && (
        <div
          className={`p-4 rounded-2xl border flex items-start gap-3 ${
            summary.connected
              ? 'bg-emerald-950/40 border-emerald-800/60 text-emerald-200'
              : 'bg-rose-950/40 border-rose-800/60 text-rose-200'
          }`}
        >
          {summary.connected ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          )}
          <div className="text-xs space-y-1">
            <p className="font-bold text-sm">
              {summary.connected
                ? `Conectado ao Firebird em ${summary.config.database}`
                : 'Desconectado do banco Firebird'}
            </p>
            {summary.error && <p className="text-rose-300 font-mono">{summary.error}</p>}
            {summary.emitente && (
              <p className="text-emerald-300/90">
                Empresa: <strong>{summary.emitente.fantasia || summary.emitente.razSocial}</strong> — CNPJ: {summary.emitente.cnpj} ({summary.emitente.municipio}/{summary.emitente.uf})
              </p>
            )}
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`p-3.5 rounded-xl text-xs font-bold border ${
            feedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Ponte Agente Local para uso em Produção (Cloudflare / Domínio) */}
      <div className="bg-slate-900/80 border border-blue-500/30 rounded-2xl p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Server className="w-4 h-4 text-blue-400" />
              <span>Ponte Agente Local (Para uso em Domínio / Nuvem)</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {isRemote
                ? 'Você está acessando pelo domínio em produção. Baixe e execute "HostPro-Agente.exe" no PC onde está o HOST.FDB.'
                : 'Em localhost o sistema conecta direto. Em produção, baixe e execute o HostPro-Agente.exe e cole a URL HTTPS gerada.'}
            </p>
          </div>

          <a
            href="/HostPro-Agente.exe"
            download="HostPro-Agente.exe"
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-2 shrink-0 self-start sm:self-center shadow-lg shadow-emerald-600/20"
          >
            <Download className="w-4 h-4" />
            <span>Baixar Agente (.EXE)</span>
          </a>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={agentUrlInput}
            onChange={(e) => setAgentUrlInput(e.target.value)}
            placeholder="http://127.0.0.1:3055"
            className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white font-mono focus:outline-none focus:border-blue-500"
          />
          <button
            type="button"
            onClick={() => setShowPermissionModal(true)}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-bold flex items-center justify-center gap-2 border border-amber-500/30 cursor-pointer"
          >
            <AlertCircle className="w-4 h-4" />
            <span>Liberar no Navegador</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              setAgentUrl(agentUrlInput);
              setFeedback({ type: 'success', text: `URL da Ponte salva (${agentUrlInput || 'Localhost'}). Testando conexão...` });
              await loadConfig();
              await refreshHost();
            }}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Aplicar Ponte & Reconectar</span>
          </button>
        </div>
      </div>

      {/* Configurações Avançadas do Banco (recolhível para não confundir) */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setShowAdvancedDb(!showAdvancedDb)}
          className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-slate-800/40 transition-colors cursor-pointer"
        >
          <div>
            <span className="text-xs font-bold text-slate-200 block">
              Configurações Avançadas do Banco (Opcional)
            </span>
            <span className="text-[11px] text-slate-400">
              Use apenas se o HOST.FDB estiver em outra pasta/servidor ou se quiser abrir um backup avulso.
            </span>
          </div>
          <span className="text-xs font-bold text-blue-400">
            {showAdvancedDb ? 'Ocultar ▲' : 'Expandir ▼'}
          </span>
        </button>

        {showAdvancedDb && (
          <div className="p-5 pt-2 border-t border-slate-800 grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Upload direto de arquivo .FDB */}
            <div className="bg-slate-950/50 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between space-y-4">
              <div>
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <Upload className="w-4 h-4 text-blue-400" />
                  <span>Abrir Backup / Outro .FDB</span>
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Opcional: envie um arquivo <code className="text-slate-300">.FDB</code> avulso para consultar sem alterar o banco principal.
                </p>
              </div>

              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files?.[0];
                  if (f) handleFileUpload(f);
                }}
                className="border-2 border-dashed border-slate-700 hover:border-blue-500 rounded-2xl p-6 text-center cursor-pointer transition-colors bg-slate-950/50"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".fdb,.FDB"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFileUpload(f);
                  }}
                />
                <Database className="w-10 h-10 text-blue-400 mx-auto mb-2" />
                <p className="text-xs font-bold text-slate-200">
                  {uploading ? 'Carregando e conectando...' : 'Clique ou arraste um .FDB aqui'}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">Suporta bancos Firebird 2.5 (.FDB)</p>
              </div>
            </div>

            {/* Formulário de Caminho Direto */}
            <form
              onSubmit={handleSave}
              className="lg:col-span-2 bg-slate-950/50 border border-slate-800 rounded-2xl p-5 space-y-4"
            >
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Server className="w-4 h-4 text-blue-400" />
                <span>Alterar Caminho / IP do Firebird</span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                    Servidor / IP Firebird
                  </label>
                  <input
                    type="text"
                    value={host}
                    onChange={(e) => setHost(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-blue-500"
                    placeholder="127.0.0.1"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Porta</label>
                  <input
                    type="number"
                    value={port}
                    onChange={(e) => setPort(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-blue-500"
                    placeholder="3050"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                  Caminho do Banco (.FDB) no Servidor
                </label>
                <input
                  type="text"
                  value={database}
                  onChange={(e) => setDatabase(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white font-mono focus:outline-none focus:border-blue-500"
                  placeholder="c:\TSD\Host\HOST.FDB"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Usuário Firebird</label>
                  <input
                    type="text"
                    value={user}
                    onChange={(e) => setUser(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-blue-500"
                    placeholder="SYSDBA"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                    Senha {summary?.config?.hasPassword ? '(deixe em branco para manter)' : ''}
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-blue-500"
                    placeholder="••••••••"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-2 shadow-lg shadow-blue-600/20 cursor-pointer disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Testando e Salvando...' : 'Conectar e Salvar'}</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      {/* Resumo dos dados encontrados no HOST.FDB */}
      {summary?.connected && summary.counts && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {[
            { label: 'Produtos', value: summary.counts.produtos, icon: Package, color: 'text-blue-400' },
            { label: 'Clientes', value: summary.counts.clientes, icon: Users, color: 'text-emerald-400' },
            { label: 'DAVs', value: summary.counts.dav, icon: ShoppingCart, color: 'text-amber-400' },
            { label: 'NFC-e', value: summary.counts.nfce, icon: FileText, color: 'text-cyan-400' },
            { label: 'NF-e', value: summary.counts.nfe, icon: FileText, color: 'text-indigo-400' },
            { label: 'Ordens Serv.', value: summary.counts.os, icon: Building2, color: 'text-purple-400' },
            { label: 'Encartes', value: summary.counts.encartes, icon: Tag, color: 'text-pink-400' },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div key={stat.label} className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold text-slate-400">{stat.label}</span>
                  <Icon className={`w-4 h-4 ${stat.color}`} />
                </div>
                <p className="text-xl font-black text-white">{stat.value.toLocaleString('pt-BR')}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* Tutorial Completo de Instalação e Conexão */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 space-y-5">
        <div className="flex items-center gap-2.5 border-b border-slate-800 pb-3">
          <HelpCircle className="w-5 h-5 text-blue-400" />
          <div>
            <h2 className="text-sm font-black text-white">
              Tutorial Rápido: Como Instalar, Conectar o Agente (.EXE) e Usar o Banco HOST.FDB
            </h2>
            <p className="text-xs text-slate-400">
              Siga estes passos na primeira configuração no computador onde o sistema Host está instalado.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 space-y-2">
            <span className="px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-400 font-black text-[10px]">
              PASSO 1 — EXECUTAR O AGENTE (.EXE)
            </span>
            <p className="font-bold text-white">Baixe e abra o HostPro-Agente.exe</p>
            <ul className="list-disc list-inside space-y-1 text-slate-300">
              <li>Clique em <strong>Baixar Agente (.EXE)</strong> acima (é necessário ter o Node.js instalado no PC).</li>
              <li>Se o Windows SmartScreen avisar na 1ª vez, clique em <strong>Mais informações → Executar assim mesmo</strong>.</li>
              <li>Ele roda <strong>em segundo plano</strong> com um ícone azul perto do relógio do Windows (bandeja).</li>
              <li>Na 1ª execução ele baixa o túnel e os drivers automaticamente e abre o navegador já conectado.</li>
            </ul>
          </div>

          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 space-y-2">
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-black text-[10px]">
              PASSO 2 — PRECISA ENVIAR O BANCO HOST.FDB?
            </span>
            <p className="font-bold text-white">Quando apontar o caminho vs. enviar arquivo</p>
            <ul className="list-disc list-inside space-y-1 text-slate-300">
              <li>
                <strong>Uso ao vivo (Recomendado):</strong> Se o Host já está instalado neste PC, <strong>não precisa enviar o arquivo</strong>. Basta deixar o caminho <code className="text-blue-300">c:\TSD\Host\HOST.FDB</code> e porta <code className="text-blue-300">3050</code> — tudo atualiza em tempo real.
              </li>
              <li>
                <strong>Backup / outro banco:</strong> Use a caixa <strong>Enviar / Selecionar Arquivo HOST.FDB</strong> apenas se quiser abrir uma cópia avulsa ou backup.
              </li>
              <li>
                <strong>Em rede local:</strong> Se o Firebird estiver em outro servidor da loja, troque <code className="text-blue-300">127.0.0.1</code> pelo IP do servidor (porta <code className="text-blue-300">3050</code>).
              </li>
            </ul>
          </div>

          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 space-y-2">
            <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 font-black text-[10px]">
              PASSO 3 — SE DER &quot;FAILED TO FETCH&quot; NO NAVEGADOR
            </span>
            <p className="font-bold text-white">Como liberar ou usar a URL do túnel</p>
            <ul className="list-disc list-inside space-y-1 text-slate-300">
              <li>
                <strong>Via Túnel HTTPS:</strong> Clique com o botão direito no ícone do HostPro perto do relógio → <strong>Copiar URL do Túnel HTTPS</strong>, cole em <strong>Ponte Agente Local</strong> e clique em <strong>Aplicar Ponte & Reconectar</strong>.
              </li>
              <li>
                <strong>Via Ponte Local (127.0.0.1:3055):</strong> Clique em <strong>Liberar no Navegador</strong> e mude <strong>Conteúdo não seguro / Rede local</strong> para <strong>Permitir</strong> nas configurações do site.
              </li>
            </ul>
          </div>

          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 space-y-2">
            <span className="px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-400 font-black text-[10px]">
              PASSO 4 — GERENCIAR OU FECHAR O AGENTE
            </span>
            <p className="font-bold text-white">Controle pela bandeja do Windows</p>
            <ul className="list-disc list-inside space-y-1 text-slate-300">
              <li>Clique com o <strong>botão direito</strong> no ícone do HostPro perto do relógio para ver o status, copiar a URL, abrir o site ou clicar em <strong>Encerrar Agente</strong>.</li>
              <li>Enquanto o ícone estiver ativo perto do relógio, todas as abas (<strong>Dashboard, Clientes, Produtos, Financeiro, XMLs, Encartes</strong>) funcionam em tempo real.</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Popup estilo Cookie/Permissão para liberar Acesso Local no Navegador */}
      {showPermissionModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-blue-500/40 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-500/15 text-blue-400 flex items-center justify-center shrink-0">
                  <Database className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">
                    Permitir Conexão com o Banco Local
                  </h3>
                  <p className="text-xs text-slate-400">
                    Seu navegador bloqueou a comunicação com o <code className="text-blue-300">HostPro-Agente.exe</code> (127.0.0.1:3055).
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 space-y-2.5 text-xs text-slate-300">
              <p className="font-bold text-white">Como liberar em 3 cliques (só precisa 1 vez):</p>
              <ol className="list-decimal list-inside space-y-1.5 text-slate-300">
                <li>
                  Clique no ícone de <strong>Configurações do site</strong> ao lado esquerdo do endereço <code className="text-blue-300">{typeof window !== 'undefined' ? window.location.hostname : 'negociapro.app-br.workers.dev'}</code>.
                </li>
                <li>
                  Abra <strong>Configurações do site</strong> e mude <strong>Conteúdo não seguro</strong> (e <strong>Acesso à rede local</strong>, se houver) para <strong className="text-emerald-400">Permitir</strong>.
                </li>
                <li>
                  Clique no botão abaixo para testar e conectar imediatamente.
                </li>
              </ol>

              <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-400">Ou abra direto no Chrome:</span>
                <button
                  type="button"
                  onClick={() => {
                    const origin = typeof window !== 'undefined' ? encodeURIComponent(window.location.origin) : '';
                    const url = `chrome://settings/content/siteDetails?site=${origin}`;
                    navigator.clipboard?.writeText(url);
                    setCopiedSettingsUrl(true);
                    setTimeout(() => setCopiedSettingsUrl(false), 3000);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-blue-300 text-[11px] font-bold cursor-pointer"
                >
                  {copiedSettingsUrl ? 'Link Copiado! Cole na barra do Chrome' : 'Copiar link de Configurações'}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowPermissionModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={async () => {
                  setAgentUrl(agentUrlInput || DEFAULT_LOCAL_AGENT_URL);
                  await loadConfig();
                  await refreshHost();
                  setShowPermissionModal(false);
                }}
                className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-2 cursor-pointer shadow-lg shadow-blue-600/25"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Já Permiti — Reconectar Agora</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
