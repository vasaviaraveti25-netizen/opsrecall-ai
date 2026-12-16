import {
  AnalyticsPayload,
  AppSettings,
  CopilotAnalysis,
  FeedbackEntry,
  Incident,
  MemoryRecord,
  TrendPoint,
} from '../types/opsrecall';

export const DEMO_SETTINGS: AppSettings = {
  engineerName: 'Marcus Vance',
  engineerRole: 'Staff Site Reliability Engineer',
  engineerEmail: 'm.vance@enterprise-ops.internal',
  teamName: 'Core Platform Reliability',
  defaultEnvironment: 'production',
  apiBaseUrl: '',
  supabaseProjectUrl: '',
  hindsightBankId: 'opsrecall-prod-incidents',
  autoRetainResolved: true,
  preferLiveBackend: false,
};

export const DEMO_INCIDENTS: Incident[] = [
  {
    id: 'inc-2841',
    code: 'INC-2841',
    title: 'Primary PostgreSQL read-replica connection pool exhaustion',
    summary:
      'Checkout and ledger services experienced 504 timeouts after pgbouncer client queues saturated during peak batch reconciliation.',
    service: 'ledger-postgres-cluster',
    environment: 'production',
    severity: 'critical',
    status: 'investigating',
    category: 'Database',
    assignee: 'Marcus Vance',
    createdAt: '2026-12-15T16:42:00Z',
    updatedAt: '2026-12-15T17:18:00Z',
    rootCause:
      'Unbounded analytic query batch bypassed read-only replica routing and held idle-in-transaction connections for >180s.',
    timeline: [
      {
        id: 'tl-1',
        timestamp: '2026-12-15T16:42:00Z',
        actor: 'Alertmanager',
        action: 'Incident detected',
        note: 'pgbouncer_waiting_clients exceeded threshold (>250) on us-east-pg-02.',
        kind: 'detected',
      },
      {
        id: 'tl-2',
        timestamp: '2026-12-15T16:47:00Z',
        actor: 'Marcus Vance',
        action: 'Triage started',
        note: 'Confirmed elevated lock contention on settlement_entries table.',
        kind: 'triage',
      },
      {
        id: 'tl-3',
        timestamp: '2026-12-15T17:04:00Z',
        actor: 'OpsRecall Demo Reference',
        action: 'Historical match flagged',
        note: 'Matched sample memory MEM-1042 regarding idle_in_transaction_session_timeout.',
        kind: 'memory',
      },
    ],
  },
  {
    id: 'inc-2840',
    code: 'INC-2840',
    title: 'Ingress Envoy TLS handshake spikes on edge-eu-west',
    summary:
      'P99 TLS negotiation latency jumped from 18ms to 940ms following certificate rotation across regional ingress pods.',
    service: 'edge-ingress-envoy',
    environment: 'production',
    severity: 'high',
    status: 'open',
    category: 'Networking',
    assignee: 'Elena Rostova',
    createdAt: '2026-12-15T15:10:00Z',
    updatedAt: '2026-12-15T16:25:00Z',
    timeline: [
      {
        id: 'tl-4',
        timestamp: '2026-12-15T15:10:00Z',
        actor: 'Synthetic Probe',
        action: 'Latency alert triggered',
        note: 'EU-West edge TLS handshake breached 500ms SLA.',
        kind: 'detected',
      },
      {
        id: 'tl-5',
        timestamp: '2026-12-15T15:28:00Z',
        actor: 'Elena Rostova',
        action: 'Assigned owner',
        note: 'Inspecting OCSP stapling cache miss ratio on Envoy 1.31 fleet.',
        kind: 'triage',
      },
    ],
  },
  {
    id: 'inc-2839',
    code: 'INC-2839',
    title: 'Kubernetes worker nodes failing CNI IPAM lease renewal',
    summary:
      'Newly scheduled pods in prod-cluster-b stalled in ContainerCreating state due to VPC CNI warm-IP pool exhaustion.',
    service: 'eks-prod-cluster-b',
    environment: 'production',
    severity: 'critical',
    status: 'mitigated',
    category: 'Kubernetes',
    assignee: 'Devon Takahashi',
    createdAt: '2026-12-15T11:20:00Z',
    updatedAt: '2026-12-15T13:05:00Z',
    rootCause:
      'Prefix delegation flag reverted during Terraform module bump, reducing secondary ENI IP capacity per node.',
    timeline: [
      {
        id: 'tl-6',
        timestamp: '2026-12-15T11:20:00Z',
        actor: 'Kube State Metrics',
        action: 'Pod scheduling stalled',
        note: '38 pods stuck in ContainerCreating across 6 nodes.',
        kind: 'detected',
      },
      {
        id: 'tl-7',
        timestamp: '2026-12-15T12:14:00Z',
        actor: 'Devon Takahashi',
        action: 'Mitigation applied',
        note: 'Re-enabled ENABLE_PREFIX_DELEGATION=true on aws-node DaemonSet.',
        kind: 'action',
      },
    ],
  },
  {
    id: 'inc-2838',
    code: 'INC-2838',
    title: 'OIDC token introspection cache stampede on auth-core',
    summary:
      'Intermittent 401 responses on internal microservice calls after Redis session cache flush triggered synchronous JWKS fetches.',
    service: 'auth-identity-gateway',
    environment: 'production',
    severity: 'high',
    status: 'resolved',
    category: 'Auth & IAM',
    assignee: 'Priya Nair',
    createdAt: '2026-12-14T20:15:00Z',
    updatedAt: '2026-12-14T21:02:00Z',
    resolvedAt: '2026-12-14T21:02:00Z',
    resolutionMinutes: 47,
    rootCause:
      'Missing singleflight coalescing around upstream JWKS key refresh during cache cold start.',
    timeline: [
      {
        id: 'tl-8',
        timestamp: '2026-12-14T20:15:00Z',
        actor: 'API Gateway Logs',
        action: 'Error budget burn alert',
        note: '401 Unauthorized rate climbed to 6.4% on internal service mesh.',
        kind: 'detected',
      },
      {
        id: 'tl-9',
        timestamp: '2026-12-14T20:41:00Z',
        actor: 'Priya Nair',
        action: 'Hotfix deployed',
        note: 'Enabled jittered TTL and request coalescing in token verifier.',
        kind: 'action',
      },
      {
        id: 'tl-10',
        timestamp: '2026-12-14T21:02:00Z',
        actor: 'Priya Nair',
        action: 'Incident resolved',
        note: 'Error rate returned below 0.02% baseline for 20 minutes.',
        kind: 'resolved',
      },
    ],
  },
  {
    id: 'inc-2837',
    code: 'INC-2837',
    title: 'API Gateway rate limiter burst rejection on webhook ingestion',
    summary:
      'Partner webhook delivery queue backed up after sliding-window limiter misclassified NAT gateway egress IPs as single tenant.',
    service: 'public-api-gateway',
    environment: 'production',
    severity: 'medium',
    status: 'resolved',
    category: 'API Gateway',
    assignee: 'Marcus Vance',
    createdAt: '2026-12-14T09:30:00Z',
    updatedAt: '2026-12-14T10:08:00Z',
    resolvedAt: '2026-12-14T10:08:00Z',
    resolutionMinutes: 38,
    rootCause:
      'X-Forwarded-For trust depth shifted by one proxy hop after CDN POP migration.',
    timeline: [
      {
        id: 'tl-11',
        timestamp: '2026-12-14T09:30:00Z',
        actor: 'Partner Telemetry',
        action: '429 spike detected',
        note: 'Webhook ingress dropped 14% of partner POST requests with HTTP 429.',
        kind: 'detected',
      },
      {
        id: 'tl-12',
        timestamp: '2026-12-14T10:08:00Z',
        actor: 'Marcus Vance',
        action: 'Incident resolved',
        note: 'Adjusted trusted_proxy_hops=2 and keyed rate limiter on X-Tenant-ID.',
        kind: 'resolved',
      },
    ],
  },
  {
    id: 'inc-2836',
    code: 'INC-2836',
    title: 'Object storage multipart upload checksum mismatch in staging',
    summary:
      'Nightly artifact promotion pipeline failed integrity verification when uploading >5GB container layers.',
    service: 'artifact-object-store',
    environment: 'staging',
    severity: 'low',
    status: 'resolved',
    category: 'Storage',
    assignee: 'Liam Chen',
    createdAt: '2026-12-13T18:05:00Z',
    updatedAt: '2026-12-13T18:59:00Z',
    resolvedAt: '2026-12-13T18:59:00Z',
    resolutionMinutes: 54,
    rootCause:
      'SDK v3 multipart chunk size defaulted to 8MB while proxy buffered at 16MB boundary.',
    timeline: [
      {
        id: 'tl-13',
        timestamp: '2026-12-13T18:05:00Z',
        actor: 'CI Runner',
        action: 'Pipeline failure',
        note: 'SHA-256 verification failed on release-bundle-v44.',
        kind: 'detected',
      },
      {
        id: 'tl-14',
        timestamp: '2026-12-13T18:59:00Z',
        actor: 'Liam Chen',
        action: 'Incident resolved',
        note: 'Pinned multipart_chunksize to 32MB in artifact uploader config.',
        kind: 'resolved',
      },
    ],
  },
  {
    id: 'inc-2835',
    code: 'INC-2835',
    title: 'GitHub Actions self-hosted runner ephemeral disk full',
    summary:
      'Build matrix jobs stalled during Docker layer caching due to orphaned BuildKit cache volumes.',
    service: 'ci-runner-pool-us',
    environment: 'staging',
    severity: 'medium',
    status: 'resolved',
    category: 'CI/CD',
    assignee: 'Devon Takahashi',
    createdAt: '2026-12-12T14:12:00Z',
    updatedAt: '2026-12-12T14:41:00Z',
    resolvedAt: '2026-12-12T14:41:00Z',
    resolutionMinutes: 29,
    rootCause:
      'Runner garbage collection cron disabled after AMI update.',
    timeline: [
      {
        id: 'tl-15',
        timestamp: '2026-12-12T14:12:00Z',
        actor: 'Node Exporter',
        action: 'Disk >95% alert',
        note: '/var/lib/buildkit reached 98% utilization on 12 runners.',
        kind: 'detected',
      },
      {
        id: 'tl-16',
        timestamp: '2026-12-12T14:41:00Z',
        actor: 'Devon Takahashi',
        action: 'Incident resolved',
        note: 'Pruned stale BuildKit cache and restored systemd prune timer.',
        kind: 'resolved',
      },
    ],
  },
  {
    id: 'inc-2834',
    code: 'INC-2834',
    title: 'PgBouncer server_reset_query latency degradation on shard-04',
    summary:
      'Prepared statement deallocation caused CPU saturation on database shard-04 following ORM upgrade.',
    service: 'ledger-postgres-cluster',
    environment: 'production',
    severity: 'high',
    status: 'resolved',
    category: 'Database',
    assignee: 'Marcus Vance',
    createdAt: '2026-12-11T10:15:00Z',
    updatedAt: '2026-12-11T11:08:00Z',
    resolvedAt: '2026-12-11T11:08:00Z',
    resolutionMinutes: 53,
    rootCause:
      'Transaction pooling mode conflicted with client-side named prepared statements.',
    timeline: [
      {
        id: 'tl-17',
        timestamp: '2026-12-11T10:15:00Z',
        actor: 'DB Monitor',
        action: 'CPU spike detected',
        note: 'PostgreSQL CPU reached 94% with high DISCARD ALL overhead.',
        kind: 'detected',
      },
      {
        id: 'tl-18',
        timestamp: '2026-12-11T11:08:00Z',
        actor: 'Marcus Vance',
        action: 'Incident resolved',
        note: 'Disabled unnamed prepared statement caching in SQLAlchemy asyncpg driver.',
        kind: 'resolved',
      },
    ],
  },
];

