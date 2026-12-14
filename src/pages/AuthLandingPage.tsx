import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  FileSignature,
  Globe,
  Plug,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { api } from '../api';
import type { UserAccount } from '../types';

interface AuthLandingPageProps {
  onAuthenticated: (user: UserAccount) => void;
  navigate: (to: string) => void;
}

export function AuthLandingPage({ onAuthenticated, navigate }: AuthLandingPageProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('demo@closedesk.app');
  const [password, setPassword] = useState('VolopayDemo2026!');
  const [name, setName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res =
        mode === 'login'
          ? await api.login(email, password)
          : await api.register({ email, password, name, companyName });
      onAuthenticated(res.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function loginDemo() {
    setError(null);
    setLoading(true);
    try {
      const res = await api.login('demo@closedesk.app', 'VolopayDemo2026!');
      onAuthenticated(res.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/50">
      {/* Top Bar */}
      <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold shadow-sm">
              CD
            </div>
            <div>
              <span className="font-bold text-slate-900 tracking-tight text-lg">CloseDesk</span>
              <span className="ml-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <Cpu className="w-3 h-3" />
                Zero AI Inside
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <button
              onClick={() => navigate('/p/fintech-checkout-sprint-demo?preview=1')}
              className="text-slate-600 hover:text-indigo-600 font-medium"
            >
              Live Proposal Demo
            </button>
            <button
              onClick={() => navigate('/p/b2b-design-system-demo?preview=1')}
              className="text-slate-600 hover:text-indigo-600 font-medium hidden sm:inline"
            >
              Signed Proposal Example
            </button>
          </div>
        </div>
      </header>

      {/* Main Split */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-12 grid lg:grid-cols-12 gap-10 items-start">
        {/* Left Pitch */}
        <div className="lg:col-span-7 space-y-8">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-50 border border-violet-200 text-violet-700 text-xs font-semibold">
              <Plug className="w-3.5 h-3.5" />
              Native MCP Business · Powered by Your Customer’s Claude Plan
            </div>
            <h1 className="text-4xl sm:text-5xl font-extrabold text-slate-900 tracking-tight leading-[1.1]">
              Turn messy client notes in Claude into{' '}
              <span className="text-indigo-600">signed deals</span>.
            </h1>
            <p className="text-lg text-slate-600 leading-relaxed max-w-2xl">
              Claude writes the proposal from your call transcript or RFP and pushes it straight into
              CloseDesk via <strong>MCP</strong>. You tweak pricing in seconds, publish a live link,
              and collect real client feedback &amp; e-signatures—with <strong>\$0 AI cost</strong>{' '}
              inside our app.
            </p>
          </div>

          {/* 4-Step Loop */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
              <div className="w-8 h-8 rounded-lg bg-violet-100 text-violet-700 flex items-center justify-center mb-3">
                <Plug className="w-4 h-4" />
              </div>
              <h3 className="font-semibold text-slate-900 text-sm">1. Ask Claude via MCP</h3>
              <p className="text-xs text-slate-600 mt-1">
                Paste call notes or an RFP in Claude. Claude structures deliverables &amp; line items
                and calls <code className="text-violet-700">create_proposal</code>.
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
              <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center mb-3">
                <SlidersHorizontal className="w-4 h-4" />
              </div>
              <h3 className="font-semibold text-slate-900 text-sm">2. Edit &amp; Adjust Pricing</h3>
              <p className="text-xs text-slate-600 mt-1">
                Review what Claude drafted, fine-tune line items, discounts, taxes, and terms with
                instant deterministic totals.
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
              <div className="w-8 h-8 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center mb-3">
                <Globe className="w-4 h-4" />
              </div>
              <h3 className="font-semibold text-slate-900 text-sm">3. Publish Live Portal</h3>
              <p className="text-xs text-slate-600 mt-1">
                Share a clean client URL that stays live on the internet long after your Claude chat
                ends, tracking every client view.
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
              <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center mb-3">
                <FileSignature className="w-4 h-4" />
              </div>
              <h3 className="font-semibold text-slate-900 text-sm">4. Client Signs &amp; Closes</h3>
              <p className="text-xs text-slate-600 mt-1">
                Clients pick optional add-ons, ask questions, or draw/type a binding e-signature
                with timestamp &amp; IP audit log.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-2">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              No OpenAI / Anthropic keys anywhere
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-indigo-600" />
              Streamable HTTP + SSE MCP server
            </span>
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="lg:col-span-5">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl p-6 sm:p-7 space-y-5">
            <div className="flex rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`flex-1 py-2 text-xs font-semibold rounded-lg transition ${
                  mode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setEmail('');
                  setPassword('');
                  setError(null);
                }}
                className={`flex-1 py-2 text-xs font-semibold rounded-lg transition ${
                  mode === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Create Account
              </button>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Your Name
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Alex Rivera"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Company / Studio Name
                    </label>
                    <input
                      type="text"
                      required
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Northstar Studio"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Work Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition"
              >
                {loading
                  ? 'Please wait...'
                  : mode === 'login'
                  ? 'Sign In to Workspace'
                  : 'Create Free Workspace'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            {/* Evaluator / Demo Box */}
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Evaluator Test Account
                </span>
                <span className="text-[11px] text-emerald-700 font-semibold">Pre-seeded data</span>
              </div>
              <div className="text-xs text-slate-600 space-y-0.5 font-mono">
                <div>Email: demo@closedesk.app</div>
                <div>Pass: VolopayDemo2026!</div>
              </div>
              <button
                type="button"
                onClick={loginDemo}
                disabled={loading}
                className="w-full py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition"
              >
                1-Click Sign In as Demo Account
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
