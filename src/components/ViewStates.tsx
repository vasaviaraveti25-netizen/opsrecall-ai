import { AlertTriangle, Database, Inbox, RefreshCw } from 'lucide-react';
import { DataSourceMode } from '../types/opsrecall';

export function DataSourceNotice({
  mode,
  warning,
  onConfigureClick,
}: {
  mode: DataSourceMode;
  warning?: string;
  onConfigureClick?: () => void;
}) {
  if (mode === 'live' && !warning) {
    return null;
  }

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 bg-[#0C1424] border border-slate-800/90 rounded-lg text-xs">
      <div className="flex items-start sm:items-center gap-2.5 text-slate-300">
        <Database className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
        <div>
          <span className="font-medium text-slate-100">
            {warning ? 'Live Fallback Active · Demonstration Dataset' : 'Demonstration Mode · Local Sample Dataset'}
          </span>
          <span className="text-slate-400 ml-2">
            {warning ||
              'FastAPI backend, Supabase PostgreSQL, and Hindsight memory are not connected. Displayed metrics and actions use sample data.'}
          </span>
        </div>
      </div>
      {onConfigureClick && (
        <button
          type="button"
          onClick={onConfigureClick}
          className="text-cyan-400 hover:text-cyan-300 font-medium whitespace-nowrap shrink-0 text-left sm:text-right transition-colors cursor-pointer"
        >
          Configure Backend
        </button>
      )}
    </div>
  );
}

export function LoadingSkeletonRows({ rows = 5 }: { rows?: number }) {
  return (
    <div className="bg-[#0C1424] border border-slate-800/80 rounded-lg divide-y divide-slate-800/60" aria-busy="true" aria-label="Loading records">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="px-5 py-4 flex items-center justify-between gap-4">
          <div className="space-y-2 flex-1">
            <div className="h-3.5 w-28 bg-slate-800/80 rounded animate-pulse" />
            <div className="h-4 w-3/4 bg-slate-800/60 rounded animate-pulse" />
          </div>
          <div className="h-3.5 w-24 bg-slate-800/60 rounded animate-pulse shrink-0" />
        </div>
      ))}
    </div>
  );
}

export function ErrorStateCard({
  title = 'Unable to load records',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="bg-[#0C1424] border border-rose-900/50 rounded-lg p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <h3 className="text-sm font-semibold text-slate-100">{title}</h3>
          <p className="text-sm text-slate-400 mt-1">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Retry</span>
        </button>
      )}
    </div>
  );
}

export function EmptyStateCard({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="bg-[#0C1424] border border-slate-800/80 rounded-lg px-6 py-12 text-center flex flex-col items-center">
      <Inbox className="w-8 h-8 text-slate-500 mb-3" aria-hidden="true" />
      <h3 className="text-sm font-semibold text-slate-100">{title}</h3>
      <p className="text-sm text-slate-400 max-w-md mt-1.5">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 px-4 py-2 text-xs font-medium bg-cyan-500 hover:bg-cyan-400 text-slate-950 rounded-md transition-colors whitespace-nowrap cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
