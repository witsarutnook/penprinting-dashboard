/**
 * Keyword rules: a Peak quotation line -> the order form's spec fields.
 * Spec: docs/superpowers/specs/2026-11-18-peak-order-spec-from-text-design.md
 *
 * Pure and deterministic — no AI, no network, no database. Uncertain = blank:
 * a field with two different candidate values is left out; an alternative ("หรือ",
 * "เงา/ด้าน"), a negation ("ไม่…") or a condition ("หาก…") next to a trigger word
 * fills nothing; wording never seen in real quotations has no rule.
 * The text is untrusted; nothing here throws.
 * No 'server-only': types only are imported from server modules.
 */
import type { OrderFormData } from '@/lib/photobook';
import type { PeakQuotation } from '@/lib/peak/read';

export type SpecFields = Partial<
  Pick<
    OrderFormData,
    | 'size' | 'sizeUnit'
    | 'paperCover' | 'paperInner'
    | 'coverColor' | 'innerColor' | 'coverColorNote' | 'innerColorNote'
    | 'coatGloss' | 'coatMatte' | 'coatUV' | 'coatSpotUV'
    | 'glue' | 'saddle' | 'spine' | 'perf' | 'digital'
  >
>;

export interface SpecFromText {
  /** Only the fields that were read. Booleans appear only as true. */
  fields: SpecFields;
  /** One line for the LINE summary card; '' when nothing was read. */
  summary: string;
}

export const EMPTY_SPEC: SpecFromText = Object.freeze({ fields: Object.freeze({}), summary: '' });

const MAX_INPUT = 4000;
const PAPER_MAX = 60;

const THAI = /[\u0E00-\u0E7F]/;
const isThai = (ch: string | undefined): boolean => ch !== undefined && THAI.test(ch);

// ─── sections ───────────────────────────────────────────────────────

/**
 * `เนื้อใน` (also the typo `เนิ้อใน`, seen in a real quotation), or `ปก` that starts a
 * word. Not รองปก / รวมปก / หน้าปก (glued to Thai text) and not ปกติ.
 */
const MARKER = /เนื้อใน|เนิ้อใน|(?<![\u0E00-\u0E7F])ปก(?!ติ)/g;
/** ปกอ่อน / ปกแข็ง head a cover line ("ปกแข็ง พิมพ์ 4 สี"); inside a line they are a binding type. */
const COVER_TYPE = /^(?:อ่อน|แข็ง)/;
const LINE_LEAD = /^[\s\-•*]*$/;
/** A letter or a digit. */
const WORD = /[\p{L}\p{N}]/u;
/** In a calendar, ภู่ / ไส้ start a part that stays in the notes only; ป้าย ends it. */
const MARKER_CALENDAR = new RegExp(`${MARKER.source}|ภู่|ไส้|ป้าย`, 'g');

type Section = 'general' | 'cover' | 'inner';
/** 'sub' = the ภู่ / ไส้ part of a calendar: read into no field. */
type Where = Section | 'sub';

// ─── paper ──────────────────────────────────────────────────────────

const PAPER_WORD = /^(?:อาร์ต|อาร์ท|art(?![a-z])|ปอนด์|การ์ด|ถนอมสายตา|น้ำตาล|คาร์บอน|กล่องแป้ง|ปรู๊ฟ|ปรุ๊ฟ)/i;
/** Where a paper name ends: the next attribute, or a page / sheet count ("24 หน้า", "100 แผ่น"). */
const PAPER_STOP = /พิมพ์|ปริ้น|เคลือบ|ขนาด|จำนวน|เข้าเล่ม|ไดคัท|\d+\s*(?:หน้า|แผ่น)/;
const WEIGHT = /\d{2,3}\s*(?:แกรม|กรัม|gsm|g)(?![a-z])/i;
/** "… หรือ 260 แกรม", "…/260g": an alternative weight is copied along, never dropped. */
const WEIGHT_MORE = /^\s*(?:หรือ|\/|,)\s*\d{2,3}\s*(?:แกรม|กรัม|gsm|g)(?![a-z])/i;

/** Where a weight that ends at `end` really ends: every alternative weight written right after it is part of it. */
function weightsEnd(text: string, end: number): number {
  let at = end;
  for (let more = WEIGHT_MORE.exec(text.slice(at)); more; more = WEIGHT_MORE.exec(text.slice(at))) at += more[0].length;
  return at;
}

