import {
  CategoryFrequencyChart,
  IncidentTrendChart,
  SeverityDistributionChart,
} from '../components/Charts';
import { formatUtcTimestamp } from '../components/StatusIndicators';
import {
  DataSourceNotice,
  ErrorStateCard,
  LoadingSkeletonRows,
} from '../components/ViewStates';
import { AnalyticsPayload, DataSourceMode, PageId } from '../types/opsrecall';

interface AnalyticsPageProps {
  analytics: AnalyticsPayload | null;
  dataSource: DataSourceMode;
  warning?: string;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onNavigate: (page: PageId) => void;
}

export function AnalyticsPage({
  analytics,
  dataSource,
  warning,
  loading,
  error,
  onRetry,
  onNavigate,
}: AnalyticsPageProps) {
  return (
    <div className="space-y-6">
      <DataSourceNotice
        mode={dataSource}
        warning={warning}
        onConfigureClick={() => onNavigate('settings')}
      />

      {error && <ErrorStateCard message={error} onRetry={onRetry} />}

      {loading || !analytics ? (
        <LoadingSkeletonRows rows={6} />
      ) : (
        <>
          {/* Top Metrics Strip */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-[#0C1424] border border-slate-800/80 rounded-lg p-5 space-y-1.5">
              <div className="text-xs text-slate-400">Overall Resolution Rate</div>
              <div className="font-mono tabular-nums text-3xl font-semibold text-emerald-400">
                {analytics.overallResolutionRate}%
              </div>
              <div className="text-xs text-slate-500">
                Ratio of resolved to total logged incidents
              </div>
            </div>

            <div className="bg-[#0C1424] border border-slate-800/80 rounded-lg p-5 space-y-1.5">
              <div className="text-xs text-slate-400">Recurring Failure Patterns</div>
              <div className="font-mono tabular-nums text-3xl font-semibold text-cyan-400">
                {analytics.recurringIncidents.length}
              </div>
              <div className="text-xs text-slate-500">
                Repeated clusters linked to memory keys
              </div>
            </div>

            <div className="bg-[#0C1424] border border-slate-800/80 rounded-lg p-5 space-y-1.5">
              <div className="text-xs text-slate-400">Verified Playbook Solutions</div>
              <div className="font-mono tabular-nums text-3xl font-semibold text-slate-100">
                {analytics.mostSuccessfulSolutions.length}
              </div>
              <div className="text-xs text-slate-500">
                Ranked by engineer feedback outcomes
              </div>
            </div>
          </section>

          {/* Frequency & Severity Charts */}
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-[#0C1424] border border-slate-800/80 rounded-lg p-5 space-y-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-100">
                  Incident Frequency Over Time
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Daily incident intake and resolution throughput
                </p>
              </div>
              <IncidentTrendChart data={analytics.frequencySeries} />
            </div>

            <div className="bg-[#0C1424] border border-slate-800/80 rounded-lg p-5 space-y-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-100">
                  Severity Analytics
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Distribution by incident impact tier
                </p>
              </div>
              <SeverityDistributionChart stats={analytics.severityAnalytics} />
            </div>
          </section>

          {/* Category Frequency & Resolution Rate */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-[#0C1424] border border-slate-800/80 rounded-lg p-5 space-y-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-100">
                  Frequency & Resolution Rate by Category
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Incident concentration across infrastructure domains
                </p>
              </div>
              <CategoryFrequencyChart items={analytics.categoryBreakdown} />
            </div>

            {/* Recurring Incidents */}
            <div className="bg-[#0C1424] border border-slate-800/80 rounded-lg p-5 space-y-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-100">
                  Recurring Incidents
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Patterns appearing multiple times across recent weeks
                </p>
              </div>
              <div className="divide-y divide-slate-800/60">
                {analytics.recurringIncidents.map((rec) => (
                  <div key={rec.linkedMemoryKey} className="py-3 first:pt-0 last:pb-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-slate-100">
                        {rec.pattern}
                      </span>
                      <span className="font-mono tabular-nums text-xs text-amber-400 whitespace-nowrap">
                        {rec.occurrences} occurrences
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 flex flex-wrap items-center gap-2 font-mono">
                      <span>{rec.service}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-cyan-300">{rec.linkedMemoryKey}</span>
                      <span aria-hidden="true">·</span>
                      <span>Last seen {formatUtcTimestamp(rec.lastSeen)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Most Successful Solutions */}
          <section className="bg-[#0C1424] border border-slate-800/80 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-800/80">
              <h2 className="font-display text-base font-semibold text-slate-100">
                Most Successful Solutions
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Remediation actions ordered by verified success rate and recovery speed
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800/80 text-xs font-medium text-slate-400">
                    <th className="py-3 px-5">Solution</th>
                    <th className="py-3 px-5">Category</th>
                    <th className="py-3 px-5 text-right">Successful</th>
                    <th className="py-3 px-5 text-right">Unsuccessful</th>
                    <th className="py-3 px-5 text-right">Avg Recovery</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-sm">
                  {analytics.mostSuccessfulSolutions.map((sol) => (
                    <tr key={sol.solutionTitle} className="hover:bg-[#101B30]/60">
                      <td className="py-3.5 px-5 font-medium text-slate-100">
                        {sol.solutionTitle}
                      </td>
                      <td className="py-3.5 px-5 text-xs text-slate-300 whitespace-nowrap">
                        {sol.category}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono tabular-nums text-emerald-400">
                        {sol.successCount}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono tabular-nums text-rose-400">
                        {sol.failureCount}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono tabular-nums text-slate-300">
                        {sol.avgRecoveryMinutes}m
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
