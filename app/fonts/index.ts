import localFont from 'next/font/local';

/**
 * ฟอนต์เก็บไว้ใน repo (ไม่ดึงจาก Google ตอน build) — ดู README.md ในโฟลเดอร์นี้
 *
 * ไฟล์ .woff2 คือ subset ชุดเดียวกับที่ `next/font/google` เคยดาวน์โหลด (ตรวจด้วย sha256
 * กับ build เดิม) และ weight / unicode-range ด้านล่างคัดจาก @font-face ที่ build เดิมสร้าง
 * → หน้าเว็บแสดงผลเหมือนเดิม.
 *
 * ทุก instance ประกาศ `font-family` เป็นชื่อจริง ('Anuphan' / 'Inter') ผ่าน `declarations`
 * → CSS ที่ได้คือ @font-face ตระกูลเดียว แยกไฟล์ตาม unicode-range เหมือนของ Google ทุกกฎ
 * และโค้ดที่เรียกชื่อฟอนต์ตรง ๆ (`font-family: Anuphan` ใน inline style / canvas) ยังใช้ได้.
 *
 * ข้อจำกัดของ next/font: ค่าทุกตัวใน localFont() ต้องเขียนเป็น literal ตรงนี้ (ใช้ตัวแปร /
 * loop ไม่ได้) และหนึ่งไฟล์ = หนึ่ง instance (ใส่ unicode-range ต่อไฟล์ในอาร์เรย์ `src` ไม่ได้).
 * ลำดับ instance = ลำดับใน stylesheet ของ Google — อย่าสลับ (ช่วงที่ซ้อนกัน กฎหลังชนะ).
 *
 * ไฟล์ที่ `preload: false` เบราว์เซอร์โหลดก็ต่อเมื่อหน้ามีตัวอักษรในช่วงนั้น.
 */

// ── Anuphan (Cadson Demak) — variable font ────────────────────────────────
export const anuphanThai = localFont({
  src: './anuphan-thai.woff2',
  weight: '100 700',
  style: 'normal',
  display: 'swap',
  variable: '--font-anuphan-thai',
  adjustFontFallback: false,
  declarations: [
    { prop: 'font-family', value: 'Anuphan' },
    {
      prop: 'unicode-range',
      value:
        'U+02D7, U+0303, U+0331, U+0E01-0E5B, U+200C-200D, U+25CC',
    },
  ],
});

export const anuphanVietnamese = localFont({
  src: './anuphan-vietnamese.woff2',
  weight: '100 700',
  style: 'normal',
  display: 'swap',
  variable: '--font-anuphan-vietnamese',
  preload: false,
  adjustFontFallback: false,
  declarations: [
    { prop: 'font-family', value: 'Anuphan' },
    {
      prop: 'unicode-range',
      value:
        'U+0102-0103, U+0110-0111, U+0128-0129, U+0168-0169, U+01A0-01A1, U+01AF-01B0, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+0329, U+1EA0-1EF9, U+20AB',
    },
  ],
});

export const anuphanLatinExt = localFont({
  src: './anuphan-latin-ext.woff2',
  weight: '100 700',
  style: 'normal',
  display: 'swap',
  variable: '--font-anuphan-latin-ext',
  preload: false,
  adjustFontFallback: false,
  declarations: [
    { prop: 'font-family', value: 'Anuphan' },
    {
      prop: 'unicode-range',
      value:
        'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF',
    },
  ],
});

export const anuphanLatin = localFont({
  src: './anuphan-latin.woff2',
  weight: '100 700',
  style: 'normal',
  display: 'swap',
  variable: '--font-anuphan-latin',
  adjustFontFallback: false,
  declarations: [
    { prop: 'font-family', value: 'Anuphan' },
    {
      prop: 'unicode-range',
      value:
        'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
    },
  ],
});