/**
 * The paper named at the start of `body`, as written; null when it is not a paper.
 * `named` = the body must start with a known paper word (no weight alone is enough).
 */
function paperFrom(body: string, named: boolean): string | null {
  let b = body;
  const stop = b.search(PAPER_STOP);
  if (stop >= 0) b = b.slice(0, stop);
  const w = WEIGHT.exec(b);
  if (w) b = b.slice(0, weightsEnd(b, w.index + w[0].length));
  b = b.replace(/\s+/g, ' ').replace(/^[\s:：\-–]+/, '').trim();
  if (b === '' || Array.from(b).length > PAPER_MAX) return null;
  if (PAPER_WORD.test(b)) return b;
  return w && !named ? b : null;
}

/** A list mark at the start of a line (regex source). */
const MARK = '[\\s\\-•*]*';
/**
 * The only papers read with no "กระดาษ" before them (regex source): อาร์ต, อาร์ตมัน, อาร์ตด้าน,
 * อาร์ตการ์ด (also spelt อาร์ท), ปอนด์, ถนอมสายตา. Not การ์ด / น้ำตาล / art — those can be the product
 * or a product's weight (the owner's decision, 2026-12-02). The one place these names are written.
 */
const BARE_NAMES = '(?:(?:อาร์ต|อาร์ท)(?:มัน|ด้าน|การ์ด)?|ปอนด์|ถนอมสายตา)';
/**
 * A line that opens (after a list mark) with one of those names and, right after the name, a weight:
 * "อาร์ตมัน 120g" on a line of its own, seen in a real quotation (2026-11-30).
 * Group 1: the list mark. The match ends where the weight ends.
 */
const BARE_LINE = new RegExp(`^(${MARK})${BARE_NAMES}\\s*${WEIGHT.source}`, 'i');
/** Something joined on right after the weight ("… หรือ อาร์ตการ์ด", "…, ปรู๊ฟ", "… + ซอง"): more than this one paper. */
const BARE_JOINED = /^\s*(?:หรือ|และ|[\/,+&])/;
const WEIGHT_ALL = new RegExp(WEIGHT.source, 'gi');

/** How many weights the text gives. */
function weightCount(text: string): number {
  return [...text.matchAll(WEIGHT_ALL)].length;
}

const OPENS_BARE_NAME = new RegExp(`^${MARK}${BARE_NAMES}`);
const OPENS_OTHER_PAPER = new RegExp(`^${MARK}(?:คาร์บอน|ปรู๊ฟ|ปรุ๊ฟ|กล่องแป้ง)`);

/**
 * Does the line open (after a list mark) with a paper's name, weight or not? One of BARE_NAMES with
 * no Thai letter right after it (อาร์ตเวิร์ค is no paper), or คาร์บอน / ปรู๊ฟ / ปรุ๊ฟ / กล่องแป้ง.
 */
function opensWithPaper(line: string): boolean {
  const m = OPENS_BARE_NAME.exec(line);
  return (m !== null && !isThai(line[m[0].length])) || OPENS_OTHER_PAPER.test(line);
}

/** The paper a line names without "กระดาษ", as written (with its alternative weights); null = not such a line. */
function bareLine(line: string): string | null {
  const m = BARE_LINE.exec(line);
  if (!m) return null;
  const end = weightsEnd(line, m[0].length);
  if (BARE_JOINED.test(line.slice(end))) return null;
  const paper = line.slice(m[1].length, end).replace(/\s+/g, ' ').trim();
  return Array.from(paper).length > PAPER_MAX ? null : paper;
}

// ─── colour ─────────────────────────────────────────────────────────

/**
 * "4 สี" (not the 4 of A4 / เอ 4, not 4/1, 4+1, 1-2, not สี่, not "N สีเดียว"),
 * "สีเดียว" (not สีเดียวกัน / สีเดียวกับ), "ขาวดำ".
 */
const COLOUR = /(?<![\dA-Za-z.\/+\-–])(?<!เอ\s{0,2})([1-4])\s*สี(?!่|เดียว)|สีเดียว(?!กัน|กับ)|ขาว\s*-?\s*ดำ/g;
const PRINT_VERB = /พิมพ์|ปริ้น|print|สกรีน/gi;
const WHOLE_BOOK = /^\s*ทั้งเล่ม/;

