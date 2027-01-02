// lib/ai-quote/run.ts
import type Anthropic from '@anthropic-ai/sdk';
import type { ConversationTurn, ProductType, QuoteSpec, ComputeResult } from './types';
import { COMPUTE_QUOTE_TOOL, SEND_PRICE_TABLE_TOOL, type ComputeQuoteInput, type ComputeQuoteOutcome } from './tools';
import { isPriceTableId, type PriceTableId } from './price-tables';

const MAX_TOOL_ROUNDS = 6;     // safety cap on the agentic loop
// Replies are short, but the Sonnet 5.x line runs adaptive thinking by default
// (thinking is unset below) and those thinking tokens count against max_tokens.
// 2048 risked truncating mid-thought → an empty text turn → the retry fallback.
// 4096 leaves room for thinking + a tool call + the reply; still well under the
// streaming threshold. (Haiku 4.5, which doesn't think by default, was fine at 2048.)
const MAX_TOKENS = 4096;
// Effort levels are recalibrated from one Sonnet to the next (same name ≠ same
// amount of thinking) and the API default moved from `high` (Sonnet 5.5) to
// `medium` (Sonnet 5.6), so the level is pinned rather than inherited.
// `medium` is the documented starting point for multistep tool use and the
// level the customer eval ran at; `low` is the next thing to try if latency
// bites. Thinking itself cannot be turned off on Sonnet 5.6 — `disabled` and
// `between_tools` are a 400 — so depth is set here and nowhere else.
const EFFORT = 'medium' as const;
// A safeguard decline comes back as a normal 200 with stop_reason 'refusal'
// and no text. Resending the same request cannot change the verdict, so
// instead of the generic "พิมพ์คำขออีกครั้ง" retry copy the turn hands off:
// the wording trips detectEscalation → lead flagged + staff LINE push.
// Exported so a test can pin that the customer router's detector (detectCustomerEscalation,
// a different regex) trips on it too.
export const REFUSAL_HANDOFF = 'ขออภัยค่ะ น้อง PP ตอบคำขอนี้เองไม่ได้ — ส่งต่อให้ทีมงานดูแลต่อนะคะ';

export interface RunQuoteTurnInput {
  history: ConversationTurn[]; // prior turns (user/assistant text)
  userMessage: string;
}
export interface RunQuoteTurnDeps {
  client: Anthropic;
  compute: (input: ComputeQuoteInput) => Promise<ComputeQuoteOutcome>;
  systemPrompt: string;
  model: string;
}
export interface ProducedQuote {
  productType: ProductType;
  spec: QuoteSpec;
  result: ComputeResult;
  unitPrice: number;
}
export interface RunQuoteTurnOutput {
  reply: string;
  quotes: ProducedQuote[];
  priceTables: PriceTableId[];     // price-table images to send this turn: deduped, in first-call order
  escalated: boolean;              // model handed off (no quote + handoff wording)
  newHistory: ConversationTurn[];  // history + this user turn + this assistant turn
}

/** No-auto-save rule: a turn is persisted ONLY when a session already exists
 *  (escalation/explicit save earlier) or the model escalated this turn (must
 *  not lose a hand-off). Plain quote chats stay unsaved until staff saves. */
export function shouldPersistTurn(hasSession: boolean, escalated: boolean): boolean {
  return hasSession || escalated;
}

/** Construct a turn stamped with creation time. Every persist path uses this
 *  so /quote-logs can show per-message times. NOT sent to the model —
 *  toMessages() maps role+text only. */
export function mkTurn(role: 'user' | 'assistant', text: string): ConversationTurn {
  return { role, text, ts: new Date().toISOString() };
}

/** Clamp a client-supplied conversation to safe bounds before replaying it to
 *  the model (the client owns history now — don't trust its size/shape). Keeps
 *  the last MAX turns, drops malformed entries, caps each text. */
export function sanitizeHistory(input: unknown, maxTurns = 40, maxLen = 4000): ConversationTurn[] {
  if (!Array.isArray(input)) return [];
  const turns: ConversationTurn[] = [];
  for (const t of input) {
    if (!t || typeof t !== 'object') continue;
    const { role, text, ts } = t as { role?: unknown; text?: unknown; ts?: unknown };
    if ((role !== 'user' && role !== 'assistant') || typeof text !== 'string' || !text.trim()) continue;
    const turn: ConversationTurn = { role, text: text.slice(0, maxLen) };
    if (typeof ts === 'string' && !Number.isNaN(Date.parse(ts))) turn.ts = ts;
    turns.push(turn);
  }
  return turns.slice(-maxTurns);
}

/** None of the chat surfaces render markdown (LINE / Messenger / the
 *  quote-assistant panel are all plain text) — the model still emits **bold**
 *  markers sometimes. Strip them at the single reply-construction point so
 *  sent text and persisted history stay identical. Single '*' (e.g. sizes
 *  like 10*15) is left alone. */