// ── Inter — variable font ─────────────────────────────────────────────────
export const interCyrillicExt = localFont({
  src: './inter-cyrillic-ext.woff2',
  weight: '100 900',
  style: 'normal',
  display: 'swap',
  variable: '--font-inter-cyrillic-ext',
  preload: false,
  adjustFontFallback: false,
  declarations: [
    { prop: 'font-family', value: 'Inter' },
    {
      prop: 'unicode-range',
      value:
        'U+0460-052F, U+1C80-1C8A, U+20B4, U+2DE0-2DFF, U+A640-A69F, U+FE2E-FE2F',
    },
  ],
});

export const interCyrillic = localFont({
  src: './inter-cyrillic.woff2',
  weight: '100 900',
  style: 'normal',
  display: 'swap',
  variable: '--font-inter-cyrillic',
  preload: false,
  adjustFontFallback: false,
  declarations: [
    { prop: 'font-family', value: 'Inter' },
    {
      prop: 'unicode-range',
      value:
        'U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116',
    },
  ],
});

export const interGreekExt = localFont({
  src: './inter-greek-ext.woff2',
  weight: '100 900',
  style: 'normal',
  display: 'swap',
  variable: '--font-inter-greek-ext',
  preload: false,
  adjustFontFallback: false,
  declarations: [
    { prop: 'font-family', value: 'Inter' },
    {
      prop: 'unicode-range',
      value:
        'U+1F00-1FFF',
    },
  ],
});

export const interGreek = localFont({
  src: './inter-greek.woff2',
  weight: '100 900',
  style: 'normal',
  display: 'swap',
  variable: '--font-inter-greek',
  preload: false,
  adjustFontFallback: false,
  declarations: [
    { prop: 'font-family', value: 'Inter' },
    {
      prop: 'unicode-range',
      value:
        'U+0370-0377, U+037A-037F, U+0384-038A, U+038C, U+038E-03A1, U+03A3-03FF',
    },
  ],
});

export const interVietnamese = localFont({
  src: './inter-vietnamese.woff2',
  weight: '100 900',
  style: 'normal',
  display: 'swap',
  variable: '--font-inter-vietnamese',
  preload: false,
  adjustFontFallback: false,
  declarations: [
    { prop: 'font-family', value: 'Inter' },
    {
      prop: 'unicode-range',
      value:
        'U+0102-0103, U+0110-0111, U+0128-0129, U+0168-0169, U+01A0-01A1, U+01AF-01B0, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+0329, U+1EA0-1EF9, U+20AB',
    },
  ],
});

export const interLatinExt = localFont({
  src: './inter-latin-ext.woff2',
  weight: '100 900',
  style: 'normal',
  display: 'swap',
  variable: '--font-inter-latin-ext',
  preload: false,
  adjustFontFallback: false,
  declarations: [
    { prop: 'font-family', value: 'Inter' },
    {
      prop: 'unicode-range',
      value:
        'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF',
    },
  ],
});

export const interLatin = localFont({
  src: './inter-latin.woff2',
  weight: '100 900',
  style: 'normal',
  display: 'swap',
  variable: '--font-inter-latin',
  adjustFontFallback: false,
  declarations: [
    { prop: 'font-family', value: 'Inter' },
    {
      prop: 'unicode-range',
      value:
        'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
    },
  ],
});

/**
 * className ของทุก instance — ใส่ที่ <html> หรือ <body> ใน app/layout.tsx.
 * ต้องอ้างถึงไว้เพื่อให้ @font-face ของทุกไฟล์ถูกรวมเข้า CSS (ตัวแปรที่ class นี้ประกาศไม่มีใครอ่าน —
 * ตัวแปรที่ tailwind.config.ts ใช้ประกาศใน app/globals.css)
 */
export const fontVariables = [
  anuphanThai.variable,
  anuphanVietnamese.variable,
  anuphanLatinExt.variable,
  anuphanLatin.variable,
  interCyrillicExt.variable,
  interCyrillic.variable,
  interGreekExt.variable,
  interGreek.variable,
  interVietnamese.variable,
  interLatinExt.variable,
  interLatin.variable,
].join(' ');
