// lib/ai-quote/customer-triggers.ts
// Escalation trigger detection + canned customer-facing copy for the LINE
// customer AI-quote flow (Phase 1b-B, spec §4). Pure module — no I/O — the
// webhook router imports it directly (no injection needed for pure fns).

import type { QuickReply } from './channels/types';

export type TriggerType = 'human' | 'out_of_scope' | 'rounds' | 'order_intent';

/** ① Customer asks for a human. Checked BEFORE the engine call. */
export function detectHumanRequest(text: string): boolean {
  return /คุยกับ\s*(คน|พนักงาน|ทีมงาน|แอดมิน)|ขอสาย|ติดต่อ\s*(พนักงาน|ทีมงาน|แอดมิน)|โทรกลับ/i.test(text);
}

/** ④ Customer confirms the order (Type B — qualified lead). Only meaningful
 *  when the session already has ≥1 quote (caller checks countQuotes).
 *  Deliberately narrow — confirmation phrasings only. Broad words like
 *  "สั่งพิมพ์/จะสั่ง" appear in ordinary spec sentences ("อยากสั่งพิมพ์โบรชัวร์…")
 *  and a false positive here kicks the customer out of the mode. */
export function detectOrderIntent(text: string): boolean {
  return /สั่งเลย|สั่งตามนี้|ยืนยันสั่ง|ตกลงสั่ง|เอาตามนี้|ตามนี้เลย|ตกลงทำ/i.test(text);
}

/** ② Model handed off (out-of-scope / special paper / discount ask). The
 *  customer prompt pins the exact phrase "ส่งต่อทีมงาน" for hand-offs, so this
 *  stays narrow — the per-quote disclaimer ("ทีมงานยืนยันราคา") never matches
 *  because quoteCount > 0 on those turns. Keep prompt + detector in sync.
 *  "ส่งต่อให้ทีมงาน" is the refusal hand-off the engine writes itself (run.ts
 *  REFUSAL_HANDOFF) — until 2027-01-02 it slipped past this detector, so a customer
 *  told "handed to the team" was neither pushed to staff nor taken out of the mode. */
export function detectCustomerEscalation(quoteCount: number, reply: string): boolean {
  return quoteCount === 0 && /ส่งต่อ(ให้)?ทีมงาน|ให้ทีมงานประเมิน/.test(reply);
}

/** ⑤ The model told the customer the sales team has their order. Two signals:
 *
 *  1. The order-received reply (`CUSTOMER_REPLY.order_intent`). The customer prompt tells
 *     the model to send it word for word when the customer says they will order a job that
 *     already has a price, in wording ④ does not catch ("วันนี้สั่งได้เลยมั้ยคะ", "สั่งงานค่ะ
 *     ตามนี้ 1 เล่ม"). Keyed on its opening words, so a dropped emoji does not unhook it;
 *     "ค่ะ" is part of the marker because a bare "รับเรื่องแล้ว…" also reads "take it, then…".
 *  2. Safety net — an outright "the team will get back to you" in the model's own words.
 *     The prompt bans it outside the two replies that notify someone, but a paraphrase
 *     that slips through is the original bug (9 such turns in production, Jul–Dec 2026;
 *     nobody was notified on any of them, and six of those chats never were), so the
 *     router treats it the same way.
 *
 *  Either way the customer has been promised a call, so the router notifies the sales team
 *  on that turn. Keep prompt + detector + reply in sync (tests pin all three). */
export const ORDER_RECEIVED_MARKER = 'รับเรื่องแล้วค่ะ';

// Subject = the shop's people; verb = contact aimed at the customer (…กลับ, ติดต่อยืนยัน,
// ติดต่อไป). Between them only letters and spaces, so 'พิมพ์ "คุยกับทีมงาน" เพื่อติดต่อ…' — the
// customer doing the contacting — does not match, nor does "ทีมงานพร้อมให้ติดต่อสอบถาม".
const CALLBACK_RE = /(ทีมขาย|ทีมงาน|ฝ่ายขาย|แอดมิน|เจ้าหน้าที่|พนักงาน|ทางร้าน)[ก-๙A-Za-z ]{0,24}?((ติดต่อ|โทร|แจ้ง|ตอบ)กลับ|ติดต่อ(ยืนยัน|ไป|หา|เพื่อ|ลูกค้า|คุณลูกค้า))/;
// "ถ้าพร้อมสั่ง แจ้งได้เลยค่ะ ทีมขายจะติดต่อ…" only says what happens IF the customer orders.
const CONDITIONAL_RE = /ถ้า|หาก|เมื่อ/;

/** An unconditional call-back promise: a line that says the team will get back to the
 *  customer, with no ถ้า / หาก / เมื่อ before it on that line. */
export function detectCallbackPromise(reply: string): boolean {
  return reply.split('\n').some((line) => {
    const m = CALLBACK_RE.exec(line);
    return m !== null && !CONDITIONAL_RE.test(line.slice(0, m.index));
  });
}

export function detectModelOrderIntent(reply: string): boolean {
  return reply.includes(ORDER_RECEIVED_MARKER) || detectCallbackPromise(reply);
}

/** ③ N consecutive turns that gave the customer no price → hand off. A price is a
 *  quote or a price-table image (the counter resets on either — webhook-router). */
export const ROUNDS_NO_QUOTE_LIMIT = 4;

/** Fixed replies for the detector-driven triggers (②'s reply is the model's
 *  own hand-off text, so it has no entry here). */