export function stripChatMarkdown(text: string): string {
  return text.replace(/\*\*/g, '');
}

/** Did this turn escalate to the sales team rather than quote? Heuristic:
 *  no compute_quote succeeded AND the reply uses handoff wording. Pure +
 *  exported so the route can wire the lead-status badge off one source of
 *  truth (audit M3) and tests can pin the trigger. */
export function detectEscalation(quoteCount: number, reply: string): boolean {
  return quoteCount === 0 && /ทีมงาน|ประเมินราคา/.test(reply);
}

/** Map our stored history to Anthropic message params (text-only turns). */
function toMessages(history: ConversationTurn[], userMessage: string): Anthropic.MessageParam[] {
  const msgs: Anthropic.MessageParam[] = history.map((t) => ({ role: t.role, content: t.text }));
  msgs.push({ role: 'user', content: userMessage });
  return msgs;
}

function textOf(content: Anthropic.ContentBlock[]): string {
  return content.filter((b): b is Anthropic.TextBlock => b.type === 'text').map((b) => b.text).join('\n').trim();
}

export async function runQuoteTurn(
  input: RunQuoteTurnInput,
  deps: RunQuoteTurnDeps,
): Promise<RunQuoteTurnOutput> {
  const { client, compute, systemPrompt, model } = deps;
  const messages = toMessages(input.history, input.userMessage);
  const quotes: ProducedQuote[] = [];
  const priceTables: PriceTableId[] = [];
  let replyText = '';

  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    const res = await client.messages.create({
      model,
      max_tokens: MAX_TOKENS,
      output_config: { effort: EFFORT },
      // Cache the big stable system block (verify cache_read_input_tokens > 0).
      system: [{ type: 'text', text: systemPrompt, cache_control: { type: 'ephemeral' } }],
      tools: [COMPUTE_QUOTE_TOOL as Anthropic.Tool, SEND_PRICE_TABLE_TOOL as Anthropic.Tool],
      messages,
    });

    if (res.stop_reason === 'refusal') {
      // Category + explanation go to the server log only — never to the
      // customer. (Sentry/console; see REFUSAL_HANDOFF above.)
      console.warn('[ai-quote] model refusal:', res.stop_details?.category ?? null, res.stop_details?.explanation ?? '');
      replyText = REFUSAL_HANDOFF;
      break;
    }

    // Capture any text the model produced this round.
    const roundText = textOf(res.content);
    if (roundText) replyText = roundText;

    if (res.stop_reason !== 'tool_use') break;

    // Execute each tool call, append assistant turn + tool_result user turn.
    // Every tool_use block of an offered tool MUST get a tool_result, else the
    // next round 400s.
    messages.push({ role: 'assistant', content: res.content });
    const toolResults: Anthropic.ToolResultBlockParam[] = [];
    for (const block of res.content) {
      if (block.type !== 'tool_use') continue;
      if (block.name === 'compute_quote') {
        const inp = block.input as ComputeQuoteInput;
        const outcome = await compute(inp);   // throws on 401/500 → caller maps to 502
        if (outcome.ok) {
          quotes.push({ productType: outcome.productType, spec: outcome.spec, result: outcome.result, unitPrice: outcome.result.unitPrice });
          toolResults.push({ type: 'tool_result', tool_use_id: block.id, content: JSON.stringify(outcome.result) });
        } else {
          toolResults.push({ type: 'tool_result', tool_use_id: block.id, is_error: true, content: outcome.message });
        }
      } else if (block.name === 'send_price_table') {
        // The image itself is sent by the channel layer from out.priceTables;
        // here we only record the id (once per turn) and acknowledge the call.
        const table = (block.input as { table?: unknown } | null)?.table;
        if (isPriceTableId(table)) {
          if (!priceTables.includes(table)) priceTables.push(table);
          toolResults.push({ type: 'tool_result', tool_use_id: block.id, content: JSON.stringify({ sent: true, table }) });
        } else {
          toolResults.push({ type: 'tool_result', tool_use_id: block.id, is_error: true, content: 'unknown table id' });
        }
      }
    }
    messages.push({ role: 'user', content: toolResults });
  }

  // Never persist an empty assistant turn: the Anthropic API rejects empty
  // text content blocks, so an empty turn in history would 400 every later
  // message and brick the whole session. Fall back to a retry prompt if the
  // loop ended without text (MAX_TOOL_ROUNDS hit while still tool_use, or a
  // tool-use-only / max_tokens stop with no text block).
  const reply = stripChatMarkdown(replyText).trim() || 'ขออภัยค่ะ ระบบยังประมวลผลคำขอไม่เสร็จ — รบกวนพิมพ์คำขออีกครั้งนะคะ';

  const newHistory: ConversationTurn[] = [
    ...input.history,
    mkTurn('user', input.userMessage),
    mkTurn('assistant', reply),
  ];
  return { reply, quotes, priceTables, escalated: detectEscalation(quotes.length, reply), newHistory };
}
