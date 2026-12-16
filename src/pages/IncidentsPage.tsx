import { FormEvent, useMemo, useState } from 'react';
import { Bot, Clock, Plus, Search, X } from 'lucide-react';
import {
  formatUtcTimestamp,
  SeverityText,
  StatusText,
} from '../components/StatusIndicators';
import {
  DataSourceNotice,
  EmptyStateCard,
  ErrorStateCard,
  LoadingSkeletonRows,
} from '../components/ViewStates';
import {
  CreateIncidentPayload,
  DataSourceMode,
  Incident,
  IncidentCategory,
  IncidentSeverity,
  IncidentStatus,
  PageId,
} from '../types/opsrecall';

interface IncidentsPageProps {
  incidents: Incident[];
  selectedIncidentId: string | null;
  onSelectIncident: (id: string | null) => void;
  createFormOpen: boolean;
  onToggleCreateForm: (open: boolean) => void;
  onCreateIncident: (payload: CreateIncidentPayload) => Promise<void>;
  onUpdateStatus: (incidentId: string, status: IncidentStatus) => void;
  onAnalyzeWithCopilot: (incidentId: string) => void;
  onNavigate: (page: PageId) => void;
  dataSource: DataSourceMode;
  warning?: string;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  defaultAssignee: string;
  defaultEnvironment: 'production' | 'staging';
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

const SEVERITIES: IncidentSeverity[] = ['critical', 'high', 'medium', 'low'];
const STATUSES: IncidentStatus[] = ['open', 'investigating', 'mitigated', 'resolved'];

export function IncidentsPage({
  incidents,
  selectedIncidentId,
  onSelectIncident,
  createFormOpen,
  onToggleCreateForm,
  onCreateIncident,
  onUpdateStatus,
  onAnalyzeWithCopilot,
  onNavigate,
  dataSource,
  warning,
  loading,
  error,
  onRetry,
  defaultAssignee,
  defaultEnvironment,
}: IncidentsPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  // Form state
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [service, setService] = useState('');
  const [environment, setEnvironment] = useState<'production' | 'staging'>(defaultEnvironment);
  const [severity, setSeverity] = useState<IncidentSeverity>('high');
  const [category, setCategory] = useState<IncidentCategory>('Database');
  const [assignee, setAssignee] = useState(defaultAssignee);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const filteredIncidents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return incidents.filter((inc) => {
      if (severityFilter !== 'all' && inc.severity !== severityFilter) return false;
      if (statusFilter !== 'all' && inc.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && inc.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        inc.code.toLowerCase().includes(q) ||
        inc.title.toLowerCase().includes(q) ||
        inc.service.toLowerCase().includes(q) ||
        inc.assignee.toLowerCase().includes(q)
      );
    });
  }, [incidents, searchQuery, severityFilter, statusFilter, categoryFilter]);

  const selectedIncident = useMemo(
    () => incidents.find((i) => i.id === selectedIncidentId) ?? filteredIncidents[0] ?? null,
    [incidents, selectedIncidentId, filteredIncidents]
  );

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    severityFilter !== 'all' ||
    statusFilter !== 'all' ||
    categoryFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setSeverityFilter('all');
    setStatusFilter('all');
    setCategoryFilter('all');
  };

  const validateForm = (): boolean => {
    const nextErrors: Record<string, string> = {};
    if (title.trim().length < 6) {
      nextErrors.title = 'Enter a descriptive incident title (at least 6 characters).';
    }
    if (service.trim().length < 2) {
      nextErrors.service = 'Specify the affected service or cluster name.';
    }
    if (summary.trim().length < 12) {
      nextErrors.summary = 'Provide impact symptoms and context (at least 12 characters).';
    }
    if (assignee.trim().length < 2) {
      nextErrors.assignee = 'Assign an incident owner.';
    }
    setFormErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;
    setSubmitting(true);
    try {
      await onCreateIncident({
        title,
        summary,
        service,
        environment,
        severity,
        category,
        assignee,
      });
      setTitle('');
      setSummary('');
      setService('');
      setFormErrors({});
      onToggleCreateForm(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <DataSourceNotice
        mode={dataSource}
        warning={warning}
        onConfigureClick={() => onNavigate('settings')}
      />

      {error && <ErrorStateCard message={error} onRetry={onRetry} />}

      {/* Create Incident Form Panel */}
      {createFormOpen && (
        <section
          aria-label="Create new incident"
          className="bg-[#0C1424] border border-cyan-500/30 rounded-lg p-6 space-y-5"
        >
          <div className="flex items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-100">
                Report New Incident
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {dataSource === 'live'
                  ? 'Persists directly to FastAPI & Supabase PostgreSQL.'
                  : 'Adds an incident to your local demonstration session.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onToggleCreateForm(false)}
              className="p-1.5 text-slate-400 hover:text-slate-100 rounded-md cursor-pointer"
              aria-label="Close create incident form"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5 md:col-span-2">
                <label htmlFor="inc-title" className="block text-xs font-medium text-slate-300">
                  Incident Title
                </label>
                <input
                  id="inc-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Elevated 502 errors on checkout-api upstream pool"
                  className="w-full px-3.5 py-2 text-sm bg-[#070D19] border border-slate-700/80 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
                {formErrors.title && (
                  <p className="text-xs text-rose-400">{formErrors.title}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="inc-service" className="block text-xs font-medium text-slate-300">
                  Affected Service
                </label>
                <input
                  id="inc-service"
                  type="text"
                  value={service}
                  onChange={(e) => setService(e.target.value)}
                  placeholder="e.g., ledger-postgres-cluster"
                  className="w-full px-3.5 py-2 text-sm bg-[#070D19] border border-slate-700/80 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
                {formErrors.service && (
                  <p className="text-xs text-rose-400">{formErrors.service}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="inc-assignee" className="block text-xs font-medium text-slate-300">
                  Assigned Engineer
                </label>
                <input
                  id="inc-assignee"
                  type="text"
                  value={assignee}
                  onChange={(e) => setAssignee(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-[#070D19] border border-slate-700/80 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
                {formErrors.assignee && (
                  <p className="text-xs text-rose-400">{formErrors.assignee}</p>
                )}
              </div>

              <div className="grid grid-cols-3 gap-3 md:col-span-2">
                <div className="space-y-1.5">
                  <label htmlFor="inc-severity" className="block text-xs font-medium text-slate-300">
                    Severity
                  </label>
                  <select
                    id="inc-severity"
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value as IncidentSeverity)}
                    className="w-full px-3 py-2 text-sm bg-[#070D19] border border-slate-700/80 rounded-md text-slate-100 focus:outline-none focus:border-cyan-400"
                  >
                    <option value="critical">Critical</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="inc-category" className="block text-xs font-medium text-slate-300">
                    Category
                  </label>
                  <select
                    id="inc-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as IncidentCategory)}
                    className="w-full px-3 py-2 text-sm bg-[#070D19] border border-slate-700/80 rounded-md text-slate-100 focus:outline-none focus:border-cyan-400"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="inc-env" className="block text-xs font-medium text-slate-300">
                    Environment
                  </label>
                  <select
                    id="inc-env"
                    value={environment}
                    onChange={(e) =>
                      setEnvironment(e.target.value as 'production' | 'staging')
                    }
                    className="w-full px-3 py-2 text-sm bg-[#070D19] border border-slate-700/80 rounded-md text-slate-100 focus:outline-none focus:border-cyan-400"
                  >
                    <option value="production">Production</option>
                    <option value="staging">Staging</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <label htmlFor="inc-summary" className="block text-xs font-medium text-slate-300">
                  Incident Summary & Observed Signals
                </label>
                <textarea
                  id="inc-summary"
                  rows={3}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Describe user impact, error rate, and affected regions..."
                  className="w-full px-3.5 py-2 text-sm bg-[#070D19] border border-slate-700/80 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
                {formErrors.summary && (
                  <p className="text-xs text-rose-400">{formErrors.summary}</p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => onToggleCreateForm(false)}
                className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-md transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 text-xs font-semibold bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 text-slate-950 rounded-md transition-colors cursor-pointer"
              >
                {submitting ? 'Creating...' : 'Create Incident'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Search & Filter Toolbar */}
      <section className="bg-[#0C1424] border border-slate-800/80 rounded-lg p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 min-w-0">
          <Search
            className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by code (INC-2841), title, service, or assignee..."
            aria-label="Search incidents"
            className="w-full pl-9 pr-3.5 py-2 text-sm bg-[#070D19] border border-slate-700/80 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by severity"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="px-3 py-2 text-xs bg-[#070D19] border border-slate-700/80 rounded-md text-slate-200 focus:outline-none focus:border-cyan-400"
          >
            <option value="all">All Severities</option>
            {SEVERITIES.map((s) => (
              <option key={s} value={s}>
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-xs bg-[#070D19] border border-slate-700/80 rounded-md text-slate-200 focus:outline-none focus:border-cyan-400"
          >
            <option value="all">All Statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by category"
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

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="px-3 py-2 text-xs font-medium text-cyan-400 hover:text-cyan-300 cursor-pointer whitespace-nowrap"
            >
              Reset
            </button>
          )}

          {!createFormOpen && (
            <button
              type="button"
              onClick={() => onToggleCreateForm(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>New Incident</span>
            </button>
          )}
        </div>
      </section>

      {/* Main Split: Table + Detail Timeline */}
      {loading ? (
        <LoadingSkeletonRows rows={6} />
      ) : filteredIncidents.length === 0 ? (
        <EmptyStateCard
          title="No matching incidents found"
          description="Try clearing active filters or report a new incident to begin tracking."
          actionLabel={hasActiveFilters ? 'Clear Filters' : 'Report Incident'}
          onAction={hasActiveFilters ? resetFilters : () => onToggleCreateForm(true)}
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Table */}
          <div className="xl:col-span-7 bg-[#0C1424] border border-slate-800/80 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800/80 text-xs font-medium text-slate-400">
                    <th className="py-3 px-4">ID</th>
                    <th className="py-3 px-4">Incident & Service</th>
                    <th className="py-3 px-4">Severity</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4 text-right">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-sm">
                  {filteredIncidents.map((inc) => {
                    const isSelected = selectedIncident?.id === inc.id;
                    return (
                      <tr
                        key={inc.id}
                        onClick={() => onSelectIncident(inc.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-cyan-500/10'
                            : 'hover:bg-[#101B30]/70'
                        }`}
                      >
                        <td className="py-3 px-4 font-mono text-xs font-medium text-cyan-300 whitespace-nowrap">
                          {inc.code}
                        </td>
                        <td className="py-3 px-4 min-w-[210px]">
                          <div className="font-medium text-slate-100 line-clamp-1">
                            {inc.title}
                          </div>
                          <div className="text-xs text-slate-400 font-mono">
                            {inc.service} · {inc.environment}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <SeverityText severity={inc.severity} />
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <StatusText status={inc.status} />
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-300 whitespace-nowrap">
                          {inc.category}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-400 whitespace-nowrap">
                          {formatUtcTimestamp(inc.updatedAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Selected Incident Detail & Timeline */}
          {selectedIncident && (
            <aside className="xl:col-span-5 bg-[#0C1424] border border-slate-800/80 rounded-lg p-5 space-y-5">
              <div className="space-y-2 border-b border-slate-800/80 pb-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span className="font-mono font-semibold text-cyan-300">
                      {selectedIncident.code}
                    </span>
                    <span aria-hidden="true">·</span>
                    <SeverityText severity={selectedIncident.severity} />
                    <span aria-hidden="true">·</span>
                    <StatusText status={selectedIncident.status} />
                  </div>
                  <button
                    type="button"
                    onClick={() => onAnalyzeWithCopilot(selectedIncident.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Bot className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Analyze in Copilot</span>
                  </button>
                </div>

                <h2 className="font-display text-lg font-semibold text-slate-100 leading-snug">
                  {selectedIncident.title}
                </h2>

                <div className="text-xs text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-mono text-slate-300">{selectedIncident.service}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedIncident.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>Owner: {selectedIncident.assignee}</span>
                  {selectedIncident.resolutionMinutes !== undefined && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-emerald-400">
                        Resolved in {selectedIncident.resolutionMinutes}m
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="space-y-3 text-sm">
                <div>
                  <h3 className="text-xs font-medium text-slate-400 mb-1">Summary</h3>
                  <p className="text-slate-200 leading-relaxed">{selectedIncident.summary}</p>
                </div>

                {selectedIncident.rootCause && (
                  <div className="pt-2 border-t border-slate-800/60">
                    <h3 className="text-xs font-medium text-slate-400 mb-1">
                      Identified Root Cause
                    </h3>
                    <p className="text-slate-200 leading-relaxed">
                      {selectedIncident.rootCause}
                    </p>
                  </div>
                )}
              </div>

              {/* Status Controls */}
              <div className="pt-3 border-t border-slate-800/80 space-y-2">
                <span className="block text-xs font-medium text-slate-400">
                  Update Incident State
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {STATUSES.map((st) => {
                    const active = selectedIncident.status === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => onUpdateStatus(selectedIncident.id, st)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-200'
                            : 'bg-[#070D19] border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                        }`}
                      >
                        {st.charAt(0).toUpperCase() + st.slice(1)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Timeline */}
              <div className="pt-3 border-t border-slate-800/80 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                    <span>Incident Timeline</span>
                  </h3>
                  <span className="font-mono tabular-nums text-xs text-slate-500">
                    {selectedIncident.timeline.length} events
                  </span>
                </div>

                <ol className="space-y-3">
                  {selectedIncident.timeline.map((event) => (
                    <li
                      key={event.id}
                      className="pb-3 border-b border-slate-800/50 last:border-b-0 last:pb-0 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-slate-200">{event.action}</span>
                        <span className="font-mono tabular-nums text-slate-500">
                          {formatUtcTimestamp(event.timestamp)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">{event.note}</p>
                      <div className="text-[11px] text-slate-500">Actor: {event.actor}</div>
                    </li>
                  ))}
                </ol>
              </div>
            </aside>
          )}
        </div>
      )}
    </div>
  );
}
