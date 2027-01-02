# Penprinting Dashboard v2

`dashboard.penprinting.co` — Next.js 15 App Router dashboard ที่ค่อยๆ ย้าย feature มาจาก WordPress dashboard เดิม (`app.penprinting.co/production-monitoring`) แบบ **strangler pattern**

## ★ ก่อนแก้อะไร — อ่านไฟล์นี้ก่อน

1. **[dashboard-v2.md](dashboard-v2.md)** 📚 — comprehensive source of truth (stack, routes, auth, features, version history, deploy, lessons learned). Mirror ของ `monitoring.md` แต่สำหรับฝั่ง v2
2. **[NEXT-SESSION.md](NEXT-SESSION.md)** ⭐ — pick-up-here doc สำหรับ session ใหม่ (เสร็จแล้วอะไร/เหลืออะไร/decisions ที่ผ่านมา)
3. **[PATTERNS.md](PATTERNS.md)** — Reusable patterns ที่ค้นพบใน v2 (Apps Script, permissions, URL state, icons, forms, auto-sync, things-not-to-do)
4. **[AUDIT-BACKLOG.md](AUDIT-BACKLOG.md)** — running audit findings tracker (rounds + closed batches)
5. **[migration-plan-vercel-postgres.md](migration-plan-vercel-postgres.md)** — DB migration roadmap (planned, not started)
6. **[Tech-Roadmap-Status.md](../Tech-Roadmap-Status.md)** ใน workspace root — สถานะ migration phases ภาพรวม
7. **[../production-monitoring/monitoring.md](../production-monitoring/monitoring.md)** — WP source of truth + **shared infrastructure** (Sheet schema, security model, recurring lessons)

## Stack
- **Next.js 15** (App Router) + React 19 + TypeScript + Tailwind 3 _(migrated 2026-06-20, soak-stable 2026-06-27)_
- **Hosting**: Vercel auto-deploy ทุก `git push origin main`
- **GitHub**: `witsarutnook/penprinting-dashboard` (private)
- **Font**: Anuphan (Thai) + Inter (numerals) — **ไฟล์อยู่ใน repo** (`app/fonts/`, `next/font/local`; ย้ายจาก next/font/google 2026-12-03 เพราะ build ล้มแบบสุ่ม) — ดู `app/fonts/README.md`
- **Brand**: accent `#c8553d`

## Auth & sessions
- Cookie name: `pp_dashboard_v6` (separate from WP `pp_dashboard_auth_v5`)
- HMAC-SHA256 via Web Crypto API (Edge-compatible, works in middleware)
- 4 passwords mapped to roles via `DASHBOARD_AUTH_USERS` env (JSON map)

