import {
  Activity,
  BarChart3,
  Bot,
  BrainCircuit,
  LayoutDashboard,
  Menu,
  MessageSquare,
  Plus,
  Settings,
  ShieldAlert,
  X,
} from 'lucide-react';
import { ReactNode, useState } from 'react';
import { AppSettings, BackendConnectionState, PageId } from '../types/opsrecall';

interface NavItem {
  id: PageId;
  label: string;
  Icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { id: 'incidents', label: 'Incident Management', Icon: ShieldAlert },
  { id: 'copilot', label: 'AI Copilot', Icon: Bot },
  { id: 'memory', label: 'Memory Explorer', Icon: BrainCircuit },
  { id: 'analytics', label: 'Analytics', Icon: BarChart3 },
  { id: 'feedback', label: 'Feedback', Icon: MessageSquare },
  { id: 'settings', label: 'Settings', Icon: Settings },
];

const PAGE_TITLES: Record<PageId, string> = {
  dashboard: 'Dashboard',
  incidents: 'Incident Management',
  copilot: 'AI Copilot',
  memory: 'Memory Explorer',
  analytics: 'Analytics',
  feedback: 'Feedback',
  settings: 'Settings',
};

const AVATAR_PATH = '/src/assets/images/avatar_lead_sre_1797388125470.jpg';

export function LayoutShell({
  activePage,
  onNavigate,
  onCreateIncidentClick,
  settings,
  connection,
  children,
}: {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  onCreateIncidentClick: () => void;
  settings: AppSettings;
  connection: BackendConnectionState;
  children: ReactNode;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  const initials = settings.engineerName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleSelectPage = (page: PageId) => {
    onNavigate(page);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#091120] border-r border-slate-800/80">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800/80 shrink-0">
        <button
          type="button"
          onClick={() => handleSelectPage('dashboard')}
          className="flex items-center gap-2.5 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400 rounded"
        >
          <div className="w-8 h-8 rounded-md bg-gradient-to-br from-cyan-500/20 to-blue-600/20 border border-cyan-500/30 flex items-center justify-center shrink-0">
            <Activity className="w-4 h-4 text-cyan-400" aria-hidden="true" />
          </div>
          <span className="font-display text-base font-semibold tracking-tight text-slate-100 whitespace-nowrap">
            OpsRecall AI
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 text-slate-400 hover:text-slate-100 rounded-md"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main navigation">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const active = activePage === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleSelectPage(id)}
              aria-current={active ? 'page' : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-cyan-500/12 text-cyan-300 border border-cyan-500/25'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/40 border border-transparent'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${active ? 'text-cyan-400' : 'text-slate-500'}`}
                aria-hidden="true"
              />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800/80 space-y-3 shrink-0">
        <div className="text-xs text-slate-400 space-y-1">
          <div className="flex items-center justify-between">
            <span>Mode</span>
            <span
              className={`font-medium ${
                connection.mode === 'live' ? 'text-emerald-400' : 'text-cyan-400'
              }`}
            >
              {connection.mode === 'live' ? 'Live Backend' : 'Demo Dataset'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>FastAPI</span>
            <span className="text-slate-300">
              {connection.fastApi.status === 'connected' ? 'Connected' : 'Disconnected'}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => handleSelectPage('settings')}
          className="w-full pt-3 border-t border-slate-800/70 flex items-center gap-3 text-left hover:opacity-90 transition-opacity cursor-pointer"
        >
          {!avatarError ? (
            <img
              src={AVATAR_PATH}
              alt={settings.engineerName}
              referrerPolicy="no-referrer"
              onError={() => setAvatarError(true)}
              className="w-9 h-9 rounded-md object-cover border border-slate-700/80 shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-md bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-semibold text-cyan-300 shrink-0">
              {initials}
            </div>
          )}
          <div className="min-w-0">
            <div className="text-sm font-medium text-slate-100 truncate">
              {settings.engineerName}
            </div>
            <div className="text-xs text-slate-400 truncate">
              {settings.teamName}
            </div>
          </div>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#070D19] text-slate-100 flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Navigation Bar */}
        <header className="h-16 sticky top-0 z-30 bg-[#070D19]/95 backdrop-blur border-b border-slate-800/80 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-1 text-slate-300 hover:text-white rounded-md hover:bg-slate-800/60"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">
                OpsRecall AI
              </span>
              <span className="text-slate-600 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-display font-semibold text-slate-100 truncate">
                {PAGE_TITLES[activePage]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden md:inline text-xs text-slate-400 whitespace-nowrap">
              {connection.mode === 'live'
                ? 'Live FastAPI · Connected'
                : 'Demo Data · Backend Not Connected'}
            </span>
            <button
              type="button"
              onClick={onCreateIncidentClick}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-cyan-500 hover:bg-cyan-400 text-slate-950 rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Report Incident</span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
