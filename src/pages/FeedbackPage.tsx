import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, ThumbsDown, ThumbsUp, XCircle } from 'lucide-react';
import { formatUtcTimestamp } from '../components/StatusIndicators';
import {
  DataSourceNotice,
  EmptyStateCard,
  ErrorStateCard,
  LoadingSkeletonRows,
} from '../components/ViewStates';
import {
  CreateFeedbackPayload,
  DataSourceMode,
  FeedbackEntry,
  Incident,
  PageId,
} from '../types/opsrecall';

interface FeedbackPageProps {
  incidents: Incident[];
  feedbackList: FeedbackEntry[];
  prefillIncidentCode?: string | null;
  prefillSolutionTitle?: string | null;
  defaultEngineerName: string;
  onSubmitFeedback: (payload: CreateFeedbackPayload) => Promise<void>;
  onNavigate: (page: PageId) => void;
  dataSource: DataSourceMode;
  warning?: string;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

export function FeedbackPage({
  incidents,
  feedbackList,
  prefillIncidentCode,
  prefillSolutionTitle,
  defaultEngineerName,
  onSubmitFeedback,
  onNavigate,
  dataSource,
  warning,
  loading,
  error,
  onRetry,
}: FeedbackPageProps) {
  const [incidentCode, setIncidentCode] = useState(
    prefillIncidentCode || incidents[0]?.code || 'INC-2841'
  );
  const [solutionTitle, setSolutionTitle] = useState(prefillSolutionTitle || '');
  const [outcome, setOutcome] = useState<'successful' | 'unsuccessful'>('successful');
  const [engineerName, setEngineerName] = useState(defaultEngineerName);
  const [comment, setComment] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (prefillIncidentCode) setIncidentCode(prefillIncidentCode);
    if (prefillSolutionTitle) setSolutionTitle(prefillSolutionTitle);
  }, [prefillIncidentCode, prefillSolutionTitle]);

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (!incidentCode.trim()) {
      next.incidentCode = 'Select a target incident.';
    }
    if (solutionTitle.trim().length < 5) {
      next.solutionTitle = 'Enter the recommended solution name (at least 5 characters).';
    }
    if (engineerName.trim().length < 2) {
      next.engineerName = 'Enter the reviewing engineer name.';
    }
    if (comment.trim().length < 10) {
      next.comment = 'Provide engineering notes explaining why this worked or failed (min 10 characters).';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    setSubmittedNotice(null);
    try {
      await onSubmitFeedback({
        incidentCode,
        solutionTitle,
        outcome,
        engineerName,
        comment,
      });
      setSolutionTitle('');
      setComment('');
      setErrors({});
      setSubmittedNotice(
        dataSource === 'live'
          ? 'Feedback persisted to FastAPI and queued for Hindsight memory reinforcement.'
          : 'Feedback recorded in local demonstration session. Connect FastAPI + Hindsight to persist.'
      );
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

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Feedback Form */}
        <section className="xl:col-span-5 bg-[#0C1424] border border-slate-800/80 rounded-lg p-6 space-y-5">
          <div className="border-b border-slate-800/80 pb-4">
            <h2 className="font-display text-base font-semibold text-slate-100">
              Evaluate Recommended Solution
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Mark remediation steps as successful or unsuccessful to improve future incident recall.
            </p>
          </div>

          {submittedNotice && (
            <div className="px-3.5 py-2.5 bg-emerald-500/10 border border-emerald-500/30 rounded-md text-xs text-emerald-300">
              {submittedNotice}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="fb-incident" className="block text-xs font-medium text-slate-300">
                Incident Reference
              </label>
              <select
                id="fb-incident"
                value={incidentCode}
                onChange={(e) => setIncidentCode(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#070D19] border border-slate-700/80 rounded-md text-slate-100 focus:outline-none focus:border-cyan-400"
              >
                {incidents.map((inc) => (
                  <option key={inc.id} value={inc.code}>
                    {inc.code} — {inc.title}
                  </option>
                ))}
              </select>
              {errors.incidentCode && (
                <p className="text-xs text-rose-400">{errors.incidentCode}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="fb-solution" className="block text-xs font-medium text-slate-300">
                Recommended Solution Evaluated
              </label>
              <input
                id="fb-solution"
                type="text"
                value={solutionTitle}
                onChange={(e) => setSolutionTitle(e.target.value)}
                placeholder="e.g., Terminate idle-in-transaction sessions > 60s"
                className="w-full px-3.5 py-2 text-sm bg-[#070D19] border border-slate-700/80 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
              />
              {errors.solutionTitle && (
                <p className="text-xs text-rose-400">{errors.solutionTitle}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-slate-300">
                Solution Outcome
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setOutcome('successful')}
                  className={`flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                    outcome === 'successful'
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-[#070D19] border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Successful</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOutcome('unsuccessful')}
                  className={`flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                    outcome === 'unsuccessful'
                      ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                      : 'bg-[#070D19] border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <ThumbsDown className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Unsuccessful</span>
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="fb-engineer" className="block text-xs font-medium text-slate-300">
                Engineer Name
              </label>
              <input
                id="fb-engineer"
                type="text"
                value={engineerName}
                onChange={(e) => setEngineerName(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-[#070D19] border border-slate-700/80 rounded-md text-slate-100 focus:outline-none focus:border-cyan-400"
              />
              {errors.engineerName && (
                <p className="text-xs text-rose-400">{errors.engineerName}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="fb-comment" className="block text-xs font-medium text-slate-300">
                Engineer Comments & Observed Effects
              </label>
              <textarea
                id="fb-comment"
                rows={4}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Document metric changes, side effects, or caveats..."
                className="w-full px-3.5 py-2 text-sm bg-[#070D19] border border-slate-700/80 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
              />
              {errors.comment && (
                <p className="text-xs text-rose-400">{errors.comment}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full px-4 py-2.5 text-xs font-semibold bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 text-slate-950 rounded-md transition-colors cursor-pointer"
            >
              {submitting ? 'Submitting Feedback...' : 'Submit Feedback'}
            </button>
          </form>
        </section>

        {/* Feedback History */}
        <section className="xl:col-span-7 bg-[#0C1424] border border-slate-800/80 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-100">
                Engineer Feedback Log
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Verification notes feeding remediation quality ranking
              </p>
            </div>
            <span className="font-mono tabular-nums text-xs text-slate-400">
              {feedbackList.length} entries
            </span>
          </div>

          {loading ? (
            <LoadingSkeletonRows rows={4} />
          ) : feedbackList.length === 0 ? (
            <div className="p-6">
              <EmptyStateCard
                title="No solution feedback recorded"
                description="Use the evaluation form to log whether an incident fix succeeded or failed."
              />
            </div>
          ) : (
            <div className="divide-y divide-slate-800/60">
              {feedbackList.map((entry) => (
                <div key={entry.id} className="p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold text-cyan-300">
                        {entry.incidentCode}
                      </span>
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      {entry.outcome === 'successful' ? (
                        <span className="inline-flex items-center gap-1 font-medium text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Successful</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-medium text-rose-400">
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Unsuccessful</span>
                        </span>
                      )}
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      <span className="text-slate-400">
                        {entry.syncedToBackend ? 'Synced to Backend' : 'Local Demo Entry'}
                      </span>
                    </div>
                    <span className="font-mono tabular-nums text-slate-500">
                      {formatUtcTimestamp(entry.submittedAt)}
                    </span>
                  </div>

                  <div className="text-sm font-medium text-slate-100">
                    {entry.solutionTitle}
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {entry.comment}
                  </p>
                  <div className="text-[11px] text-slate-500">
                    Reviewed by {entry.engineerName} · {entry.incidentTitle}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
