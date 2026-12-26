// lib/ai-quote/model.ts — the one place the quote engine's model is named.
// Read by the customer chat (LINE + Messenger: customer-deps.ts) and by the
// staff assistant in the dashboard (app/api/ai-quote/route.ts).
//
// History: Haiku 4.5 (2026-06-24) → Sonnet 5 (2026-07-02 — Haiku over-clarified
// and lost to soft defaults; Sonnet follows the assume-and-disclose spec) →
// Sonnet 5.5 (2026-10-08) → Sonnet 5.6 (2026-12-26, same price). Opus 5.5 was
// tried on the customer eval (2026-10-24): lower pass rate than Sonnet 5.5 at
// 2.2× the cost.
//
// Before this line moves: run the new id through eval/pp-customer with
// `--model` first. Sonnet 5.6 was not a drop-in for prompt v4 (two cases went
// from 2/2 to 0/2) and shipped together with prompt round v6.
//
// The request these models accept — thinking unset (adaptive; it cannot be
// turned off on Sonnet 5.6), effort pinned, no sampling parameters, no forced
// tool choice — is built in run.ts and pinned by tests/ai-quote-run.test.ts.
// The slip-vision gate uses a different model on purpose (VISION_MODEL in the
// LINE / Messenger routes).
export const QUOTE_MODEL = 'claude-sonnet-5-6';