## Routes (post Phase 3.5.8)
| Route | Auth | Notes |
|---|---|---|
| `/` | open | Home with feature links |
| `/login` | open | HMAC cookie auth, rate-limit 5/5min |
| `/board` | any role | Kanban + URL filters (`?dept=` `?u=` `?q=`) + bulk-mode + auto-sync |
| `/analytics` | any role | KPIs + 4 charts (recharts), 60s ISR |
| `/calendar` | admin | Month grid + Bangkok TZ + mobile vertical list |
| `/archive` | admin | ค้นใบสั่งงานทุกปีจาก Postgres (ไม่จำกัด 12 เดือน) — §13 2026-09-05 |
| `/peak` | admin | เชื่อมต่อ Peak MCP + สถานะ + mapping ผู้สั่งงาน LINE — merged 2026-11-16 (PR #29) · ใช้ได้หลังตั้ง `PEAK_TOKEN_ENC_KEY` + db-migrate |

## API routes
| Route | Method | Auth | Purpose |
|---|---|---|---|
| `/api/auth/{login,logout}` | POST | open / cookie | Session management |
| `/api/jobs/add` | POST | admin+sales | Add standalone job (allocates nextId) |
| `/api/jobs/update` | POST | admin | Edit job fields |
| `/api/jobs/delete` | POST | admin | Hard delete |
| `/api/jobs/cancel` | POST | admin | Move to cancelled with reason |
| `/api/jobs/move-to-shipped` | POST | any | Mark shipped |
| `/api/jobs/forward` | POST | any | Atomic single forward (uses bulkForward(items=1)) |
| `/api/jobs/bulk-forward` | POST | any | 1-25 jobs/batch atomic |
| `/api/jobs/reassign` | POST | any | Same-dept staff swap |
| `/api/jobs/cowork` | POST | any | Set co-work list |
| `/api/orders/add` | POST | admin+sales | Create order + initial job + PIN |
| `/api/admin/peak/{connect,callback}` | GET | admin | OAuth กับ Peak MCP (PKCE, scope `mcp:read`) |
| `/api/admin/peak/{test,staff}` | POST | admin | ทดสอบอ่าน Peak / ลบ mapping LINE user → ผู้สั่งงาน |
| `/api/cron/peak-keepalive` | GET | `CRON_SECRET` | Cron `30 0 * * *` UTC: refresh token + health + แจ้งกลุ่ม ≤ 1/วัน (ข้ามเมื่อ flag ปิดหรือยังไม่เชื่อมต่อ) |

## Roadmap (current)
- Phase 3.1 ✅ — scaffold
- Phase 3.2 ✅ — Analytics port
- Phase 3.3 ✅ — Calendar port
- Phase 3.4 ✅ — Archive port
- Phase 3.5.1-3.5.8 ✅ + 3.5.5b/3.5.7b deferred — Kanban + write actions
- `/order` จาก Peak (LINE กลุ่มทีม → ใบสั่งงาน, ไม่มี AI) — ✅ merged เข้า `main` 2026-11-16 (PR #29, merge commit `a716b31`) · **🟢 เปิดใช้จริง 2026-11-17** (key + migrate + เชื่อม Peak 11/16 · group id 1 กลุ่ม + flag + redeploy 11/17 · refresh token พิสูจน์แล้ว) · "5 ใบล่าสุด" = เลขเอกสารมากสุดก่อน (`29957a2`) · smoke ในกลุ่มจริง: ดูสถานะรายข้อใน NEXT-SESSION 2026-11-17 — spec `docs/superpowers/specs/2026-11-14-peak-order-from-line-design.md`
- `/order` เติมช่องสเปกจากข้อความรายการ (กฎคำหลัก) — ✅ live 2026-11-18 · หมายเหตุของใบ = ทุกบรรทัดใต้บรรทัดชื่องาน (ตัดเฉพาะบรรทัดชื่องาน) — **การตัดบรรทัดที่ลงช่องครบ เลิกใช้ 2026-11-19** หลังผู้ตรวจอิสระรอบสองพบข้อมูลหายได้อีก 8 กลุ่ม · โค้ดของมันลบออกจาก repo 2026-11-21 (spec §13.7 · รายงาน `docs/superpowers/reviews/2026-11-19-peak-order-notes-rule-review-2.md`) · spec `docs/superpowers/specs/2026-11-18-peak-order-spec-from-text-design.md` · เพิ่มกฎใหม่ = เพิ่มแถวข้อความจริงใน `tests/peak-order-spec-from-text.test.ts` ให้ล้มก่อนเสมอ
- `/order` เติมช่อง PLATE จากช่างพิมพ์ + ถามเพลทใหม่/เก่า (ขั้น `plate`) — ✅ 2026-11-28 · spec `docs/superpowers/specs/2026-11-28-peak-order-plate-design.md`
- `/order` อ่านกระดาษที่เขียนโดยไม่มีคำว่า "กระดาษ" (บรรทัดที่ขึ้นต้นด้วยชื่อกระดาษ + แกรม · เติมได้เฉพาะช่องที่ว่าง) — ✅ 2026-12-02 · spec §14 ของ `docs/superpowers/specs/2026-11-18-peak-order-spec-from-text-design.md` · รายงานผู้ตรวจ `docs/superpowers/reviews/2026-12-02-peak-order-bare-paper-review.md`
- `/order` ช่องขนาด: อ่านขนาด A ที่เขียนซ้ำในวงเล็บ (`ขนาด A4 (210 x 297 มม.)` — รูปที่ BOBO เขียนตั้งแต่ 10 ธ.ค.) · ขนาดหลัง `ใส่` เว้นว่าง (`แฟ้ม ขนาดใส่ A4`) · `1/3 A4` ลงช่องเป็นข้อความ — ✅ 2026-12-19 · spec §15 ของ `docs/superpowers/specs/2026-11-18-peak-order-spec-from-text-design.md` · รายงานผู้ตรวจ `docs/superpowers/reviews/2026-12-19-peak-order-size-rules-review.md`
- Phase 2.3 — WP UI parity (sidebar + KPI bar + dept icon-headers + filter chips + inline bulk-mode) — Stage A+B+C ✅, Stage D in progress
- §13 Archive port ✅ (2026-09-05) — /archive อ่าน Postgres, Apps Script client ถอดแล้ว; §15 = คุณนุ๊กถอด env + archive deployment → ลบโปรเจกต์หลัง soak 7 วัน

## Dev
```bash
npm install
npm run dev              # localhost:3000
npm run type-check       # tsc --noEmit
npm run build            # before push
```

## Env vars (Vercel project)
- `POSTGRES_URL` — Neon (Vercel Storage) — source of truth ทุก read/write
- `DASHBOARD_AUTH_SECRET` — random ≥32 chars (cookie HMAC)
- `DASHBOARD_AUTH_USERS` — JSON map password → {role, user}
- `NEXT_PUBLIC_SENTRY_DSN` (optional) — error tracking
- `PEAK_ORDER_ENABLED` — `true` เปิด `/order` ในกลุ่ม LINE (ตั้งเป็น `true` แล้ว 2026-11-17; ไม่ตั้ง = ปิด) — ต้องครบทั้ง 3 ค่า (`PEAK_ORDER_ENABLED=true` + `PEAK_ORDER_GROUP_IDS` + `PEAK_TOKEN_ENC_KEY`) `/order` จึงเปิด; ตัวเดียวไม่พอ
- `PEAK_ORDER_GROUP_IDS` — LINE group id ที่อนุญาต คั่น comma (ตอนนี้ 1 กลุ่ม — กลุ่มที่มีแค่คุณนุ๊ก + กิ๊ฟ; การ์ดแสดงยอดเงิน ต้องทบทวนก่อนเพิ่มกลุ่มอื่น)
- `PEAK_TOKEN_ENC_KEY` — base64 ของ 32 random bytes (**Sensitive**) เข้ารหัส token Peak

## Source-of-truth files
| File | Owns |
|---|---|
| [lib/icons.tsx](lib/icons.tsx) | All outline SVG icons (no emoji) |
| [lib/staff-icons.tsx](lib/staff-icons.tsx) | Per-staff icon + color theming |
| [lib/board.ts](lib/board.ts) | STAFF map + computeBoard + filter logic |
| [lib/forward.ts](lib/forward.ts) | FW_TARGETS + RESTRICTED_TARGETS + validateForwardTarget |
| [lib/auto-sync.tsx](lib/auto-sync.tsx) | `broadcastWrite` (cross-tab BroadcastChannel) — useAutoSync retired 2026-06-03 |
| [lib/delta-sync.tsx](lib/delta-sync.tsx) | `useDeltaSync` + `mergeDelta` + `applyFullList` (sole auto-sync) |
| [lib/board-delta.ts](lib/board-delta.ts) | `loadBoardDelta` server loader (lists / fullLists modes) |
| [lib/archive-search.ts](lib/archive-search.ts) | `/archive` all-years search (normalize / escape / `searchArchiveOrders` / `archiveRowState`) |
| [lib/order-lock.ts](lib/order-lock.ts) | Edit-lock shipped/cancelled (`orderLockReason` / `orderLockMessage`) — ใช้ร่วมโดย `/orders/[id]/edit` + `/api/orders/update` (2026-09-05) |
| [lib/orders-create.ts](lib/orders-create.ts) | `createOrderFromForm` — ตรรกะสร้างออเดอร์ (ใช้ร่วมโดย `/api/orders/add` + `/order` LINE) |
| [lib/postgres-write.ts](lib/postgres-write.ts) `updateOrderInPostgres` | จุดเดียวที่เขียน snapshot ของใบ (`raw_data` / `details` / สำเนาใน `raw`) — **เครื่องหมาย Peak (`raw_data.peak`) และ PIN (`raw_data.pin`) เป็นของเซิร์ฟเวอร์**: เก็บค่าที่อยู่ในแถวเสมอ ไม่รับจากผู้เรียก; `/api/orders/add` ทิ้ง `peak` จาก body (2026-11-21 · PIN 2026-11-27 · PATTERNS §12.6). PIN ใส่ลง snapshot ที่มีอยู่เท่านั้น — ตัวอ่านเลือก `rawData` ก่อน `details`, `{pin}` ที่สร้างจากความว่างจะบังสเปก. key ของเซิร์ฟเวอร์ตัวใหม่ใน JSON ก้อนนี้ต้องเก็บที่ฟังก์ชันนี้ด้วย ไม่งั้นหายตอนแก้ไขใบ |
| [lib/order-edit-nav.ts](lib/order-edit-nav.ts) | ลิงก์ไปหน้าแก้ไขใบ + หน้าที่กลับไป — **หน้า `/orders/[id]/edit` เป็นที่เดียวที่แก้ไขใบ** (ปุ่ม "แก้ใบสั่ง" บนการ์ดพามาที่นี่ด้วย `?from=board`; ห้ามเปิด `OrderForm` แก้ไขด้วยใบ slim ของบอร์ดอีก — 2026-11-27) |
| [lib/safe-next-path.ts](lib/safe-next-path.ts) | ปลายทางหลัง login จาก `?next=` — เฉพาะหน้าเว็บของเราเอง (ไม่ใช่เว็บอื่น / `javascript:` / `/api/…`); คืนค่าตามที่รับมา ไม่ใช่ที่ parser จัดรูปใหม่ (PATTERNS §2.6) |
| [lib/sentry-scrub.ts](lib/sentry-scrub.ts) | ตัด cookie / Authorization / body ออกจากทุก event ที่ server + edge ส่ง Sentry (ต่อใน `sentry.server.config.ts` + `sentry.edge.config.ts` — ห้ามถอด hook; PATTERNS §6.5) |
| [lib/ai-quote/model.ts](lib/ai-quote/model.ts) | ชื่อรุ่นของตัวตีราคา AI — ที่เดียว ใช้ร่วมโดยน้อง PP ฝั่งลูกค้า (LINE + Messenger) และผู้ช่วยในแดชบอร์ด (`claude-sonnet-5-6` ตั้งแต่ 2026-12-26). **ก่อนเปลี่ยนรุ่น: รัน `eval/pp-customer` ด้วย `--model <รุ่นใหม่>` ก่อนแตะบรรทัดนี้** — Sonnet 5.6 ไม่ใช่ drop-in ต้องปรับ prompt 4 กฎ (PATTERNS §11.7). ตัวอ่านสลิปใช้รุ่นอื่นโดยตั้งใจ (`VISION_MODEL` ใน route ของ LINE / Messenger) |
| [lib/ai-quote/customer-triggers.ts](lib/ai-quote/customer-triggers.ts) | ตัวจับที่ตัดสินว่าน้อง PP ส่งต่อทีมงานเมื่อไหร่ + ข้อความตายตัวของทุกทาง. **ลูกค้าถูกบอกว่าทีมจะติดต่อ = ทีมต้องได้รับแจ้งในเทิร์นนั้น**: มีสองข้อความที่แจ้งทีม — วลี "ส่งต่อทีมงาน" (②) และข้อความรับเรื่องสั่งงาน `CUSTOMER_REPLY.order_intent` (④ ส่งเอง · ⑤ เมื่อ model ตอบมา) + ตาข่าย `detectCallbackPromise` เมื่อ model สัญญาเองว่าจะติดต่อกลับ. prompt (`prompt-customer.ts`) pin ข้อความทั้งสอง และห้ามสัญญาที่อื่น — แก้ข้างใดข้างหนึ่งต้องแก้อีกข้าง + เทสต์ (`tests/ai-quote-customer-triggers.test.ts` · `-prompt-customer` · `-webhook-router`). **ก่อนแก้ regex ของตัวจับ: census บน `ai_quote_sessions` ก่อน/หลัง; หลังแก้: `eval/pp-customer/regrade.mjs` ทุก variant** (grader ใช้ตัวจับชุดนี้ แต่ไฟล์นี้ไม่อยู่ใน harness set) — 2027-01-02 · PATTERNS §11.8 |
| [lib/peak/token-store.ts](lib/peak/token-store.ts) | token Peak เข้ารหัส + single-flight refresh (PATTERNS §12.1) |
| [lib/peak/mcp-client.ts](lib/peak/mcp-client.ts) · [read.ts](lib/peak/read.ts) | Peak MCP client + ทูลอ่าน 3 ตัว (`get_quotation`/`list_quotation`/`search_contacts`) |
| [lib/peak-order/db.ts](lib/peak-order/db.ts) · [handler.ts](lib/peak-order/handler.ts) | gate/claim ร่าง `/order` + state machine (PATTERNS §12.2) — เจ้าของ claim ใน `peak_order_links.draft_id` = หนึ่งความพยายาม (`<draftId>:<random>`) ไม่ใช่ร่าง; release / finalize แตะได้เฉพาะแถวของความพยายามที่เรียก (2026-11-28) |
| [lib/peak-order/plate.ts](lib/peak-order/plate.ts) | ตารางเดียว: ช่างพิมพ์ที่เลือกใน `/order` → ถามอะไรต่อ (ขั้น `plate`) → ช่อง "PLATE / การพิมพ์" ของใบ (ขนาดตามช่าง · เพลทใหม่/เก่า · Copyprint/Inkjet/Print Digital). ตัวถอดปุ่ม, การ์ด, state machine และ `buildOrderBody` อ่านตารางนี้ทั้งหมด — **ห้ามเขียนขนาดเพลทหรือตัวเลือกของช่างที่อื่น**. เพิ่มช่างพิมพ์ใน `STAFF.print` ต้องเพิ่มแถวที่นี่ (มีเทสต์บังคับ). ไม่แน่ใจ = ว่าง (PATTERNS §12.7) — 2026-11-28 |
| [lib/peak-order/spec-from-text.ts](lib/peak-order/spec-from-text.ts) | กฎคำหลัก: ข้อความรายการใบเสนอราคา → ช่องสเปกในฟอร์ม + บรรทัด "สเปกที่อ่านได้" บนการ์ด LINE (ไม่มี AI · ไม่แน่ใจ = ว่าง · PATTERNS §12.5) — 2026-11-18 · โค้ดตัดบรรทัดสเปกออกจากหมายเหตุ (`linesReadFrom()`) **ลบแล้ว 2026-11-21** — ชุดสุดท้ายอยู่ใน git ที่ `13aea63`; เงื่อนไขของการทำใหม่อยู่ใน spec §13.7 (ห้ามเปิดใช้ด้วยเทสต์ของผู้เขียนอย่างเดียว) · **2026-12-02**: กระดาษที่ไม่มีคำว่า "กระดาษ" อ่านเฉพาะตามเงื่อนไขของ spec §14 และเติมได้เฉพาะช่องที่ว่าง — ชื่อกระดาษเขียนที่เดียว (`BARE_NAMES`); เพิ่มชื่อ = แถวข้อความจริงล้มก่อน + ผู้ตรวจอิสระก่อนเสนอและก่อน push · **2026-12-19**: กฎขนาด 3 ข้อของ spec §15 (ขนาด A เขียนซ้ำในวงเล็บ · `ใส่` · `1/3 A4`) — ก่อนแก้กฎขนาด รันข้อความจริงของร่าง `/order` จาก Postgres ผ่านตัวอ่านก่อน/หลัง (วิธีอยู่ใน PATTERNS §12.5 ข้อ 8) |
| [components/nav-config.ts](components/nav-config.ts) | Sidebar + bottom-nav source of truth |
| [components/dashboard-shell.tsx](components/dashboard-shell.tsx) | Layout wrapper |

## Subagent ที่ใช้กับ project นี้
- `penprinting-deployer` — ที่ push เพราะ Vercel auto-deploys, แต่ผ่าน slash command `/deploy` ก็ได้
- `penprinting-auditor` — ตรวจบักหลังแก้ feature
- ไม่ใช้ `penprinting-data-doctor` (Sheet ตัวเดียวกับ WP — ใช้กับ production-monitoring แทน)
