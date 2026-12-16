import {
  buildDemoAnalytics,
  buildDemoCopilotAnalysis,
  DEMO_FEEDBACK,
  DEMO_INCIDENTS,
  DEMO_MEMORIES,
} from '../data/demoData';
import {
  AnalyticsPayload,
  AppSettings,
  BackendConnectionState,
  CopilotAnalysis,
  CreateFeedbackPayload,
  CreateIncidentPayload,
  DataSourceMode,
  FeedbackEntry,
  Incident,
  MemoryRecord,
} from '../types/opsrecall';

/**
 * Centralized API Service Layer for OpsRecall AI.
 *
 * Prepared for integration with:
 * 1. Separate Python FastAPI backend (REST endpoints under /api/v1/*)
 * 2. Supabase PostgreSQL (persisted via FastAPI SQLAlchemy/asyncpg or Supabase PostgREST)
 * 3. Hindsight Persistent Memory (retained & recalled via FastAPI /memory/* routes)
 *
 * IMPORTANT:
 * - No API keys or secrets are stored or sent from frontend code.
 * - Never pretends live services are connected when running in Demonstration Mode.
 */

const ENV_API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() || '';

export interface ApiResult<T> {
  data: T;
  dataSource: DataSourceMode;
  warning?: string;
}

class OpsRecallApiClient {
  private getBaseUrl(settings?: AppSettings): string {
    const configured = settings?.apiBaseUrl?.trim() || ENV_API_BASE;
    return configured.replace(/\/+$/, '');
  }

  private async requestJson<T>(
    baseUrl: string,
    path: string,
    options?: RequestInit
  ): Promise<T> {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 5000);