export const CUSTOMER_REPLY: Record<'human' | 'rounds' | 'order_intent', string> = {
  human: 'รับทราบค่ะ ส่งต่อทีมงานแล้วนะคะ เดี๋ยวทีมงานติดต่อกลับโดยเร็วค่ะ 🙏',
  rounds: 'เดี๋ยวให้ทีมงานช่วยดูรายละเอียดให้นะคะ ส่งต่อทีมงานแล้วค่ะ เดี๋ยวติดต่อกลับค่ะ 🙏',
  order_intent: 'รับเรื่องแล้วค่ะ 🛒 ทีมขายจะติดต่อยืนยันราคาและรายละเอียดกับคุณลูกค้าอีกครั้งนะคะ ขอบคุณค่ะ 🙏',
};

/** Staff-facing trigger label (escalation Flex + /quote-leads context). */
export const TRIGGER_LABEL: Record<TriggerType, string> = {
  human: 'ลูกค้าขอคุยกับพนักงาน',
  out_of_scope: 'งานนอกขอบเขต AI',
  rounds: 'คุยหลายรอบยังตีราคาไม่ได้',
  order_intent: 'ลูกค้าพร้อมสั่ง (มีราคาแล้ว)',
};

// ─── Mode lifecycle copy (spec §1-§2, §6) ───

/** Scripted answer to "ปฏิทิน but which kind?" — the customer prompt interpolates this
 *  verbatim (prompt-customer.ts) and the bubble/fast path in webhook-router reuse it,
 *  so the model reply, the Flex body and the persisted history can't drift apart.
 *  Must NOT contain a hand-off phrase (detectCustomerEscalation) — the customer stays in
 *  the AI mode. intro-flex.ts isCalendarKindAsk keys on "แบบที่นิยมมี 3 แบบ". */
export const CALENDAR_KIND_ASK =
  'ทำได้ค่ะ 😊 แบบที่นิยมมี 3 แบบ: ปฏิทินจีน · ตั้งโต๊ะ 6x8 นิ้ว · แขวน รับแบบไหนดีคะ (ขนาดอื่นนอกจากนี้ ทีมงานคุยรายละเอียดให้ค่ะ)';

export const EXIT_TEXT = 'ออกจากโหมดประเมินราคาแล้วค่ะ ✅ ทีมงานจะดูแลต่อจากตรงนี้นะคะ ขอบคุณค่ะ 🙏';

export const HINT_TEXT =
  'สวัสดีค่า 🙏🏻☺️\n' +
  'รอสักครู่นะค้า ทีมงานจะรีบตอบกลับลูกค้าโดยเร็วค่ะ\n' +
  '\n' +
  'หากต้องการประเมินราคาเบื้องต้นกับน้อง PP (AI) สามารถกดปุ่มด้านล่างได้เลยค่ะ\n' +
  '(เฉพาะรายการโบรชัวร์ · หนังสือ · สมุด · นามบัตร · ปฏิทิน · บัตร PVC)\n' +
  '\n' +
  'รายการ Packaging และอื่นๆ ทีมงานจะรีบตอบกลับลูกค้าอีกครั้งในชั่วโมงทำการนะค้า ☺️💗';

// Gate "/" reverted 2026-07-17 — bare text matches isEnterAiKeyword (which
// still accepts the old "/ขอราคา AI" from buttons delivered before the revert).
export const HINT_QUICK_REPLY = { label: '🤖 เริ่มขอราคา AI', text: 'ขอราคา AI' };

/** Customer mentions a price-table product outside AI mode (calendar / PVC card)
 *  → the hint button seeds that topic so the AI opens on the right table.
 *  PVC is checked BEFORE calendar: a message naming both → 'pvc'. */
export type PriceTableTopic = 'pvc' | 'calendar';

export function detectPriceTableTopic(text: string): PriceTableTopic | null {
  if (/pvc|พีวีซี|บัตรพลาสติก/i.test(text)) return 'pvc';
  if (/ปฏิทิน/.test(text)) return 'calendar';
  return null;
}

/** Topic-aware hint button. Labels stay ≤20 code points (LINE quick-reply cap);
 *  every payload starts with "ขอราคา AI"; webhook-router's
 *  parseEnterAiSeed turns a tapped payload into mode entry + a first turn on the topic. */
export function hintQuickReply(topic: PriceTableTopic | null): QuickReply {
  if (topic === 'pvc') return { label: '🤖 ดูราคาบัตร PVC', text: 'ขอราคา AI บัตร PVC' };
  if (topic === 'calendar') return { label: '🤖 ดูราคาปฏิทิน', text: 'ขอราคา AI ปฏิทิน' };
  return HINT_QUICK_REPLY;
}

/** Appended after a seeded-entry reply (customer entered AI mode via a topic
 *  button, so never saw the intro's exit instructions). */
export const SEEDED_EXIT_HINT = "(พิมพ์ 'ออก' เมื่อต้องการกลับไปคุยกับทีมงานค่ะ)";

export const RATE_LIMIT_TEXT =
  'ขออภัยค่ะ มีการใช้งานถี่เกินไป รบกวนรอสักครู่ หรือรอทีมงานติดต่อกลับนะคะ 🙏';

export const ERROR_TEXT =
  'ขออภัยค่ะ ระบบขัดข้องชั่วคราว รบกวนลองใหม่อีกครั้ง หรือรอทีมงานตอบกลับนะคะ 🙏';
