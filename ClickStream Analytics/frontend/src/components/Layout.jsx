import React, { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  BarChart3,
  ChevronRight,
  Command,
  Database,
  Filter,
  GitBranch,
  Lightbulb,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings as SettingsIcon,
  Share2,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { healthApi } from '../services/api';
import AmbientBackground from './AmbientBackground';
import BrandLogo from './BrandLogo';
import CommandPalette from './CommandPalette';
import StatusBadge from './StatusBadge';
import ThemeToggle from './ThemeToggle';

const NAV_SECTIONS = [
  {
    title: 'Workspace',
    items: [
      { to: '/', label: 'Executive Overview', icon: BarChart3, keywords: 'kpi revenue overview dashboard' },
      { to: '/datasets', label: 'Dataset Management', icon: Database, keywords: 'csv upload preview validate mongodb' },
    ],
  },
  {
    title: 'Analytics Intelligence',
    items: [
      { to: '/funnel', label: 'Funnel Analysis', icon: Filter, keywords: 'conversion dropoff view cart purchase' },
      { to: '/journeys', label: 'Customer Journeys', icon: GitBranch, keywords: 'paths timeline sessions sankey user' },
      { to: '/attribution', label: 'Attribution Analysis', icon: Share2, keywords: 'first last assisted linear position touch' },
      { to: '/segmentation', label: 'Customer Segmentation', icon: Users, keywords: 'kmeans clusters high value browser' },
    ],
  },
  {
    title: 'Business Intelligence',
    items: [
      { to: '/recommendations', label: 'Business Recommendations', icon: Lightbulb, keywords: 'insights actions priority optimization' },
    ],
  },
  {
    title: 'Preferences',
    items: [
      { to: '/settings', label: 'Settings', icon: SettingsIcon, keywords: 'profile theme health account' },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_SECTIONS.flatMap((section) =>
  section.items.map((item) => ({ ...item, section: section.title }))
);

export default function Layout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('cs_sidebar_collapsed') === 'true');
  const [health, setHealth] = useState(null);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);

  const profileRef = useRef(null);
  const statusRef = useRef(null);

  useEffect(() => {
    healthApi.check().then(setHealth).catch(() => setHealth({ status: 'unreachable', database: 'unreachable' }));
  }, []);

  useEffect(() => {
    localStorage.setItem('cs_sidebar_collapsed', String(collapsed));
  }, [collapsed]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const onOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
      if (statusRef.current && !statusRef.current.contains(e.target)) setStatusOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const currentNav = ALL_NAV_ITEMS.find((item) => item.to === location.pathname) || ALL_NAV_ITEMS[0];

  const initials = useMemo(() => {
    const name = user?.full_name || user?.email || 'U';
    return name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('');
  }, [user]);

  const SidebarBody = ({ isMobile = false }) => {
    const isCompact = !isMobile && collapsed;
    return (
      <div className="flex flex-col h-full select-none">
        <div
          className={`h-16 px-4 border-b border-slate-200/80 dark:border-white/[0.06] flex items-center ${
            isCompact ? 'justify-center' : 'justify-between'
          }`}
        >
          <BrandLogo compact={isCompact} />
          {isMobile && (
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close navigation"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-[#F4F6FA]"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto overflow-x-hidden">
          {NAV_SECTIONS.map((section, sIdx) => (
            <div key={section.title} className="space-y-1">
              {!isCompact ? (
                <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400 dark:text-[#737D91]">
                  {section.title}
                </p>
              ) : (
                sIdx > 0 && <div className="mx-2 my-2 border-t border-slate-200 dark:border-white/[0.06]" />
              )}

              {section.items.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === '/'}
                  onClick={() => setSidebarOpen(false)}
                  title={isCompact ? label : undefined}
                  className={({ isActive }) =>
                    `group relative flex items-center ${
                      isCompact ? 'justify-center px-2' : 'px-3'
                    } py-2.5 rounded-xl text-[13px] font-medium transition-colors duration-150 ${
                      isActive
                        ? 'text-indigo-700 dark:text-[#F4F6FA]'
                        : 'text-slate-600 dark:text-[#A2A9B8] hover:bg-slate-100/90 dark:hover:bg-white/[0.04] hover:text-slate-900 dark:hover:text-[#F4F6FA]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <motion.span
                          layoutId={isMobile ? 'activeNavMobile' : 'activeNavDesktop'}
                          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                          className="absolute inset-0 rounded-xl bg-indigo-500/8 dark:bg-white/[0.05] border border-indigo-500/18 dark:border-white/[0.09] pointer-events-none"
                        />
                      )}
                      {isActive && !isCompact && (
                        <span className="absolute left-0 top-2.5 bottom-2.5 w-[2.5px] rounded-r-full bg-gradient-to-b from-[#8174F2] to-[#55C9E8] z-10" />
                      )}
                      <Icon
                        className={`relative z-10 w-[17px] h-[17px] shrink-0 transition-transform duration-150 group-hover:scale-105 ${
                          isActive ? 'text-indigo-600 dark:text-[#55C9E8]' : ''
                        }`}
                      />
                      {!isCompact && <span className="relative z-10 ml-3 truncate">{label}</span>}

                      {isCompact && (
                        <span className="pointer-events-none absolute left-full ml-3 px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-[#10141D] text-[#F4F6FA] text-xs font-medium whitespace-nowrap opacity-0 translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150 shadow-xl z-50 border border-white/[0.08]">
                          {label}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-200/80 dark:border-white/[0.06] space-y-2.5">
          {!isMobile && (
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className={`w-full flex items-center ${
                isCompact ? 'justify-center' : 'justify-between px-3'
              } py-2 rounded-xl text-xs font-medium text-slate-500 dark:text-[#737D91] hover:bg-slate-100 dark:hover:bg-white/[0.04] hover:text-slate-900 dark:hover:text-[#F4F6FA] transition-colors`}
              aria-label={isCompact ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {!isCompact && <span>Collapse Sidebar</span>}
              {isCompact ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
          )}

          {!isCompact && (
            <div className="rounded-xl bg-slate-100/80 dark:bg-[#10141D]/90 border border-slate-200/70 dark:border-white/[0.06] p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-900 dark:text-[#F4F6FA] truncate">
                  {user?.full_name}
                </p>
                <StatusBadge value={user?.role} />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-[#737D91] truncate">{user?.email}</p>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex relative bg-[#F6F7FA] dark:bg-[#050609]">
      <AmbientBackground />

      <aside
        className={`hidden lg:block shrink-0 z-20 transition-[width] duration-200 ease-out ${
          collapsed ? 'w-[92px]' : 'w-[280px]'
        } p-3 pr-0`}
      >
        <div className="sticky top-3 h-[calc(100vh-1.5rem)] rounded-2xl glass-sidebar overflow-hidden">
          <SidebarBody />
        </div>
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#050609]/80 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative w-72 bg-white dark:bg-[#090C12] border-r border-slate-200 dark:border-white/[0.07] z-10 cs-page-enter">
            <SidebarBody isMobile />
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0 relative z-10">
        <header className="sticky top-0 z-30 h-16 glass-topbar px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-white/[0.08] text-slate-600 dark:text-[#A2A9B8] hover:bg-slate-100 dark:hover:bg-white/[0.05]"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="min-w-0">
              <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-medium text-slate-400 dark:text-[#737D91]">
                <span>Clickstream</span>
                <ChevronRight className="w-3 h-3" />
                <span>{currentNav.section}</span>
                <ChevronRight className="w-3 h-3" />
                <span className="text-indigo-600 dark:text-[#55C9E8] font-semibold">{currentNav.label}</span>
              </div>
              <h1 className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-[#F4F6FA] truncate">
                {currentNav.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="hidden sm:inline-flex items-center gap-3 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/75 dark:bg-[#10141D]/85 text-xs text-slate-500 dark:text-[#A2A9B8] hover:border-indigo-400/50 dark:hover:border-[#55C9E8]/35 transition-colors"
            >
              <span className="inline-flex items-center gap-1.5">
                <Search className="w-3.5 h-3.5 text-indigo-500 dark:text-[#55C9E8]" />
                Quick jump...
              </span>
              <kbd className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/[0.06] text-[10px] font-mono text-slate-500 dark:text-[#A2A9B8] border border-slate-200 dark:border-white/[0.08]">
                <Command className="w-2.5 h-2.5" />K
              </kbd>
            </button>

            <div ref={statusRef} className="relative">
              <button
                type="button"
                onClick={() => setStatusOpen((s) => !s)}
                aria-label="System connectivity status"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition-colors ${
                  health?.database === 'connected'
                    ? 'bg-[#36C99A]/10 text-emerald-700 dark:text-[#36C99A] border-[#36C99A]/25'
                    : 'bg-[#EAB96C]/10 text-amber-700 dark:text-[#EAB96C] border-[#EAB96C]/25'
                }`}
              >
                <Activity className="w-3.5 h-3.5" />
                <span className="hidden md:inline">
                  {health?.database === 'connected' ? 'Cluster Live' : `DB: ${health?.database || 'checking'}`}
                </span>
              </button>

              {statusOpen && (
                <div className="cs-dropdown-panel cs-dropdown-enter absolute right-0 mt-2 w-72 p-3.5 z-50 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/[0.08] pb-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-[#F4F6FA]">Backend Telemetry</span>
                    <span className="text-[10.5px] font-mono text-slate-400 dark:text-[#737D91]">/api/health</span>
                  </div>
                  <div className="text-xs space-y-1.5 text-slate-600 dark:text-[#A2A9B8]">
                    <div className="flex justify-between">
                      <span>API Status</span>
                      <strong className="capitalize text-slate-900 dark:text-[#F4F6FA]">{health?.status || 'checking'}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>MongoDB</span>
                      <strong className="capitalize text-slate-900 dark:text-[#F4F6FA]">{health?.database || 'checking'}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Database</span>
                      <strong className="font-mono text-slate-900 dark:text-[#F4F6FA]">{health?.database_name || '—'}</strong>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <ThemeToggle />

            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((o) => !o)}
                className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full border border-slate-200 dark:border-white/[0.08] bg-white/75 dark:bg-[#10141D]/85 hover:border-[#55C9E8]/40 transition-colors"
              >
                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#8174F2] to-[#55C9E8] text-white text-xs font-bold flex items-center justify-center">
                  {initials}
                </div>
                <span className="hidden sm:inline text-xs font-semibold text-slate-700 dark:text-[#F4F6FA] max-w-[110px] truncate">
                  {user?.full_name}
                </span>
              </button>

              {profileOpen && (
                <div className="cs-dropdown-panel cs-dropdown-enter absolute right-0 mt-2 w-60 p-2 z-50 space-y-1">
                  <div className="px-3 py-2 border-b border-slate-200 dark:border-white/[0.08]">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-900 dark:text-[#F4F6FA] truncate">{user?.full_name}</p>
                      <StatusBadge value={user?.role} />
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-[#737D91] truncate mt-0.5">{user?.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('/settings');
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-[#A2A9B8] hover:bg-slate-100 dark:hover:bg-white/[0.05] text-left"
                  >
                    <SettingsIcon className="w-3.5 h-3.5" /> Workspace Settings
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      logout();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-rose-600 dark:text-[#F47C88] hover:bg-[#F47C88]/10 text-left"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:px-8 lg:py-7 max-w-[1480px] w-full mx-auto">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>

      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        navItems={ALL_NAV_ITEMS}
      />
    </div>
  );
}
