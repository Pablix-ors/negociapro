'use client';

import { hostFetch } from '@/lib/hostApi';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useMaster } from '@/context/MasterAuthContext';
import { formatCurrency } from '@/lib/formatters';
import InstallPWAButton from '@/components/pwa/InstallPWAButton';
import { useSidebar } from '@/context/SidebarContext';
import { useTheme } from '@/context/ThemeContext';
import { playNotificationSound } from '@/lib/soundAlert';
import {
  Search,
  Bell,
  User,
  LogOut,
  Building2,
  Package,
  Users,
  ShoppingCart,
  Command,
  ShieldCheck,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Moon,
  Volume2,
  VolumeX,
  ArrowDownCircle,
  ArrowUpCircle,
  FileArchive,
  AlertTriangle,
} from 'lucide-react';

export default function Topbar() {
  const { isCollapsed, toggleSidebar } = useSidebar();
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';
  const router = useRouter();
  const { user, company, logout } = useAuth();
  const { impersonatedCompany, masterUser } = useMaster();

  interface HostNotif {
    id: string;
    type: string;
    severity: 'danger' | 'warning' | 'info';
    title: string;
    message: string;
    link: string;
    timestamp: string;
  }

  const [rawNotifications, setRawNotifications] = useState<HostNotif[]>([]);
  const [readIds, setReadIds] = useState<string[]>([]);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const lastSoundedIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    try {
      const savedRead = JSON.parse(localStorage.getItem('hostpro_read_notifs') || '[]');
      if (Array.isArray(savedRead)) setReadIds(savedRead);
      const savedSound = localStorage.getItem('hostpro_sound_enabled');
      if (savedSound === 'false') setSoundEnabled(false);
    } catch {}
  }, []);

  const fetchNotifications = React.useCallback(async () => {
    try {
      const res = await hostFetch('/api/host/notifications', { cache: 'no-store' });
      const data = await res.json();
      const list: HostNotif[] = data.notifications || [];
      setRawNotifications(list);

      // Tocar som se houver nova notificação ainda não alertada
      const savedRead: string[] = JSON.parse(localStorage.getItem('hostpro_read_notifs') || '[]');
      const soundOn = localStorage.getItem('hostpro_sound_enabled') !== 'false';
      const newOnes = list.filter(
        (n) => !savedRead.includes(n.id) && !lastSoundedIdsRef.current.has(n.id)
      );
      if (newOnes.length > 0 && soundOn) {
        const hasDanger = newOnes.some((n) => n.severity === 'danger');
        const hasWarning = newOnes.some((n) => n.severity === 'warning');
        playNotificationSound(hasDanger ? 'danger' : hasWarning ? 'warning' : 'info');
      }
      list.forEach((n) => lastSoundedIdsRef.current.add(n.id));
    } catch {}
  }, []);

  useEffect(() => {
    fetchNotifications();
    const iv = setInterval(fetchNotifications, 60000);
    return () => clearInterval(iv);
  }, [fetchNotifications]);

  const notifications = rawNotifications.map((n) => ({
    ...n,
    read: readIds.includes(n.id),
  }));
  const unreadNotificationsCount = notifications.filter((n) => !n.read).length;

  const markNotificationAsRead = (id: string) => {
    setReadIds((prev) => {
      const next = prev.includes(id) ? prev : [...prev, id];
      localStorage.setItem('hostpro_read_notifs', JSON.stringify(next));
      return next;
    });
  };

  const markAllNotificationsAsRead = () => {
    const allIds = rawNotifications.map((n) => n.id);
    setReadIds(allIds);
    localStorage.setItem('hostpro_read_notifs', JSON.stringify(allIds));
  };

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    localStorage.setItem('hostpro_sound_enabled', String(next));
    if (next) playNotificationSound('info');
  };

  const isMasterImpersonating = Boolean(impersonatedCompany);
  const displayName = isMasterImpersonating
    ? (masterUser?.name ? `${masterUser.name} (Master)` : 'Pablix (Suporte Master)')
    : (user?.name || 'Administrador');

  const displayRole = isMasterImpersonating ? 'SUPORTE MASTER' : (user?.role || 'ADMIN');

  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [hostCustomers, setHostCustomers] = useState<Array<{ ID_CLIENTE: number; CLIENTE: string; CPF_CNPJ: string; MUNICIPIO: string; UF: string }>>([]);
  const [hostProducts, setHostProducts] = useState<Array<{ ID_PRODUTO: number; PRODUTO: string; BARRAS: string; ESTOQUE: number; UNIDADE_COMECIAL: string; VALOR_VENDA: number }>>([]);
  const [hostSales, setHostSales] = useState<Array<{ ID: number; NUMERO: number; CLIENTE: string; VALOR_FINAL: number }>>([]);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);

  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  // Busca em tempo real no HOST.FDB quando o usuário digita no modal global
  useEffect(() => {
    if (!searchOpen || !query.trim()) {
      setHostCustomers([]);
      setHostProducts([]);
      setHostSales([]);
      return;
    }
    const q = encodeURIComponent(query.trim());
    const t = setTimeout(async () => {
      try {
        const [cRes, pRes, sRes] = await Promise.all([
          hostFetch(`/api/host/customers?search=${q}&limit=4`, { cache: 'no-store' }),
          hostFetch(`/api/host/products?search=${q}&limit=4`, { cache: 'no-store' }),
          hostFetch(`/api/host/sales?type=DAV&search=${q}&limit=4`, { cache: 'no-store' }),
        ]);
        const [cData, pData, sData] = await Promise.all([cRes.json(), pRes.json(), sRes.json()]);
        setHostCustomers(cData.items || []);
        setHostProducts(pData.items || []);
        setHostSales(sData.items || []);
      } catch {
        // ignore search error
      }
    }, 220);
    return () => clearTimeout(t);
  }, [searchOpen, query]);

  // Fecha os dropdowns ao clicar fora
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileDropdownOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setNotifDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <>
      <header
        className={`h-16 border-b px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30 shadow-2xs gap-3 transition-colors ${
          isDark
            ? 'bg-slate-900 border-slate-800 text-slate-100'
            : 'bg-white border-slate-200/80 text-slate-900'
        }`}
      >
        {/* Toggle Menu Lateral & Busca Global (Trigger) */}
        <div className="flex items-center space-x-2 sm:space-x-3 flex-1 min-w-0 max-w-xs sm:max-w-md lg:max-w-lg">
          <button
            type="button"
            onClick={toggleSidebar}
            title={isCollapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
            className={`p-2 rounded-xl transition-colors cursor-pointer shrink-0 border shadow-2xs hidden lg:flex items-center justify-center ${
              isDark
                ? 'text-slate-300 hover:text-white hover:bg-slate-800 border-slate-700'
                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100 border-slate-200/80'
            }`}
          >
            {isCollapsed ? (
              <PanelLeftOpen className="w-4 h-4 text-blue-500" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className={`flex-1 flex items-center justify-between px-3.5 py-2 rounded-xl text-xs border transition-all cursor-pointer group min-w-0 ${
              isDark
                ? 'bg-slate-950 hover:bg-slate-800 text-slate-300 border-slate-800'
                : 'bg-slate-50 hover:bg-slate-100/80 text-slate-500 border-slate-200/80'
            }`}
          >
            <div className="flex items-center space-x-2 truncate min-w-0">
              <Search className="w-4 h-4 text-slate-400 group-hover:text-blue-500 transition-colors shrink-0" />
              <span className="truncate hidden xs:inline sm:inline">Pesquisar clientes, produtos...</span>
              <span className="truncate inline xs:hidden sm:hidden">Buscar...</span>
            </div>
            <kbd
              className={`hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono border rounded shadow-2xs shrink-0 ml-1 ${
                isDark
                  ? 'bg-slate-900 border-slate-700 text-slate-400'
                  : 'bg-white border-slate-200 text-slate-400'
              }`}
            >
              <Command className="w-3 h-3 mr-0.5" /> K
            </kbd>
          </button>
        </div>

        {/* Ações Rápidas do Topo */}
        <div className="flex items-center space-x-2 sm:space-x-3 shrink-0">
          {/* Identificação Visível da Empresa / Estabelecimento */}
          <div
            className={`hidden md:flex items-center space-x-1.5 px-3 py-1.5 border rounded-xl text-xs ${
              isDark
                ? 'bg-slate-950 border-slate-800 text-slate-300'
                : 'bg-slate-50 border-slate-200/80 text-slate-700'
            }`}
          >
            <span className="text-[11px] text-slate-400 font-medium">Empresa:</span>
            <span
              className={`font-bold truncate max-w-[160px] 2xl:max-w-[220px] ${
                isDark ? 'text-white' : 'text-slate-900'
              }`}
              title={company?.trade_name || company?.name || 'Estabelecimento'}
            >
              {company?.trade_name || company?.name || 'Estabelecimento'}
            </span>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            title={isDark ? 'Mudar para Tema Claro' : 'Mudar para Tema Escuro'}
            className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              isDark
                ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-amber-300'
                : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
            }`}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span className="hidden sm:inline">{isDark ? 'Claro' : 'Escuro'}</span>
          </button>

          <div className="hidden sm:block">
            <InstallPWAButton variant="topbar" />
          </div>

          {/* Notificações Interativas com Dropdown */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => {
                setNotifDropdownOpen(!notifDropdownOpen);
                setProfileDropdownOpen(false);
              }}
              className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors relative cursor-pointer"
              title="Notificações Comerciais"
            >
              <Bell className="w-4 h-4" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 bg-rose-600 text-white text-[9px] font-black rounded-full flex items-center justify-center animate-pulse">
                  {unreadNotificationsCount}
                </span>
              )}
            </button>

            {/* Dropdown de Notificações */}
            {notifDropdownOpen && (
              <div
                className={`absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl shadow-2xl border py-3 z-50 animate-in fade-in zoom-in-95 ${
                  isDark
                    ? 'bg-slate-900 border-slate-800 text-slate-100'
                    : 'bg-white border-slate-200 text-slate-900'
                }`}
              >
                <div
                  className={`px-4 pb-2.5 border-b flex items-center justify-between gap-2 ${
                    isDark ? 'border-slate-800' : 'border-slate-100'
                  }`}
                >
                  <div className="flex items-center space-x-2">
                    <span className="text-xs font-bold">Alertas Financeiros & XMLs</span>
                    {unreadNotificationsCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-rose-500/20 text-rose-400 text-[10px] font-black">
                        {unreadNotificationsCount}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={toggleSound}
                      title={soundEnabled ? 'Silenciar alertas sonoros' : 'Ativar alertas sonoros'}
                      className={`p-1.5 rounded-lg border text-[10px] font-bold flex items-center gap-1 cursor-pointer ${
                        soundEnabled
                          ? 'bg-blue-500/15 border-blue-500/30 text-blue-400'
                          : 'bg-slate-800 border-slate-700 text-slate-400'
                      }`}
                    >
                      {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => playNotificationSound('danger')}
                      className="text-[10px] font-bold text-amber-400 hover:underline cursor-pointer"
                    >
                      Testar Som
                    </button>
                    {unreadNotificationsCount > 0 && (
                      <button
                        type="button"
                        onClick={() => markAllNotificationsAsRead()}
                        className="text-[10px] font-semibold text-blue-400 hover:underline cursor-pointer"
                      >
                        Lidas
                      </button>
                    )}
                  </div>
                </div>

                <div className={`max-h-80 overflow-y-auto divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-100'}`}>
                  {notifications.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-400">
                      Nenhum alerta financeiro ou fiscal no momento.
                    </div>
                  ) : (
                    notifications.map((n) => {
                      const isPagar = n.type.startsWith('PAGAR');
                      const isReceber = n.type.startsWith('RECEBER');
                      const isXml = n.type === 'XML_MENSAL';
                      return (
                        <div
                          key={n.id}
                          onClick={() => {
                            markNotificationAsRead(n.id);
                            if (n.link) {
                              router.push(n.link);
                              setNotifDropdownOpen(false);
                            }
                          }}
                          className={`p-3 cursor-pointer transition-colors flex items-start space-x-3 ${
                            isDark ? 'hover:bg-slate-800/60' : 'hover:bg-slate-50'
                          } ${!n.read ? (isDark ? 'bg-blue-500/10' : 'bg-blue-50/50') : ''}`}
                        >
                          <div
                            className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${
                              isPagar
                                ? 'bg-rose-500/15 text-rose-400'
                                : isReceber
                                ? 'bg-emerald-500/15 text-emerald-400'
                                : isXml
                                ? 'bg-blue-500/15 text-blue-400'
                                : 'bg-amber-500/15 text-amber-400'
                            }`}
                          >
                            {isPagar ? (
                              <ArrowDownCircle className="w-4 h-4" />
                            ) : isReceber ? (
                              <ArrowUpCircle className="w-4 h-4" />
                            ) : isXml ? (
                              <FileArchive className="w-4 h-4" />
                            ) : (
                              <AlertTriangle className="w-4 h-4" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className={`text-xs ${!n.read ? 'font-bold' : 'font-medium opacity-80'}`}>
                              {n.title}
                            </p>
                            <p className="text-[11px] opacity-75 mt-0.5 leading-snug">
                              {n.message}
                            </p>
                          </div>
                          {!n.read && (
                            <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0 mt-1.5" />
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Separador */}
          <div className="h-6 w-px bg-slate-200" />

          {/* Perfil do Usuário */}
          <div className="relative shrink-0" ref={profileRef}>
            <button
              type="button"
              onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
              className={`flex items-center space-x-2.5 p-1.5 rounded-xl transition-colors text-left max-w-[200px] sm:max-w-xs ${
                isMasterImpersonating
                  ? 'hover:bg-amber-50/80 bg-amber-50/40 border border-amber-200/60'
                  : 'hover:bg-slate-100'
              }`}
            >
              <div
                className={`w-8 h-8 rounded-full border flex items-center justify-center font-bold text-xs shrink-0 ${
                  isMasterImpersonating
                    ? 'bg-amber-500 text-slate-950 border-amber-600 shadow-xs'
                    : user?.role === 'ADMIN'
                    ? 'bg-blue-600 text-white border-blue-700 shadow-xs'
                    : 'bg-emerald-100 text-emerald-800 border-emerald-300'
                }`}
              >
                {isMasterImpersonating ? (
                  <ShieldCheck className="w-4 h-4 stroke-[2.5]" />
                ) : (
                  displayName.charAt(0).toUpperCase()
                )}
              </div>
              <div className="hidden lg:block min-w-0">
                <span className="text-xs font-bold text-slate-800 block leading-tight truncate" title={displayName}>
                  {displayName}
                </span>
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider block truncate ${
                    isMasterImpersonating
                      ? 'text-amber-600 font-black'
                      : user?.role === 'ADMIN'
                      ? 'text-blue-700 font-black'
                      : user?.role === 'GERENTE'
                      ? 'text-indigo-600 font-bold'
                      : 'text-emerald-700 font-bold'
                  }`}
                >
                  {isMasterImpersonating
                    ? 'SUPORTE MASTER'
                    : user?.role === 'ADMIN'
                    ? 'DONO / ADMIN'
                    : user?.role === 'GERENTE'
                    ? 'GERENTE'
                    : 'PROFISSIONAL'}
                </span>
              </div>
            </button>

            {/* Dropdown Menu */}
            {profileDropdownOpen && (
              <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-slate-100 py-2 z-50 animate-in fade-in zoom-in-95">
                <div className="px-4 py-2 border-b border-slate-100">
                  <p className="text-xs font-bold text-slate-900">{company?.trade_name || company?.name}</p>
                  <p className="text-[11px] text-slate-500 truncate">{user?.email}</p>
                </div>
                <div className="py-1">
                  <Link
                    href="/configuracoes/empresa"
                    onClick={() => setProfileDropdownOpen(false)}
                    className="flex items-center space-x-2.5 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 hover:text-blue-600"
                  >
                    <Building2 className="w-4 h-4" />
                    <span>Dados da Empresa</span>
                  </Link>
                  <Link
                    href="/configuracoes/perfil"
                    onClick={() => setProfileDropdownOpen(false)}
                    className="flex items-center space-x-2.5 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 hover:text-blue-600"
                  >
                    <User className="w-4 h-4" />
                    <span>Meu Perfil</span>
                  </Link>
                </div>
                <div className="border-t border-slate-100 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      router.push('/login');
                    }}
                    className="w-full flex items-center space-x-2.5 px-4 py-2 text-xs text-red-600 hover:bg-red-50 text-left"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sair da conta</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Modal de Pesquisa Global Instantânea */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-xl w-full shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95">
            <div className="p-3 border-b border-slate-200 flex items-center space-x-3 bg-slate-50">
              <Search className="w-5 h-5 text-blue-600" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Digite o nome de um cliente, produto ou número de venda..."
                className="w-full bg-transparent text-sm focus:outline-hidden text-slate-800 placeholder:text-slate-400 font-medium"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="text-xs px-2 py-1 bg-slate-200 text-slate-700 rounded-md font-bold"
              >
                ESC
              </button>
            </div>

            <div className="p-4 max-h-[60vh] overflow-y-auto space-y-4">
              {!query.trim() ? (
                <div className="text-center py-8 text-slate-400 text-xs">
                  Comece a digitar para encontrar instantaneamente clientes, produtos e vendas.
                </div>
              ) : (
                <>
                  {/* Clientes */}
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                      Clientes ({hostCustomers.length})
                    </span>
                    {hostCustomers.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">Nenhum cliente encontrado.</p>
                    ) : (
                      <div className="space-y-1">
                        {hostCustomers.map((c) => (
                          <div
                            key={c.ID_CLIENTE}
                            onClick={() => {
                              router.push(`/clientes`);
                              setSearchOpen(false);
                            }}
                            className="p-2.5 rounded-xl hover:bg-blue-50/60 cursor-pointer flex items-center justify-between border border-transparent hover:border-blue-100 transition-colors"
                          >
                            <div className="flex items-center space-x-2.5">
                              <div className="p-1.5 bg-blue-100 text-blue-700 rounded-lg">
                                <Users className="w-4 h-4" />
                              </div>
                              <div>
                                <p className="text-xs font-bold text-slate-800">{c.CLIENTE}</p>
                                <p className="text-[11px] text-slate-500">{c.CPF_CNPJ || '-'} • {c.MUNICIPIO || '-'}/{c.UF || '-'}</p>
                              </div>
                            </div>
                            <span className="text-[11px] font-semibold text-blue-600">Abrir</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Produtos */}
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                      Produtos ({hostProducts.length})
                    </span>
                    {hostProducts.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">Nenhum produto encontrado.</p>
                    ) : (
                      <div className="space-y-1">
                        {hostProducts.map((p) => (
                          <div
                            key={p.ID_PRODUTO}
                            onClick={() => {
                              router.push(`/produtos`);
                              setSearchOpen(false);
                            }}
                            className="p-2.5 rounded-xl hover:bg-blue-50/60 cursor-pointer flex items-center justify-between border border-transparent hover:border-blue-100 transition-colors"
                          >
                            <div className="flex items-center space-x-2.5">
                              <div className="p-1.5 bg-indigo-100 text-indigo-700 rounded-lg">
                                <Package className="w-4 h-4" />
                              </div>
                              <div>
                                <p className="text-xs font-bold text-slate-800">{p.PRODUTO}</p>
                                <p className="text-[11px] text-slate-500">Cód: #{p.ID_PRODUTO} • Barras: {p.BARRAS || '-'} • Estoque: {p.ESTOQUE} {p.UNIDADE_COMECIAL || 'UN'}</p>
                              </div>
                            </div>
                            <span className="text-xs font-black text-slate-900">{formatCurrency(p.VALOR_VENDA)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Vendas */}
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                      Vendas ({hostSales.length})
                    </span>
                    {hostSales.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">Nenhuma venda encontrada.</p>
                    ) : (
                      <div className="space-y-1">
                        {hostSales.map((s) => (
                          <div
                            key={s.ID}
                            onClick={() => {
                              router.push(`/vendas`);
                              setSearchOpen(false);
                            }}
                            className="p-2.5 rounded-xl hover:bg-blue-50/60 cursor-pointer flex items-center justify-between border border-transparent hover:border-blue-100 transition-colors"
                          >
                            <div className="flex items-center space-x-2.5">
                              <div className="p-1.5 bg-emerald-100 text-emerald-700 rounded-lg">
                                <ShoppingCart className="w-4 h-4" />
                              </div>
                              <div>
                                <p className="text-xs font-bold text-slate-800">DAV #{s.NUMERO || s.ID}</p>
                                <p className="text-[11px] text-slate-500">Cliente: {s.CLIENTE}</p>
                              </div>
                            </div>
                            <span className="text-xs font-black text-emerald-700">{formatCurrency(s.VALOR_FINAL)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
