prompt v5 with the no-context rule narrowed, on `claude-sonnet-5-6` — the last round (the owner's stop rule: pass = ship, fail = stay on Sonnet 5.5, no further rounds)
- base: v7 (see v7/change.md) — same labels, grader, judge, 82 cases
- prompt edit: v7's two sentences ("ชนิดงานต้องมาจากคำที่ลูกค้าพิมพ์… ห้ามเดาชนิดงานจากคำบอกคุณสมบัติ…" + the follow-up example) are replaced by one, scoped to the case it was written for: "ข้อความแรกของบทสนทนาที่ถามต่อจากงานที่ไม่มีในบทสนทนานี้ และไม่มีทั้งชนิดงาน ขนาด และจำนวน (เช่น "แล้วถ้าไม่เคลือบล่ะ") = ยังไม่รู้ชนิดงาน → ตอบ template นี้ ห้ามเรียกเครื่องมือ". The blanket ban is gone (a test pins its absence)
- gate, written before the run:
  1. the two cases this sentence sits between — s97-t0 (lone follow-up → template) and s33-t0 (spec list with no product word → nearest-paper question) — are run 6 times each; each must pass at least 5 of 6
  2. over the standard 2 reps × 82 cases: no case at 0/2, and no case below its v4 (Sonnet 5.5, production) score whose miss traces to this round's or an earlier round's prompt edit; at most one 1-rep miss elsewhere (v4 itself shipped with one)
  3. prices 164/164
- approval: delegated run by Claude (the owner chose "แก้ประโยคให้แคบลง ทดสอบอีกรอบ", which named this), sha 373682029060; the approval run was the two sensitive cases × 6 reps
- result 2026-12-26 (172 rows = 164 standard + 8 extra reps of the two sensitive cases, 0 errors, 0 truncated, every stop `end_turn`, $4.48 incl. judge / app $1.39):
  - gate 1: s97-t0 6/6 (the template every time) · s33-t0 6/6 (the nearest-paper question every time)
  - gate 2: standard reps pass 164/164 (v4, Sonnet 5.5 in production, regraded: 159/164) — no case at 0/2, no case below its v4 score, no failing rep at all; paired v8−v4 +3.0 pts CI [−0.5, 6.6], better on 3 (s103-t10, s106-t4, s92-t4), worse on 0
  - gate 3: prices 164/164 · also outcome, tool_spec, format, asks 164/164 · judge_concise 164/164 (v4 153), judge_missing 163/164, judge_register 164/164
  - latency median 3.0s (v4 3.3s) · p90 4.2s (5.2s) · max 8.2s (9.1s) · app cost per turn ×1.02
- gate PASSED → shipped: `QUOTE_MODEL = 'claude-sonnet-5-6'` (lib/ai-quote/model.ts) with prompt v5 (four rules over v4: cream inner paper → Green Read 75 quoted at once · several designs → price per design, no grand total · a corrected price does not repeat the old figure · a lone context-free follow-up → the template)
- staff assistant (not covered by this eval; shares the model): four ordinary asks run once each on 5.6 and on 5.5 with the staff prompt — same tool calls and the same figures on both (flyer 4.77625 · namecard 300/box, 900 · book 67.5, 13,500 · two designs 8.77625, 4,388.125 each)
- spend of the whole model round (v5–v8 incl. pilots): $17.6
