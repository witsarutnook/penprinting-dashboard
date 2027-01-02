# น้อง PP customer-flow eval (`eval/pp-customer/`)

วัด **เทิร์นเดียว** ของน้อง PP (prompt ลูกค้า `lib/ai-quote/prompt-customer.ts`) บนบทสนทนาจริงจาก prod:
แต่ละเคส = ประวัติแชตจริงก่อนหน้า (history) + ข้อความลูกค้า 1 ข้อความ → รัน `runQuoteTurn` ของแอปจริง
(tool `compute_quote` → calc API, `send_price_table`) แล้วให้คะแนนเทิร์นนั้น

## รัน

```bash
# 1) calc API local (tool ของแอป) — preview_start "calc-dev" หรือ:
#    (cd ../print-calculator-next && QUOTE_API_TOKEN=test npx next dev -p 3100)
# 2) key ใน .env.eval.local (gitignored):  ANTHROPIC_API_KEY=sk-ant-...
# 3) baseline (รอบแรก: Sonnet 5.5 — production ตั้งแต่ 2026-12-26 คือ Sonnet 5.6, ดู Round 4):
node --env-file=.env.eval.local --import tsx --conditions=react-server \
  eval/pp-customer/run-eval.mjs --flow .claude/hillclimb/pp-customer \
  --variant baseline --model claude-sonnet-5-5 --reps 2
# 4) variant (เช่น Opus 5.5):
node --env-file=.env.eval.local --import tsx --conditions=react-server \
  eval/pp-customer/run-eval.mjs --flow .claude/hillclimb/pp-customer \
  --variant v1 --model claude-opus-5-5 --reps 2
# 5) รายงาน:
node eval/pp-customer/build-report-lite.mjs .claude/hillclimb/pp-customer/
```

ครั้งแรก (หรือหลังแก้ไฟล์ใน `_state.json.harness_paths`) runner จะหยุดและขอให้ **คน** รันด้วย
`--approve-harness` หนึ่งครั้ง — เป็นตัวตรวจจับว่า harness/prompt เปลี่ยนตั้งแต่รอบที่ approve

## ไฟล์

| ไฟล์ | หน้าที่ |
|---|---|
| `run-eval.mjs` | harness จาก Claude API skill scaffold (resume · backoff · ceiling · served-model assert · errors sidecar) — ไม่แตะ |
| `impl.mjs` | ส่วนของแอป: `loadCases` / `runCase` (เรียก `runQuoteTurn` จริงผ่าน client ที่บันทึกทุก round) / `gradeHard` (กฎแข็งด้วยโค้ด) / กรรมการ Fable 5.1 (structured output) |
| `cases.json` | เคส (ประวัติจริงจาก prod, mask ข้อมูลติดต่อแล้ว) + label `expected` ที่คุณนุ๊ก sign-off |
| `selftest.mjs` | oracle / null / known-bad ของ grader — ฟรี รันก่อนทุกครั้งที่แก้ grader |
| `build-candidates.mjs` | export → candidate turns สำหรับคัด/label |
| `build-report-lite.mjs` | ตัวสร้าง `report.html` (copy จาก skill ให้รันได้โดยไม่ต้องลง skill) |
| `.claude/hillclimb/pp-customer/` | ผลรัน: `_state.json` (metrics/perf/harness) · `baseline/`, `v1/` … (`results.jsonl`, `traces/`, `errors.jsonl`) |

## Metrics (ต่อเคส, binary)

กฎแข็ง (โค้ด): `pass` = ทุกข้อด้านล่างผ่าน · `outcome` (quote/ask/escalate/template/table ตรง label) · `tool_spec` (เรียก `compute_quote` ด้วยสเปกที่คาด ไม่เรียกมั่วบนเทิร์นที่ต้องถาม) · `prices` (ทุก "N บาท" ในคำตอบมาจากผล tool ของเทิร์นนี้) · `format` (ไม่มี markdown · มี VAT note + disclaimer เมื่อตีราคา · วลีส่งต่อเฉพาะตอนส่งต่อจริง · 📊 เฉพาะเมื่อส่งตาราง) · `asks` (regex ห้ามถาม/ต้องถามต่อเคส) · `refused`