export const DEMO_MEMORIES: MemoryRecord[] = [
  {
    id: 'mem-1042',
    memoryKey: 'MEM-1042',
    incidentCode: 'INC-2490',
    title: 'PostgreSQL pgbouncer saturation from long idle-in-transaction batch jobs',
    service: 'ledger-postgres-cluster',
    category: 'Database',
    severity: 'critical',
    rootCause:
      'Reporting worker opened transaction blocks without commit while waiting on external HTTP calls, exhausting transaction pool slots.',
    retainedAt: '2026-10-18T19:45:00Z',
    lastRecalledAt: '2026-12-15T17:04:00Z',
    recallCount: 6,
    bankName: 'opsrecall-prod-incidents (Demo)',
    successfulSolutions: [
      {
        id: 'sol-1',
        title: 'Terminate idle-in-transaction sessions > 60s and enforce session timeout',
        steps:
          'Run pg_terminate_backend for idle-in-transaction PIDs older than 60s, then set idle_in_transaction_session_timeout = 30s on reporting role.',
        outcome: 'successful',
        verifiedBy: 'Marcus Vance',
        executionMinutes: 8,
        notes: 'Immediate relief of pgbouncer cl_waiting queue within 90 seconds.',
      },
      {
        id: 'sol-2',
        title: 'Route analytic reconciliation queries to dedicated read replica pool',
        steps:
          'Update connection string pool target to pg-read-analytics.internal with max_client_conn=400.',
        outcome: 'successful',
        verifiedBy: 'Priya Nair',
        executionMinutes: 14,
        notes: 'Prevented recurrence during subsequent end-of-day settlement runs.',
      },
    ],
    unsuccessfulSolutions: [
      {
        id: 'sol-3',
        title: 'Increase pgbouncer default_pool_size from 60 to 200',
        steps:
          'Doubled backend connections to PostgreSQL primary without adjusting shared_buffers or work_mem.',
        outcome: 'unsuccessful',
        verifiedBy: 'Marcus Vance',
        executionMinutes: 19,
        notes: 'Caused context-switch thrashing and worsened query tail latency on primary.',
      },
    ],
    evidenceRefs: [
      'postmortem/2026-10-18-pgbouncer.md',
      'grafana/pg-cluster-locks#panel-4',
    ],
  },
  {
    id: 'mem-1038',
    memoryKey: 'MEM-1038',
    incidentCode: 'INC-2614',
    title: 'AWS VPC CNI IP exhaustion during cluster autoscaling burst',
    service: 'eks-prod-cluster-b',
    category: 'Kubernetes',
    severity: 'critical',
    rootCause:
      'aws-node DaemonSet reverted ENABLE_PREFIX_DELEGATION after Helm chart drift, capping pod density per ENI.',
    retainedAt: '2026-11-04T08:12:00Z',
    lastRecalledAt: '2026-12-15T11:48:00Z',
    recallCount: 4,
    bankName: 'opsrecall-prod-incidents (Demo)',
    successfulSolutions: [
      {
        id: 'sol-4',
        title: 'Enable VPC CNI /28 prefix delegation & increase WARM_PREFIX_TARGET',
        steps:
          'kubectl set env daemonset aws-node -n kube-system ENABLE_PREFIX_DELEGATION=true WARM_PREFIX_TARGET=1',
        outcome: 'successful',
        verifiedBy: 'Devon Takahashi',
        executionMinutes: 11,
        notes: 'Restored pod IP allocation across all tainted worker nodes.',
      },
    ],
    unsuccessfulSolutions: [
      {
        id: 'sol-5',
        title: 'Restart CoreDNS pods to clear IPAM cache',
        steps: 'Executed rollout restart deployment/coredns in kube-system.',
        outcome: 'unsuccessful',
        verifiedBy: 'Devon Takahashi',
        executionMinutes: 7,
        notes: 'No effect because IP assignment occurs in kubelet/CNI plugin before DNS registration.',
      },
    ],
    evidenceRefs: [
      'k8s/events/aws-node-ipamd.log',
      'terraform/modules/eks-cni/variables.tf',
    ],
  },
  {
    id: 'mem-1031',
    memoryKey: 'MEM-1031',
    incidentCode: 'INC-2702',
    title: 'Envoy edge TLS handshake spike after intermediate cert chain change',
    service: 'edge-ingress-envoy',
    category: 'Networking',
    severity: 'high',
    rootCause:
      'OCSP responder timeout combined with unbundled intermediate chain forced synchronous AIA fetches.',
    retainedAt: '2026-11-19T14:22:00Z',
    lastRecalledAt: '2026-12-15T15:30:00Z',
    recallCount: 3,
    bankName: 'opsrecall-prod-incidents (Demo)',
    successfulSolutions: [
      {
        id: 'sol-6',
        title: 'Deploy fullchain PEM bundle and enable Envoy OCSP stapling prefetch',
        steps:
          'Update SDS secret with leaf + intermediate chain and set ocsp_staple_policy: LENIENT_STAPLING.',
        outcome: 'successful',
        verifiedBy: 'Elena Rostova',
        executionMinutes: 16,
        notes: 'P99 handshake dropped from 910ms back to 19ms.',
      },
    ],
    unsuccessfulSolutions: [
      {
        id: 'sol-7',
        title: 'Scale Envoy edge replica count by 2x',
        steps: 'Increased HPA minReplicas from 12 to 24.',
        outcome: 'unsuccessful',
        verifiedBy: 'Elena Rostova',
        executionMinutes: 15,
        notes: 'CPU was not the bottleneck; external OCSP socket wait persisted per connection.',
      },
    ],
    evidenceRefs: [
      'envoy/stats/ssl_handshake_time_ms',
      'cert-manager/orders/eu-west-edge.yaml',
    ],
  },
  {
    id: 'mem-1024',
    memoryKey: 'MEM-1024',
    incidentCode: 'INC-2838',
    title: 'Auth gateway JWKS fetch storm following Redis eviction',
    service: 'auth-identity-gateway',
    category: 'Auth & IAM',
    severity: 'high',
    rootCause:
      'Cache cold start sent thousands of concurrent JWKS verification requests to IdP, triggering upstream 429 throttling.',
    retainedAt: '2026-12-14T21:10:00Z',
    lastRecalledAt: '2026-12-14T21:10:00Z',
    recallCount: 2,
    bankName: 'opsrecall-prod-incidents (Demo)',
    successfulSolutions: [
      {
        id: 'sol-8',
        title: 'Enable singleflight JWKS refresh and serve stale keys during grace window',
        steps:
          'Set JWKS_STALE_WHILE_REVALIDATE=300s and enable in-process singleflight lock.',
        outcome: 'successful',
        verifiedBy: 'Priya Nair',
        executionMinutes: 12,
        notes: 'Eliminated upstream IdP burst completely.',
      },
    ],
    unsuccessfulSolutions: [],
    evidenceRefs: [
      'auth-gateway/traces/trace-88a12f',
      'redis/eviction-metrics-dec14',
    ],
  },
];

