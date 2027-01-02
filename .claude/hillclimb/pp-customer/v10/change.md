prompt v7 on `claude-sonnet-5-6`: v9's order-received reply, with the acknowledgement clause narrowed — the one further round the stop rule allows
- base: v9 (see v9/change.md) — same cases (97), grader, judge, model. Labels: the `ปก` regex fix of s27-t0 / s42-t0 made after v9 (v8 and v9 regraded, `regrade-2027-01-02.txt`)
- why: on s23-t2 (the customer answers "โอเค" to a price) v9 re-ran `compute_quote` and re-announced the price in 2 of 6 reps; the shipped prompt did so in 0 of 6. An acknowledgement is not a request for a price
- prompt edit, one clause in the section "เมื่อลูกค้าจะสั่งงานจริง": "ถามข้อมูลล่วงหน้าก่อนตัดสินใจ หรือแค่รับทราบราคา = ตอบสั้น ๆ" → "ถามข้อมูลล่วงหน้าก่อนตัดสินใจ = ตอบสั้น ๆ · แค่รับทราบราคา = ตอบรับสั้น ๆ ไม่เรียกเครื่องมือ ไม่แจ้งราคาซ้ำ". Nothing else changed
- gate, written before the run (v9's gate, plus the case this edit is for):
  1. six cases are run 6 times each — the three edge cases of v9 (s219-t8, s203-t2, synth-namecard-pick-option) and the three acknowledgement cases (s23-t2, s154-t10, s167-t6); each must pass at least 5 of 6
  2. over the standard 2 reps × 97 cases: no case at 0/2 · none of the 82 earlier cases below its v8 score with a miss that traces to this round's edits · at most one 1-rep miss elsewhere
  3. prices 194/194
  4. in the 91 cases not labelled `order`: no row that comes out as `order`
- stop rule: this is the last round. The gate fails → stop; the prompt stays at the shipped text and only the router changes ship (safety net, refusal text, price-table reset)
- approval: delegated run by Claude, as for v9 (the owner's choice covered one fix round)
- result 2027-01-02 (218 rows = 194 standard + 24 extra reps of the six sensitive cases, 0 errors, 0 truncated, every stop `end_turn`, $5.67 incl. judge / app $1.73):
  - gate 1 PASSED: s219-t8 6/6 · s203-t2 6/6 · synth-namecard-pick-option 6/6 · s23-t2 6/6 (v9: 4/6) · s154-t10 6/6 · s167-t6 6/6
  - gate 2 PASSED: standard reps 194/194 — no case at 0/2, none at 1/2, none of the 82 earlier cases below its v8 score (164/164 on both)
  - gate 3 PASSED: prices 194/194 · also outcome, tool_spec, format, asks 194/194 · judge_missing 194/194 (v8 192) · judge_concise 191/194 (v8 191) · judge_register 194/194
  - gate 4 PASSED: no row outside the six order cases comes out as `order`. On the six order cases sales are notified in 16/16 rows and the reply is exactly the pinned sentence in 16/16
  - against v8 on the same 97 cases (v8 = shipped prompt; its 15 new-case rows were run today): 181/194 → 194/194. Better on 7 (the six order cases 0/2 → 2/2 each, synth-sendfile-first 1/2 → 2/2), worse on 0
  - latency: the 15 new cases, both prompts run today — median 2.6s (v8 2.9s). The 82 earlier cases — median 4.3s today against 3.0s for v8's rows, which were run on 2026-12-26; v9, also run today, 4.0s. Output tokens per turn 319 (v8 312) and tool calls per turn unchanged, so the difference is the day, not the prompt — not re-measured by running the shipped prompt again today on those 82 cases
- census of the router's final detector over every customer-chat reply in production (556 assistant turns, 200 chats, read-only SQL): it fires on 87 — 77 hand-off turns the router already escalated, 1 canned order reply, and 9 turns that notified nobody at the time (chats 23, 53, 70, 92, 107, 120, 149, 203, 219). All nine told the customer the team would call back. No turn among the 556 fires without such a promise
- gate PASSED → shipped: prompt v7 text (the order-received reply + the narrowed acknowledgement clause) with the router changes (trigger ⑤ and its safety net, the refusal hand-off spelling, the price-table reset of the rounds counter)
- spend of the round (v8 before-numbers and extra reps $2.60 · v9 $5.42 · v10 $5.67): $13.7 — the owner was told about $6 for the first three runs and about $5 more for the fix round
