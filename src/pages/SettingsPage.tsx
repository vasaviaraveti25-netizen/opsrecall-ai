import { FormEvent, useState } from 'react';
import { Database, RefreshCw, Server, Shield, BrainCircuit } from 'lucide-react';
import {
  ConnectionStatusText,
  formatUtcTimestamp,
} from '../components/StatusIndicators';
import { AppSettings, BackendConnectionState } from '../types/opsrecall';

interface SettingsPageProps {
  settings: AppSettings;
  connection: BackendConnectionState;
  checkingConnection: boolean;
  onSaveSettings: (next: AppSettings) => void;
  onTestConnection: (next: AppSettings) => Promise<void>;
  onResetDemoData: () => void;
}

export function SettingsPage({
  settings,
  connection,
  checkingConnection,
  onSaveSettings,
  onTestConnection,
  onResetDemoData,
}: SettingsPageProps) {
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (draft.engineerName.trim().length < 2) {
      next.engineerName = 'Engineer name is required.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.engineerEmail.trim())) {
      next.engineerEmail = 'Enter a valid email address.';
    }
    if (draft.apiBaseUrl.trim() && !/^https?:\/\/.+/.test(draft.apiBaseUrl.trim())) {
      next.apiBaseUrl = 'Backend URL must start with http:// or https://';
    }
    if (
      draft.supabaseProjectUrl.trim() &&
      !/^https?:\/\/.+/.test(draft.supabaseProjectUrl.trim())
    ) {
      next.supabaseProjectUrl = 'Supabase project URL must start with https:// or http://';
    }
    if (draft.hindsightBankId.trim().length < 3) {
      next.hindsightBankId = 'Specify a Hindsight memory bank identifier.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    onSaveSettings(draft);
    setSavedNotice('Settings saved locally.');
  };

  const handleProbe = async () => {
    if (!validate()) return;
    onSaveSettings(draft);
    await onTestConnection(draft);
  };

  return (
    <div className="space-y-6">
      {/* Backend Integration Status Overview */}
      <section className="bg-[#0C1424] border border-slate-800/80 rounded-lg p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-100">
              Backend & Persistent Memory Connection Status
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Live status of the separate Python FastAPI server, Supabase PostgreSQL, and Hindsight memory engine.
            </p>
          </div>
          <button
            type="button"
            disabled={checkingConnection}
            onClick={handleProbe}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 text-slate-950 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${checkingConnection ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{checkingConnection ? 'Probing...' : 'Test Backend Connection'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="bg-[#070D19] border border-slate-800/90 rounded-md p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-200">
                <Server className="w-4 h-4 text-cyan-400" aria-hidden="true" />
                <span>Python FastAPI Backend</span>
              </div>
              <ConnectionStatusText status={connection.fastApi.status} />
            </div>
            <div className="font-mono text-xs text-slate-400 truncate">
              {connection.fastApi.endpoint}
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              {connection.fastApi.message}
            </p>
          </div>

          <div className="bg-[#070D19] border border-slate-800/90 rounded-md p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-200">
                <Database className="w-4 h-4 text-blue-400" aria-hidden="true" />
                <span>Supabase PostgreSQL</span>
              </div>
              <ConnectionStatusText status={connection.supabase.status} />
            </div>
            <div className="font-mono text-xs text-slate-400 truncate">
              Tables: {connection.supabase.tablesExpected.join(', ')}
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              {connection.supabase.message}
            </p>
          </div>

          <div className="bg-[#070D19] border border-slate-800/90 rounded-md p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-200">
                <BrainCircuit className="w-4 h-4 text-cyan-400" aria-hidden="true" />
                <span>Hindsight Memory</span>
              </div>
              <ConnectionStatusText status={connection.hindsight.status} />
            </div>
            <div className="font-mono text-xs text-slate-400 truncate">
              Bank: {connection.hindsight.bankId}
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              {connection.hindsight.message}
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
            <span>
              Security policy: Database passwords, Supabase service keys, and LLM/Hindsight API keys must remain strictly on the Python FastAPI server environment—never in frontend configuration.
            </span>
          </div>
          {connection.fastApi.lastChecked && (
            <span className="font-mono tabular-nums text-slate-500 whitespace-nowrap">
              Checked {formatUtcTimestamp(connection.fastApi.lastChecked)}
            </span>
          )}
        </div>
      </section>

      {/* Profile & Application Settings Form */}
      <form onSubmit={handleSave} noValidate className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-[#0C1424] border border-slate-800/80 rounded-lg p-6 space-y-4">
          <div className="border-b border-slate-800/80 pb-3">
            <h2 className="font-display text-base font-semibold text-slate-100">
              Engineer Profile
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Identity used for incident ownership and feedback attribution
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="set-name" className="block text-xs font-medium text-slate-300">
              Full Name
            </label>
            <input
              id="set-name"
              type="text"
              value={draft.engineerName}
              onChange={(e) => setDraft({ ...draft, engineerName: e.target.value })}
              className="w-full px-3.5 py-2 text-sm bg-[#070D19] border border-slate-700/80 rounded-md text-slate-100 focus:outline-none focus:border-cyan-400"
            />
            {errors.engineerName && (
              <p className="text-xs text-rose-400">{errors.engineerName}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="set-role" className="block text-xs font-medium text-slate-300">
              Role Title
            </label>
            <input
              id="set-role"
              type="text"
              value={draft.engineerRole}
              onChange={(e) => setDraft({ ...draft, engineerRole: e.target.value })}
              className="w-full px-3.5 py-2 text-sm bg-[#070D19] border border-slate-700/80 rounded-md text-slate-100 focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="set-email" className="block text-xs font-medium text-slate-300">
              Work Email
            </label>
            <input
              id="set-email"
              type="email"
              value={draft.engineerEmail}
              onChange={(e) => setDraft({ ...draft, engineerEmail: e.target.value })}
              className="w-full px-3.5 py-2 text-sm bg-[#070D19] border border-slate-700/80 rounded-md text-slate-100 focus:outline-none focus:border-cyan-400"
            />
            {errors.engineerEmail && (
              <p className="text-xs text-rose-400">{errors.engineerEmail}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="set-team" className="block text-xs font-medium text-slate-300">
                Team Name
              </label>
              <input
                id="set-team"
                type="text"
                value={draft.teamName}
                onChange={(e) => setDraft({ ...draft, teamName: e.target.value })}
                className="w-full px-3.5 py-2 text-sm bg-[#070D19] border border-slate-700/80 rounded-md text-slate-100 focus:outline-none focus:border-cyan-400"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="set-env" className="block text-xs font-medium text-slate-300">
                Default Environment
              </label>
              <select
                id="set-env"
                value={draft.defaultEnvironment}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    defaultEnvironment: e.target.value as 'production' | 'staging',
                  })
                }
                className="w-full px-3 py-2 text-sm bg-[#070D19] border border-slate-700/80 rounded-md text-slate-100 focus:outline-none focus:border-cyan-400"
              >
                <option value="production">Production</option>
                <option value="staging">Staging</option>
              </select>
            </div>
          </div>
        </section>

        <section className="bg-[#0C1424] border border-slate-800/80 rounded-lg p-6 space-y-4">
          <div className="border-b border-slate-800/80 pb-3">
            <h2 className="font-display text-base font-semibold text-slate-100">
              FastAPI, Supabase & Hindsight Endpoints
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Non-secret endpoint routing for connecting your live backend services
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="set-api-url" className="block text-xs font-medium text-slate-300">
              Python FastAPI Base URL (Optional)
            </label>
            <input
              id="set-api-url"
              type="url"
              value={draft.apiBaseUrl}
              onChange={(e) => setDraft({ ...draft, apiBaseUrl: e.target.value })}
              placeholder="http://localhost:8000"
              className="w-full px-3.5 py-2 text-sm font-mono bg-[#070D19] border border-slate-700/80 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
            {errors.apiBaseUrl && (
              <p className="text-xs text-rose-400">{errors.apiBaseUrl}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="set-supa-url" className="block text-xs font-medium text-slate-300">
              Supabase Project URL (Reference Only)
            </label>
            <input
              id="set-supa-url"
              type="url"
              value={draft.supabaseProjectUrl}
              onChange={(e) =>
                setDraft({ ...draft, supabaseProjectUrl: e.target.value })
              }
              placeholder="https://your-project.supabase.co"
              className="w-full px-3.5 py-2 text-sm font-mono bg-[#070D19] border border-slate-700/80 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
            {errors.supabaseProjectUrl && (
              <p className="text-xs text-rose-400">{errors.supabaseProjectUrl}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="set-bank-id" className="block text-xs font-medium text-slate-300">
              Hindsight Memory Bank ID
            </label>
            <input
              id="set-bank-id"
              type="text"
              value={draft.hindsightBankId}
              onChange={(e) => setDraft({ ...draft, hindsightBankId: e.target.value })}
              className="w-full px-3.5 py-2 text-sm font-mono bg-[#070D19] border border-slate-700/80 rounded-md text-slate-100 focus:outline-none focus:border-cyan-400"
            />
            {errors.hindsightBankId && (
              <p className="text-xs text-rose-400">{errors.hindsightBankId}</p>
            )}
          </div>

          <div className="pt-2 space-y-3 border-t border-slate-800/70">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <div className="text-xs font-medium text-slate-200">
                  Prefer Live FastAPI Backend
                </div>
                <div className="text-xs text-slate-400">
                  Attempt live API calls when Base URL is configured; fall back to demo data if unreachable
                </div>
              </div>
              <input
                type="checkbox"
                checked={draft.preferLiveBackend}
                onChange={(e) =>
                  setDraft({ ...draft, preferLiveBackend: e.target.checked })
                }
                className="w-4 h-4 accent-cyan-500"
              />
            </label>

            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <div className="text-xs font-medium text-slate-200">
                  Auto-retain Resolved Incidents
                </div>
                <div className="text-xs text-slate-400">
                  Instruct backend to retain post-resolution summary in Hindsight memory
                </div>
              </div>
              <input
                type="checkbox"
                checked={draft.autoRetainResolved}
                onChange={(e) =>
                  setDraft({ ...draft, autoRetainResolved: e.target.checked })
                }
                className="w-4 h-4 accent-cyan-500"
              />
            </label>
          </div>

          {savedNotice && (
            <div className="px-3.5 py-2 bg-emerald-500/10 border border-emerald-500/30 rounded-md text-xs text-emerald-300">
              {savedNotice}
            </div>
          )}

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={onResetDemoData}
              className="px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-md transition-colors cursor-pointer"
            >
              Reset Local Demo Data
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold bg-cyan-500 hover:bg-cyan-400 text-slate-950 rounded-md transition-colors cursor-pointer"
            >
              Save Settings
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}