export const DEMO_TREND_SERIES: TrendPoint[] = [
  { label: 'Dec 09', opened: 5, resolved: 4, avgMinutes: 58 },
  { label: 'Dec 10', opened: 4, resolved: 5, avgMinutes: 49 },
  { label: 'Dec 11', opened: 7, resolved: 6, avgMinutes: 53 },
  { label: 'Dec 12', opened: 3, resolved: 4, avgMinutes: 36 },
  { label: 'Dec 13', opened: 6, resolved: 5, avgMinutes: 44 },
  { label: 'Dec 14', opened: 5, resolved: 6, avgMinutes: 42 },
  { label: 'Dec 15', opened: 4, resolved: 2, avgMinutes: 41 },
];

export const DEMO_FEEDBACK: FeedbackEntry[] = [
  {
    id: 'fb-301',
    incidentCode: 'INC-2838',
    incidentTitle: 'OIDC token introspection cache stampede on auth-core',
    solutionTitle: 'Enable singleflight JWKS refresh and serve stale keys during grace window',
    outcome: 'successful',
    engineerName: 'Priya Nair',
    comment:
      'Singleflight coalescing immediately stopped the IdP 429 storm. Suggest making stale-while-revalidate default across all auth proxies.',
    submittedAt: '2026-12-14T21:18:00Z',
    syncedToBackend: false,
  },
  {
    id: 'fb-302',
    incidentCode: 'INC-2839',
    incidentTitle: 'Kubernetes worker nodes failing CNI IPAM lease renewal',
    solutionTitle: 'Restart CoreDNS pods to clear IPAM cache',
    outcome: 'unsuccessful',
    engineerName: 'Devon Takahashi',
    comment:
      'Restarting CoreDNS did not unblock ContainerCreating pods; root cause was Terraform reverting ENABLE_PREFIX_DELEGATION on aws-node.',
    submittedAt: '2026-12-15T12:35:00Z',
    syncedToBackend: false,
  },
  {
    id: 'fb-303',
    incidentCode: 'INC-2837',
    incidentTitle: 'API Gateway rate limiter burst rejection on webhook ingestion',
    solutionTitle: 'Update trusted_proxy_hops=2 and key limiter on X-Tenant-ID',
    outcome: 'successful',
    engineerName: 'Marcus Vance',
    comment:
      'Verified webhook retry queue drained within 6 minutes after updating ingress proxy hop configuration.',
    submittedAt: '2026-12-14T10:22:00Z',
    syncedToBackend: false,
  },
];

