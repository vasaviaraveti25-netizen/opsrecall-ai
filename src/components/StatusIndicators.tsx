import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  ShieldAlert,
  Unplug,
} from 'lucide-react';
import {
  IncidentSeverity,
  IncidentStatus,
  ServiceConnectionStatus,
} from '../types/opsrecall';

export function SeverityText({ severity }: { severity: IncidentSeverity }) {
  const config: Record<
    IncidentSeverity,
    { label: string; colorClass: string; Icon: typeof AlertTriangle }
  > = {
    critical: {
      label: 'Critical',
      colorClass: 'text-rose-400',
      Icon: ShieldAlert,
    },
    high: {
      label: 'High',
      colorClass: 'text-amber-400',
      Icon: AlertTriangle,
    },
    medium: {
      label: 'Medium',
      colorClass: 'text-sky-400',
      Icon: AlertCircle,
    },
    low: {
      label: 'Low',
      colorClass: 'text-slate-400',
      Icon: Info,
    },
  };

  const { label, colorClass, Icon } = config[severity];

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${colorClass}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function StatusText({ status }: { status: IncidentStatus }) {
  const config: Record<
    IncidentStatus,
    { label: string; colorClass: string; Icon: typeof Clock }
  > = {
    open: {
      label: 'Open',
      colorClass: 'text-cyan-400',
      Icon: AlertCircle,
    },
    investigating: {
      label: 'Investigating',
      colorClass: 'text-amber-400',
      Icon: Clock,
    },
    mitigated: {
      label: 'Mitigated',
      colorClass: 'text-blue-400',
      Icon: Info,
    },
    resolved: {
      label: 'Resolved',
      colorClass: 'text-emerald-400',
      Icon: CheckCircle2,
    },
  };

  const { label, colorClass, Icon } = config[status];

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${colorClass}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function ConnectionStatusText({ status }: { status: ServiceConnectionStatus }) {
  if (status === 'connected') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Connected</span>
      </span>
    );
  }
  if (status === 'error') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-400 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Unreachable</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 whitespace-nowrap">
      <Unplug className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Not Connected</span>
    </span>
  );
}

export function formatUtcTimestamp(iso: string): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return date.toLocaleString('en-US', {
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  } catch {
    return iso;
  }
}
