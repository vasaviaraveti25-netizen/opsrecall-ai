export type PageId =
  | 'dashboard'
  | 'incidents'
  | 'copilot'
  | 'memory'
  | 'analytics'
  | 'feedback'
  | 'settings';

export type IncidentSeverity = 'critical' | 'high' | 'medium' | 'low';
export type IncidentStatus = 'open' | 'investigating' | 'mitigated' | 'resolved';
export type IncidentCategory =
  | 'Database'
  | 'Kubernetes'
  | 'Networking'
  | 'Auth & IAM'
  | 'API Gateway'
  | 'Storage'
  | 'CI/CD';

export type DataSourceMode = 'demo' | 'live';
export type ServiceConnectionStatus = 'disconnected' | 'connected' | 'error';

export interface TimelineEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  note: string;
  kind: 'detected' | 'triage' | 'action' | 'resolved' | 'memory';
}

export interface Incident {
  id: string;
  code: string;
  title: string;
  summary: string;
  service: string;
  environment: 'production' | 'staging';
  severity: IncidentSeverity;
  status: IncidentStatus;
  category: IncidentCategory;
  assignee: string;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
  resolutionMinutes?: number;
  rootCause?: string;
  timeline: TimelineEntry[];
}

export interface CreateIncidentPayload {
  title: string;
  summary: string;
  service: string;
  environment: 'production' | 'staging';
  severity: IncidentSeverity;
  category: IncidentCategory;
  assignee: string;
}

export interface MemorySolution {
  id: string;
  title: string;
  steps: string;
  outcome: 'successful' | 'unsuccessful';
  verifiedBy: string;
  executionMinutes: number;
  notes: string;
}

export interface MemoryRecord {
  id: string;
  memoryKey: string;
  incidentCode: string;
  title: string;
  service: string;
  category: IncidentCategory;
  severity: IncidentSeverity;
  rootCause: string;
  retainedAt: string;
  lastRecalledAt: string;
  recallCount: number;
  bankName: string;
  successfulSolutions: MemorySolution[];
  unsuccessfulSolutions: MemorySolution[];
  evidenceRefs: string[];
}

export interface CopilotRootCause {
  title: string;
  rationale: string;
  confidenceLabel: 'Strong Match' | 'Moderate Match' | 'Exploratory';
}

export interface CopilotSimilarIncident {
  incidentCode: string;
  title: string;
  occurredAt: string;
  resolutionMinutes: number;
  outcomeSummary: string;
  memoryKey: string;
}

export interface CopilotRecommendedAction {
  id: string;
  stepTitle: string;
  commandOrProcedure: string;
  expectedSignal: string;
  riskLevel: 'Low' | 'Moderate' | 'High';
}

export interface CopilotEvidenceRef {
  sourceType: 'Hindsight Memory' | 'PostgreSQL Record' | 'Postmortem Log';
  referenceId: string;
  excerpt: string;
  timestamp: string;
}

export interface CopilotAnalysis {
  incidentCode: string;
  incidentTitle: string;
  summary: string;
  rootCauses: CopilotRootCause[];
  similarIncidents: CopilotSimilarIncident[];
  recommendedActions: CopilotRecommendedAction[];
  evidenceRefs: CopilotEvidenceRef[];
  generatedAt: string;
  dataSource: DataSourceMode;
}

export interface CopilotMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  analysis?: CopilotAnalysis;
}

export interface FeedbackEntry {
  id: string;
  incidentCode: string;
  incidentTitle: string;
  solutionTitle: string;
  outcome: 'successful' | 'unsuccessful';
  engineerName: string;
  comment: string;
  submittedAt: string;
  syncedToBackend: boolean;
}

export interface CreateFeedbackPayload {
  incidentCode: string;
  solutionTitle: string;
  outcome: 'successful' | 'unsuccessful';
  engineerName: string;
  comment: string;
}

export interface TrendPoint {
  label: string;
  opened: number;
  resolved: number;
  avgMinutes: number;
}

export interface SeverityStat {
  severity: IncidentSeverity;
  label: string;
  count: number;
  percentage: number;
}

export interface CategoryAnalytics {
  category: IncidentCategory;
  total: number;
  resolved: number;
  resolutionRate: number;
  avgMinutes: number;
}

export interface RecurringPattern {
  pattern: string;
  service: string;
  occurrences: number;
  lastSeen: string;
  linkedMemoryKey: string;
}

export interface SuccessfulSolutionStat {
  solutionTitle: string;
  category: IncidentCategory;
  successCount: number;
  failureCount: number;
  avgRecoveryMinutes: number;
}

export interface AnalyticsPayload {
  frequencySeries: TrendPoint[];
  overallResolutionRate: number;
  categoryBreakdown: CategoryAnalytics[];
  recurringIncidents: RecurringPattern[];
  mostSuccessfulSolutions: SuccessfulSolutionStat[];
  severityAnalytics: SeverityStat[];
}

export interface BackendConnectionState {
  mode: DataSourceMode;
  fastApi: {
    status: ServiceConnectionStatus;
    endpoint: string;
    lastChecked: string | null;
    message: string;
  };
  supabase: {
    status: ServiceConnectionStatus;
    projectUrl: string;
    tablesExpected: string[];
    message: string;
  };
  hindsight: {
    status: ServiceConnectionStatus;
    bankId: string;
    message: string;
  };
}

export interface AppSettings {
  engineerName: string;
  engineerRole: string;
  engineerEmail: string;
  teamName: string;
  defaultEnvironment: 'production' | 'staging';
  apiBaseUrl: string;
  supabaseProjectUrl: string;
  hindsightBankId: string;
  autoRetainResolved: boolean;
  preferLiveBackend: boolean;
}
