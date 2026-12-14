import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Cpu,
  Download,
  FileSignature,
  MessageSquare,
  PenTool,
  RotateCcw,
  Send,
  ShieldCheck,
  Type,
} from 'lucide-react';
import { api } from '../api';
import {
  calculateTotals,
  formatMoney,
  formatRelativeDate,
  type Proposal,
  type ProposalComment,
  type ProposalSignature,
} from '../types';

interface PublicProposalPageProps {
  slug: string;
}

export function PublicProposalPage({ slug }: PublicProposalPageProps) {
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [comments, setComments] = useState<ProposalComment[]>([]);
  const [signature, setSignature] = useState<ProposalSignature | null>(null);
  const [selectedOptionalIds, setSelectedOptionalIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Comment state
  const [commentAuthor, setCommentAuthor] = useState('');
  const [commentMsg, setCommentMsg] = useState('');
  const [commentSending, setCommentSending] = useState(false);

  // Signature state
  const [showSignModal, setShowSignModal] = useState(false);
  const [signMode, setSignMode] = useState<'typed' | 'drawn'>('typed');
  const [signerName, setSignerName] = useState('');
  const [signerTitle, setSignerTitle] = useState('');
  const [signerEmail, setSignerEmail] = useState('');
  const [signerCompany, setSignerCompany] = useState('');
  const [typedSignature, setTypedSignature] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [signing, setSigning] = useState(false);
  const [signError, setSignError] = useState<string | null>(null);
  const [hasDrawn, setHasDrawn] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  const isPreview = new URLSearchParams(window.location.search).get('preview') === '1';

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getPublicProposal(slug, isPreview);
      setProposal(data.proposal);
      setComments(data.comments);
      setSignature(data.signature);
      setSelectedOptionalIds(
        data.proposal.lineItems
          .filter((li) => li.optional && li.selected)
          .map((li) => li.id)
      );
      setSignerName(data.proposal.clientName || '');
      setSignerEmail(data.proposal.clientEmail || '');
      setSignerCompany(data.proposal.clientCompany || '');
      setTypedSignature(data.proposal.clientName || '');
      setCommentAuthor(data.proposal.clientName || '');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [slug, isPreview]);

  useEffect(() => {
    void load();
  }, [load]);

  function toggleOptional(id: string) {
    if (proposal?.status === 'accepted') return;
    setSelectedOptionalIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  // Canvas drawing handlers
  function getCanvasCoords(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * canvas.width) / rect.width,
      y: ((e.clientY - rect.top) * canvas.height) / rect.height,
    };
  }

  function startDraw(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawingRef.current = true;
    const { x, y } = getCanvasCoords(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0f172a';
  }

  function moveDraw(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCanvasCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    setHasDrawn(true);
  }

  function endDraw() {
    drawingRef.current = false;
  }

  function clearCanvas() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
  }

  async function handleCommentSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!commentAuthor.trim() || !commentMsg.trim()) return;
    setCommentSending(true);
    try {
      const res = await api.postPublicComment(slug, commentAuthor, commentMsg);
      setComments((prev) => [...prev, res.comment]);
      setCommentMsg('');
      setProposal((prev) => (prev ? { ...prev, status: res.status as Proposal['status'] } : prev));
    } finally {
      setCommentSending(false);
    }
  }

  async function handleSignSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSignError(null);
    if (!agreed) {
      setSignError('Please confirm acceptance of the scope, pricing, and terms.');
      return;
    }

    let signatureValue = typedSignature.trim();
    if (signMode === 'drawn') {
      if (!hasDrawn || !canvasRef.current) {
        setSignError('Please draw your signature in the box or switch to Typed signature.');
        return;
      }
      signatureValue = canvasRef.current.toDataURL('image/png');
    } else if (!signatureValue) {
      setSignError('Please type your signature.');
      return;
    }

    setSigning(true);
    try {
      const res = await api.signPublicProposal(slug, {
        signerName,
        signerTitle,
        signerEmail,
        signerCompany,
        signatureType: signMode,
        signatureValue,
        selectedOptionalIds,
      });
      setSignature(res.signature);
      setProposal(res.proposal);
      setShowSignModal(false);
    } catch (err) {
      setSignError((err as Error).message);
    } finally {
      setSigning(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
        Loading proposal...
      </div>
    );
  }

  if (error || !proposal) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 max-w-md text-center space-y-3">
          <h1 className="text-lg font-bold text-slate-900">Proposal Unavailable</h1>
          <p className="text-sm text-slate-600">{error || 'This link may be invalid or unpublished.'}</p>
        </div>
      </div>
    );
  }

  const effectiveLineItems = proposal.lineItems.map((item) =>
    item.optional ? { ...item, selected: selectedOptionalIds.includes(item.id) } : item
  );
  const liveTotals = calculateTotals(
    effectiveLineItems,
    proposal.discountPercent,
    proposal.taxRate
  );

  const isAccepted = proposal.status === 'accepted' && Boolean(signature);

  return (
    <div className="min-h-screen bg-slate-100 py-8 px-4 sm:px-6">
      {/* Top Action Bar */}
      <div className="max-w-4xl mx-auto mb-4 flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-slate-200 font-medium text-slate-700">
            <Cpu className="w-3.5 h-3.5 text-emerald-600" />
            Hosted on CloseDesk
          </span>
          {isPreview && (
            <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-semibold">
              Owner Preview (views not counted)
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => window.print()}
            className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Print / Save PDF
          </button>
          {!isAccepted && (
            <button
              onClick={() => setShowSignModal(true)}
              className="px-4 py-2 rounded-xl text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
              style={{ backgroundColor: proposal.accentColor }}
            >
              <FileSignature className="w-4 h-4" />
              Accept &amp; Sign Proposal
            </button>
          )}
        </div>
      </div>

      {/* Main Proposal Document */}
      <article className="max-w-4xl mx-auto bg-white rounded-3xl border border-slate-200 shadow-lg overflow-hidden print-flat">
        {/* Accent Hero */}
        <div
          className="px-8 py-10 text-white"
          style={{
            background: `linear-gradient(135deg, ${proposal.accentColor}, #0f172a)`,
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="text-xs font-bold uppercase tracking-widest text-white/80">
              {proposal.senderCompany} · Client Proposal
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-medium">
              <Calendar className="w-3.5 h-3.5" />
              Valid until {proposal.validUntil}
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight mt-4">
            {proposal.title}
          </h1>
          <div className="mt-5 flex flex-wrap gap-6 text-sm text-white/85">
            <div>
              <span className="block text-[11px] uppercase tracking-wider text-white/60">
                Prepared For
              </span>
              <strong>{proposal.clientName}</strong>
              {proposal.clientCompany ? ` · ${proposal.clientCompany}` : ''}
            </div>
            <div>
              <span className="block text-[11px] uppercase tracking-wider text-white/60">
                Prepared By
              </span>
              <strong>{proposal.senderCompany}</strong> ({proposal.senderEmail})
            </div>
            <div>
              <span className="block text-[11px] uppercase tracking-wider text-white/60">
                Total Investment
              </span>
              <strong className="text-lg">{formatMoney(liveTotals.total, proposal.currency)}</strong>
            </div>
          </div>
        </div>

        {/* Accepted Certificate Banner */}
        {isAccepted && signature && (
          <div className="bg-emerald-50 border-b border-emerald-200 px-8 py-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-bold text-emerald-950">
                  Proposal Accepted &amp; Electronically Signed
                </h2>
                <p className="text-xs text-emerald-800 mt-0.5">
                  Signed by <strong>{signature.signerName}</strong> ({signature.signerTitle},{' '}
                  {signature.signerCompany || proposal.clientCompany}) on{' '}
                  {new Date(signature.signedAt).toLocaleString()}.
                </p>
              </div>
            </div>
            <div className="bg-white rounded-xl px-4 py-2 border border-emerald-200">
              {signature.signatureType === 'drawn' ? (
                <img
                  src={signature.signatureValue}
                  alt="Signature"
                  className="max-h-12 object-contain"
                />
              ) : (
                <span className="font-signature text-2xl text-slate-900">
                  {signature.signatureValue}
                </span>
              )}
            </div>
          </div>
        )}

        <div className="p-8 space-y-10">
          {/* Executive Summary */}
          <section className="space-y-2.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Executive Summary
            </h2>
            <p className="text-slate-700 leading-relaxed whitespace-pre-line text-sm sm:text-base">
              {proposal.summary}
            </p>
          </section>

          {/* Deliverables */}
          {proposal.deliverables.length > 0 && (
            <section className="space-y-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Scope &amp; Deliverables
              </h2>
              <div className="grid gap-3">
                {proposal.deliverables.map((d, idx) => (
                  <div
                    key={d.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-6 h-6 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0"
                          style={{ backgroundColor: proposal.accentColor }}
                        >
                          {idx + 1}
                        </span>
                        <h3 className="font-bold text-slate-900 text-sm">{d.title}</h3>
                      </div>
                      <p className="text-xs text-slate-600 pl-8 leading-relaxed">{d.description}</p>
                    </div>
                    <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 shrink-0 self-start">
                      {d.timeline}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Pricing Breakdown */}
          <section className="space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Investment &amp; Pricing
            </h2>
            <div className="overflow-hidden rounded-2xl border border-slate-200">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Item</th>
                    <th className="py-3 px-4 text-right">Qty</th>
                    <th className="py-3 px-4 text-right">Unit Price</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {effectiveLineItems.map((item) => {
                    const isSkippedOptional = item.optional && !item.selected;
                    const amount = item.quantity * item.unitPrice;
                    return (
                      <tr
                        key={item.id}
                        className={isSkippedOptional ? 'bg-slate-50/60 opacity-60' : 'bg-white'}
                      >
                        <td className="py-3.5 px-4">
                          <div className="flex items-start gap-2.5">
                            {item.optional && (
                              <input
                                type="checkbox"
                                disabled={isAccepted}
                                checked={Boolean(item.selected)}
                                onChange={() => toggleOptional(item.id)}
                                className="mt-1 rounded border-slate-300"
                              />
                            )}
                            <div>
                              <div className="font-semibold text-slate-900">
                                {item.name}
                                {item.optional && (
                                  <span className="ml-2 text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700">
                                    Optional
                                  </span>
                                )}
                              </div>
                              {item.description && (
                                <div className="text-xs text-slate-500 mt-0.5">
                                  {item.description}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right text-slate-600">{item.quantity}</td>
                        <td className="py-3.5 px-4 text-right text-slate-600">
                          {formatMoney(item.unitPrice, proposal.currency)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-semibold text-slate-900">
                          {isSkippedOptional
                            ? '—'
                            : formatMoney(amount, proposal.currency)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <div className="bg-slate-50 border-t border-slate-200 px-6 py-4 flex justify-end">
                <div className="w-full sm:w-72 space-y-1.5 text-sm">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span>{formatMoney(liveTotals.subtotal, proposal.currency)}</span>
                  </div>
                  {liveTotals.discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-600">
                      <span>Discount ({proposal.discountPercent}%)</span>
                      <span>-{formatMoney(liveTotals.discountAmount, proposal.currency)}</span>
                    </div>
                  )}
                  {liveTotals.taxAmount > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>Tax ({proposal.taxRate}%)</span>
                      <span>{formatMoney(liveTotals.taxAmount, proposal.currency)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-lg font-extrabold text-slate-900 pt-2 border-t border-slate-200">
                    <span>Total</span>
                    <span>{formatMoney(liveTotals.total, proposal.currency)}</span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Terms */}
          {proposal.terms && (
            <section className="space-y-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Terms &amp; Conditions
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line bg-slate-50 rounded-2xl p-4 border border-slate-200">
                {proposal.terms}
              </p>
            </section>
          )}

          {/* Bottom Accept CTA */}
          {!isAccepted && (
            <section className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-6 flex flex-wrap items-center justify-between gap-4 no-print">
              <div>
                <h3 className="font-bold text-slate-900 text-base">Ready to get started?</h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Review optional add-ons above, then sign electronically to kick off work.
                </p>
              </div>
              <button
                onClick={() => setShowSignModal(true)}
                className="px-5 py-3 rounded-xl text-white text-sm font-bold inline-flex items-center gap-2 shadow-sm"
                style={{ backgroundColor: proposal.accentColor }}
              >
                <FileSignature className="w-4 h-4" />
                Accept &amp; Sign ({formatMoney(liveTotals.total, proposal.currency)})
              </button>
            </section>
          )}

          {/* Client Questions & Change Requests */}
          <section className="border-t border-slate-200 pt-8 space-y-4 no-print">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-indigo-600" />
              Questions or Requested Changes ({comments.length})
            </h2>

            {comments.length > 0 && (
              <div className="space-y-2.5">
                {comments.map((c) => (
                  <div
                    key={c.id}
                    className={`p-3.5 rounded-2xl text-xs ${
                      c.authorRole === 'client'
                        ? 'bg-amber-50 border border-amber-200'
                        : 'bg-slate-100 border border-slate-200'
                    }`}
                  >
                    <div className="flex justify-between font-semibold text-slate-800 mb-1">
                      <span>
                        {c.authorName}{' '}
                        <span className="text-slate-500 font-normal">
                          ({c.authorRole === 'client' ? 'Client' : proposal.senderCompany})
                        </span>
                      </span>
                      <span className="text-[11px] font-normal text-slate-500">
                        {formatRelativeDate(c.createdAt)}
                      </span>
                    </div>
                    <p className="text-slate-700">{c.message}</p>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleCommentSubmit} className="grid sm:grid-cols-12 gap-2.5">
              <input
                required
                value={commentAuthor}
                onChange={(e) => setCommentAuthor(e.target.value)}
                placeholder="Your name"
                className="sm:col-span-3 px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs"
              />
              <input
                required
                value={commentMsg}
                onChange={(e) => setCommentMsg(e.target.value)}
                placeholder="Ask a question or request a scope/pricing adjustment..."
                className="sm:col-span-7 px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs"
              />
              <button
                type="submit"
                disabled={commentSending}
                className="sm:col-span-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                Send
              </button>
            </form>
          </section>
        </div>
      </article>

      {/* Sign Modal */}
      {showSignModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                <h2 className="text-lg font-bold text-slate-900">Accept &amp; Sign Proposal</h2>
              </div>
              <button
                onClick={() => setShowSignModal(false)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                Cancel
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex items-center justify-between text-xs">
              <span className="text-slate-600">{proposal.title}</span>
              <strong className="text-slate-900 text-sm">
                {formatMoney(liveTotals.total, proposal.currency)}
              </strong>
            </div>

            {signError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                {signError}
              </div>
            )}

            <form onSubmit={handleSignSubmit} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Full Name
                  </label>
                  <input
                    required
                    value={signerName}
                    onChange={(e) => setSignerName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Job Title
                  </label>
                  <input
                    required
                    value={signerTitle}
                    onChange={(e) => setSignerTitle(e.target.value)}
                    placeholder="Head of Product"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Work Email
                  </label>
                  <input
                    required
                    type="email"
                    value={signerEmail}
                    onChange={(e) => setSignerEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Company
                  </label>
                  <input
                    value={signerCompany}
                    onChange={(e) => setSignerCompany(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-700">Signature</span>
                  <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setSignMode('typed')}
                      className={`px-2.5 py-1 rounded-md inline-flex items-center gap-1 font-medium ${
                        signMode === 'typed' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-600'
                      }`}
                    >
                      <Type className="w-3.5 h-3.5" />
                      Type
                    </button>
                    <button
                      type="button"
                      onClick={() => setSignMode('drawn')}
                      className={`px-2.5 py-1 rounded-md inline-flex items-center gap-1 font-medium ${
                        signMode === 'drawn' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-600'
                      }`}
                    >
                      <PenTool className="w-3.5 h-3.5" />
                      Draw
                    </button>
                  </div>
                </div>

                {signMode === 'typed' ? (
                  <div className="space-y-2">
                    <input
                      value={typedSignature}
                      onChange={(e) => setTypedSignature(e.target.value)}
                      placeholder="Type your full name"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                    <div className="h-20 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center px-4">
                      <span className="font-signature text-3xl text-slate-900">
                        {typedSignature || 'Your signature'}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <canvas
                      ref={canvasRef}
                      width={440}
                      height={120}
                      onPointerDown={startDraw}
                      onPointerMove={moveDraw}
                      onPointerUp={endDraw}
                      onPointerLeave={endDraw}
                      className="w-full h-28 rounded-xl border border-slate-300 bg-slate-50 touch-none cursor-crosshair"
                    />
                    <button
                      type="button"
                      onClick={clearCanvas}
                      className="text-[11px] text-slate-500 hover:text-slate-800 inline-flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Clear drawing
                    </button>
                  </div>
                )}
              </div>

              <label className="flex items-start gap-2 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  I accept the deliverables, pricing ({formatMoney(liveTotals.total, proposal.currency)}),
                  and payment terms above as an authorized representative.
                </span>
              </label>

              <button
                type="submit"
                disabled={signing}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-bold transition"
              >
                {signing ? 'Recording E-Signature...' : 'Confirm & Sign Proposal'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
