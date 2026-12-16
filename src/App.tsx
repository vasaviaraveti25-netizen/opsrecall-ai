import { useCallback, useEffect, useState } from 'react';
import { LayoutShell } from './components/LayoutShell';
import {
  buildDemoAnalytics,
  DEMO_FEEDBACK,
  DEMO_INCIDENTS,
  DEMO_MEMORIES,
  DEMO_SETTINGS,
  DEMO_TREND_SERIES,
} from './data/demoData';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { CopilotPage } from './pages/CopilotPage';
import { DashboardPage } from './pages/DashboardPage';
import { FeedbackPage } from './pages/FeedbackPage';
import { IncidentsPage } from './pages/IncidentsPage';
import { MemoryExplorerPage } from './pages/MemoryExplorerPage';
import { SettingsPage } from './pages/SettingsPage';
import { opsRecallApi } from './services/apiClient';
import {
  AnalyticsPayload,
  AppSettings,
  BackendConnectionState,
  CreateFeedbackPayload,
  CreateIncidentPayload,
  DataSourceMode,
  FeedbackEntry,
  Incident,
  IncidentStatus,
  MemoryRecord,
  PageId,
} from './types/opsrecall';

const SETTINGS_STORAGE_KEY = 'opsrecall_settings_v1';

function loadInitialSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEMO_SETTINGS;
    return { ...DEMO_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEMO_SETTINGS;
  }
}