กรรมการ (Claude Fable 5.1 — อิสระจากทั้ง Sonnet/Opus ที่เทียบ): `judge_missing` ถามเฉพาะที่ขาดจริง · `judge_concise` กระชับ · `judge_register` ภาษาสุภาพแบบร้าน ไม่มีศัพท์ภายใน

Perf: `latency_s` (ทั้งเทิร์นรวม tool) · `tool_calls` · `rounds` · `out_chars` · `out_lines` · usage → cost คำนวณตอนสรุป

## Round 2 (2026-11-04/05) — prompt v2 → v3

ปิดช่องว่าง prompt จากรอบ 1 (ขนาด A6/B5 · เข้าเล่ม · เวลาผลิต/ค่าส่ง · รูปแบบคำตอบ): relabel เคสเดิม + เพิ่ม synthetic 9 เคส (ขนาด · เข้าเล่ม · เวลาผลิต) → **77 เคส** (154 แถว/variant, Sonnet 5.5 × 2 reps). ลำดับ: แก้ grader (ค่าคงที่ context-bound + line-bound, format ห้าม "ระบบ"/ขีดต้นบรรทัด) → `regrade.mjs` baseline+v1 → baseline 9 เคสใหม่ด้วย prompt เดิม (approve #1) → v2 (pilot approve #2) → v3 (pilot approve #3) → full run. ผล: baseline (regraded) **125/154 (81.2%)** → v2 151/154 (gate ตก: paired regression s75-t0, กฎอาร์ตมันของใบปลิวรั่วเข้าหนังสือ) → **v3 153/154 (99.4%)** paired +18.2 จุด CI [9.7, 26.7] · prices/format/asks 154/154 · hard regressions = [] → ship v3. Cost v3 ≈ $4.54/รอบ (baseline $5.20). `.claude/hillclimb/pp-customer/v3/change.md` มีตัวเลขกรรมการ. ⚠️ หลังแก้ grader ใน `0942c0c` sha harness ใน `_state.json` stale — รอบหน้าต้องให้คนรัน `--approve-harness` พร้อม flag เต็ม (`--variant … --model claude-sonnet-5-5 --reps 2`; มันรัน eval ต่อด้วย). ที่ defer: เคสโปสการ์ด A6 / ปฏิทินสันห่วง / synonym สันกาว-เย็บแม็กกลาง / "ตกใบละเท่าไหร่" (ดู NEXT-SESSION 2026-11-04 Pending ข้อ 4).


## Round 3 (2026-11-09) — prompt v3 → v4

ที่มา: แชต LINE จริง 11/09 — ลูกค้าถาม "พิมพ์ มากกว่า 1000 ใบ ลดราคามั้ยคะ" หลังได้ราคาใบปลิว → v3 อ่านเป็นขอส่วนลด → วลีส่งต่อ → router ปิดโหมด AI → คำถามถัดไป "ถ้า พิมพ์ 2000 ใบราคาเท่าไหร่" ต้องให้คนตอบ ทั้งที่ `compute_quote` คิดตามจำนวนได้อยู่แล้ว. แก้ prompt จุดเดียว (หัวข้อ "ถามราคาตามจำนวน ≠ ขอส่วนลด"): มีจำนวนใหม่ → เรียก tool สเปกเดิม · ไม่มีจำนวน → ประโยคคงที่ถามจำนวน (ชี้ "คุยกับทีมงาน" สำหรับส่วนลดพิเศษ · ห้ามมีวลีส่งต่อ) · ขอลดเฉย ๆ + นามบัตรทุกแบบ ยังส่งต่อ. เพิ่ม synthetic 5 เคส → **82 เคส** (164 แถว/variant). ลำดับ: baseline 5 เคสใหม่ด้วย prompt v3 (approve #1 `8eb283dcd29a`) → prompt v4 → pilot 9 เคส = เป้า 5 + guard 4 จากกฎข้างเคียง (s27-t4 ขอลดเฉย ๆ · s32-t2 · s47-t4 ราคาตามจำนวน · synth-leadtime-followup ประโยคคงที่) (approve #2 `51054697297f`) 18/18 → full run (resume ข้าม pilot). ผล: baseline **131/164 (79.9%)** → **v4 163/164 (99.4%)** paired +19.5 จุด CI [11.4, 27.6] · better 19 / worse 0 · เป้า noqty 0/2→2/2, qty+คำว่า "ลดราคา" 0/2→2/2, อีก 3 เคส 2/2 คงเดิม · เคสตกเดียว s106-t4 rep0 (คำ "ระบบ" ในประโยคส่งต่อปกแข็ง — นอก v4 edit, ตระกูลเดียวกับ M4 ที่ defer) · s28-t2 ที่ v3 flake กลับมา 2/2 → **ship v4**. Cost ≈ $5.04/รอบ รวมกรรมการ (app $1.69). รายละเอียดใน `.claude/hillclimb/pp-customer/v4/change.md`. บทเรียนใน PATTERNS §11.6.

## Round 4 (2026-12-26) — ย้ายรุ่น Sonnet 5.5 → Sonnet 5.6 (v5 → v8)

ที่มา: คุณนุ๊กขอปรับน้อง PP ตามรุ่นใหม่. ลำดับที่ใช้ (ใช้ซ้ำได้กับรุ่นถัดไป):

1. **รันรุ่นใหม่ด้วย `--model` ก่อนแตะโค้ด** — harness sha ไม่เปลี่ยน จึงไม่ต้อง approve: `--variant v5 --model claude-sonnet-5-6 --reps 2` (prompt เดิม) → เทียบกับ variant ที่ ship ล่าสุดด้วย `node eval/pp-customer/summarize.mjs <flow> --vs v4`
2. v5 (prompt v4 บน 5.6) **ไม่ผ่านแบบเปลี่ยนได้เลย**: 158/164 เทียบ 163/164 — สองเคส 2/2 → 0/2 (คูณราคารวมข้ามแบบเอง · ตีราคากระดาษครีมโดยไม่ถามยืนยัน)
3. คุณนุ๊กตัดสินนโยบายกระดาษครีม (ตีราคาเลยด้วย Green Read 75 แล้วบอกที่มา) → แก้ label 3 เคส + `regrade.mjs --write` ทุก variant (`regrade-2026-12-26.txt`): v4 = 159/164 · v5 = 161/164
4. prompt 3 รอบ: v6 (กฎ 3 ข้อ) 162/164 แต่ s97-t0 2/2 → 0/2 · v7 (+ กฎห้ามเดาชนิดงาน แบบกว้าง) 163/164 แต่ s33-t0 2/2 → 1/2 จากกฎนั้นเอง · **v8 (กฎข้อ 4 แบบแคบ) 164/164** — เกณฑ์ผ่านเขียนไว้ใน `v8/change.md` ก่อนรัน, สองเคสอ่อนไหววัด 6 รอบ (6/6 ทั้งคู่)
5. ship: `QUOTE_MODEL = 'claude-sonnet-5-6'` (`lib/ai-quote/model.ts`) + prompt v5

ค่าใช้จ่ายทั้งรอบ $17.6 (4 full runs + pilots). รายละเอียดต่อ variant อยู่ใน `.claude/hillclimb/pp-customer/v5…v8/change.md`.

**ผู้ช่วยตีราคาในแดชบอร์ด (staff prompt) ใช้รุ่นเดียวกันแต่ไม่อยู่ในชุดนี้** — ตอนย้ายรุ่นเช็คด้วยมือ 4 คำถาม เทียบ 5.5 กับ 5.6 (ตัวเลขเท่ากัน).

## Round 5 (2027-01-02) — ข้อความรับเรื่องสั่งงาน (v9 → v10)

ที่มา: แชตจริง 2026-12-29 — ลูกค้าถาม "วันนี้สามารถสั่งงานได้เลยมั้ยคะ" น้อง PP ตอบว่าทีมขายจะติดต่อกลับ แต่ router ไม่ได้แจ้งทีม (แจ้งเฉพาะเมื่อข้อความลูกค้าตรง `detectOrderIntent`). census 556 ข้อความตอบ: สัญญาว่าจะติดต่อกลับโดยไม่แจ้งใคร 9 ครั้งตั้งแต่ ก.ค.

- **outcome ใหม่ `order`** — `outcomeOf` เรียก `detectModelOrderIntent` ของ router (ข้อความรับเรื่อง หรือคำสัญญาติดต่อกลับแบบไม่มีเงื่อนไข) หลัง `escalate` ก่อน `quote`. เคส `order` ต้องขึ้นต้นด้วยข้อความรับเรื่อง (`mustAsk: ["รับเรื่องแล้วค่ะ"]`) และไม่ถามต่อ (`mustNotAsk: ["(?<!นะ)คะ", "\\?"]`). เทิร์นที่ไม่ใช่ `order` แต่ออกมาเป็น `order` = format ตก (ปิดโหมด AI)
- **82 → 97 เคส** (tag `order-intent`): พร้อมสั่ง 6 · ไม่ใช่การสั่ง 9 (รับทราบ · ถามล่วงหน้า · ยังไม่มีราคา · เลือกตัวเลือก · เปลี่ยนจำนวน). 8 เคสมาจากแชตจริง — ข้อความตรวจด้วย md5 จาก Postgres
- **ลำดับ**: ผู้ตรวจอิสระอ่านก่อนรัน → ตัวเลขก่อนแก้ของเคสใหม่บน prompt ที่ ship เข้า `v8` (17/30; เคสพร้อมสั่ง 0/12 ทุกแถวเป็นคำสัญญาของรุ่นเอง) → v9 (prompt v6) 212/214: `s23-t2` "โอเค" แล้วรุ่นคิดราคาซ้ำ 2/6 (prompt เดิม 0/6) = ไม่ผ่านเกณฑ์ → แก้ 1 ประโยค → **v10 (prompt v7) 194/194**, เคสเดิม 82 เคส 164/164 เท่า v8, 6 เคสอ่อนไหว × 6 = 36/36
- **label fix**: `mustNotAsk: ["ปก"]` ของ `s27-t0` / `s42-t0` → `(?<!ไม่รวม)ปก` ("(ไม่รวมปก)" ไม่ใช่การถามเรื่องปก — ตก 1/6 เท่ากันทั้งสอง prompt); regrade v8 + v9 (`regrade-2027-01-02.txt`)
- **กรรมการ**: rubric เพิ่ม 2 ประโยค — เทิร์น `order` ต้องไม่ถามอะไร · เทิร์นที่ note บอกว่าไม่มีอะไรขาด ไม่ถามก็ผ่าน. แถวเก่าของ v8 (164 แถวจาก 12/26) ตัดสินด้วย rubric เดิม
- ⚠️ ตัวจับอยู่ใน `lib/ai-quote/customer-triggers.ts` ซึ่ง**ไม่อยู่ใน harness set** — แก้ตัวจับแล้ว sha ไม่เปลี่ยน ต้อง `regrade.mjs` ทุก variant เอง
- รอบหน้าเทียบด้วย `summarize.mjs <flow> --vs v10`. ค่าใช้จ่ายรอบนี้ $13.7. รายละเอียด `v9/change.md` · `v10/change.md` · PATTERNS §11.8
