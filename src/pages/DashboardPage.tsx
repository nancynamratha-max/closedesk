import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  ExternalLink,
  Eye,
  FilePlus2,
  Globe,
  LogOut,
  Pencil,
  Plug,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { api } from '../api';
import { McpConnectModal } from '../components/McpConnectModal';
import { SourceBadge, StatusBadge } from '../components/StatusBadge';
import {
  formatMoney,
  formatRelativeDate,
  type ActivityEvent,
  type Proposal,
  type ProposalStatus,
  type UserAccount,
} from '../types';

interface DashboardPageProps {
  user: UserAccount;
  onUserUpdated: (user: UserAccount) => void;
  onLogout: () => void;
  navigate: (to: string) => void;
}

export function DashboardPage({
  user,
  onUserUpdated,
  onLogout,
  navigate,
}: DashboardPageProps) {
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [activity, setActivity] = useState<ActivityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | ProposalStatus>('all');
  const [showMcpModal, setShowMcpModal] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await api.listProposals();
      setProposals(data.proposals);
      setActivity(data.activity);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData(false);
    const interval = setInterval(() => {
      void loadData(true);
    }, 5000);
    return () => clearInterval(interval);
  }, [loadData]);

  async function handleCreateBlank() {
    setCreating(true);
    try {
      const res = await api.createProposal({
        title: 'Untitled Client Proposal',
        summary:
          'Outline the client goals, project approach, and why your team is the right partner.',
        clientName: 'New Client',
        clientCompany: 'Client Company',
        clientEmail: '',
        currency: 'USD',
        deliverables: [
          {
            id: 'd1',
            title: 'Phase 1: Discovery & Strategy',
            description: 'Kickoff workshop, requirements sign-off, and architecture plan.',
            timeline: 'Week 1',
          },
        ],
        lineItems: [
          {
            id: 'l1',
            name: 'Core Engagement Package',
            description: 'End-to-end delivery per agreed milestones.',
            quantity: 1,
            unitPrice: 2500,
          },
        ],
      });
      navigate(`/proposals/${res.proposal.id}/edit`);
    } finally {
      setCreating(false);
    }
  }

  async function handlePublish(id: string) {
    await api.publishProposal(id);
    await loadData(true);
  }

  async function handleDelete(id: string, title: string) {
    if (!window.confirm(`Delete proposal "${title}"?`)) return;
    await api.deleteProposal(id);
    await loadData(true);
  }

  function copyPublicUrl(proposal: Proposal) {
    const url = `${window.location.origin}/p/${proposal.slug}`;
    navigator.clipboard.writeText(url);
    setCopiedId(proposal.id);
    setTimeout(() => setCopiedId(null), 1800);
  }

  const filtered =
    filter === 'all' ? proposals : proposals.filter((p) => p.status === filter);

  const totalPipeline = proposals.reduce((sum, p) => sum + p.totals.total, 0);
  const acceptedRevenue = proposals
    .filter((p) => p.status === 'accepted')
    .reduce((sum, p) => sum + p.totals.total, 0);
  const totalViews = proposals.reduce((sum, p) => sum + p.viewCount, 0);
  const mcpCount = proposals.filter((p) => p.createdVia === 'mcp').length;

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold">
              CD
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-900">CloseDesk</span>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <Cpu className="w-3 h-3" />
                  Zero AI Inside
                </span>
              </div>
              <p className="text-xs text-slate-500">{user.companyName}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setShowMcpModal(true)}
              className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition"
            >
              <Plug className="w-4 h-4" />
              Connect Claude (MCP)
            </button>
            <button
              onClick={handleCreateBlank}
              disabled={creating}
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition"
            >
              <FilePlus2 className="w-4 h-4" />
              <span className="hidden sm:inline">New Proposal</span>
            </button>
            <button
              onClick={onLogout}
              title="Sign Out"
              className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-100"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs font-medium text-slate-500">Active Pipeline</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">
              {formatMoney(totalPipeline)}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">{proposals.length} total proposals</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs font-medium text-slate-500">Closed / Signed</p>
            <p className="text-2xl font-bold text-emerald-600 mt-1">
              {formatMoney(acceptedRevenue)}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              {proposals.filter((p) => p.status === 'accepted').length} accepted online
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs font-medium text-slate-500">Live Client Views</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{totalViews}</p>
            <p className="text-[11px] text-slate-400 mt-1">Tracked after Claude chat ends</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs font-medium text-slate-500">Drafted via Claude MCP</p>
            <p className="text-2xl font-bold text-violet-700 mt-1">{mcpCount}</p>
            <p className="text-[11px] text-slate-400 mt-1">\$0 AI cost to CloseDesk</p>
          </div>
        </div>

        {/* Main Grid */}
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Proposals List */}
          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5 bg-white p-1 rounded-xl border border-slate-200">
                {(
                  [
                    ['all', 'All'],
                    ['draft', 'Drafts'],
                    ['published', 'Live'],
                    ['viewed', 'Viewed'],
                    ['changes_requested', 'Feedback'],
                    ['accepted', 'Signed'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => setFilter(key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                      filter === key
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <button
                onClick={() => loadData(false)}
                className="text-xs text-slate-500 hover:text-slate-800 inline-flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Auto-syncing
              </button>
            </div>

            {filtered.length === 0 ? (
              <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-3">
                <Plug className="w-8 h-8 text-violet-500 mx-auto" />
                <h3 className="font-semibold text-slate-900">No proposals in this view yet</h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Connect Claude using your MCP link and ask Claude to draft a client proposal—it
                  will land right here automatically.
                </p>
                <button
                  onClick={() => setShowMcpModal(true)}
                  className="px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-semibold"
                >
                  Open MCP Setup
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {filtered.map((p) => (
                  <div
                    key={p.id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-indigo-300 transition shadow-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge status={p.status} />
                          <SourceBadge createdVia={p.createdVia} />
                          <span className="text-[11px] text-slate-400">
                            Updated {formatRelativeDate(p.updatedAt)}
                          </span>
                        </div>
                        <h3
                          onClick={() => navigate(`/proposals/${p.id}/edit`)}
                          className="text-base font-bold text-slate-900 hover:text-indigo-600 cursor-pointer"
                        >
                          {p.title}
                        </h3>
                        <p className="text-xs text-slate-600">
                          For <strong>{p.clientName}</strong>
                          {p.clientCompany ? ` · ${p.clientCompany}` : ''} ·{' '}
                          <span className="inline-flex items-center gap-1">
                            <Eye className="w-3.5 h-3.5 text-slate-400" />
                            {p.viewCount} views
                          </span>
                        </p>
                      </div>

                      <div className="text-right">
                        <div className="text-lg font-extrabold text-slate-900">
                          {formatMoney(p.totals.total, p.currency)}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {p.lineItems.length} line items · {p.deliverables.length} deliverables
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          onClick={() => navigate(`/proposals/${p.id}/edit`)}
                          className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Review &amp; Edit
                        </button>

                        {p.status === 'draft' ? (
                          <button
                            onClick={() => handlePublish(p.id)}
                            className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <Globe className="w-3.5 h-3.5" />
                            Publish Live
                          </button>
                        ) : (
                          <>
                            <button
                              onClick={() => copyPublicUrl(p)}
                              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
                            >
                              {copiedId === p.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                              {copiedId === p.id ? 'Link Copied' : 'Copy Client Link'}
                            </button>
                            <a
                              href={`/p/${p.slug}`}
                              target="_blank"
                              rel="noreferrer"
                              className="px-3 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold inline-flex items-center gap-1.5"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              Open Live Portal
                            </a>
                          </>
                        )}
                      </div>

                      <button
                        onClick={() => handleDelete(p.id, p.title)}
                        title="Delete proposal"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right Sidebar: MCP Quick Card + Activity */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-gradient-to-br from-violet-700 to-indigo-700 rounded-2xl p-5 text-white shadow-md space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-violet-200">
                <Plug className="w-4 h-4" />
                Live MCP Endpoint
              </div>
              <p className="text-xs text-violet-100 leading-relaxed">
                Paste your personal MCP link into Claude once. Every proposal Claude writes appears
                here instantly—ready to edit and publish.
              </p>
              <button
                onClick={() => setShowMcpModal(true)}
                className="w-full py-2 rounded-xl bg-white text-indigo-900 text-xs font-bold hover:bg-violet-50 transition"
              >
                View MCP Link &amp; Test Call
              </button>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-indigo-600" />
                  Live Workspace Activity
                </h3>
                <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-medium">
                  <CheckCircle2 className="w-3 h-3" />
                  Live
                </span>
              </div>

              {activity.length === 0 ? (
                <p className="text-xs text-slate-400">No events yet.</p>
              ) : (
                <ul className="space-y-3">
                  {activity.map((ev) => (
                    <li key={ev.id} className="flex items-start gap-2.5 text-xs">
                      <span
                        className={`mt-1 w-2 h-2 rounded-full shrink-0 ${
                          ev.source === 'mcp'
                            ? 'bg-violet-500'
                            : ev.source === 'client'
                            ? 'bg-emerald-500'
                            : 'bg-slate-400'
                        }`}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-slate-700 leading-snug">{ev.details}</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {ev.source.toUpperCase()} · {formatRelativeDate(ev.createdAt)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </main>

      {showMcpModal && (
        <McpConnectModal
          user={user}
          onClose={() => setShowMcpModal(false)}
          onTokenRotated={(newToken) => onUserUpdated({ ...user, mcpToken: newToken })}
          onProposalCreated={() => void loadData(true)}
        />
      )}
    </div>
  );
}