export default function App() {
  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [settings, setSettings] = useState<AppSettings>(loadInitialSettings);

  const [incidents, setIncidents] = useState<Incident[]>(DEMO_INCIDENTS);
  const [memories, setMemories] = useState<MemoryRecord[]>(DEMO_MEMORIES);
  const [feedbackList, setFeedbackList] = useState<FeedbackEntry[]>(DEMO_FEEDBACK);
  const [analytics, setAnalytics] = useState<AnalyticsPayload>(() =>
    buildDemoAnalytics(DEMO_INCIDENTS)
  );

  const [dataSource, setDataSource] = useState<DataSourceMode>('demo');
  const [apiWarning, setApiWarning] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(
    DEMO_INCIDENTS[0]?.id ?? null
  );
  const [createFormOpen, setCreateFormOpen] = useState(false);

  const [feedbackPrefill, setFeedbackPrefill] = useState<{
    incidentCode: string | null;
    solutionTitle: string | null;
  }>({ incidentCode: null, solutionTitle: null });

  const [checkingConnection, setCheckingConnection] = useState(false);
  const [connection, setConnection] = useState<BackendConnectionState>({
    mode: 'demo',
    fastApi: {
      status: 'disconnected',
      endpoint: 'Not configured',
      lastChecked: null,
      message:
        'No FastAPI base URL configured. Running in Demonstration Mode with local sample data.',
    },
    supabase: {
      status: 'disconnected',
      projectUrl: 'Not configured',
      tablesExpected: ['incidents', 'incident_timeline', 'solution_feedback'],
      message: 'Supabase PostgreSQL is not connected.',
    },
    hindsight: {
      status: 'disconnected',
      bankId: settings.hindsightBankId,
      message: 'Hindsight Persistent Memory is not connected.',
    },
  });

  const loadWorkspaceData = useCallback(async (activeSettings: AppSettings) => {
    setLoading(true);
    setError(null);
    try {
      const [incRes, memRes, fbRes, connState] = await Promise.all([
        opsRecallApi.fetchIncidents(activeSettings),
        opsRecallApi.fetchMemories(activeSettings),
        opsRecallApi.fetchFeedback(activeSettings),
        opsRecallApi.checkBackendHealth(activeSettings),
      ]);

      setIncidents(incRes.data);
      setMemories(memRes.data);
      setFeedbackList(fbRes.data);
      setConnection(connState);
      setDataSource(incRes.dataSource);
      setApiWarning(incRes.warning || memRes.warning || fbRes.warning);

      const analyticsRes = await opsRecallApi.fetchAnalytics(
        incRes.data,
        activeSettings
      );
      setAnalytics(analyticsRes.data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load OpsRecall workspace.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorkspaceData(settings);
  }, []);

  const handleSaveSettings = (next: AppSettings) => {
    setSettings(next);
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleTestConnection = async (next: AppSettings) => {
    setCheckingConnection(true);
    try {
      const health = await opsRecallApi.checkBackendHealth(next);
      setConnection(health);
      if (health.fastApi.status === 'connected' && next.preferLiveBackend) {
        await loadWorkspaceData(next);
      } else {
        setDataSource('demo');
      }
    } finally {
      setCheckingConnection(false);
    }
  };

  const handleCreateIncident = async (payload: CreateIncidentPayload) => {
    const res = await opsRecallApi.createIncident(payload, settings, incidents.length);
    const updated = [res.data, ...incidents];
    setIncidents(updated);
    setSelectedIncidentId(res.data.id);
    setDataSource(res.dataSource);
    setAnalytics(buildDemoAnalytics(updated));
  };

  const handleUpdateStatus = (incidentId: string, status: IncidentStatus) => {
    const now = new Date().toISOString();
    const updated = incidents.map((inc) => {
      if (inc.id !== incidentId) return inc;
      const isResolved = status === 'resolved';
      const createdMs = new Date(inc.createdAt).getTime();
      const elapsedMin = Math.max(
        5,
        Math.round((Date.now() - createdMs) / 60000)
      );
      return {
        ...inc,
        status,
        updatedAt: now,
        resolvedAt: isResolved ? now : inc.resolvedAt,
        resolutionMinutes: isResolved ? inc.resolutionMinutes ?? elapsedMin : inc.resolutionMinutes,
        timeline: [
          ...inc.timeline,
          {
            id: `tl-${Date.now()}`,
            timestamp: now,
            actor: settings.engineerName,
            action: `Status changed to ${status}`,
            note: `Updated incident workflow state to ${status}.`,
            kind: isResolved ? ('resolved' as const) : ('action' as const),
          },
        ],
      };
    });
    setIncidents(updated);
    setAnalytics(buildDemoAnalytics(updated));
  };

  const handleRunCopilotAnalysis = async (incident: Incident, prompt?: string) => {
    const res = await opsRecallApi.analyzeIncidentWithCopilot(
      incident,
      settings,
      prompt
    );
    return {
      analysis: res.data,
      dataSource: res.dataSource,
      warning: res.warning,
    };
  };

  const handleSubmitFeedback = async (payload: CreateFeedbackPayload) => {
    const res = await opsRecallApi.submitFeedback(payload, incidents, settings);
    setFeedbackList((prev) => [res.data, ...prev]);
  };

  const handleResetDemoData = () => {
    setIncidents(DEMO_INCIDENTS);
    setMemories(DEMO_MEMORIES);
    setFeedbackList(DEMO_FEEDBACK);
    setAnalytics(buildDemoAnalytics(DEMO_INCIDENTS));
    setSelectedIncidentId(DEMO_INCIDENTS[0]?.id ?? null);
    setApiWarning(undefined);
    setDataSource('demo');
  };

  return (
    <LayoutShell
      activePage={activePage}
      onNavigate={setActivePage}
      onCreateIncidentClick={() => {
        setActivePage('incidents');
        setCreateFormOpen(true);
      }}
      settings={settings}
      connection={connection}
    >
      {activePage === 'dashboard' && (
        <DashboardPage
          incidents={incidents}
          trendSeries={analytics?.frequencySeries ?? DEMO_TREND_SERIES}
          dataSource={dataSource}
          warning={apiWarning}
          loading={loading}
          error={error}
          onRetry={() => loadWorkspaceData(settings)}
          onNavigate={setActivePage}
          onSelectIncident={(id) => {
            setSelectedIncidentId(id);
            setActivePage('incidents');
          }}
          onAnalyzeIncident={(id) => {
            setSelectedIncidentId(id);
            setActivePage('copilot');
          }}
        />
      )}

      {activePage === 'incidents' && (
        <IncidentsPage
          incidents={incidents}
          selectedIncidentId={selectedIncidentId}
          onSelectIncident={setSelectedIncidentId}
          createFormOpen={createFormOpen}
          onToggleCreateForm={setCreateFormOpen}
          onCreateIncident={handleCreateIncident}
          onUpdateStatus={handleUpdateStatus}
          onAnalyzeWithCopilot={(id) => {
            setSelectedIncidentId(id);
            setActivePage('copilot');
          }}
          onNavigate={setActivePage}
          dataSource={dataSource}
          warning={apiWarning}
          loading={loading}
          error={error}
          onRetry={() => loadWorkspaceData(settings)}
          defaultAssignee={settings.engineerName}
          defaultEnvironment={settings.defaultEnvironment}
        />
      )}

      {activePage === 'copilot' && (
        <CopilotPage
          incidents={incidents}
          activeIncidentId={selectedIncidentId}
          onSelectIncidentId={setSelectedIncidentId}
          onRunAnalysis={handleRunCopilotAnalysis}
          onOpenFeedbackForSolution={(code, solTitle) => {
            setFeedbackPrefill({ incidentCode: code, solutionTitle: solTitle });
            setActivePage('feedback');
          }}
          onNavigate={setActivePage}
          dataSource={dataSource}
          warning={apiWarning}
        />
      )}

      {activePage === 'memory' && (
        <MemoryExplorerPage
          memories={memories}
          dataSource={dataSource}
          warning={apiWarning}
          loading={loading}
          error={error}
          onRetry={() => loadWorkspaceData(settings)}
          onNavigate={setActivePage}
        />
      )}

      {activePage === 'analytics' && (
        <AnalyticsPage
          analytics={analytics}
          dataSource={dataSource}
          warning={apiWarning}
          loading={loading}
          error={error}
          onRetry={() => loadWorkspaceData(settings)}
          onNavigate={setActivePage}
        />
      )}

      {activePage === 'feedback' && (
        <FeedbackPage
          incidents={incidents}
          feedbackList={feedbackList}
          prefillIncidentCode={feedbackPrefill.incidentCode}
          prefillSolutionTitle={feedbackPrefill.solutionTitle}
          defaultEngineerName={settings.engineerName}
          onSubmitFeedback={handleSubmitFeedback}
          onNavigate={setActivePage}
          dataSource={dataSource}
          warning={apiWarning}
          loading={loading}
          error={error}
          onRetry={() => loadWorkspaceData(settings)}
        />
      )}

      {activePage === 'settings' && (
        <SettingsPage
          settings={settings}
          connection={connection}
          checkingConnection={checkingConnection}
          onSaveSettings={handleSaveSettings}
          onTestConnection={handleTestConnection}
          onResetDemoData={handleResetDemoData}
        />
      )}
    </LayoutShell>
  );
}
