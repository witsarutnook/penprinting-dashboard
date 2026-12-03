# Fonts — เก็บใน repo

| ไฟล์ | ฟอนต์ | subset | ขนาด | preload |
|---|---|---|---|---|
| `anuphan-thai.woff2` | Anuphan v6 | thai | 19 KB | ✓ |
| `anuphan-vietnamese.woff2` | Anuphan v6 | vietnamese | 8 KB | — |
| `anuphan-latin-ext.woff2` | Anuphan v6 | latin-ext | 23 KB | — |
| `anuphan-latin.woff2` | Anuphan v6 | latin | 34 KB | ✓ |
| `inter-cyrillic-ext.woff2` | Inter | cyrillic-ext | 25 KB | — |
| `inter-cyrillic.woff2` | Inter | cyrillic | 18 KB | — |
| `inter-greek-ext.woff2` | Inter | greek-ext | 11 KB | — |
| `inter-greek.woff2` | Inter | greek | 19 KB | — |
| `inter-vietnamese.woff2` | Inter | vietnamese | 10 KB | — |
| `inter-latin-ext.woff2` | Inter | latin-ext | 83 KB | — |
| `inter-latin.woff2` | Inter | latin | 47 KB | ✓ |

ทุกไฟล์เป็น variable font (แกน wght) — ประกาศ weight ไว้ที่ `100 700` (Anuphan) และ `100 900` (Inter) เท่ากับที่ `next/font/google` เคยประกาศ.

**ที่มา**: ไฟล์ subset ที่ Google Fonts เสิร์ฟให้ `next/font/google` — คัดลอกจาก `.next/static/media/` ของ build เดิม แล้วตรวจ sha256 ว่าเป็นไฟล์เดียวกับที่ production ใช้ (ย้าย 2026-12-03). ไฟล์ที่ไม่ preload จะถูกโหลดก็ต่อเมื่อหน้ามีตัวอักษรในช่วงนั้น.

**License**: SIL Open Font License 1.1 ทั้งสองตระกูล — Anuphan © Cadson Demak · Inter © The Inter Project Authors. อนุญาตให้เผยแพร่ไฟล์ฟอนต์พร้อมเว็บได้.

## ทำไมไม่ใช้ `next/font/google`

2026-12-02 `next build` ล้มแบบสุ่มด้วย `TypeError: Cannot read properties of null (reading '1')`
ที่ `@next/font/dist/google/loader.js` — Google Fonts ตอบ stylesheet ของ Anuphan สองแบบสลับกัน
แบบหนึ่ง URL ไฟล์เป็น `fonts.gstatic.com/l/font?kit=…` (ไม่มีนามสกุล) ซึ่ง Next 15 อ่านไม่ได้.
เก็บไฟล์ไว้เองแล้ว build ไม่ต้องต่อเน็ตไป Google อีก (deploy ไม่ล้มเพราะ Google).

## โครงสร้าง

- `index.ts` — `localFont()` หนึ่ง instance ต่อหนึ่ง subset; ใส่ `font-family` (ชื่อจริง 'Anuphan' / 'Inter') และ `unicode-range` ผ่าน `declarations` → ได้ @font-face ตระกูลเดียวแยกไฟล์ตามช่วงตัวอักษร เหมือน CSS ของ Google
- `app/globals.css` — ประกาศตัวแปรที่ `tailwind.config.ts` ใช้ (`'Anuphan', 'Anuphan Fallback'` ฯลฯ) + ประกาศ `Anuphan Fallback` / `Inter Fallback` (Arial ปรับ metrics ให้ข้อความไม่กระโดดตอนฟอนต์จริงโหลดเสร็จ — ค่าเดียวกับที่ `next/font/google` เคยสร้าง)
- **ลำดับ instance ใน `index.ts` ห้ามสลับ** (thai → vietnamese → latin-ext → latin): ตัวอักษรที่อยู่ในหลาย subset ต้องได้ไฟล์เดียวกับที่ Google เคยเลือกให้ (กฎที่ประกาศทีหลังชนะ)
- ชื่อตระกูลคือ `Anuphan` / `Inter` ตรงตัว — โค้ดที่เขียน `font-family: Anuphan` เอง (inline style, canvas, SVG) ใช้ฟอนต์ชุดนี้ได้

## อัปเดตฟอนต์

จะเปลี่ยนเวอร์ชัน: ดาวน์โหลด subset ใหม่จาก Google Fonts แทนไฟล์เดิม อัปเดต `unicode-range` ใน `index.ts` ให้ตรงกับ CSS ของ Google
แล้วเทียบความกว้างของข้อความตัวอย่าง (ไทย / อังกฤษ / ตัวเลข ที่น้ำหนัก 400–700) ก่อน/หลังให้เท่ากัน.
โปรเจกต์อื่นของ Penprinting ใช้ไฟล์ชุดเดียวกัน (`penprinting-web` · `penprinting-dashboard` · `print-calculator-next` · `penprinting-cards`) — อัปเดตให้ครบทุกที่.
