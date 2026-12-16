import { useMemo, useState } from 'react';
import { BrainCircuit, CheckCircle2, Clock, Search, XCircle } from 'lucide-react';
import { formatUtcTimestamp, SeverityText } from '../components/StatusIndicators';
import {
  DataSourceNotice,
  EmptyStateCard,
  ErrorStateCard,
  LoadingSkeletonRows,
} from '../components/ViewStates';
import {
  DataSourceMode,
  IncidentCategory,
  MemoryRecord,
  PageId,
} from '../types/opsrecall';

interface MemoryExplorerPageProps {
  memories: MemoryRecord[];
  dataSource: DataSourceMode;
  warning?: string;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onNavigate: (page: PageId) => void;
}

const CATEGORIES: IncidentCategory[] = [
  'Database',
  'Kubernetes',
  'Networking',
  'Auth & IAM',
  'API Gateway',
  'Storage',
  'CI/CD',
];

export function MemoryExplorerPage({
  memories,
  dataSource,
  warning,
  loading,
  error,
  onRetry,
  onNavigate,
}: MemoryExplorerPageProps) {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [selectedId, setSelectedId] = useState<string | null>(memories[0]?.id ?? null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return memories.filter((m) => {
      if (categoryFilter !== 'all' && m.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        m.memoryKey.toLowerCase().includes(q) ||
        m.incidentCode.toLowerCase().includes(q) ||
        m.title.toLowerCase().includes(q) ||
        m.rootCause.toLowerCase().includes(q) ||
        m.service.toLowerCase().includes(q)
      );
    });
  }, [memories, query, categoryFilter]);

  const activeMemory =
    filtered.find((m) => m.id === selectedId) ?? filtered[0] ?? null;

  return (
    <div className="space-y-6">
      <DataSourceNotice
        mode={dataSource}
        warning={warning}
        onConfigureClick={() => onNavigate('settings')}
      />

      {error && <ErrorStateCard message={error} onRetry={onRetry} />}

      {/* Search & Filter */}
      <section className="bg-[#0C1424] border border-slate-800/80 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Hindsight memories by root cause, memory key (MEM-1042), or service..."
            aria-label="Search retained memories"
            className="w-full pl-9 pr-3.5 py-2 text-sm bg-[#070D19] border border-slate-700/80 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
          />
        </div>

        <div className="flex items-center gap-2.5">
          <select
            aria-label="Filter memories by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-xs bg-[#070D19] border border-slate-700/80 rounded-md text-slate-200 focus:outline-none focus:border-cyan-400"
          >
            <option value="all">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          {(query || categoryFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setCategoryFilter('all');
              }}
              className="text-xs font-medium text-cyan-400 hover:text-cyan-300 px-2 cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </section>

      {loading ? (
        <LoadingSkeletonRows rows={4} />
      ) : filtered.length === 0 ? (
        <EmptyStateCard
          title="No retained incident memories match your search"
          description="Adjust your query or connect the Hindsight persistent memory bank via Settings."
          actionLabel="Clear Search"
          onAction={() => {
            setQuery('');
            setCategoryFilter('all');
          }}
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Memory List */}
          <div className="xl:col-span-5 bg-[#0C1424] border border-slate-800/80 rounded-lg divide-y divide-slate-800/60 overflow-hidden">
            {filtered.map((mem) => {
              const selected = activeMemory?.id === mem.id;
              return (
                <button
                  key={mem.id}
                  type="button"
                  onClick={() => setSelectedId(mem.id)}
                  className={`w-full text-left p-4 space-y-2 transition-colors cursor-pointer ${
                    selected ? 'bg-cyan-500/10' : 'hover:bg-[#101B30]/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold text-cyan-300">
                        {mem.memoryKey}
                      </span>
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      <span className="font-mono text-slate-400">{mem.incidentCode}</span>
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      <SeverityText severity={mem.severity} />
                    </div>
                    <span className="font-mono tabular-nums text-slate-500">
                      {mem.recallCount} recalls
                    </span>
                  </div>
                  <div className="text-sm font-medium text-slate-100 leading-snug">
                    {mem.title}
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="font-mono">{mem.service}</span>
                    <span className="font-mono tabular-nums">
                      Retained {formatUtcTimestamp(mem.retainedAt)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Memory Detail */}
          {activeMemory && (
            <div className="xl:col-span-7 bg-[#0C1424] border border-slate-800/80 rounded-lg p-6 space-y-6">
              <div className="space-y-2 border-b border-slate-800/80 pb-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <div className="flex items-center gap-2">
                    <BrainCircuit className="w-4 h-4 text-cyan-400" aria-hidden="true" />
                    <span className="font-mono font-semibold text-cyan-300">
                      {activeMemory.memoryKey}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Bank: {activeMemory.bankName}</span>
                  </div>
                  <div className="flex items-center gap-2 font-mono tabular-nums">
                    <Clock className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                    <span>Last recalled {formatUtcTimestamp(activeMemory.lastRecalledAt)}</span>
                  </div>
                </div>

                <h2 className="font-display text-lg font-semibold text-slate-100">
                  {activeMemory.title}
                </h2>
                <div className="text-xs text-slate-400 flex flex-wrap items-center gap-2">
                  <span>Source Incident: {activeMemory.incidentCode}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeMemory.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{activeMemory.service}</span>
                </div>
              </div>

              {/* Root Cause */}
              <div className="space-y-1.5">
                <h3 className="text-xs font-medium text-slate-400">
                  Retained Incident Cause
                </h3>
                <p className="text-sm text-slate-200 leading-relaxed">
                  {activeMemory.rootCause}
                </p>
              </div>

              {/* Successful Solutions */}
              <div className="space-y-3 pt-4 border-t border-slate-800/80">
                <h3 className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>
                    Successful Solutions ({activeMemory.successfulSolutions.length})
                  </span>
                </h3>
                {activeMemory.successfulSolutions.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No verified successful solutions recorded yet.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-800/60">
                    {activeMemory.successfulSolutions.map((sol) => (
                      <div key={sol.id} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-slate-100">
                            {sol.title}
                          </span>
                          <span className="font-mono tabular-nums text-xs text-emerald-400 shrink-0">
                            {sol.executionMinutes}m recovery
                          </span>
                        </div>
                        <div className="bg-[#070D19] border border-slate-800 rounded-md px-3 py-2 font-mono text-xs text-slate-300">
                          {sol.steps}
                        </div>
                        <div className="text-xs text-slate-400">
                          {sol.notes} · Verified by {sol.verifiedBy}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Unsuccessful Solutions */}
              <div className="space-y-3 pt-4 border-t border-slate-800/80">
                <h3 className="text-xs font-semibold text-rose-400 flex items-center gap-1.5">
                  <XCircle className="w-4 h-4" aria-hidden="true" />
                  <span>
                    Unsuccessful Solutions to Avoid ({activeMemory.unsuccessfulSolutions.length})
                  </span>
                </h3>
                {activeMemory.unsuccessfulSolutions.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No failed attempts logged for this memory record.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-800/60">
                    {activeMemory.unsuccessfulSolutions.map((sol) => (
                      <div key={sol.id} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-slate-100">
                            {sol.title}
                          </span>
                          <span className="font-mono tabular-nums text-xs text-rose-400 shrink-0">
                            {sol.executionMinutes}m lost
                          </span>
                        </div>
                        <p className="text-xs text-slate-400">{sol.steps}</p>
                        <div className="text-xs text-rose-300/90">
                          Outcome: {sol.notes} · Logged by {sol.verifiedBy}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Evidence */}
              <div className="pt-4 border-t border-slate-800/80 space-y-2">
                <h3 className="text-xs font-medium text-slate-400">
                  Linked Evidence Artifacts
                </h3>
                <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs text-cyan-300">
                  {activeMemory.evidenceRefs.map((ref) => (
                    <span key={ref}>{ref}</span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
