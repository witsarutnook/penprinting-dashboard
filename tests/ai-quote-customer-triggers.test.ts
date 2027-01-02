// tests/ai-quote-customer-triggers.test.ts
import { describe, it, expect } from 'vitest';
import {
  detectHumanRequest, detectOrderIntent, detectCustomerEscalation, detectModelOrderIntent, ORDER_RECEIVED_MARKER,
  ROUNDS_NO_QUOTE_LIMIT, CUSTOMER_REPLY, TRIGGER_LABEL, CALENDAR_KIND_ASK, HINT_TEXT, HINT_QUICK_REPLY,
  detectPriceTableTopic, hintQuickReply, SEEDED_EXIT_HINT,
} from '@/lib/ai-quote/customer-triggers';
import { INTRO_PRODUCTS, INTRO_TEXT_SHORT } from '@/lib/ai-quote/intro-flex';
import { REFUSAL_HANDOFF } from '@/lib/ai-quote/run';

describe('detectHumanRequest (trigger ① — checked before the engine call)', () => {
  it.each(['ขอคุยกับพนักงานค่ะ', 'คุยกับคนได้มั้ย', 'ติดต่อทีมงานหน่อย', 'ขอสายแอดมิน'])('fires on %s', (t) => {
    expect(detectHumanRequest(t)).toBe(true);
  });
  it('does not fire on a normal spec message', () => {
    expect(detectHumanRequest('โบรชัวร์ A4 1000 ใบ')).toBe(false);
  });
});

describe('detectOrderIntent (trigger ④ — Type B, needs an existing quote)', () => {
  it.each(['สั่งเลยค่ะ', 'ตกลงสั่งตามนี้', 'ยืนยันสั่งทำ', 'เอาตามนี้เลย'])('fires on %s', (t) => {
    expect(detectOrderIntent(t)).toBe(true);
  });
  it('does not fire on a price question', () => {
    expect(detectOrderIntent('ราคาเท่าไหร่คะ')).toBe(false);
  });
  it('does not fire on a spec sentence that merely mentions ordering', () => {
    // "สั่งพิมพ์/จะสั่ง" โผล่ในประโยคบอกสเปกงานปกติ — ห้ามนับเป็นการยืนยันสั่ง
    expect(detectOrderIntent('อยากสั่งพิมพ์โบรชัวร์ 1000 ใบ')).toBe(false);
    expect(detectOrderIntent('ถ้าจะสั่งเพิ่มอีกแบบ ราคาเท่าไหร่คะ')).toBe(false);
  });
});

