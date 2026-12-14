import { useState } from 'react';
import {
  Check,
  Copy,
  Play,
  Plug,
  RefreshCw,
  Terminal,
  X,
  Zap,
} from 'lucide-react';
import { api } from '../api';
import type { UserAccount } from '../types';

interface McpConnectModalProps {
  user: UserAccount;
  onClose: () => void;
  onTokenRotated: (newToken: string) => void;
  onProposalCreated: () => void;
}

export function McpConnectModal({
  user,
  onClose,
  onTokenRotated,
  onProposalCreated,
}: McpConnectModalProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [rotating, setRotating] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testOutput, setTestOutput] = useState<string | null>(null);

  const origin = window.location.origin;
  const mcpUrl = `${origin}/mcp?token=${user.mcpToken}`;
  const sseUrl = `${origin}/sse?token=${user.mcpToken}`;

  const desktopConfig = JSON.stringify(
    {
      mcpServers: {
        closedesk: {
          command: 'npx',
          args: ['-y', 'mcp-remote', mcpUrl],
        },
      },
    },
    null,
    2
  );

  const samplePrompt = `Create a proposal in CloseDesk for Arjun Mehta at Apex Robotics (arjun@apexrobotics.io) for a 3-week Mobile App Onboarding Redesign. Deliverables: Week 1 UX Audit ($1,800), Week 2 Interactive Prototype ($2,800), Week 3 Production React Native Handoff ($3,400). Add an optional $950 Analytics Setup item, 5% discount, USD currency.`;

  function copy(key: string, value: string) {
    navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  }

  async function handleRotate() {
    setRotating(true);
    try {
      const res = await api.rotateMcpToken();
      onTokenRotated(res.mcpToken);
    } finally {
      setRotating(false);
    }
  }

  async function runMcpPing() {
    setTesting(true);
    setTestOutput(null);
    try {
      const res = await fetch(mcpUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/list',
          params: {},
        }),
      });
      const text = await res.text();
      setTestOutput(text);
    } catch (err) {
      setTestOutput(`Error: ${(err as Error).message}`);
    } finally {
      setTesting(false);
    }
  }

  async function runSimulatedClaudeCall() {
    setTesting(true);
    setTestOutput(null);
    try {
      const res = await fetch(mcpUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 2,
          method: 'tools/call',
          params: {
            name: 'create_proposal',
            arguments: {
              title: 'Mobile Onboarding Redesign & Telemetry',
              summary:
                'End-to-end onboarding redesign tailored for Apex Robotics to lift day-7 activation by removing registration friction and adding deterministic step-funnel tracking.',
              clientName: 'Arjun Mehta',
              clientCompany: 'Apex Robotics',
              clientEmail: 'arjun@apexrobotics.io',
              currency: 'USD',
              discountPercent: 5,
              taxRate: 0,
              deliverables: [
                {
                  title: 'Onboarding Friction Audit',
                  description: 'Screen-by-screen teardown and drop-off instrumentation.',
                  timeline: 'Week 1',
                },
                {
                  title: 'Interactive Figma Prototype',
                  description: 'Clickable flows tested with 5 target customers.',
                  timeline: 'Week 2',
                },
                {
                  title: 'Production UI Handoff',
                  description: 'Component specs, tokens, and QA checklist.',
                  timeline: 'Week 3',
                },
              ],
              lineItems: [
                {
                  name: 'UX Audit & Funnel Spec',
                  description: 'Complete heuristic audit & event taxonomy.',
                  quantity: 1,
                  unitPrice: 1800,
                },
                {
                  name: 'Interactive Prototype Sprint',
                  description: 'High-fidelity Figma prototype & user testing.',
                  quantity: 1,
                  unitPrice: 2800,
                },
                {
                  name: 'Production Handoff Kit',
                  description: 'Design tokens and implementation review.',
                  quantity: 1,
                  unitPrice: 3400,
                },
                {
                  name: 'Analytics Dashboard Setup (Optional)',
                  description: 'Post-launch activation funnel setup.',
                  quantity: 1,
                  unitPrice: 950,
                  optional: true,
                },
              ],
              terms: '50% upfront, 50% on final handoff. Net 14 days.',
              notes: 'Sent via MCP protocol call.',
              publishImmediately: false,
            },
          },
        }),
      });
      const text = await res.text();
      setTestOutput(text);
      onProposalCreated();
    } catch (err) {
      setTestOutput(`Error: ${(err as Error).message}`);
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-slate-100 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center">
              <Plug className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Connect Claude via MCP</h2>
              <p className="text-xs text-slate-500">
                Claude does the thinking &amp; writing. CloseDesk hosts, edits, and closes the deal.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Live MCP URL */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Your Live MCP Endpoint (Streamable HTTP)
              </label>
              <button
                onClick={handleRotate}
                disabled={rotating}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-indigo-600"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${rotating ? 'animate-spin' : ''}`} />
                Rotate Token
              </button>
            </div>
            <div className="flex items-center gap-2">
              <code className="flex-1 bg-slate-950 text-emerald-300 text-xs px-3.5 py-2.5 rounded-xl font-mono overflow-x-auto whitespace-nowrap">
                {mcpUrl}
              </code>
              <button
                onClick={() => copy('mcpUrl', mcpUrl)}
                className="px-3.5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
              >
                {copiedKey === 'mcpUrl' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copiedKey === 'mcpUrl' ? 'Copied' : 'Copy URL'}
              </button>
            </div>
            <p className="text-[11px] text-slate-500 mt-1.5">
              Legacy SSE URL also active: <code className="text-slate-700">{sseUrl}</code>
            </p>
          </div>

          {/* Option A: Claude.ai */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
            <h3 className="text-sm font-semibold text-slate-900">
              Option 1: Claude.ai Web / Mobile (Custom Connector)
            </h3>
            <ol className="text-xs text-slate-600 space-y-1.5 list-decimal list-inside">
              <li>
                Open <strong>Claude.ai → Settings → Connectors → Add Custom Connector</strong>.
              </li>
              <li>
                Name it <code className="bg-white px-1.5 py-0.5 rounded border">CloseDesk</code> and
                paste the MCP URL above.
              </li>
              <li>
                Start a chat and paste any meeting notes, email thread, or RFP!
              </li>
            </ol>
          </div>

          {/* Option B: Claude Desktop */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Option 2: Claude Desktop (<code className="text-xs">claude_desktop_config.json</code>)
              </h3>
              <button
                onClick={() => copy('desktop', desktopConfig)}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
              >
                {copiedKey === 'desktop' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedKey === 'desktop' ? 'Copied JSON' : 'Copy JSON'}
              </button>
            </div>
            <pre className="bg-slate-950 text-slate-100 text-[11px] p-3 rounded-lg overflow-x-auto font-mono">
              {desktopConfig}
            </pre>
          </div>

          {/* Sample Prompt */}
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-indigo-950 flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-indigo-600" />
                Try This Prompt Inside Claude
              </h3>
              <button
                onClick={() => copy('prompt', samplePrompt)}
                className="text-xs font-medium text-indigo-700 hover:text-indigo-900 inline-flex items-center gap-1"
              >
                {copiedKey === 'prompt' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedKey === 'prompt' ? 'Copied' : 'Copy Prompt'}
              </button>
            </div>
            <p className="text-xs text-indigo-900 leading-relaxed bg-white/80 p-3 rounded-lg border border-indigo-100">
              “{samplePrompt}”
            </p>
          </div>

          {/* Built-in Protocol Verifier */}
          <div className="border-t border-slate-200 pt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-slate-600 flex items-center gap-1.5">
                <Terminal className="w-4 h-4 text-slate-500" />
                <span>Verify live MCP JSON-RPC endpoint directly:</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={runMcpPing}
                  disabled={testing}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
                >
                  Test tools/list
                </button>
                <button
                  onClick={runSimulatedClaudeCall}
                  disabled={testing}
                  className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5" />
                  Send Sample MCP Proposal
                </button>
              </div>
            </div>

            {testOutput && (
              <pre className="bg-slate-950 text-emerald-300 text-[11px] p-3 rounded-xl max-h-44 overflow-auto font-mono">
                {testOutput}
              </pre>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
