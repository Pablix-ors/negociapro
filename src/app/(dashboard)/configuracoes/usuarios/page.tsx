'use client';

import { hostFetch } from '@/lib/hostApi';

import React, { useEffect, useState, useCallback } from 'react';
import {
  UserCheck,
  Plus,
  Edit2,
  Trash2,
  Eye,
  EyeOff,
  Shield,
  Check,
  X,
  LogIn,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

type PermissionKey =
  | 'dashboard'
  | 'vendas'
  | 'clientes'
  | 'produtos'
  | 'encartes'
  | 'conferencia'
  | 'caixa'
  | 'entregas'
  | 'etiquetas'
  | 'financeiro'
  | 'xmls'
  | 'relatorios'
  | 'host-config'
  | 'preferencias'
  | 'usuarios';

type UserProfilePreset =
  | 'ADMIN'
  | 'GERENTE'
  | 'FINANCEIRO'
  | 'ESTOQUE'
  | 'VENDEDOR'
  | 'PERSONALIZADO';

interface HostUser {
  id: string;
  name: string;
  username: string;
  password: string;
  profile: UserProfilePreset;
  permissions: PermissionKey[];
  active: boolean;
  createdAt: string;
}

interface PermMeta {
  key: PermissionKey;
  label: string;
  group: 'Operacional' | 'Gestão' | 'Sistema';
}

const PROFILE_LABELS: Record<UserProfilePreset, { label: string; desc: string }> = {
  ADMIN: { label: 'Administrador', desc: 'Acesso total a todos os módulos e configurações' },
  GERENTE: { label: 'Gerente', desc: 'Gestão completa sem mexer no banco/usuários' },
  FINANCEIRO: { label: 'Financeiro', desc: 'Caixa, Contas a Pagar/Receber, XMLs e Relatórios' },
  ESTOQUE: { label: 'Estoque', desc: 'Produtos, Encartes, Conferência, Entregas e Etiquetas' },
  VENDEDOR: { label: 'Vendedor', desc: 'Vendas, Clientes, Produtos, Encartes e Etiquetas' },
  PERSONALIZADO: { label: 'Personalizado', desc: 'Escolha exatamente quais abas o usuário pode ver' },
};

export default function UsuariosPermissoesPage() {
  const { switchLocalUser } = useAuth();
  const [users, setUsers] = useState<HostUser[]>([]);
  const [allPerms, setAllPerms] = useState<PermMeta[]>([]);
  const [presets, setPresets] = useState<Record<string, PermissionKey[]>>({});
  const [loading, setLoading] = useState(true);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [profile, setProfile] = useState<UserProfilePreset>('VENDEDOR');
  const [permissions, setPermissions] = useState<PermissionKey[]>([]);
  const [active, setActive] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  // Ver senha na tabela (por ID)
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await hostFetch('/api/host/users', { cache: 'no-store' });
      const data = await res.json();
      setUsers(data.users || []);
      setAllPerms(data.allPermissions || []);
      setPresets(data.presets || {});
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openNewModal = () => {
    setEditingId(null);
    setName('');
    setUsername('');
    setPassword('');
    setShowPassword(false);
    setProfile('VENDEDOR');
    setPermissions(presets.VENDEDOR || ['dashboard', 'vendas', 'clientes', 'produtos']);
    setActive(true);
    setErrorMsg('');
    setModalOpen(true);
  };

  const openEditModal = (u: HostUser) => {
    setEditingId(u.id);
    setName(u.name);
    setUsername(u.username);
    setPassword(u.password);
    setShowPassword(false);
    setProfile(u.profile);
    setPermissions(u.permissions || []);
    setActive(u.active);
    setErrorMsg('');
    setModalOpen(true);
  };

  const handleSelectProfile = (p: UserProfilePreset) => {
    setProfile(p);
    if (p !== 'PERSONALIZADO' && presets[p]) {
      setPermissions(presets[p]);
    }
  };

  const togglePermission = (key: PermissionKey) => {
    setProfile('PERSONALIZADO');
    setPermissions((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    try {
      const res = await hostFetch('/api/host/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingId,
          name,
          username,
          password,
          profile,
          permissions,
          active,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Erro ao salvar usuário.');
      } else {
        setUsers(data.users || []);
        setModalOpen(false);
      }
    } catch {
      setErrorMsg('Erro de comunicação com o servidor.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await hostFetch(`/api/host/users?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    const data = await res.json();
    if (res.ok && data.users) {
      setUsers(data.users);
    }
  };

  const groups: Array<'Operacional' | 'Gestão' | 'Sistema'> = ['Operacional', 'Gestão', 'Sistema'];

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-2.5">
            <UserCheck className="w-6 h-6 text-blue-400" />
            <span>Usuários & Permissões</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Crie usuários, escolha perfis pré-definidos ou personalize exatamente quais módulos cada operador pode acessar.
          </p>
        </div>

        <button
          type="button"
          onClick={openNewModal}
          className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-2 shadow-lg shadow-blue-600/20 cursor-pointer self-start"
        >
          <Plus className="w-4 h-4" />
          <span>Novo Usuário</span>
        </button>
      </div>

      {/* Tabela de Usuários */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px] font-bold border-b border-slate-800">
              <tr>
                <th className="px-4 py-3">Nome</th>
                <th className="px-4 py-3">Login</th>
                <th className="px-4 py-3">Senha</th>
                <th className="px-4 py-3">Perfil</th>
                <th className="px-4 py-3">Permissões</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {users.map((u) => {
                const isRevealed = Boolean(revealedIds[u.id]);
                return (
                  <tr key={u.id} className="hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-bold text-white">{u.name}</td>
                    <td className="px-4 py-3 font-mono text-slate-300">{u.username}</td>
                    <td className="px-4 py-3">
                      <div className="inline-flex items-center gap-1.5 font-mono text-slate-300">
                        <span>{isRevealed ? u.password : '••••••'}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedIds((prev) => ({ ...prev, [u.id]: !prev[u.id] }))
                          }
                          title={isRevealed ? 'Ocultar senha' : 'Ver senha'}
                          className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                        >
                          {isRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-500/15 text-blue-400 border border-blue-500/20">
                        {PROFILE_LABELS[u.profile]?.label || u.profile}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-300">
                      {u.permissions?.length || 0} de {allPerms.length || 15} abas
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          u.active
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : 'bg-rose-500/15 text-rose-400'
                        }`}
                      >
                        {u.active ? 'ATIVO' : 'INATIVO'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => switchLocalUser(u)}
                          title="Testar acesso deste usuário"
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <LogIn className="w-3.5 h-3.5" />
                          <span>Usar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(u)}
                          title="Editar usuário e permissões"
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        {u.id !== 'admin-1' && (
                          <button
                            type="button"
                            onClick={() => handleDelete(u.id)}
                            title="Excluir usuário"
                            className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!loading && users.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    Nenhum usuário cadastrado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Criar / Editar Usuário */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="bg-slate-900 border border-slate-800 rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-blue-400" />
                <h2 className="text-base font-black text-white">
                  {editingId ? 'Editar Usuário & Permissões' : 'Cadastrar Novo Usuário'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-bold">
                {errorMsg}
              </div>
            )}

            {/* Dados básicos */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                  Nome Completo
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Maria Silva"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                  Login / Usuário
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Ex: maria"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                  Senha
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Digite a senha"
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                    required={!editingId}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    title={showPassword ? 'Ocultar senha' : 'Ver senha'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            {/* Perfis Pré-definidos */}
            <div className="space-y-2">
              <label className="block text-[11px] font-bold uppercase text-slate-400">
                Perfil Pré-definido (ou Personalize abaixo)
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {(Object.keys(PROFILE_LABELS) as UserProfilePreset[]).map((pKey) => {
                  const info = PROFILE_LABELS[pKey];
                  const selected = profile === pKey;
                  return (
                    <button
                      key={pKey}
                      type="button"
                      onClick={() => handleSelectProfile(pKey)}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        selected
                          ? 'bg-blue-600/20 border-blue-500 text-white'
                          : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <p className="text-xs font-bold">{info.label}</p>
                      <p className="text-[10px] text-slate-400 mt-0.5 leading-tight">{info.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Permissões por Módulo */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold uppercase text-slate-400">
                  Permissões de Acesso ({permissions.length} selecionadas)
                </label>
                <div className="flex items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      setProfile('ADMIN');
                      setPermissions(allPerms.map((p) => p.key));
                    }}
                    className="text-blue-400 hover:underline font-bold cursor-pointer"
                  >
                    Marcar todas
                  </button>
                  <span className="text-slate-600">•</span>
                  <button
                    type="button"
                    onClick={() => {
                      setProfile('PERSONALIZADO');
                      setPermissions(['dashboard']);
                    }}
                    className="text-slate-400 hover:underline font-bold cursor-pointer"
                  >
                    Limpar
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {groups.map((grp) => (
                  <div key={grp} className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 space-y-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-blue-400 block pb-1 border-b border-slate-800">
                      {grp}
                    </span>
                    {allPerms
                      .filter((p) => p.group === grp)
                      .map((p) => {
                        const checked = permissions.includes(p.key);
                        return (
                          <label
                            key={p.key}
                            className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer py-1"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => togglePermission(p.key)}
                              className="w-4 h-4 rounded accent-blue-600"
                            />
                            <span>{p.label}</span>
                          </label>
                        );
                      })}
                  </div>
                ))}
              </div>
            </div>

            {/* Status & Salvar */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-800">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="w-4 h-4 rounded accent-emerald-500"
                />
                <span>Usuário Ativo</span>
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>{saving ? 'Salvando...' : 'Salvar Usuário'}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