describe('detectModelOrderIntent (trigger ⑤ — the model told the customer the sales team has it)', () => {
  it('fires on the pinned order-received reply — the same text trigger ④ sends', () => {
    expect(detectModelOrderIntent(CUSTOMER_REPLY.order_intent)).toBe(true);
    expect(CUSTOMER_REPLY.order_intent.startsWith(ORDER_RECEIVED_MARKER)).toBe(true);
  });
  it('fires when the model wraps the reply in other text, and when it drops the emoji', () => {
    expect(detectModelOrderIntent(`ได้ค่ะ 😊\n${CUSTOMER_REPLY.order_intent}`)).toBe(true);
    expect(detectModelOrderIntent(CUSTOMER_REPLY.order_intent.replace(' 🛒', '').replace(' 🙏', ''))).toBe(true);
  });
  // Safety net: a paraphrase is the original bug. Every unconditional "the team will get
  // back to you" the model wrote in production, Jul–Dec 2026 (sessions 219, 23, 53, 92,
  // 107, 120, 149, 203; session 70 is the ninth — a hand-off line on a turn that also quoted)
  // — nobody was notified on any of these turns.
  it.each([
    'ได้ค่ะ 😊 เดี๋ยวทีมขายจะติดต่อกลับเพื่อยืนยันราคาและรายละเอียดงานนะคะ\n\nระหว่างนี้เตรียมไฟล์เนื้อใน ไฟล์ปก และเบอร์ติดต่อไว้ได้เลยค่ะ 🙏',
    'ขอบคุณค่ะ 🙏 ทางทีมขายจะติดต่อกลับไปเพื่อยืนยันรายละเอียดและราคาอีกครั้งนะคะ หากมีข้อมูลเพิ่มเติมหรือแก้ไขสเปกงาน แจ้งได้เลยค่ะ 😊',
    'รับทราบค่ะ 🙏 นามบัตร 200 ใบ (2 กล่อง)\nเดี๋ยวทีมขายจะติดต่อกลับไปเพื่อยืนยันราคาและรายละเอียดอีกครั้งนะคะ ขอบคุณค่ะ 😊',
    'ขอบคุณที่ไว้วางใจ Penprinting นะคะ 🙏\nทางทีมขายจะติดต่อกลับไปเพื่อยืนยันรายละเอียดและราคาอีกครั้งค่ะ 😊',
    'ขอบคุณที่สนใจนะคะ 😊 น้อง PP แจ้งทีมขายให้แล้วค่ะ ทีมขายจะติดต่อกลับเพื่อยืนยันราคา ค่าส่ง และรายละเอียดงานให้ค่ะ',
    'ได้ค่ะ 😊 ลูกค้าส่งไฟล์งานหรือแบบที่ต้องการพิมพ์มาทางแชตนี้ได้เลยนะคะ\n\nส่วนการรับไฟล์และยืนยันรายละเอียดการสั่งพิมพ์ ทีมขายจะติดต่อกลับไปดูแลต่อให้ค่ะ 🙏',
    'ได้เลยค่ะ 😊 ทีมขายจะติดต่อกลับเพื่อยืนยันราคาและรายละเอียดการสั่งทำให้นะคะ',
    '💰 นามบัตร กล่องละ 100 ใบ → หน้าเดียว กล่องละ 150 บาท (ยังไม่รวม VAT 7%)\nราคาประเมินเบื้องต้นนะคะ ทีมงานยืนยันราคาอีกครั้งค่ะ 🙏\n\nทีมขายจะติดต่อยืนยันราคาและรายละเอียดการสั่งให้ค่ะ',
  ])('fires on an unconditional call-back promise in the model\'s own words: %s', (reply) => {
    expect(detectModelOrderIntent(reply)).toBe(true);
  });
  it.each([
    'รับเรื่องไว้ให้แล้วนะคะ ทีมงานจะโทรกลับค่ะ',
    'ทีมขายของ Penprinting จะติดต่อกลับค่ะ',
    'เดี๋ยวแอดมินแจ้งกลับนะคะ',
    'ฝ่ายขายจะติดต่อไปอีกครั้งค่ะ',
  ])('fires on other wordings of the same promise: %s', (reply) => {
    expect(detectModelOrderIntent(reply)).toBe(true);
  });
  // Real replies from production (sessions 154, 143, 167, 111): the model only said what
  // happens IF the customer orders. Nobody is ordering — the customer stays in the mode.
  it.each([
    'ค่ะ 😊 ถ้าต้องการปรับสเปกหรือสอบถามราคางานอื่นเพิ่มเติม บอกน้อง PP ได้เลยนะคะ\nถ้าพร้อมสั่งงาน แจ้งได้เลยค่ะ ทีมขายจะติดต่อยืนยันราคาและรายละเอียดให้ค่ะ',
    'เรื่องการนัดรับสินค้า ทีมงานจะแจ้งรายละเอียดให้ตอนยืนยันราคาค่ะ 😊 น้อง PP ช่วยประเมินราคาเบื้องต้นได้เท่านั้น ไม่สามารถรับออเดอร์หรือนัดรับเองได้ค่ะ\n\nถ้าต้องการสั่งนามบัตร บอกน้อง PP ได้เลยนะคะ ทีมขายจะติดต่อกลับเพื่อยืนยันราคาและรายละเอียดทั้งหมดให้ค่ะ 🙏',
    'รับทราบว่าลูกค้าออกแบบเองค่ะ 😊 ถ้าต้องการสั่งงานจริง ทีมขายจะติดต่อยืนยันราคาและรายละเอียดเรื่องไฟล์งานให้อีกครั้งนะคะ 🙏',
    'เรื่องระยะเวลาผลิต น้อง PP ยังไม่มีข้อมูลที่ยืนยันได้ค่ะ ทีมงานจะแจ้งระยะเวลาผลิตที่แน่นอนพร้อมยืนยันราคาให้อีกครั้งค่ะ 🙏\n\nถ้าสนใจแบบไหนเป็นพิเศษ บอกน้อง PP ได้เลยนะคะ ทีมขายจะติดต่อกลับเพื่อยืนยันรายละเอียดค่ะ 😊',
    'ถ้าต้องการให้ทีมงานติดต่อกลับ พิมพ์ "คุยกับทีมงาน" ได้เลยนะคะ',
  ])('does not fire on a conditional mention: %s', (reply) => {
    expect(detectModelOrderIntent(reply)).toBe(false);
  });
  it.each([
    '💰 ใบปลิว A4 100 ใบ → ใบละ 15 บาท · รวม 1,500 บาท (ยังไม่รวม VAT 7%)\nราคาประเมินเบื้องต้นนะคะ ทีมงานยืนยันราคาอีกครั้งค่ะ 🙏',
    'ระยะเวลาผลิตและค่าส่งขึ้นกับงานค่ะ ทีมงานแจ้งให้ตอนยืนยันราคานะคะ',
    'ราคาต่อใบลดลงตามจำนวนค่ะ ต้องการประมาณกี่ใบคะ น้อง PP ตีราคาให้ได้เลย (ถ้าต้องการส่วนลดพิเศษ พิมพ์ "คุยกับทีมงาน" ได้เลยค่ะ)',
    'ขออภัยค่ะ น้อง PP ส่งตัวอย่างปกให้ในแชตนี้ไม่ได้ค่ะ 🙏\nถ้าต้องการดูตัวอย่างงานจริง พิมพ์ "คุยกับทีมงาน" ได้เลยนะคะ ทีมงานจะช่วยดูแลต่อให้ค่ะ',
    'พิมพ์ "คุยกับทีมงาน" เพื่อติดต่อทีมงานได้เลยนะคะ',
    'ทีมงานพร้อมให้ติดต่อสอบถามในเวลาทำการค่ะ',
    'ขอทราบจำนวนที่ต้องการพิมพ์ค่ะ',
    'ถ้าพร้อมสั่ง แจ้งได้เลยค่ะ น้อง PP จะรับเรื่องแล้วส่งให้ทีมขายค่ะ',
  ])('does not fire on a fixed sentence or a harmless mention of the team: %s', (reply) => {
    expect(detectModelOrderIntent(reply)).toBe(false);
  });
  it('the popular-3 calendar question does not fire', () => {
    expect(detectModelOrderIntent(CALENDAR_KIND_ASK)).toBe(false);
  });
  it('the order-received reply is not a hand-off phrase (② must not claim it as out-of-scope)', () => {
    expect(detectCustomerEscalation(0, CUSTOMER_REPLY.order_intent)).toBe(false);
  });
});