const COLOUR_WORD = '(?:น้ำเงิน|น้ำตาล|ดำ|แดง|เขียว|ฟ้า|ชมพู|เหลือง|ส้ม|ม่วง|ทอง|เงิน)';
const COLOUR_RUN = `${COLOUR_WORD}(?:[\\s,/]+${COLOUR_WORD})*`;
const NOTE_DASH = new RegExp(`^\\s*[-–]\\s*(${COLOUR_RUN})`);
const NOTE_PAREN = new RegExp(`^\\s*\\(\\s*(${COLOUR_RUN})\\s*\\)`);
const NOTE_SPACE = new RegExp(`^\\s+(${COLOUR_RUN})`);
const NOTE_LATER = new RegExp(`สี\\s*(${COLOUR_WORD})`, 'g');
/** Between an ink count and a colour name written later only a page / side count may stand ("1 สี 1 หน้า สีทอง"). */
const NOTE_GAP = /^(?:[\s\d,.()\-–]|หน้า|ด้าน|หลัง|เดียว)*$/;

/**
 * Is this "N สี" an ink count? Yes when a print verb comes before it (and no
 * `กระดาษ` in between — that would be the paper's colours), or when it follows a
 * ปก / เนื้อใน marker directly. "ปั๊มฟอยล์ 2 สี", "กระดาษคาร์บอน 3 สี" are not.
 */
function isInkCount(before: string, afterMarker: boolean): boolean {
  const paper = before.lastIndexOf('กระดาษ');
  let verb = -1;
  for (const m of before.matchAll(PRINT_VERB)) verb = m.index;
  return verb >= 0 ? verb > paper : afterMarker && paper < 0;
}

