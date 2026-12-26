// app/api/ai-quote/route.ts
import { NextResponse, type NextRequest } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { requireSession } from '@/lib/route-helpers';
import { runQuoteTurn, sanitizeHistory, shouldPersistTurn } from '@/lib/ai-quote/run';
import { QUOTE_MODEL } from '@/lib/ai-quote/model';
import { runComputeQuote } from '@/lib/ai-quote/tools';
import { buildSystemPrompt } from '@/lib/ai-quote/prompt';
import { createSession, loadSession, saveConversation, saveQuote, markEscalated } from '@/lib/ai-quote/db';
import type { AiQuoteRequest, AiQuoteResponse } from '@/lib/ai-quote/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// The quote engine's model is named once, in lib/ai-quote/model.ts (shared with
// the customer chat; its history and the eval a change must pass are noted
// there). The Sonnet 5.x line runs adaptive thinking when `thinking` is unset
// — MAX_TOKENS and the pinned effort level live in run.ts.

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await requireSession(['admin', 'sales']);
  if (session instanceof NextResponse) return session;

  const apiKey = process.env.ANTHROPIC_API_KEY;
  const quoteUrl = process.env.QUOTE_API_URL;
  const quoteToken = process.env.QUOTE_API_TOKEN;
  if (!apiKey || !quoteUrl || !quoteToken) {
    return NextResponse.json({ error: 'AI quoting ยังไม่ได้ตั้งค่า env (ANTHROPIC_API_KEY / QUOTE_API_URL / QUOTE_API_TOKEN)' }, { status: 500 });
  }

  let body: AiQuoteRequest;
  try { body = (await req.json()) as AiQuoteRequest; } catch { return NextResponse.json({ error: 'invalid JSON' }, { status: 400 }); }
  if (typeof body.message !== 'string' || !body.message.trim()) {
    return NextResponse.json({ error: 'message ว่างหรือไม่ถูกต้อง' }, { status: 400 });
  }
  const userMessage = body.message.trim().slice(0, 4000);  // cap length (cost/timeout guard)

  // Stateless chat (no-auto-save): if a session already exists (escalation or
  // explicit save earlier) load its authoritative history; otherwise replay
  // the client-owned history. Nothing is created here for a plain chat.
  // Scope continuation to dashboard-channel sessions only (M5 IDOR boundary):
  // this is the staff chat route, so a staff-supplied sessionId can never
  // cross-load a Phase 1b LINE-channel session. The LINE route adds owner
  // (LINE userId) binding on top. See design-ai-quoting.md §7.
  let sess = body.sessionId ? await loadSession(body.sessionId, { channel: 'dashboard' }) : null;
  if (body.sessionId && !sess) return NextResponse.json({ error: 'ไม่พบ session' }, { status: 404 });
  const history = sess ? sess.conversation : sanitizeHistory(body.history);

  const client = new Anthropic({ apiKey });
  let out;
  try {
    out = await runQuoteTurn(
      { history, userMessage },
      { client, compute: (inp) => runComputeQuote(inp, { url: quoteUrl, token: quoteToken }), systemPrompt: buildSystemPrompt(), model: QUOTE_MODEL },
    );
  } catch (err) {
    // Log full detail server-side (Sentry/console); never echo backend error
    // bodies (e.g. calc response) to the staff client.
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[ai-quote] compute turn failed:', msg);
    return NextResponse.json({ error: 'คิดราคาไม่สำเร็จ (ระบบขัดข้อง) — รบกวนลองใหม่ หรือแจ้งแอดมิน' }, { status: 502 });
  }

  // Persist ONLY when a session already exists or the model escalated this
  // turn (no-auto-save — plain quote chats aren't saved until staff clicks
  // "save lead"). Escalations are auto-saved + flagged so the sales team never
  // misses a hand-off; markEscalated only promotes a still-'ใหม่' lead so it
  // never clobbers a status a human set.
  const savedQuoteIds: number[] = [];
  if (shouldPersistTurn(sess !== null, out.escalated)) {
    if (!sess) sess = await createSession();
    await saveConversation(sess.id, out.newHistory);
    for (const q of out.quotes) savedQuoteIds.push(await saveQuote(sess.id, q));
    if (out.escalated) await markEscalated(sess.id);
  }

  const sessionId = sess?.id ?? null;
  const resp: AiQuoteResponse = {
    sessionId,
    reply: out.reply,
    quotes: out.quotes.map((q, i) => ({
      // Real ai_quotes.id once persisted (escalation/existing session); for an
      // unsaved plain-chat quote there is no DB row yet, so fall back to a
      // transient within-turn index.
      id: savedQuoteIds[i] ?? i, sessionId: sessionId ?? 0, productType: q.productType, spec: q.spec, result: q.result, unitPrice: q.unitPrice, createdAt: new Date().toISOString(),
    })),
    escalated: out.escalated,
    priceTables: out.priceTables,
  };
  return NextResponse.json(resp);
}