describe('detectCustomerEscalation (trigger ② — pinned hand-off phrase)', () => {
  it('fires when no quote + the reply contains ส่งต่อทีมงาน', () => {
    expect(detectCustomerEscalation(0, 'งานกล่องขอส่งต่อทีมงานประเมินให้นะคะ')).toBe(true);
  });
  it('does NOT fire on the price disclaimer (ทีมงานยืนยันราคา) when a quote exists', () => {
    expect(detectCustomerEscalation(1, 'ราคา 5 บาท — ราคาประเมินเบื้องต้นนะคะ ทีมงานยืนยันราคาอีกครั้งค่ะ')).toBe(false);
  });
  it('fires on the refusal hand-off the engine writes ("ส่งต่อให้ทีมงาน") — the customer is told the team has it', () => {
    expect(detectCustomerEscalation(0, REFUSAL_HANDOFF)).toBe(true);
  });
  it('does NOT fire on a clarify question without the pinned phrase', () => {
    expect(detectCustomerEscalation(0, 'ขอทราบจำนวนที่ต้องการพิมพ์ค่ะ')).toBe(false);
  });
});

describe('canned copy', () => {
  it('rounds limit is 4 (spec D3)', () => {
    expect(ROUNDS_NO_QUOTE_LIMIT).toBe(4);
  });
  it('every canned reply is polite customer Thai (ค่ะ/นะคะ)', () => {
    for (const text of Object.values(CUSTOMER_REPLY)) expect(text).toMatch(/ค่ะ|นะคะ/);
  });
  it('trigger labels cover all four triggers', () => {
    expect(Object.keys(TRIGGER_LABEL).sort()).toEqual(['human', 'order_intent', 'out_of_scope', 'rounds']);
  });
  it('intro explains scope + how to exit', () => {
    expect(INTRO_PRODUCTS.map((p) => p.text)).toContain('ใบปลิว/โบรชัวร์');
    expect(INTRO_TEXT_SHORT).toContain('ออก');
  });
  it('intro + hint scope lists include นามบัตร (added 2026-07-13)', () => {
    expect(INTRO_PRODUCTS.map((p) => p.text)).toContain('นามบัตร');
    expect(HINT_TEXT).toContain('นามบัตร');
  });
  it('intro + hint introduce the AI as น้อง PP (persona 2026-07-13)', () => {
    expect(INTRO_TEXT_SHORT).toContain('น้อง PP');
    expect(HINT_TEXT).toContain('น้อง PP');
  });
  it('CALENDAR_KIND_ASK is the pinned popular-3 question (prompt + bubble share it) and is not a hand-off', () => {
    expect(CALENDAR_KIND_ASK).toContain('แบบที่นิยมมี 3 แบบ');
    expect(CALENDAR_KIND_ASK).toBe('ทำได้ค่ะ 😊 แบบที่นิยมมี 3 แบบ: ปฏิทินจีน · ตั้งโต๊ะ 6x8 นิ้ว · แขวน รับแบบไหนดีคะ (ขนาดอื่นนอกจากนี้ ทีมงานคุยรายละเอียดให้ค่ะ)');
    expect(detectCustomerEscalation(0, CALENDAR_KIND_ASK)).toBe(false);
  });
  it('hint quick-reply sends an enter keyword (bare — gate "/" reverted 2026-07-17)', () => {
    expect(HINT_QUICK_REPLY.text).toBe('ขอราคา AI');
    expect(HINT_TEXT).toContain('ทีมงาน');
  });
});

