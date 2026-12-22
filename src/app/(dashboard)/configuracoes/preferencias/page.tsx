'use client';

import { hostFetch } from '@/lib/hostApi';

import React, { useEffect, useState } from 'react';
import { Sliders, Save, Mail, FolderOpen, CheckCircle2 } from 'lucide-react';

export default function PreferenciasContabilidadePage() {
  const [accountingName, setAccountingName] = useState('Contabilidade');
  const [accountingEmail, setAccountingEmail] = useState('');
  const [xmlBaseDir, setXmlBaseDir] = useState('c:\\TSD\\Host');
  const [resendApiKey, setResendApiKey] = useState('');
  const [senderEmail, setSenderEmail] = useState('onboarding@resend.dev');
  const [defaultDashboardDays, setDefaultDashboardDays] = useState(30);
  const [lowStockAlert, setLowStockAlert] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    hostFetch('/api/host/preferences', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        setAccountingName(d.accountingName || 'Contabilidade');
        setAccountingEmail(d.accountingEmail || '');
        setXmlBaseDir(d.xmlBaseDir || 'c:\\TSD\\Host');
        setResendApiKey(d.resendApiKey || '');
        setSenderEmail(d.senderEmail || 'onboarding@resend.dev');
        setDefaultDashboardDays(d.defaultDashboardDays || 30);
        setLowStockAlert(d.lowStockAlert !== false);
      });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    try {
      const res = await hostFetch('/api/host/preferences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountingName,
          accountingEmail,
          xmlBaseDir,
          resendApiKey,
          senderEmail,
          defaultDashboardDays,
          lowStockAlert,
        }),
      });
      if (res.ok) {
        setSavedMsg('Configurações salvas com sucesso!');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-2.5">
          <Sliders className="w-6 h-6 text-blue-400" />
          <span>Contabilidade, XMLs & Preferências</span>
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Configure o e-mail da sua contabilidade, a pasta de XMLs do Host e o envio automático.
        </p>
      </div>

      {savedMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{savedMsg}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-5">
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Mail className="w-4 h-4 text-blue-400" />
            <span>Dados da Contabilidade</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                Nome do Escritório / Contador
              </label>
              <input
                type="text"
                value={accountingName}
                onChange={(e) => setAccountingName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                E-mail Padrão da Contabilidade
              </label>
              <input
                type="email"
                value={accountingEmail}
                onChange={(e) => setAccountingEmail(e.target.value)}
                placeholder="fiscal@contabilidade.com.br"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
              />
            </div>
          </div>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <FolderOpen className="w-4 h-4 text-amber-400" />
            <span>Pasta de XMLs & Envio por E-mail</span>
          </h2>

          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
              Pasta Raiz do Host (onde ficam XML / XML_NFCe)
            </label>
            <input
              type="text"
              value={xmlBaseDir}
              onChange={(e) => setXmlBaseDir(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white font-mono"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                Resend API Key (opcional, para envio direto)
              </label>
              <input
                type="password"
                value={resendApiKey}
                onChange={(e) => setResendApiKey(e.target.value)}
                placeholder="re_..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white font-mono"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                E-mail Remetente
              </label>
              <input
                type="text"
                value={senderEmail}
                onChange={(e) => setSenderEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
              />
            </div>
          </div>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-bold text-white">Exibição do Painel</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                Período padrão do Dashboard (dias)
              </label>
              <select
                value={defaultDashboardDays}
                onChange={(e) => setDefaultDashboardDays(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
              >
                <option value={7}>7 dias</option>
                <option value={30}>30 dias</option>
                <option value={90}>90 dias</option>
                <option value={365}>365 dias</option>
              </select>
            </div>

            <label className="flex items-center gap-3 cursor-pointer pt-4">
              <input
                type="checkbox"
                checked={lowStockAlert}
                onChange={(e) => setLowStockAlert(e.target.checked)}
                className="w-4 h-4 rounded"
              />
              <span className="text-xs font-bold text-slate-200">
                Destacar produtos abaixo do estoque mínimo
              </span>
            </label>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Salvando...' : 'Salvar Configurações'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