export function buildDemoCopilotAnalysis(incident: Incident, query?: string): CopilotAnalysis {
  const matchedMemory =
    DEMO_MEMORIES.find((m) => m.category === incident.category) ?? DEMO_MEMORIES[0];

  return {
    incidentCode: incident.code,
    incidentTitle: incident.title,
    summary: query
      ? `Demonstration analysis for "${query}" scoped to ${incident.code} (${incident.service}). Live Hindsight & FastAPI reasoning is currently disconnected; showing structured sample diagnostics.`
      : `Demonstration analysis for ${incident.code} on ${incident.service}. Based on local sample records matching ${incident.category} failure patterns.`,
    rootCauses: [
      {
        title:
          incident.rootCause ||
          matchedMemory.rootCause,
        rationale: `Symptoms on ${incident.service} align with historical ${incident.category} saturation where unthrottled downstream calls exhaust shared pool or handshake capacity.`,
        confidenceLabel: 'Strong Match',
      },
      {
        title: `Configuration drift in ${incident.service} (${incident.environment})`,
        rationale:
          'Recent deployment or parameter mismatch can disable protective timeouts, amplifying transient spikes into cascading timeouts.',
        confidenceLabel: 'Moderate Match',
      },
    ],
    similarIncidents: [
      {
        incidentCode: matchedMemory.incidentCode,
        title: matchedMemory.title,
        occurredAt: matchedMemory.retainedAt,
        resolutionMinutes: matchedMemory.successfulSolutions[0]?.executionMinutes ?? 14,
        outcomeSummary:
          matchedMemory.successfulSolutions[0]?.notes ??
          'Mitigated using standard runbook recovery.',
        memoryKey: matchedMemory.memoryKey,
      },
      {
        incidentCode: 'INC-2834',
        title: 'PgBouncer server_reset_query latency degradation on shard-04',
        occurredAt: '2026-12-11T10:15:00Z',
        resolutionMinutes: 53,
        outcomeSummary: 'Resolved by tuning connection pool driver settings.',
        memoryKey: 'MEM-1042',
      },
    ],
    recommendedActions: [
      ...(matchedMemory.successfulSolutions.map((sol, idx) => ({
        id: `act-${idx + 1}`,
        stepTitle: sol.title,
        commandOrProcedure: sol.steps,
        expectedSignal: sol.notes,
        riskLevel: idx === 0 ? ('Low' as const) : ('Moderate' as const),
      }))),
      {
        id: 'act-verify',
        stepTitle: 'Capture post-mitigation telemetry & record feedback',
        commandOrProcedure:
          'Verify p99 latency and error budget burn remain nominal for 15m, then log outcome in Feedback.',
        expectedSignal: 'Stable baseline metrics and updated memory ranking once backend is connected.',
        riskLevel: 'Low',
      },
    ],
    evidenceRefs: [
      {
        sourceType: 'Hindsight Memory',
        referenceId: `${matchedMemory.memoryKey} (Demo)`,
        excerpt: matchedMemory.rootCause,
        timestamp: matchedMemory.retainedAt,
      },
      {
        sourceType: 'PostgreSQL Record',
        referenceId: `${incident.code} Timeline`,
        excerpt: incident.timeline[0]?.note ?? incident.summary,
        timestamp: incident.createdAt,
      },
    ],
    generatedAt: new Date().toISOString(),
    dataSource: 'demo',
  };
}