describe('price-table topics (calendar / PVC)', () => {
  it.each([['บัตร PVC ราคาเท่าไหร่', 'pvc'], ['ทำบัตรพีวีซีไหม', 'pvc'], ['ปฏิทินแขวน 500 ชุด', 'calendar'], ['อยากได้ปฏิทินกับบัตร pvc', 'pvc'], ['โบรชัวร์ A4', 'null']])('detectPriceTableTopic(%s) → %s', (t, want) => {
    expect(String(detectPriceTableTopic(t))).toBe(want);
  });
  it('hintQuickReply labels fit the LINE 20-char limit and carry the AI token', () => {
    for (const topic of ['pvc', 'calendar', null] as const) {
      const q = hintQuickReply(topic);
      expect(Array.from(q.label).length).toBeLessThanOrEqual(20);
      expect(q.text).toMatch(/^ขอราคา AI/);
    }
    expect(hintQuickReply(null)).toEqual(HINT_QUICK_REPLY);
  });
  it('intro + hint list the two new products', () => {
    const intro = INTRO_PRODUCTS.map((p) => p.text);
    expect(intro).toContain('ปฏิทิน');
    expect(intro).toContain('บัตร PVC');
    expect(HINT_TEXT).toContain('ปฏิทิน');
    expect(HINT_TEXT).toContain('บัตร PVC');
  });
  it('SEEDED_EXIT_HINT tells the customer how to leave', () => {
    expect(SEEDED_EXIT_HINT).toBe("(พิมพ์ 'ออก' เมื่อต้องการกลับไปคุยกับทีมงานค่ะ)");
  });
});