/** The colour name(s) written right after an ink count; null when there is none to trust. */
function colourNote(rest: string): string | null {
  const whole = (m: RegExpExecArray): string | null =>
    isThai(rest[m[0].length]) ? null : m[1].replace(/\s+/g, ' ').trim();
  const dash = NOTE_DASH.exec(rest);
  if (dash) return whole(dash);
  if (/^\s*\(/.test(rest)) {
    // A parenthesis right after the count is either colour names only, or not a note.
    const paren = NOTE_PAREN.exec(rest);
    return paren ? paren[1].replace(/\s+/g, ' ').trim() : null;
  }
  const space = NOTE_SPACE.exec(rest);
  if (space) return whole(space);
  for (const later of rest.matchAll(NOTE_LATER)) {
    // "สีทอง" as a word of its own — not หูเชือกสีดำ, ฟอยล์สีทอง; and nothing but a page count before it —
    // not a paper's colour, not the wire's ("เข้าเล่มห่วงลวด สีดำ"), not a foil's.
    if (isThai(rest[later.index - 1]) || isThai(rest[later.index + later[0].length])) continue;
    if (!NOTE_GAP.test(rest.slice(0, later.index))) return null;
    return later[1];
  }
  return null;
}

interface Bucket {
  paper: Set<string>;
  colour: Set<string>;
  note: Set<string>;
}
const bucket = (): Bucket => ({ paper: new Set(), colour: new Set(), note: new Set() });

/**
 * Reads the papers and colours of one stretch of text into `into`.
 * `whole` = where a colour written as "N สี ทั้งเล่ม" also goes; null inside a section.
 */
function readSegment(text: string, afterMarker: boolean, into: Bucket, whole: Set<string> | null): void {
  for (let i = text.indexOf('กระดาษ'); i >= 0; i = text.indexOf('กระดาษ', i + 6)) {
    // Glued to a word (ถุงกระดาษ…, พิมพ์บนกระดาษ…) it must name a known paper.
    const p = paperFrom(text.slice(i + 6), i > 0 && isThai(text[i - 1]));
    if (p !== null) into.paper.add(p);
  }
  if (afterMarker) {
    const p = paperFrom(text.trimStart(), true);
    if (p !== null) into.paper.add(p);
  }
  for (const m of text.matchAll(COLOUR)) {
    if (!isInkCount(text.slice(0, m.index), afterMarker)) continue;
    const value = m[1] ? `${m[1]}สี` : '1สี';
    const rest = text.slice(m.index + m[0].length);
    into.colour.add(value);
    if (whole && WHOLE_BOOK.test(rest)) whole.add(value);
    if (!m[1] || m[1] === '1' || m[1] === '2') {
      const note = colourNote(rest);
      if (note !== null) into.note.add(note);
    }
  }
}

// ─── size ───────────────────────────────────────────────────────────

/**
 * A3–A6 (not A3+; a word of its own, or glued to "1/3" — "1/3A4", seen in a real quotation),
 * เอ 3–เอ 6 (a word of its own, or right after ขนาด / ครึ่ง), and N x N [x N] with an optional unit.
 * A number after "/" is part of a fraction; `"` is inches only when no letter follows it.
 */
const SIZE_TOKEN =
  /(?:(?<![A-Za-z0-9])|(?<=1\s*\/\s*3))A([3-6])(?![0-9A-Za-z+])|(?:(?<=ขนาด|ครึ่ง)|(?<![\u0E00-\u0E7F]))เอ\s?([3-6])(?!\d)|(?<![\d.\/])(\d+(?:\.\d+)?)\s*[x×*]\s*(?:สูง\s*)?(\d+(?:\.\d+)?)(?:\s*[x×*]\s*(\d+(?:\.\d+)?))?\s*(ซม\.?|นิ้ว|มม\.?|"(?![\u0E00-\u0E7FA-Za-z])|(?:cm|mm|inch(?:es)?)(?![a-z])\.?)?/gi;
const SIZE_ANCHOR = /ขนาด[^\d\n]{0,15}$/;
/** "ครึ่ง A4" = A5 (exact for A sizes). */
const SIZE_HALF = /ครึ่ง\s*$/;
/**
 * "1/3" right before an A size: the size is written "1/3 A4", the way the team types it
 * (the owner's decision, 2026-12-19). Not part of a longer number ("11/3", "2 1/3", "2.1/3").
 */
const SIZE_THIRD = /(?<![\d.\/]\s*)1\s*\/\s*3\s*$/;
/** Halved, unfolded or a fraction of a size ("1/4 A4", "1/3 ของ A4", "1/3 หน้า A4"): not read. */
const SIZE_QUALIFIER =
  /(?:ครึ่ง(?:หน้า|แผ่น|ของ)?|กาง(?:ออก)?|\d\s*\/\s*\d(?:\s*(?:ของ(?:กระดาษ)?|หน้า|แผ่น))?)\s*$/;
const SIZE_QUALIFIER_AFTER = /^\s*ครึ่ง/;
/** A fraction: with one more of these on its line, "1/3 A4" is one of a choice ("1/2 หรือ 1/3 A4"). */
const FRACTION = /\d\s*\/\s*\d/;
/**
 * "ขนาดใส่ A4", "แฟ้มใส่ A4": the size of what the product holds, not the product's own. Not read.
 * After "ขนาดใส่" the size may stand up to 15 characters on, unless "ขนาด" is written again
 * ("กล่องขนาดใส่นามบัตร ขนาด 9.5x6x2 ซม." is the box's size).
 */
const SIZE_HOLDS = /(?:ขนาดใส่(?:(?!ขนาด).){0,15}|ใส่\s*)$/;
/**
 * An A size up to 15 characters after "ใส่" ("แฟ้มใส่เอกสาร A4", "… ใส่เอกสารขนาด A4") is what the
 * product holds as well. Dimensions there are the product's own ("กล่องใส่ passport ขนาด 11.5x15x3 cm").
 */
const SIZE_HOLDS_A = /ใส่.{0,15}$/;
/** The standard dimensions of the A sizes, in millimetres (short side, long side). */
const A_SIZE_MM = new Map<string, readonly [number, number]>([
  ['A3', [297, 420]],
  ['A4', [210, 297]],
  ['A5', [148, 210]],
  ['A6', [105, 148]],
]);
/** What stands between an A size and its dimensions said again: "A4 (210 x 297 มม.)". */
const SIZE_AGAIN_OPEN = /^\s*\(\s*$/;
const SIZE_AGAIN_CLOSE = /^\s*\)/;

/** Are `w` x `h` (in `unit`: มม. or ซม.) the standard dimensions of the A size `a`, either way round? */
function isStandardSize(a: string, w: string, h: string, unit: string): boolean {
  const mm = A_SIZE_MM.get(a);
  const scale = unit === 'มม.' ? 1 : unit === 'ซม.' ? 10 : 0;
  if (!mm || scale === 0) return false;
  const [shortSide, longSide] = [Number(w) * scale, Number(h) * scale].sort((p, q) => p - q);
  return Math.abs(shortSide - mm[0]) < 0.001 && Math.abs(longSide - mm[1]) < 0.001;
}

function sizeUnitOf(raw: string | undefined): string {
  const u = (raw ?? '').toLowerCase();
  if (u.startsWith('ซม') || u.startsWith('cm')) return 'ซม.';
  if (u.startsWith('นิ้ว') || u.startsWith('inch') || u === '"') return 'นิ้ว';
  if (u.startsWith('มม') || u.startsWith('mm')) return 'มม.';
  return '';
}

interface SizeToken {
  key: string;
  value: string;
  unit: string;
  dim: boolean;
  line: number;
  anchored: boolean;
  qualified: boolean;
}

/** Fills the size (and its unit) when the lines name exactly one. */
function readSize(lines: string[], fields: SpecFields): void {
  const tokens: SizeToken[] = [];
  lines.forEach((line, n) => {
    /** The size written before this one on the line, and where it ends. */
    let last: { token: SizeToken; end: number } | null = null;
    for (const m of line.matchAll(SIZE_TOKEN)) {
      const end = m.index + m[0].length;
      const after = line.slice(end);
      const a = m[1] ?? m[2];
      const unit = a ? '' : sizeUnitOf(m[6]);
      // "A4 (210 x 297 มม.)": the standard dimensions of the A size right before them, in parentheses
      // of their own, are that size said again — not a second size. What follows the ")" follows the size.
      if (!a && !m[5] && last && SIZE_AGAIN_OPEN.test(line.slice(last.end, m.index))) {
        const close = SIZE_AGAIN_CLOSE.exec(after);
        if (close && isStandardSize(last.token.value, m[3], m[4], unit)) {
          if (SIZE_QUALIFIER_AFTER.test(after.slice(close[0].length))) last.token.qualified = true;
          continue;
        }
      }
      const third = a ? SIZE_THIRD.exec(line.slice(0, m.index)) : null;
      /** What is written before the size (before its "1/3" too). */
      const prefix = line.slice(0, third ? third.index : m.index);
      /** "1/2 หรือ 1/3 A4", "1/3 A4 หรือ 1/2": a choice. */
      const choice = !!third && (FRACTION.test(prefix) || FRACTION.test(after));
      const half = !!a && !third && SIZE_HALF.test(prefix);
      const value = !a
        ? [m[3], m[4], m[5]].filter(Boolean).join('x')
        : third
          ? `1/3 A${a}`
          : `A${half ? Number(a) + 1 : a}`;
      const token: SizeToken = {
        key: `${value}|${unit}`,
        value,
        unit,
        dim: !a,
        line: n,
        anchored: SIZE_ANCHOR.test(prefix),
        qualified:
          (!half && SIZE_QUALIFIER.test(prefix)) ||
          SIZE_HOLDS.test(prefix) ||
          (!!a && SIZE_HOLDS_A.test(prefix)) ||
          choice ||
          SIZE_QUALIFIER_AFTER.test(after),
      };
      tokens.push(token);
      last = { token, end };
    }
  });
  if (tokens.length === 0) return;
  // The size after "ขนาด" is the product's size when it is the first size written,
  // alone on its line, and no other "ขนาด …" disagrees. Otherwise every size counts.
  const first = tokens[0];
  const leads =
    first.anchored &&
    tokens.filter((t) => t.line === first.line).length === 1 &&
    new Set(tokens.filter((t) => t.anchored).map((t) => t.key)).size === 1;
  const pool = leads ? [first] : tokens;
  if (pool.some((t) => t.qualified)) return;
  if (new Set(pool.map((t) => t.key)).size !== 1) return;
  if (!first.dim) {
    fields.size = first.value;
  } else if (first.unit !== '') {
    fields.size = first.value;
    fields.sizeUnit = first.unit;
  }
}

// ─── checkboxes ─────────────────────────────────────────────────────

/** A negation or a condition earlier on the line: whatever follows is not a spec. */
const NOT_A_SPEC = /ไม่|หาก|ถ้า|ยกเว้น/;
const COAT = /เคลือบ/g;
const LAM = '(?:ลามิเนต|pvc|opp)?';
const COAT_EITHER = new RegExp(`^\\s*${LAM}\\s*(?:เงา|ด้าน)\\s*[/,]\\s*(?:เงา|ด้าน)`, 'i');
const COAT_SPOT = /^\s*(?:spot\s*uv|สปอต\s*ยูวี|(?:uv|ยูวี)\s*เฉพาะ(?:จุด|ที่))/i;
const COAT_UV = /^\s*(?:uv|ยูวี)/i;
/** เคลือบด้าน — not "ด้านหน้า / ด้านเดียว / ด้านนอก …", where ด้าน means a side. */
const COAT_MATTE = new RegExp(`^\\s*${LAM}\\s*ด้าน(?!เดียว|หน้า|หลัง|นอก|ใน|ละ)`, 'i');
const COAT_GLOSS = new RegExp(`^\\s*${LAM}\\s*เงา`, 'i');

/**
 * Do the lines state `word` as a spec? Not on a line that offers a choice ("หรือ"),
 * not after a negation / condition, and — when `after` is given — only after it.
 */
function states(lines: string[], word: RegExp, after?: RegExp, notAfter?: RegExp): boolean {
  return lines.some((line) => {
    if (line.includes('หรือ')) return false;
    for (const m of line.matchAll(word)) {
      const before = line.slice(0, m.index);
      if (NOT_A_SPEC.test(before)) continue;
      if (after && !after.test(before)) continue;
      if (notAfter && notAfter.test(before)) continue;
      return true;
    }
    return false;
  });
}

/** Ticks the boxes. */
function readFlags(lines: string[], fields: SpecFields): void {
  let gloss = false;
  let matte = false;
  for (const line of lines) {
    if (line.includes('หรือ')) continue;
    for (const m of line.matchAll(COAT)) {
      if (NOT_A_SPEC.test(line.slice(0, m.index))) continue;
      const tail = line.slice(m.index + m[0].length);
      if (COAT_EITHER.test(tail)) continue;
      if (COAT_SPOT.test(tail)) fields.coatSpotUV = true;
      else if (COAT_UV.test(tail)) fields.coatUV = true;
      else if (COAT_MATTE.test(tail)) matte = true;
      else if (COAT_GLOSS.test(tail)) gloss = true;
    }
  }
  // Both named = a list of options, not a spec.
  if (gloss !== matte) {
    if (gloss) fields.coatGloss = true;
    else fields.coatMatte = true;
  }
  const tick = (key: 'coatSpotUV' | 'glue' | 'saddle' | 'spine' | 'perf' | 'digital', stated: boolean): void => {
    if (stated) fields[key] = true;
  };
  tick('coatSpotUV', states(lines, /spot\s*uv|สปอต\s*ยูวี/gi));
  tick('glue', states(lines, /ไสกาว/g));
  tick('saddle', states(lines, /มุงหลังคา(?![\u0E00-\u0E7F])/g));
  tick('spine', states(lines, /กระดูกงู|เข้าห่วง|ห่วงลวด/g));
  tick('perf', states(lines, /ปรุ(?![\u0E00-\u0E7F])/g));
  // "พิมพ์ … ดิจิตอล" — not a title (Digital Marketing), not a digital proof.
  tick('digital', states(lines, /ดิจิตอล|ดิจิทัล|digital/gi, /พิมพ์|ปริ้น|print/i, /ปรู๊ฟ|ปรุ๊ฟ|proof/i));
}

// ─── summary ────────────────────────────────────────────────────────

function part(label: string, paper: string | undefined, colour: string | undefined, note: string | undefined): string {
  const body = [paper, colour].filter(Boolean).join(' ');
  if (body === '') return '';
  return `${label}${body}${colour && note ? ` (${note})` : ''}`;
}

const SEP = ' · ';
/** The print method's part of the summary — always the last part (see summarise). */
const DIGITAL_PART = 'Digital';

function summarise(f: SpecFields, sectioned: boolean): string {
  const labelled = sectioned || !!f.paperCover || !!f.coverColor;
  const parts = [
    f.size ? `ขนาด ${f.size}${f.sizeUnit ? ` ${f.sizeUnit}` : ''}` : '',
    labelled ? part('ปก ', f.paperCover, f.coverColor, f.coverColorNote) : '',
    part(labelled ? 'เนื้อใน ' : '', f.paperInner, f.innerColor, f.innerColorNote),
    f.coatGloss ? 'เคลือบเงา' : '',
    f.coatMatte ? 'เคลือบด้าน' : '',
    f.coatUV ? 'เคลือบ UV' : '',
    f.coatSpotUV ? 'Spot UV' : '',
    f.glue ? 'ไสกาว' : '',
    f.saddle ? 'มุงหลังคา' : '',
    f.spine ? 'กระดูกงู' : '',
    f.perf ? 'ปรุ' : '',
    f.digital ? DIGITAL_PART : '', // keep LAST: withoutPrintMethod cuts it off the end
  ];
  return parts.filter((p) => p !== '').join(SEP);
}

/**
 * The same spec without the print method (`digital` and its part of the summary) — for an order
 * whose PLATE fields were chosen in LINE (lib/peak-order/plate.ts): there the choice is the print
 * method, and the card must not show one the order will not have. No print method read = the
 * spec itself. The input is never changed.
 */
export function withoutPrintMethod(spec: SpecFromText): SpecFromText {
  if (!spec?.fields?.digital) return spec;
  const fields: SpecFields = { ...spec.fields };
  delete fields.digital;
  const s = String(spec.summary ?? '');
  const tail = SEP + DIGITAL_PART;
  const summary = s === DIGITAL_PART ? '' : s.endsWith(tail) ? s.slice(0, -tail.length) : s;
  return { fields, summary };
}

// ─── read ───────────────────────────────────────────────────────────

/** The one value of a set, or '' when it is empty or holds more than one. */
function only(values: Set<string>): string {
  return values.size === 1 ? [...values][0] : '';
}

function read(description: string): SpecFromText {
  let text = description;
  if (text.length > MAX_INPUT) {
    // Too long: read only the whole lines before the limit (a cut line could lose half a value).
    const at = text.lastIndexOf('\n', MAX_INPUT);
    if (at <= 0) return EMPTY_SPEC;
    text = text.slice(0, at);
  }
  text = text.replace(/[\t\u00a0\u200b]/g, ' ');
  const lines = text.split(/\r\n|\r|\n/);

  const buckets: Record<Section, Bucket> = { general: bucket(), cover: bucket(), inner: bucket() };
  /** Colours written as "N สี ทั้งเล่ม" outside any section: the cover's and the inner's. */
  const whole = new Set<string>();
  const calendar = text.includes('ปฏิทิน');
  const marker = calendar ? MARKER_CALENDAR : MARKER;
  /** The lines with the ภู่ / ไส้ part blanked out — what size and the checkboxes are read from. */
  const main: string[] = [];
  /** What an unmarked line belongs to. A cover is its own line: the line after it belongs to no part. */
  let carry: Exclude<Where, 'cover'> = 'general';
  let sectioned = false;
  /** A ปก / เนื้อใน / ภู่ / ไส้ part anywhere in the text. */
  let structured = false;
  /** The first line that names a paper without "กระดาษ" (bareLine). */
  let bare: string | null = null;
  /** How many lines open with a paper's name (opensWithPaper), weight or not. */
  let paperLines = 0;
  lines.forEach((line) => {
    const hits: Array<{ start: number; end: number; next: Where }> = [];
    let state: Where = carry;
    for (const m of line.matchAll(marker)) {
      let next: Where;
      if (m[0] === 'ปก') {
        if (COVER_TYPE.test(line.slice(m.index + 2)) && !LINE_LEAD.test(line.slice(0, m.index))) continue;
        next = 'cover';
      } else if (m[0] === 'เนื้อใน' || m[0] === 'เนิ้อใน') next = 'inner';
      else if (m[0] !== 'ป้าย') next = 'sub';
      // ป้าย ends a ภู่ / ไส้ part only at the start of a line ("เพิ่มป้ายโฆษณา" inside it does not).
      else if (state === 'sub' && LINE_LEAD.test(line.slice(0, m.index))) next = 'general';
      else continue; // any other ป้าย is ordinary text
      hits.push({ start: m.index, end: m.index + m[0].length, next });
      state = next;
    }
    if (hits.length > 0) structured = true;
    else {
      bare ??= bareLine(line);
      if (opensWithPaper(line)) paperLines += 1;
    }
    const parts = hits.filter((h) => h.next === 'cover' || h.next === 'inner');
    if (parts.length > 0) {
      sectioned = true;
      // "… (ปก)", "… + ปก": a part named after the values. Which of them it covers is a guess,
      // so none is read into paper / colour, and the part above carries on untouched.
      if (WORD.test(line.slice(0, parts[0].start)) && !WORD.test(line.slice(parts[parts.length - 1].end))) {
        main.push(line);
        return;
      }
    }

    let section: Where = carry;
    let from = 0;
    let afterMarker = false;
    let masked = '';
    const take = (end: number): void => {
      const seg = line.slice(from, end);
      if (section === 'sub') {
        masked += ' '.repeat(seg.length);
        return;
      }
      masked += seg;
      readSegment(seg, afterMarker, buckets[section], section === 'general' ? whole : null);
    };
    for (const h of hits) {
      take(h.start);
      section = h.next;
      carry = h.next === 'cover' ? 'general' : h.next;
      masked += h.next === 'sub' ? ' '.repeat(h.end - h.start) : line.slice(h.start, h.end);
      from = h.end;
      afterMarker = h.next === 'cover' || h.next === 'inner';
    }
    take(line.length);
    main.push(masked);
  });

  // A paper written without "กระดาษ" only ever fills a blank, and only when all of these hold:
  // no part (in a book or a calendar which part it belongs to is a guess — so not even a "ปก" that
  // opens none), no paper read by the rules above, no other line that opens with a paper's name,
  // no weight in the text but that paper's own. (A second paper the reader has no way to see —
  // an unknown name with no weight — still gets past these: AUDIT-BACKLOG L29.)
  if (
    bare !== null &&
    !structured &&
    !text.includes('ปก') &&
    buckets.general.paper.size === 0 &&
    paperLines === 1 &&
    weightCount(text) === weightCount(bare)
  ) {
    buckets.general.paper.add(bare);
  }

  const fields: SpecFields = {};
  readSize(main, fields);

  // No ปก / เนื้อใน anywhere = a single-sheet job: the team fills the inner fields.
  // With sections, paper / colour written outside them is not used.
  const cover = buckets.cover;
  const inner = sectioned ? buckets.inner : buckets.general;
  const paperCover = only(cover.paper);
  const paperInner = only(inner.paper);
  const coverColor = only(new Set([...cover.colour, ...whole]));
  const innerColor = only(new Set([...inner.colour, ...whole]));
  if (paperCover) fields.paperCover = paperCover;
  if (paperInner) fields.paperInner = paperInner;
  if (coverColor) {
    fields.coverColor = coverColor;
    const note = only(cover.note);
    if (note) fields.coverColorNote = note;
  }
  if (innerColor) {
    fields.innerColor = innerColor;
    const note = only(inner.note);
    if (note) fields.innerColorNote = note;
  }
  readFlags(main, fields);

  return { fields, summary: summarise(fields, sectioned) };
}

/** Spec fields read from one quotation line. Any input; never throws. */
export function specFromText(description: unknown): SpecFromText {
  if (typeof description !== 'string' || description === '') return EMPTY_SPEC;
  try {
    return read(description);
  } catch {
    return EMPTY_SPEC;
  }
}

/**
 * Spec of a draft unit: read only when the unit is exactly one quotation line
 * (single / split). A merged unit, an unknown line key or a missing snapshot
 * gives the empty spec.
 */
export function specForUnit(
  q: PeakQuotation | null | undefined,
  lineKeys: readonly string[] | null | undefined,
): SpecFromText {
  if (!q || !Array.isArray(q.lines) || !Array.isArray(lineKeys) || lineKeys.length !== 1) return EMPTY_SPEC;
  const line = q.lines.find((l) => l?.key === lineKeys[0]);
  return line ? specFromText(line.description) : EMPTY_SPEC;
}
