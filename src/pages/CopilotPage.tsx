import { FormEvent, useEffect, useState } from 'react';
import {
  BookOpen,
  Bot,
  CheckCircle2,
  History,
  Send,
  Terminal,
  Wrench,
} from 'lucide-react';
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
  CopilotAnalysis,
  CopilotMessage,
  DataSourceMode,
  Incident,
  PageId,
} from '../types/opsrecall';

interface CopilotPageProps {
  incidents: Incident[];
  activeIncidentId: string | null;
  onSelectIncidentId: (id: string) => void;
  onRunAnalysis: (incident: Incident, prompt?: string) => Promise<{
    analysis: CopilotAnalysis;
    dataSource: DataSourceMode;
    warning?: string;
  }>;
  onOpenFeedbackForSolution: (incidentCode: string, solutionTitle: string) => void;
  onNavigate: (page: PageId) => void;
  dataSource: DataSourceMode;
  warning?: string;
}

const SUGGESTED_PROMPTS = [
  'Identify probable root cause and immediate containment steps',
  'Find similar historical incidents and failed mitigations to avoid',
  'Summarize evidence references for postmortem briefing',
];

export function CopilotPage({
  incidents,
  activeIncidentId,
  onSelectIncidentId,
  onRunAnalysis,
  onOpenFeedbackForSolution,
  onNavigate,
  dataSource,
  warning,
}: CopilotPageProps) {
  const selectedIncident =
    incidents.find((i) => i.id === activeIncidentId) ?? incidents[0] ?? null;

  const [messages, setMessages] = useState<CopilotMessage[]>([]);
  const [latestAnalysis, setLatestAnalysis] = useState<CopilotAnalysis | null>(null);
  const [promptInput, setPromptInput] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [localWarning, setLocalWarning] = useState<string | undefined>(warning);

  useEffect(() => {
    if (!selectedIncident) return;
    let cancelled = false;

    const initAnalysis = async () => {
      setAnalyzing(true);
      setError(null);
      try {
        const res = await onRunAnalysis(selectedIncident);
        if (cancelled) return;
        setLatestAnalysis(res.analysis);
        setLocalWarning(res.warning);
        setMessages([
          {
            id: `msg-init-${selectedIncident.id}`,
            role: 'assistant',
            content: res.analysis.summary,
            timestamp: res.analysis.generatedAt,
            analysis: res.analysis,
          },
        ]);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Unable to run incident analysis.'
          );
        }
      } finally {
        if (!cancelled) setAnalyzing(false);
      }
    };

    initAnalysis();
    return () => {
      cancelled = true;
    };
  }, [selectedIncident?.id]);

  const handleSend = async (e?: FormEvent, customPrompt?: string) => {
    if (e) e.preventDefault();
    if (!selectedIncident) return;

    const text = (customPrompt ?? promptInput).trim();
    if (!text) return;

    const userMessage: CopilotMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    if (!customPrompt) setPromptInput('');
    setAnalyzing(true);
    setError(null);

    try {
      const res = await onRunAnalysis(selectedIncident, text);
      setLatestAnalysis(res.analysis);
      setLocalWarning(res.warning);
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: res.analysis.summary,
          timestamp: res.analysis.generatedAt,
          analysis: res.analysis,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Copilot request failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  if (!selectedIncident) {
    return (
      <EmptyStateCard
        title="No incidents available for Copilot analysis"
        description="Log an incident in Incident Management to start AI-assisted root cause investigation."
        actionLabel="Go to Incident Management"
        onAction={() => onNavigate('incidents')}
      />
    );
  }

  return (
    <div className="space-y-6">
      <DataSourceNotice
        mode={latestAnalysis?.dataSource ?? dataSource}
        warning={localWarning}
        onConfigureClick={() => onNavigate('settings')}
      />

      {/* Context Selector Bar */}
      <section className="bg-[#0C1424] border border-slate-800/80 rounded-lg p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs text-slate-400">Active Investigation Target</div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-mono font-semibold text-cyan-300">
              {selectedIncident.code}
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <SeverityText severity={selectedIncident.severity} />
            <span aria-hidden="true" className="text-slate-600">·</span>
            <StatusText status={selectedIncident.status} />
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="font-mono text-xs text-slate-300">
              {selectedIncident.service}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <label htmlFor="copilot-incident-select" className="text-xs text-slate-400 whitespace-nowrap">
            Switch Incident:
          </label>
          <select
            id="copilot-incident-select"
            value={selectedIncident.id}
            onChange={(e) => onSelectIncidentId(e.target.value)}
            className="px-3 py-2 text-xs bg-[#070D19] border border-slate-700/80 rounded-md text-slate-100 max-w-xs focus:outline-none focus:border-cyan-400"
          >
            {incidents.map((inc) => (
              <option key={inc.id} value={inc.id}>
                {inc.code} — {inc.title}
              </option>
            ))}
          </select>
        </div>
      </section>

      {error && (
        <ErrorStateCard
          title="Copilot analysis error"
          message={error}
          onRetry={() => handleSend(undefined, 'Retry incident root cause analysis')}
        />
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Chat Interface */}
        <section className="xl:col-span-5 bg-[#0C1424] border border-slate-800/80 rounded-lg flex flex-col h-[640px]">
          <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bot className="w-4 h-4 text-cyan-400" aria-hidden="true" />
              <h2 className="font-display text-sm font-semibold text-slate-100">
                Incident Copilot Thread
              </h2>
            </div>
            <span className="text-xs text-slate-400">
              {dataSource === 'live' ? 'FastAPI + Hindsight' : 'Sample Diagnostics'}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col gap-1.5 ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div className="text-[11px] text-slate-500 font-mono">
                  {msg.role === 'user' ? 'Engineer' : 'OpsRecall Copilot'} ·{' '}
                  {formatUtcTimestamp(msg.timestamp)}
                </div>
                <div
                  className={`max-w-[92%] rounded-lg px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-blue-600/20 border border-blue-500/30 text-slate-100'
                      : 'bg-[#070D19] border border-slate-800 text-slate-200'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}

            {analyzing && (
              <div className="text-xs text-cyan-400 font-mono">
                Analyzing incident context and querying memory references...
              </div>
            )}
          </div>

          <div className="p-4 border-t border-slate-800/80 space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  disabled={analyzing}
                  onClick={() => handleSend(undefined, p)}
                  className="text-left text-[11px] text-slate-300 hover:text-cyan-300 bg-[#070D19] border border-slate-800 hover:border-cyan-500/35 px-2.5 py-1.5 rounded-md transition-colors cursor-pointer"
                >
                  {p}
                </button>
              ))}
            </div>

            <form onSubmit={handleSend} className="flex items-center gap-2">
              <input
                type="text"
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                placeholder="Ask about root cause, logs, or past fixes..."
                aria-label="Ask AI Copilot"
                className="flex-1 px-3.5 py-2 text-sm bg-[#070D19] border border-slate-700/80 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
              />
              <button
                type="submit"
                disabled={analyzing || !promptInput.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Send</span>
              </button>
            </form>
          </div>
        </section>

        {/* Right: Structured Diagnostics */}
        <section className="xl:col-span-7 space-y-6">
          {analyzing && !latestAnalysis ? (
            <LoadingSkeletonRows rows={5} />
          ) : latestAnalysis ? (
            <>
              {/* Root Cause Suggestions */}
              <div className="bg-[#0C1424] border border-slate-800/80 rounded-lg p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-base font-semibold text-slate-100">
                    Root Cause Hypotheses
                  </h2>
                  <span className="text-xs font-mono text-slate-400">
                    {latestAnalysis.incidentCode}
                  </span>
                </div>
                <div className="divide-y divide-slate-800/60">
                  {latestAnalysis.rootCauses.map((rc, index) => (
                    <div key={index} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="text-sm font-medium text-slate-100">{rc.title}</h3>
                        <span className="text-xs font-medium text-cyan-400 whitespace-nowrap">
                          {rc.confidenceLabel}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        {rc.rationale}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recommended Troubleshooting Actions */}
              <div className="bg-[#0C1424] border border-slate-800/80 rounded-lg p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-cyan-400" aria-hidden="true" />
                  <h2 className="font-display text-base font-semibold text-slate-100">
                    Recommended Troubleshooting Actions
                  </h2>
                </div>
                <div className="divide-y divide-slate-800/60">
                  {latestAnalysis.recommendedActions.map((act) => (
                    <div key={act.id} className="py-4 first:pt-0 last:pb-0 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-medium text-slate-100">
                          {act.stepTitle}
                        </h3>
                        <div className="flex items-center gap-3 text-xs">
                          <span className="text-slate-400">Risk: {act.riskLevel}</span>
                          <button
                            type="button"
                            onClick={() =>
                              onOpenFeedbackForSolution(
                                latestAnalysis.incidentCode,
                                act.stepTitle
                              )
                            }
                            className="inline-flex items-center gap-1 text-cyan-400 hover:text-cyan-300 font-medium cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Record Feedback</span>
                          </button>
                        </div>
                      </div>
                      <div className="bg-[#070D19] border border-slate-800 rounded-md px-3.5 py-2.5 font-mono text-xs text-cyan-200 flex items-start gap-2 overflow-x-auto">
                        <Terminal className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{act.commandOrProcedure}</span>
                      </div>
                      <p className="text-xs text-slate-400">
                        Expected signal: {act.expectedSignal}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Similar Historical Incidents & Evidence */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-[#0C1424] border border-slate-800/80 rounded-lg p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <History className="w-4 h-4 text-blue-400" aria-hidden="true" />
                    <h2 className="font-display text-sm font-semibold text-slate-100">
                      Similar Historical Incidents
                    </h2>
                  </div>
                  <div className="divide-y divide-slate-800/60">
                    {latestAnalysis.similarIncidents.map((sim) => (
                      <div key={sim.incidentCode} className="py-3 first:pt-0 last:pb-0 space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono text-cyan-300">{sim.incidentCode}</span>
                          <span className="font-mono tabular-nums text-slate-400">
                            {sim.resolutionMinutes}m · {sim.memoryKey}
                          </span>
                        </div>
                        <div className="text-xs font-medium text-slate-200">{sim.title}</div>
                        <p className="text-xs text-slate-400">{sim.outcomeSummary}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-[#0C1424] border border-slate-800/80 rounded-lg p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-cyan-400" aria-hidden="true" />
                    <h2 className="font-display text-sm font-semibold text-slate-100">
                      Evidence & Memory References
                    </h2>
                  </div>
                  <div className="divide-y divide-slate-800/60">
                    {latestAnalysis.evidenceRefs.map((ev, idx) => (
                      <div key={idx} className="py-3 first:pt-0 last:pb-0 space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-300 font-medium">{ev.sourceType}</span>
                          <span className="font-mono text-slate-500">
                            {formatUtcTimestamp(ev.timestamp)}
                          </span>
                        </div>
                        <div className="font-mono text-xs text-cyan-300">{ev.referenceId}</div>
                        <p className="text-xs text-slate-400 leading-relaxed">{ev.excerpt}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          ) : null}
        </section>
      </div>
    </div>
  );
}
