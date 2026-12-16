import { ArrowRight, Clock, FolderOpen, ShieldCheck, ShieldAlert } from 'lucide-react';
import {
  IncidentTrendChart,
  SeverityDistributionChart,
} from '../components/Charts';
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
  DataSourceMode,
  Incident,
  PageId,
  SeverityStat,
  TrendPoint,
} from '../types/opsrecall';

interface DashboardPageProps {
  incidents: Incident[];
  trendSeries: TrendPoint[];
  dataSource: DataSourceMode;
  warning?: string;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onNavigate: (page: PageId) => void;
  onSelectIncident: (incidentId: string) => void;
  onAnalyzeIncident: (incidentId: string) => void;
}

export function DashboardPage({
  incidents,
  trendSeries,
  dataSource,
  warning,
  loading,
  error,
  onRetry,
  onNavigate,
  onSelectIncident,
  onAnalyzeIncident,
}: DashboardPageProps) {
  const totalCount = incidents.length;
  const openIncidents = incidents.filter((i) => i.status !== 'resolved');
  const resolvedIncidents = incidents.filter((i) => i.status === 'resolved');
  const resolvedWithDuration = resolvedIncidents.filter(
    (i) => typeof i.resolutionMinutes === 'number'
  );
  const avgResolutionMinutes =
    resolvedWithDuration.length > 0
      ? Math.round(
          resolvedWithDuration.reduce((sum, i) => sum + (i.resolutionMinutes ?? 0), 0) /
            resolvedWithDuration.length
        )
      : 0;

  const severities: Array<{ key: Incident['severity']; label: string }> = [
    { key: 'critical', label: 'Critical' },
    { key: 'high', label: 'High' },
    { key: 'medium', label: 'Medium' },
    { key: 'low', label: 'Low' },
  ];

  const severityStats: SeverityStat[] = severities.map(({ key, label }) => {
    const count = incidents.filter((i) => i.severity === key).length;
    return {
      severity: key,
      label,
      count,
      percentage: totalCount > 0 ? Math.round((count / totalCount) * 100) : 0,
    };
  });

  const recentActivity = incidents
    .flatMap((inc) =>
      inc.timeline.map((entry) => ({
        ...entry,
        incidentId: inc.id,
        incidentCode: inc.code,
        incidentTitle: inc.title,
        severity: inc.severity,
        status: inc.status,
      }))
    )
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 6);

  return (
    <div className="space-y-6">
      <DataSourceNotice
        mode={dataSource}
        warning={warning}
        onConfigureClick={() => onNavigate('settings')}
      />

      {error && <ErrorStateCard message={error} onRetry={onRetry} />}

      {/* KPI Metric Grid */}
      <section aria-label="Incident summary metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[#0C1424] border border-slate-800/80 rounded-lg p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Incidents</span>
            <ShieldAlert className="w-4 h-4 text-cyan-400" aria-hidden="true" />
          </div>
          <div className="font-mono tabular-nums text-3xl font-semibold text-slate-50">
            {totalCount}
          </div>
          <div className="text-xs text-slate-400">
            Across production and staging services
          </div>
        </div>

        <div className="bg-[#0C1424] border border-slate-800/80 rounded-lg p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Open Incidents</span>
            <FolderOpen className="w-4 h-4 text-amber-400" aria-hidden="true" />
          </div>
          <div className="font-mono tabular-nums text-3xl font-semibold text-slate-50">
            {openIncidents.length}
          </div>
          <div className="text-xs text-slate-400 tabular-nums">
            {incidents.filter((i) => i.severity === 'critical' && i.status !== 'resolved').length} critical active
          </div>
        </div>

        <div className="bg-[#0C1424] border border-slate-800/80 rounded-lg p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Resolved Incidents</span>
            <ShieldCheck className="w-4 h-4 text-emerald-400" aria-hidden="true" />
          </div>
          <div className="font-mono tabular-nums text-3xl font-semibold text-slate-50">
            {resolvedIncidents.length}
          </div>
          <div className="text-xs text-slate-400 tabular-nums">
            {totalCount > 0 ? Math.round((resolvedIncidents.length / totalCount) * 100) : 0}% resolution rate
          </div>
        </div>

        <div className="bg-[#0C1424] border border-slate-800/80 rounded-lg p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Avg Resolution Time</span>
            <Clock className="w-4 h-4 text-blue-400" aria-hidden="true" />
          </div>
          <div className="font-mono tabular-nums text-3xl font-semibold text-slate-50">
            {avgResolutionMinutes}m
          </div>
          <div className="text-xs text-slate-400">
            Mean time to resolution (MTTR)
          </div>
        </div>
      </section>

      {/* Charts Section */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-[#0C1424] border border-slate-800/80 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-100">
                Incident Volume Trend
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Daily opened vs resolved incidents over the past 7 days
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="text-xs font-medium text-cyan-400 hover:text-cyan-300 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Full Analytics</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          <IncidentTrendChart data={trendSeries} />
        </div>

        <div className="bg-[#0C1424] border border-slate-800/80 rounded-lg p-5 space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-100">
              Severity Distribution
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Breakdown across all tracked incidents
            </p>
          </div>
          <SeverityDistributionChart stats={severityStats} />
        </div>
      </section>

      {/* Recent Incident Activity */}
      <section className="bg-[#0C1424] border border-slate-800/80 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-100">
              Recent Incident Activity
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Latest triage updates, mitigations, and historical matches
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('incidents')}
            className="text-xs font-medium text-cyan-400 hover:text-cyan-300 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>View All Incidents</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {loading ? (
          <LoadingSkeletonRows rows={4} />
        ) : recentActivity.length === 0 ? (
          <div className="p-6">
            <EmptyStateCard
              title="No recent incident activity"
              description="Create your first incident report to populate timeline updates and copilot diagnostics."
              actionLabel="Report Incident"
              onAction={() => onNavigate('incidents')}
            />
          </div>
        ) : (
          <div className="divide-y divide-slate-800/60">
            {recentActivity.map((item) => (
              <div
                key={item.id}
                className="px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-[#101B30]/60 transition-colors"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span className="font-mono font-medium text-cyan-300">
                      {item.incidentCode}
                    </span>
                    <span aria-hidden="true">·</span>
                    <SeverityText severity={item.severity} />
                    <span aria-hidden="true">·</span>
                    <StatusText status={item.status} />
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-300 font-medium">{item.action}</span>
                  </div>
                  <p className="text-sm text-slate-100 truncate">
                    {item.incidentTitle}
                  </p>
                  <p className="text-xs text-slate-400 line-clamp-1">
                    {item.note}
                  </p>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-right text-xs text-slate-400 font-mono tabular-nums">
                    <div>{formatUtcTimestamp(item.timestamp)}</div>
                    <div className="text-slate-500 font-sans">{item.actor}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectIncident(item.incidentId)}
                      className="px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800/80 hover:bg-slate-700 border border-slate-700/80 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Inspect
                    </button>
                    <button
                      type="button"
                      onClick={() => onAnalyzeIncident(item.incidentId)}
                      className="px-3 py-1.5 text-xs font-medium text-cyan-300 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/25 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Copilot
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