export function buildDemoAnalytics(incidents: Incident[]): AnalyticsPayload {
  const total = incidents.length;
  const resolvedCount = incidents.filter((i) => i.status === 'resolved').length;
  const overallResolutionRate = total > 0 ? Math.round((resolvedCount / total) * 100) : 0;

  const categories = Array.from(new Set(incidents.map((i) => i.category)));
  const categoryBreakdown = categories.map((category) => {
    const items = incidents.filter((i) => i.category === category);
    const resolved = items.filter((i) => i.status === 'resolved');
    const avgMinutes =
      resolved.length > 0
        ? Math.round(
            resolved.reduce((acc, cur) => acc + (cur.resolutionMinutes ?? 45), 0) / resolved.length
          )
        : 0;
    return {
      category,
      total: items.length,
      resolved: resolved.length,
      resolutionRate: items.length > 0 ? Math.round((resolved.length / items.length) * 100) : 0,
      avgMinutes,
    };
  });

  const severities: Array<{ severity: Incident['severity']; label: string }> = [
    { severity: 'critical', label: 'Critical' },
    { severity: 'high', label: 'High' },
    { severity: 'medium', label: 'Medium' },
    { severity: 'low', label: 'Low' },
  ];

  const severityAnalytics = severities.map(({ severity, label }) => {
    const count = incidents.filter((i) => i.severity === severity).length;
    return {
      severity,
      label,
      count,
      percentage: total > 0 ? Math.round((count / total) * 100) : 0,
    };
  });

  return {
    frequencySeries: DEMO_TREND_SERIES,
    overallResolutionRate,
    categoryBreakdown,
    recurringIncidents: [
      {
        pattern: 'PgBouncer pool queue saturation during batch runs',
        service: 'ledger-postgres-cluster',
        occurrences: 4,
        lastSeen: '2026-12-15T16:42:00Z',
        linkedMemoryKey: 'MEM-1042',
      },
      {
        pattern: 'VPC CNI warm-IP exhaustion on node scale-up',
        service: 'eks-prod-cluster-b',
        occurrences: 3,
        lastSeen: '2026-12-15T11:20:00Z',
        linkedMemoryKey: 'MEM-1038',
      },
      {
        pattern: 'Envoy OCSP stapling cache miss after cert rotation',
        service: 'edge-ingress-envoy',
        occurrences: 2,
        lastSeen: '2026-12-15T15:10:00Z',
        linkedMemoryKey: 'MEM-1031',
      },
    ],
    mostSuccessfulSolutions: [
      {
        solutionTitle: 'Terminate idle-in-transaction sessions & enforce 30s timeout',
        category: 'Database',
        successCount: 6,
        failureCount: 0,
        avgRecoveryMinutes: 8,
      },
      {
        solutionTitle: 'Enable VPC CNI /28 prefix delegation on aws-node',
        category: 'Kubernetes',
        successCount: 4,
        failureCount: 0,
        avgRecoveryMinutes: 11,
      },
      {
        solutionTitle: 'Singleflight JWKS refresh with stale-while-revalidate',
        category: 'Auth & IAM',
        successCount: 3,
        failureCount: 0,
        avgRecoveryMinutes: 12,
      },
      {
        solutionTitle: 'Deploy fullchain PEM + LENIENT_STAPLING OCSP policy',
        category: 'Networking',
        successCount: 3,
        failureCount: 1,
        avgRecoveryMinutes: 16,
      },
    ],
    severityAnalytics,
  };
}