    try {
      const response = await fetch(`${baseUrl}${path}`, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          ...(options?.headers ?? {}),
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        const text = await response.text().catch(() => '');
        throw new Error(
          `FastAPI responded with HTTP ${response.status}${text ? `: ${text.slice(0, 120)}` : ''}`
        );
      }

      return (await response.json()) as T;
    } finally {
      window.clearTimeout(timeout);
    }
  }

  async checkBackendHealth(settings: AppSettings): Promise<BackendConnectionState> {
    const baseUrl = this.getBaseUrl(settings);
    const now = new Date().toISOString();

    if (!baseUrl) {
      return {
        mode: 'demo',
        fastApi: {
          status: 'disconnected',
          endpoint: 'Not configured',
          lastChecked: now,
          message:
            'No FastAPI base URL configured. Running in Demonstration Mode with local sample data.',
        },
        supabase: {
          status: 'disconnected',
          projectUrl: settings.supabaseProjectUrl || 'Not configured',
          tablesExpected: ['incidents', 'incident_timeline', 'solution_feedback'],
          message: 'Supabase PostgreSQL is not connected (requires active FastAPI backend).',
        },
        hindsight: {
          status: 'disconnected',
          bankId: settings.hindsightBankId || 'opsrecall-prod-incidents',
          message: 'Hindsight Persistent Memory is not connected (requires active FastAPI backend).',
        },
      };
    }

    try {
      const health = await this.requestJson<{
        status?: string;
        database?: { connected?: boolean; message?: string };
        hindsight?: { connected?: boolean; bank_id?: string; message?: string };
      }>(baseUrl, '/api/v1/health');

      const dbConnected = Boolean(health.database?.connected);
      const hindsightConnected = Boolean(health.hindsight?.connected);

      return {
        mode: settings.preferLiveBackend ? 'live' : 'demo',
        fastApi: {
          status: 'connected',
          endpoint: baseUrl,
          lastChecked: now,
          message: 'Connected to FastAPI backend health endpoint.',
        },
        supabase: {
          status: dbConnected ? 'connected' : 'error',
          projectUrl: settings.supabaseProjectUrl || 'Managed by FastAPI backend',
          tablesExpected: ['incidents', 'incident_timeline', 'solution_feedback'],
          message:
            health.database?.message ||
            (dbConnected
              ? 'Supabase PostgreSQL connection verified via FastAPI.'
              : 'FastAPI reached, but Supabase PostgreSQL check returned false.'),
        },
        hindsight: {
          status: hindsightConnected ? 'connected' : 'error',
          bankId: health.hindsight?.bank_id || settings.hindsightBankId,
          message:
            health.hindsight?.message ||
            (hindsightConnected
              ? 'Hindsight memory bank reachable via FastAPI.'
              : 'FastAPI reached, but Hindsight memory engine check returned false.'),
        },
      };
    } catch (err) {
      const reason =
        err instanceof Error ? err.message : 'Unable to reach FastAPI backend endpoint.';
      return {
        mode: 'demo',
        fastApi: {
          status: 'error',
          endpoint: baseUrl,
          lastChecked: now,
          message: `Connection failed: ${reason}. Falling back to Demonstration Mode.`,
        },
        supabase: {
          status: 'disconnected',
          projectUrl: settings.supabaseProjectUrl || 'Not configured',
          tablesExpected: ['incidents', 'incident_timeline', 'solution_feedback'],
          message: 'Unavailable while FastAPI backend is unreachable.',
        },
        hindsight: {
          status: 'disconnected',
          bankId: settings.hindsightBankId,
          message: 'Unavailable while FastAPI backend is unreachable.',
        },
      };
    }
  }

  async fetchIncidents(settings: AppSettings): Promise<ApiResult<Incident[]>> {
    const baseUrl = this.getBaseUrl(settings);
    if (baseUrl && settings.preferLiveBackend) {
      try {
        const rows = await this.requestJson<Incident[]>(baseUrl, '/api/v1/incidents');
        return { data: rows, dataSource: 'live' };
      } catch (err) {
        return {
          data: DEMO_INCIDENTS,
          dataSource: 'demo',
          warning:
            err instanceof Error
              ? `Live FastAPI fetch failed (${err.message}). Showing local demonstration data.`
              : 'Live FastAPI fetch failed. Showing local demonstration data.',
        };
      }
    }
    return { data: DEMO_INCIDENTS, dataSource: 'demo' };
  }

  async createIncident(
    payload: CreateIncidentPayload,
    settings: AppSettings,
    existingCount: number
  ): Promise<ApiResult<Incident>> {
    const baseUrl = this.getBaseUrl(settings);
    const now = new Date().toISOString();
    const nextNum = 2842 + existingCount;

    if (baseUrl && settings.preferLiveBackend) {
      const created = await this.requestJson<Incident>(baseUrl, '/api/v1/incidents', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return { data: created, dataSource: 'live' };
    }

    const demoIncident: Incident = {
      id: `inc-${nextNum}`,
      code: `INC-${nextNum}`,
      title: payload.title.trim(),
      summary: payload.summary.trim(),
      service: payload.service.trim(),
      environment: payload.environment,
      severity: payload.severity,
      status: 'open',
      category: payload.category,
      assignee: payload.assignee.trim(),
      createdAt: now,
      updatedAt: now,
      timeline: [
        {
          id: `tl-${Date.now()}`,
          timestamp: now,
          actor: payload.assignee.trim(),
          action: 'Incident created (Demo Mode)',
          note: 'Logged locally in browser state. Connect FastAPI + Supabase to persist.',
          kind: 'detected',
        },
      ],
    };

    return { data: demoIncident, dataSource: 'demo' };
  }

  async fetchMemories(settings: AppSettings, query?: string): Promise<ApiResult<MemoryRecord[]>> {
    const baseUrl = this.getBaseUrl(settings);
    if (baseUrl && settings.preferLiveBackend) {
      try {
        const qs = query ? `?q=${encodeURIComponent(query)}` : '';
        const rows = await this.requestJson<MemoryRecord[]>(baseUrl, `/api/v1/memory/recall${qs}`);
        return { data: rows, dataSource: 'live' };
      } catch (err) {
        return {
          data: DEMO_MEMORIES,
          dataSource: 'demo',
          warning:
            err instanceof Error
              ? `Hindsight recall via FastAPI failed (${err.message}). Showing local sample memories.`
              : 'Hindsight recall failed. Showing local sample memories.',
        };
      }
    }
    return { data: DEMO_MEMORIES, dataSource: 'demo' };
  }

  async analyzeIncidentWithCopilot(
    incident: Incident,
    settings: AppSettings,
    prompt?: string
  ): Promise<ApiResult<CopilotAnalysis>> {
    const baseUrl = this.getBaseUrl(settings);
    if (baseUrl && settings.preferLiveBackend) {
      try {
        const analysis = await this.requestJson<CopilotAnalysis>(
          baseUrl,
          '/api/v1/copilot/analyze',
          {
            method: 'POST',
            body: JSON.stringify({
              incident_id: incident.id,
              incident_code: incident.code,
              prompt: prompt ?? '',
              hindsight_bank_id: settings.hindsightBankId,
            }),
          }
        );
        return { data: analysis, dataSource: 'live' };
      } catch (err) {
        return {
          data: buildDemoCopilotAnalysis(incident, prompt),
          dataSource: 'demo',
          warning:
            err instanceof Error
              ? `Live Copilot endpoint unreachable (${err.message}). Returned demonstration analysis.`
              : 'Live Copilot endpoint unreachable. Returned demonstration analysis.',
        };
      }
    }

    return {
      data: buildDemoCopilotAnalysis(incident, prompt),
      dataSource: 'demo',
    };
  }

  async fetchAnalytics(
    incidents: Incident[],
    settings: AppSettings
  ): Promise<ApiResult<AnalyticsPayload>> {
    const baseUrl = this.getBaseUrl(settings);
    if (baseUrl && settings.preferLiveBackend) {
      try {
        const data = await this.requestJson<AnalyticsPayload>(baseUrl, '/api/v1/analytics');
        return { data, dataSource: 'live' };
      } catch (err) {
        return {
          data: buildDemoAnalytics(incidents),
          dataSource: 'demo',
          warning:
            err instanceof Error
              ? `Analytics endpoint failed (${err.message}). Showing local demonstration analytics.`
              : 'Analytics endpoint failed. Showing local demonstration analytics.',
        };
      }
    }
    return { data: buildDemoAnalytics(incidents), dataSource: 'demo' };
  }

  async fetchFeedback(settings: AppSettings): Promise<ApiResult<FeedbackEntry[]>> {
    const baseUrl = this.getBaseUrl(settings);
    if (baseUrl && settings.preferLiveBackend) {
      try {
        const rows = await this.requestJson<FeedbackEntry[]>(baseUrl, '/api/v1/feedback');
        return { data: rows, dataSource: 'live' };
      } catch (err) {
        return {
          data: DEMO_FEEDBACK,
          dataSource: 'demo',
          warning:
            err instanceof Error
              ? `Feedback endpoint failed (${err.message}). Showing local demonstration feedback.`
              : 'Feedback endpoint failed. Showing local demonstration feedback.',
        };
      }
    }
    return { data: DEMO_FEEDBACK, dataSource: 'demo' };
  }

  async submitFeedback(
    payload: CreateFeedbackPayload,
    incidents: Incident[],
    settings: AppSettings
  ): Promise<ApiResult<FeedbackEntry>> {
    const baseUrl = this.getBaseUrl(settings);
    const matchedIncident = incidents.find((i) => i.code === payload.incidentCode);
    const now = new Date().toISOString();

    if (baseUrl && settings.preferLiveBackend) {
      const created = await this.requestJson<FeedbackEntry>(baseUrl, '/api/v1/feedback', {
        method: 'POST',
        body: JSON.stringify({
          ...payload,
          hindsight_bank_id: settings.hindsightBankId,
        }),
      });
      return { data: created, dataSource: 'live' };
    }

    const demoEntry: FeedbackEntry = {
      id: `fb-${Date.now()}`,
      incidentCode: payload.incidentCode,
      incidentTitle: matchedIncident?.title ?? 'Custom Incident Reference',
      solutionTitle: payload.solutionTitle.trim(),
      outcome: payload.outcome,
      engineerName: payload.engineerName.trim(),
      comment: payload.comment.trim(),
      submittedAt: now,
      syncedToBackend: false,
    };

    return { data: demoEntry, dataSource: 'demo' };
  }
}

export const opsRecallApi = new OpsRecallApiClient();
