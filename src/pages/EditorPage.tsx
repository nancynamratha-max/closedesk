import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  Globe,
  MessageSquare,
  Plus,
  Save,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { api } from '../api';
import { SourceBadge, StatusBadge } from '../components/StatusBadge';
import {
  calculateTotals,
  formatMoney,
  formatRelativeDate,
  type DeliverableItem,
  type LineItem,
  type Proposal,
  type ProposalComment,
  type ProposalSignature,
} from '../types';

interface EditorPageProps {
  proposalId: string;
  navigate: (to: string) => void;
}

const ACCENT_COLORS = ['#4f46e5', '#0f766e', '#0284c7', '#7c3aed', '#be123c', '#1e293b'];
const CURRENCIES = ['USD', 'EUR', 'GBP', 'SGD', 'INR'];

export function EditorPage({ proposalId, navigate }: EditorPageProps) {
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [comments, setComments] = useState<ProposalComment[]>([]);
  const [signature, setSignature] = useState<ProposalSignature | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [copied, setCopied] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const loadProposal = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getProposal(proposalId);
      setProposal(data.proposal);
      setComments(data.comments);
      setSignature(data.signature);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [proposalId]);

  useEffect(() => {
    void loadProposal();
  }, [loadProposal]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
        Loading proposal editor...
      </div>
    );
  }

  if (!proposal) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-4 p-6">
        <p className="text-sm text-rose-600 font-medium">{error || 'Proposal not found'}</p>
        <button
          onClick={() => navigate('/dashboard')}
          className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  const liveTotals = calculateTotals(
    proposal.lineItems,
    proposal.discountPercent,
    proposal.taxRate
  );

  const isLocked = proposal.status === 'accepted';

  async function handleSave() {
    if (!proposal) return;
    setSaving(true);
    setError(null);
    try {
      const res = await api.updateProposal(proposal.id, {
        title: proposal.title,
        summary: proposal.summary,
        senderCompany: proposal.senderCompany,
        senderEmail: proposal.senderEmail,
        accentColor: proposal.accentColor,
        clientName: proposal.clientName,
        clientCompany: proposal.clientCompany,
        clientEmail: proposal.clientEmail,
        currency: proposal.currency,
        discountPercent: Number(proposal.discountPercent) || 0,
        taxRate: Number(proposal.taxRate) || 0,
        validUntil: proposal.validUntil,
        deliverables: proposal.deliverables,
        lineItems: proposal.lineItems,
        terms: proposal.terms,
        notes: proposal.notes,
      });
      setProposal(res.proposal);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function handlePublish() {
    if (!proposal) return;
    setPublishing(true);
    try {
      await handleSave();
      const res = await api.publishProposal(proposal.id);
      setProposal(res.proposal);
    } finally {
      setPublishing(false);
    }
  }

  async function handleReply(e: React.FormEvent) {
    e.preventDefault();
    if (!proposal || !replyText.trim()) return;
    const res = await api.replyToProposal(proposal.id, replyText);
    setComments((prev) => [...prev, res.comment]);
    setReplyText('');
  }

  function updateDeliverable(idx: number, patch: Partial<DeliverableItem>) {
    setProposal((prev) => {
      if (!prev) return prev;
      const next = [...prev.deliverables];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, deliverables: next };
    });
  }

  function addDeliverable() {
    setProposal((prev) =>
      prev
        ? {
            ...prev,
            deliverables: [
              ...prev.deliverables,
              {
                id: `del_${Date.now()}`,
                title: 'New Milestone',
                description: 'Describe what will be delivered.',
                timeline: 'Week 2',
              },
            ],
          }
        : prev
    );
  }

  function removeDeliverable(idx: number) {
    setProposal((prev) =>
      prev
        ? {
            ...prev,
            deliverables: prev.deliverables.filter((_, i) => i !== idx),
          }
        : prev
    );
  }

  function updateLineItem(idx: number, patch: Partial<LineItem>) {
    setProposal((prev) => {
      if (!prev) return prev;
      const next = [...prev.lineItems];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, lineItems: next };
    });
  }

  function addLineItem() {
    setProposal((prev) =>
      prev
        ? {
            ...prev,
            lineItems: [
              ...prev.lineItems,
              {
                id: `li_${Date.now()}`,
                name: 'Additional Service',
                description: 'Scope details',
                quantity: 1,
                unitPrice: 500,
                optional: false,
                selected: true,
              },
            ],
          }
        : prev
    );
  }

  function removeLineItem(idx: number) {
    setProposal((prev) =>
      prev
        ? {
            ...prev,
            lineItems: prev.lineItems.filter((_, i) => i !== idx),
          }
        : prev
    );
  }

  function copyLink() {
    if (!proposal) return;
    navigator.clipboard.writeText(`${window.location.origin}/p/${proposal.slug}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      {/* Top Sticky Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => navigate('/dashboard')}
              className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-bold text-slate-900 truncate text-sm sm:text-base">
                  {proposal.title}
                </h1>
                <StatusBadge status={proposal.status} />
                <SourceBadge createdVia={proposal.createdVia} />
              </div>
              <p className="text-[11px] text-slate-500 truncate">
                Client: {proposal.clientName}
                {proposal.clientCompany ? ` (${proposal.clientCompany})` : ''} · Total:{' '}
                <strong>{formatMoney(liveTotals.total, proposal.currency)}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {savedNotice && (
              <span className="hidden md:inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
                <Check className="w-3.5 h-3.5" />
                Saved
              </span>
            )}
            <a
              href={`/p/${proposal.slug}?preview=1`}
              target="_blank"
              rel="noreferrer"
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Preview</span>
            </a>
            {!isLocked && (
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            )}
            {proposal.status === 'draft' ? (
              <button
                onClick={handlePublish}
                disabled={publishing}
                className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Globe className="w-3.5 h-3.5" />
                {publishing ? 'Publishing...' : 'Publish Live'}
              </button>
            ) : (
              <button
                onClick={copyLink}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied Link' : 'Copy Live Link'}
              </button>
            )}
          </div>
        </div>
      </header>

      {error && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-4">
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
            {error}
          </div>
        </div>
      )}

      {isLocked && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-4">
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              This proposal was signed by <strong>{signature?.signerName}</strong> and is locked as a
              verified record.
            </span>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 grid lg:grid-cols-12 gap-6 items-start">
        {/* Main Editable Document */}
        <div className="lg:col-span-8 space-y-6">
          {/* Header & Client Info */}
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
            <h2 className="text-sm font-bold text-slate-900">Proposal &amp; Client Details</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Proposal Title
                </label>
                <input
                  disabled={isLocked}
                  value={proposal.title}
                  onChange={(e) => setProposal({ ...proposal, title: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Client Contact Name
                </label>
                <input
                  disabled={isLocked}
                  value={proposal.clientName}
                  onChange={(e) => setProposal({ ...proposal, clientName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm disabled:bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Client Company
                </label>
                <input
                  disabled={isLocked}
                  value={proposal.clientCompany}
                  onChange={(e) => setProposal({ ...proposal, clientCompany: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm disabled:bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Client Email
                </label>
                <input
                  disabled={isLocked}
                  type="email"
                  value={proposal.clientEmail}
                  onChange={(e) => setProposal({ ...proposal, clientEmail: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm disabled:bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Valid Until</label>
                <input
                  disabled={isLocked}
                  type="date"
                  value={proposal.validUntil}
                  onChange={(e) => setProposal({ ...proposal, validUntil: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm disabled:bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Sender Company Name
                </label>
                <input
                  disabled={isLocked}
                  value={proposal.senderCompany}
                  onChange={(e) => setProposal({ ...proposal, senderCompany: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm disabled:bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Brand Accent Color
                </label>
                <div className="flex items-center gap-2 pt-1">
                  {ACCENT_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      disabled={isLocked}
                      onClick={() => setProposal({ ...proposal, accentColor: color })}
                      className={`w-7 h-7 rounded-full border-2 transition ${
                        proposal.accentColor === color
                          ? 'border-slate-900 scale-110'
                          : 'border-transparent'
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Executive Summary
                </label>
                <textarea
                  disabled={isLocked}
                  rows={4}
                  value={proposal.summary}
                  onChange={(e) => setProposal({ ...proposal, summary: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm leading-relaxed disabled:bg-slate-50"
                />
              </div>
            </div>
          </section>

          {/* Deliverables */}
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Scope &amp; Deliverables</h2>
              {!isLocked && (
                <button
                  type="button"
                  onClick={addDeliverable}
                  className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Deliverable
                </button>
              )}
            </div>

            <div className="space-y-3">
              {proposal.deliverables.map((del, idx) => (
                <div
                  key={del.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5"
                >
                  <div className="flex items-center gap-2">
                    <input
                      disabled={isLocked}
                      value={del.title}
                      onChange={(e) => updateDeliverable(idx, { title: e.target.value })}
                      placeholder="Deliverable title"
                      className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-semibold disabled:bg-slate-100"
                    />
                    <input
                      disabled={isLocked}
                      value={del.timeline}
                      onChange={(e) => updateDeliverable(idx, { timeline: e.target.value })}
                      placeholder="Week 1"
                      className="w-28 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium disabled:bg-slate-100"
                    />
                    {!isLocked && (
                      <button
                        type="button"
                        onClick={() => removeDeliverable(idx)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <textarea
                    disabled={isLocked}
                    rows={2}
                    value={del.description}
                    onChange={(e) => updateDeliverable(idx, { description: e.target.value })}
                    placeholder="What is included?"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs disabled:bg-slate-100"
                  />
                </div>
              ))}
            </div>
          </section>

          {/* Pricing Line Items */}
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                Pricing Breakdown (Deterministic Calculator)
              </h2>
              <div className="flex items-center gap-2">
                <select
                  disabled={isLocked}
                  value={proposal.currency}
                  onChange={(e) => setProposal({ ...proposal, currency: e.target.value })}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                {!isLocked && (
                  <button
                    type="button"
                    onClick={addLineItem}
                    className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Item
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-3">
              {proposal.lineItems.map((item, idx) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 p-4 bg-slate-50/70 space-y-2.5"
                >
                  <div className="grid sm:grid-cols-12 gap-2.5 items-center">
                    <div className="sm:col-span-6">
                      <input
                        disabled={isLocked}
                        value={item.name}
                        onChange={(e) => updateLineItem(idx, { name: e.target.value })}
                        placeholder="Item name"
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-semibold"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] text-slate-500">Qty</label>
                      <input
                        disabled={isLocked}
                        type="number"
                        min={0}
                        step="any"
                        value={item.quantity}
                        onChange={(e) =>
                          updateLineItem(idx, { quantity: Number(e.target.value) })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[10px] text-slate-500">Unit Price</label>
                      <input
                        disabled={isLocked}
                        type="number"
                        min={0}
                        step="any"
                        value={item.unitPrice}
                        onChange={(e) =>
                          updateLineItem(idx, { unitPrice: Number(e.target.value) })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                      />
                    </div>
                    <div className="sm:col-span-1 flex justify-end">
                      {!isLocked && (
                        <button
                          type="button"
                          onClick={() => removeLineItem(idx)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <input
                      disabled={isLocked}
                      value={item.description}
                      onChange={(e) => updateLineItem(idx, { description: e.target.value })}
                      placeholder="Short description"
                      className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                    />
                    <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                      <input
                        type="checkbox"
                        disabled={isLocked}
                        checked={Boolean(item.optional)}
                        onChange={(e) =>
                          updateLineItem(idx, {
                            optional: e.target.checked,
                            selected: e.target.checked ? false : true,
                          })
                        }
                      />
                      Optional client add-on
                    </label>
                  </div>
                </div>
              ))}
            </div>

            {/* Discount, Tax & Totals */}
            <div className="border-t border-slate-200 pt-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="flex items-center gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Discount (%)
                  </label>
                  <input
                    disabled={isLocked}
                    type="number"
                    min={0}
                    max={100}
                    value={proposal.discountPercent}
                    onChange={(e) =>
                      setProposal({ ...proposal, discountPercent: Number(e.target.value) })
                    }
                    className="w-24 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Tax (%)</label>
                  <input
                    disabled={isLocked}
                    type="number"
                    min={0}
                    max={100}
                    value={proposal.taxRate}
                    onChange={(e) =>
                      setProposal({ ...proposal, taxRate: Number(e.target.value) })
                    }
                    className="w-24 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="space-y-1 text-right text-xs min-w-[220px]">
                <div className="flex justify-between text-slate-500">
                  <span>Subtotal:</span>
                  <span>{formatMoney(liveTotals.subtotal, proposal.currency)}</span>
                </div>
                {liveTotals.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-600">
                    <span>Discount ({proposal.discountPercent}%):</span>
                    <span>-{formatMoney(liveTotals.discountAmount, proposal.currency)}</span>
                  </div>
                )}
                {liveTotals.taxAmount > 0 && (
                  <div className="flex justify-between text-slate-500">
                    <span>Tax ({proposal.taxRate}%):</span>
                    <span>{formatMoney(liveTotals.taxAmount, proposal.currency)}</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-extrabold text-slate-900 pt-1 border-t border-slate-200">
                  <span>Total:</span>
                  <span>{formatMoney(liveTotals.total, proposal.currency)}</span>
                </div>
              </div>
            </div>
          </section>

          {/* Terms & Notes */}
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">Terms &amp; Notes</h2>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Payment &amp; Legal Terms (Visible to Client)
              </label>
              <textarea
                disabled={isLocked}
                rows={3}
                value={proposal.terms}
                onChange={(e) => setProposal({ ...proposal, terms: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Internal Notes
              </label>
              <textarea
                disabled={isLocked}
                rows={2}
                value={proposal.notes}
                onChange={(e) => setProposal({ ...proposal, notes: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
          </section>
        </div>

        {/* Right Sidebar: Tracking, Feedback & E-Sign */}
        <div className="lg:col-span-4 space-y-4">
          {/* Live Telemetry */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Eye className="w-4 h-4 text-indigo-600" />
              Live Client Tracking
            </h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-slate-50 rounded-xl p-3">
                <span className="text-slate-500 block">Views</span>
                <span className="text-lg font-bold text-slate-900">{proposal.viewCount}</span>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <span className="text-slate-500 block">Last Viewed</span>
                <span className="text-xs font-semibold text-slate-900">
                  {formatRelativeDate(proposal.lastViewedAt)}
                </span>
              </div>
            </div>
            <div className="text-[11px] text-slate-500">
              Live URL:{' '}
              <a
                href={`/p/${proposal.slug}`}
                target="_blank"
                rel="noreferrer"
                className="text-indigo-600 underline break-all"
              >
                {window.location.origin}/p/{proposal.slug}
              </a>
            </div>
          </div>

          {/* Signature Certificate */}
          {signature && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
                <CheckCircle2 className="w-4 h-4" />
                Signed &amp; Accepted
              </div>
              <div className="bg-white rounded-xl p-3 border border-emerald-100">
                {signature.signatureType === 'drawn' ? (
                  <img
                    src={signature.signatureValue}
                    alt="Client signature"
                    className="max-h-16 object-contain"
                  />
                ) : (
                  <p className="font-signature text-2xl text-slate-900">
                    {signature.signatureValue}
                  </p>
                )}
              </div>
              <div className="text-xs text-emerald-900 space-y-0.5">
                <div>
                  <strong>{signature.signerName}</strong> · {signature.signerTitle}
                </div>
                <div>
                  {signature.signerCompany} ({signature.signerEmail})
                </div>
                <div className="text-[11px] text-emerald-700">
                  Signed {new Date(signature.signedAt).toLocaleString()} · IP {signature.ipAddress}
                </div>
              </div>
            </div>
          )}

          {/* Client Feedback Thread */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-indigo-600" />
              Client Q&amp;A Thread ({comments.length})
            </h3>
            {comments.length === 0 ? (
              <p className="text-xs text-slate-400">
                No client comments yet. Feedback posted on the live portal appears here.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-64 overflow-y-auto">
                {comments.map((c) => (
                  <div
                    key={c.id}
                    className={`p-3 rounded-xl text-xs ${
                      c.authorRole === 'client'
                        ? 'bg-amber-50 border border-amber-200'
                        : 'bg-slate-100 border border-slate-200'
                    }`}
                  >
                    <div className="flex justify-between font-semibold text-slate-800 mb-1">
                      <span>
                        {c.authorName} ({c.authorRole === 'client' ? 'Client' : 'You'})
                      </span>
                      <span className="text-[10px] font-normal text-slate-500">
                        {formatRelativeDate(c.createdAt)}
                      </span>
                    </div>
                    <p className="text-slate-700">{c.message}</p>
                  </div>
                ))}
              </div>
            )}
            <form onSubmit={handleReply} className="flex gap-2 pt-1">
              <input
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Reply to client..."
                className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
