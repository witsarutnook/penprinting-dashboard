import { describe, it, expect } from 'vitest';
import type { PeakQuotation } from '@/lib/peak/read';
import { EMPTY_SPEC, specForUnit, specFromText, withoutPrintMethod, type SpecFields } from '@/lib/peak-order/spec-from-text';

// Every description below is a real quotation line (production census, 2026-11-18).
const ROWS: Array<[string, string, SpecFields]> = [
  ['1 namecard', 'นามบัตรขนาด 9x5.5 ซม.\nพิมพ์ 4 สี 1 หน้า\nกระดาษอาร์ตมัน 260 แกรม',
    { size: '9x5.5', sizeUnit: 'ซม.', paperInner: 'อาร์ตมัน 260 แกรม', innerColor: '4สี' }],
  ['2 voucher, cm, no colour count', 'voucher ขนาด 6.25x15 cm\nพิมพ์หน้าเดียว กระดาษอาร์ต 230g',
    { size: '6.25x15', sizeUnit: 'ซม.', paperInner: 'อาร์ต 230g' }],
  ['3 A-size keeps the form unit', 'แผ่นพับขนาด A4\nพิมพ์ 4 สี หน้าหลัง\nกระดาษอาร์ตมัน 120 แกรม',
    { size: 'A4', paperInner: 'อาร์ตมัน 120 แกรม', innerColor: '4สี' }],
  ['4 matte', 'ตั๋วขนาด 6x12 ซม.\nพิมพ์ 4 สี 1 หน้า\nกระดาษอาร์ต 260 แกรม\nเคลือบด้าน',
    { size: '6x12', sizeUnit: 'ซม.', paperInner: 'อาร์ต 260 แกรม', innerColor: '4สี', coatMatte: true }],
  ['5 notebook, inner carried to the next line',
    'สมุดบันทึก ขนาดเอ 5\nเนื้อใน 80 แผ่น(160หน้า)\nกระดาษถนอมสายตา(จริงใจ AA) 75 แกรม พิมพ์ 1 สี-น้ำเงิน\nปก อาร์ทการ์ดหน้าเดียว 350 แกรม พิมพ์ 4 สี\nปกนอกเคลือบลามิเนตด้าน\nเข้าเล่มแบบห่วงลวดกระดูกงู ไดคัทมุม 2 ด้านนอก',
    {
      size: 'A5', paperInner: 'ถนอมสายตา(จริงใจ AA) 75 แกรม', innerColor: '1สี', innerColorNote: 'น้ำเงิน',
      paperCover: 'อาร์ทการ์ดหน้าเดียว 350 แกรม', coverColor: '4สี', coatMatte: true, spine: true,
    }],
  ['6 notebook, cover then inner over three lines',
    'สมุดขนาด A5 ปกหุ้มจั่วปัง เข้าห่วง\nปกอาร์ต 230 แกรม พิมพ์ 4 สี\nเนื้อใน 200 หน้า 100 แผ่น\nกระดาษ ถนอมสายตา 75 แกรม\nพิมพ์ 1 สี (ดำ)\nปั๊มฟอยล์ทอง 2 จุด (โลโก้ และ ตัวอักษร)',
    {
      size: 'A5', paperCover: 'อาร์ต 230 แกรม', coverColor: '4สี',
      paperInner: 'ถนอมสายตา 75 แกรม', innerColor: '1สี', innerColorNote: 'ดำ', spine: true,
    }],
  ['7 book, glue; "ปกอ่อน" opens no section',
    'หนังสือขนาด A4\nปกอาร์ต 230 แกรม เคลือบด้าน พิมพ์ 4 สี\nเนื้อในปอนด์ 80 แกรม พิมพ์ 1 สี 32 หน้า\nเข้าเล่มไสกาวปกอ่อน\n',
    {
      size: 'A4', paperCover: 'อาร์ต 230 แกรม', coverColor: '4สี', coatMatte: true,
      paperInner: 'ปอนด์ 80 แกรม', innerColor: '1สี', glue: true,
    }],
  ['8 catalogue; "รวมปก" opens no section',
    'แคตตาล็อคขนาด 19x26 cm\n16 หน้ารวมปก\nปกกระดาษอาร์ต 230g\nเนื้อในกระดาษปอนด์ 80g\nมุงหลังคา',
    { size: '19x26', sizeUnit: 'ซม.', paperCover: 'อาร์ต 230g', paperInner: 'ปอนด์ 80g', saddle: true }],
  ['9 "ครึ่งเอ 4" = A5; cover paper without a paper word is no paper; misspelt saddle',
    'สมุดประจำตัวผู้ป่วย\nขนาดครึ่งเอ 4 ปก 4 สี 230 แกรม\nเนื้อใน 4 สีทั้งเล่ม 20 หน้า กระดาษปอนด์ 70g\nเข้าเล่มเย็มมุงหลังคา',
    { size: 'A5', coverColor: '4สี', innerColor: '4สี', paperInner: 'ปอนด์ 70g', saddle: true }],
  ['10 two inner papers -> inner paper blank',
    'สมุด Passport \nขนาด 13x9.5 ซม.\nปกกระดาษอาร์ตมัน 230 แกรมเคลือบด้าน\nเนื้อในกระดาษปอนด์ 100\nจำนวน 8 หน้า\nกระดาษเปล่า 70g รองปก 1 แผ่น',
    { size: '13x9.5', sizeUnit: 'ซม.', paperCover: 'อาร์ตมัน 230 แกรม', coatMatte: true }],
  ['11 calendar: ภู่ is left to the notes; size and paper come from the ป้าย',
    'ปฏิทินแขวน\nขนาดป้าย 15x21 นิ้ว พิมพ์ 4 สี\nกระดาษอาร์ต 230 แกรม เคลือบเงา\nภู่ปฏิทิน ขนาด 7x15 นิ้ว\nพิมพ์ 4สี กระดาษปอนด์\nเข้าหัวเหล็กปฏิทิน',
    { size: '15x21', sizeUnit: 'นิ้ว', paperInner: 'อาร์ต 230 แกรม', innerColor: '4สี', coatGloss: true }],
  ['12 calendar: ไส้ is left to the notes; "หน้าปก" opens no section',
    'ปฏิทินแขวน ตัด 4 ขนาด 15x21 นิ้ว\nพิมพ์ 4 สี หน้าเดียว กระดาษอาร์ต 230g\nเคลือบเงา เข้าหัวเหล็ก\nไส้ 7x15 นิ้ว พิมพ์ 4 สี กระดาษปอนด์\nหน้าปกแบบโฆษณาของร้าน',
    { size: '15x21', sizeUnit: 'นิ้ว', paperInner: 'อาร์ต 230g', innerColor: '4สี', coatGloss: true }],
  ['13 unfolded + finished size -> blank',
    'หนังสือพับ 11.11 Midmonth\n- ขนาดกางออก 63 x 29.7 cm.\n- ขนาดสำเร็จ A4 พับ 3 ทบ\n- กระดาษอาร์ต 230 แกรม\n- เคลือบด้าน\n- พิมพ์หน้า-หลัง',
    { paperInner: 'อาร์ต 230 แกรม', coatMatte: true }],
  ['14 "กางออก A5" is no size', 'แผ่นพับ ขนาดกางออก A5\nพิมพ์ 4 สี หน้าหลัง\nกระดาษอาร์ตมัน 120g\nพับครึ่ง',
    { innerColor: '4สี', paperInner: 'อาร์ตมัน 120g' }],
  ['15 "เคลือบเงาหรือด้าน" ticks nothing', 'ป้ายแขวนประตู ขนาด 24x9.5 cm\nพิมพ์ 4 สี 2 หน้า\nกระดาษอาร์ต 350g เคลือบเงาหรือด้าน',
    { size: '24x9.5', sizeUnit: 'ซม.', innerColor: '4สี', paperInner: 'อาร์ต 350g' }],
  ['16 two colours with names; die-cut ticks nothing', 'ซองใส่คีย์การ์ด\nกระดาษการ์ด 240 แกรม\nพิมพ์ 2 สี (แดง ดำ)\nไดคัทติดกาวตามรูปแบบ',
    { paperInner: 'การ์ด 240 แกรม', innerColor: '2สี', innerColorNote: 'แดง ดำ' }],
  ['17 perforation', 'งานขนาด 6x22.5cm\nพิมพ์ 4 สี หน้าเดียว\nกระดาษอาร์ต 190g\nปรุ 5 ตอน 50 ใบต่อเล่ม\n(ทั้งหมด 500,000 ดวง)',
    { size: '6x22.5', sizeUnit: 'ซม.', innerColor: '4สี', paperInner: 'อาร์ต 190g', perf: true }],
  ['18 "ปรุ๊ฟ" is not perforation', 'ใบเสร็จรับเงิน\nขนาด A5 พิมพ์สีเดียว-น้ำเงิน\n2 ใบ/ชุด 50 ชุด/เล่ม (ขาว ปรุ๊ฟ)',
    { size: 'A5', innerColor: '1สี', innerColorNote: 'น้ำเงิน' }],
  ['19 weight range copied as written; digital', 'เมนู ขนาด 29.7*42 ซม. พิมพ์ 4 สี 2 หน้า\nกระดาษอาร์ต 260 - 300 แกรม\nเคลือบด้าน ปริ้น Digital ไดคัทมุม 4 มุม',
    { size: '29.7x42', sizeUnit: 'ซม.', innerColor: '4สี', paperInner: 'อาร์ต 260 - 300 แกรม', coatMatte: true, digital: true }],
  ['20 same size twice is one size', 'สติ๊กเกอร์ A3\nสติ๊กเกอร์ A3 พิมพ์ 4 สี ดิจิตอล พร้อมไดคัท\n- โดนัทหมูหยองน้ำสลัด 50 แผ่น',
    { size: 'A3', innerColor: '4สี', digital: true }],
  ['21 a stray A3 loses to the size after "ขนาด"', 'ใบสื่อการสอนขนาด 4x4 นิ้ว\nกระดาษอาร์ตมัน 300 แกรม\nพิมพ์ 1 หน้า 4 สี\nจำนวนพิมพ์ 9 แผ่น A3',
    { size: '4x4', sizeUnit: 'นิ้ว', paperInner: 'อาร์ตมัน 300 แกรม', innerColor: '4สี' }],
  ['22 "x สูง"', 'ป้ายไวนิลกองโจรกรอบไม้ ขนาด 120 x สูง 240 ซม.', { size: '120x240', sizeUnit: 'ซม.' }],
  ['23 three dimensions', 'กล่องกาแฟ First ขนาด 11.5 x 15.5 x 5 ซม.\nพิมพ์ 4 สี กระดาษการ์ดอาร์ตหน้าเดียว 270g\nเคลือบเงา ไดคัท ติดกาว',
    { size: '11.5x15.5x5', sizeUnit: 'ซม.', innerColor: '4สี', paperInner: 'การ์ดอาร์ตหน้าเดียว 270g', coatGloss: true }],
  ['24 labelled dimensions are no size; "สีดำ" is no colour count', 'ถุงขนาด สูง12" ยาว15" กว้าง6"\nกระดาษอาร์ต 230 แกรม\nเคลือบด้าน ร้อยริบบิ้นสีดำ',
    { paperInner: 'อาร์ต 230 แกรม', coatMatte: true }],
  ['25 "ถุงกระดาษ" is not paper', 'ถุงกระดาษ ขนาด กว้าง 9 ซม. ยาว 9 ซม. สูง 18 ซม.\nพิมพ์สีเดียว-ชมพู กระดาษน้ำตาล KI 185g\nไดคัท หูถุงเชือกกลมสีขาว',
    { innerColor: '1สี', innerColorNote: 'ชมพู', paperInner: 'น้ำตาล KI 185g' }],
  ['26 paper without a weight', 'ใบเสร็จรับเงิน ขนาด 6.5x7 นิ้ว\nกระดาษคาร์บอน 2 ชั้น (ขาวบน, ขาวล่าง)\nพิมพ์ สีเดียว (ฟ้า)\nกล่องละ 1,000 ชุด',
    { size: '6.5x7', sizeUnit: 'นิ้ว', paperInner: 'คาร์บอน 2 ชั้น (ขาวบน, ขาวล่าง)', innerColor: '1สี', innerColorNote: 'ฟ้า' }],
  ['27 unknown paper name with a weight', 'นามบัตรขนาด 9x5.5 ซม.\nพิมพ์ 4 สี หน้าหลัง\nกระดาษ Echo Green หนา 300 แกรม\nเคลือบด้าน',
    { size: '9x5.5', sizeUnit: 'ซม.', innerColor: '4สี', paperInner: 'Echo Green หนา 300 แกรม', coatMatte: true }],
  ['28 UV; cover only', 'ปฏิทินแขวนขนาด 15x21 นิ้ว\nปกอาร์ต 230 แกรม เคลือบ UV\nติดไส้ปฏิทินสำเร็จ',
    { size: '15x21', sizeUnit: 'นิ้ว', paperCover: 'อาร์ต 230 แกรม', coatUV: true }],
  ['29 manual: cover and inner each with colour + name',
    'คู่มือการใช้งาน ขนาด A4\nปกพิมพ์ 1 สี-ดำ กระดาษการ์ดฟ้า 150g\nเนื้อใน พิมพ์สีเดียว-ดำ 25 หน้า พิมพ์หน้าเดียว\nกระดาษปอนด์ 70g\nเข้าเล่มไสกาว',
    {
      size: 'A4', coverColor: '1สี', coverColorNote: 'ดำ', paperCover: 'การ์ดฟ้า 150g',
      innerColor: '1สี', innerColorNote: 'ดำ', paperInner: 'ปอนด์ 70g', glue: true,
    }],
  ['30 colour name after a space; "เนื้อหา" opens no section',
    'สมุดขนาด A5\nปก พิมพ์ 4 สี 4 หน้า\nเนื้อในพิมพ์สีเดียว น้ำเงิน 32 หน้า (เนื้อหา 8-10 หน้า ที่เหลือ note)\nเย็บมุงหลังคา',
    { size: 'A5', coverColor: '4สี', innerColor: '1สี', innerColorNote: 'น้ำเงิน', saddle: true }],
  ['31 "4 สี ทั้งเล่ม" = cover and inner',
    'photobook ขนาด 26x26 ซม.\nพิมพ์ 4 สี ทั้งเล่ม\nเนื้อใน 40 หน้า กระดาษอาร์ต 160 แกรม\nปกแข็ง เคลือบด้าน\nเข้าเล่มไสกาว',
    { size: '26x26', sizeUnit: 'ซม.', coverColor: '4สี', innerColor: '4สี', paperInner: 'อาร์ต 160 แกรม', coatMatte: true, glue: true }],
  ['32 paper word + bare number', 'ซองตะเกียบ ขนาดกางออก 20.5x8 cm\nพิมพ์ 1 สี (แดง)\nกระดาษปอนด์ 100\nไดคัทติดกาวขึ้นซอง',
    { innerColor: '1สี', innerColorNote: 'แดง', paperInner: 'ปอนด์ 100' }],
  ['33 "กระดาษหัวจดหมาย" is not paper; colour name later on the line',
    'กระดาษหัวจดหมาย ขนาด เอ 4\nกระดาษปอนด์ 80 แกรม พิมพ์ 1 สี 1 หน้า สีทอง\n',
    { size: 'A4', paperInner: 'ปอนด์ 80 แกรม', innerColor: '1สี', innerColorNote: 'ทอง' }],
  ['34 "*" separator', 'กระดาษหัวจดหมาย ขนาด 10*14 ซม.\nกระดาษปอนด์ 80 แกรม พิมพ์ 4 สี 1 หน้า',
    { size: '10x14', sizeUnit: 'ซม.', paperInner: 'ปอนด์ 80 แกรม', innerColor: '4สี' }],
  ['35 "กระดาษไดคัท…" is not paper', 'กระดาษไดคัทมุมโค้ง 1 มุม\nขนาด 10.5x15.5 ซม.\nกระดาษปอนด์ 80 แกรม\nพิมพ์ 2 สี (แดง ดำ) 1 หน้า',
    { size: '10.5x15.5', sizeUnit: 'ซม.', paperInner: 'ปอนด์ 80 แกรม', innerColor: '2สี', innerColorNote: 'แดง ดำ' }],
  ['36 "เข้าห่วง"; a word between "ขนาด" and the size', 'ปฏิทินตั้งโต๊ะ แนวนอน\nขนาด กว้าง 10x7 นิ้ว\nจำนวน 7 แผ่น 14 หน้า\nพิมพ์ 4 สี หน้าหลัง\nเข้าห่วงบน',
    { size: '10x7', sizeUnit: 'นิ้ว', innerColor: '4สี', spine: true }],
  ['37 "เข้ากระดูกงู"', 'ปฏิทินตั้งโต๊ะขนาด 6x8 นิ้ว\nกระดาษอาร์ต 230 แกรม\nพิมพ์ 4 สี 8 แผ่น 16 หน้า\nเข้ากระดูกงู ติดฐานปฏิทินพิมพ์ตีพื้น',
    { size: '6x8', sizeUnit: 'นิ้ว', paperInner: 'อาร์ต 230 แกรม', innerColor: '4สี', spine: true }],
  ['38 "เนื้อ KA" opens no section', 'ซองเอกสาร\nขนาด 11x17 นิ้ว ซองขยายข้าง\nเนื้อ KA', { size: '11x17', sizeUnit: 'นิ้ว' }],
  ['39 "ขาวด้าน" is not matte coating; typo "สีี"', 'สติกเกอร์ขาวด้านไดคัท\nขนาด A5 พิมพ์ 4 สีี', { size: 'A5', innerColor: '4สี' }],
  ['40 size without "ขนาด"', 'A5 หน้าหลัง\nกระดาษอาร์ตมัน 120g', { size: 'A5', paperInner: 'อาร์ตมัน 120g' }],
  ['41 dimension without "ขนาด"', 'ป้ายกองโจร 120 x สูง 240 ซม.', { size: '120x240', sizeUnit: 'ซม.' }],
  ['42 Thai "เอ 3"', 'โปสเตอร์ เอ 3 บัตรฟรี 4eve + ไดคัท', { size: 'A3' }],
  ['43 "X7" is no size', 'ใบติ๊กเมนูเตี๋ยว X7 ,เมนูยำ\nพิมพ์ 1 สี หน้า หลัง', { innerColor: '1สี' }],
  ['44 "กระดาษคำตอบ" is not paper', 'การประเมิน NT ป.3\n- ภาษาไทย จำนวน 18 หน้า\nกระดาษคำตอบ 1 หน้า (7 บาท)', {}],
  ['45 calendar: ป้าย line, then ไส้', 'ปฏิทินแขวน ตัด 8\nป้ายพิมพ์4สี กระดาษอาร์ต 230g\nไส้ปฏิทินตัด32 พิมพ์ 4 สี เจาะตราไก่\n2 แบบ แบบละ 300 ชุด',
    { paperInner: 'อาร์ต 230g', innerColor: '4สี' }],
  ['47 book: ปกแข็ง heading a line; "เนิ้อใน" (typo seen in a real quotation); page count is not part of the paper',
    'หนังสือขนาด A6\nปกแข็ง พิมพ์ 4 สี\nเนิ้อในถนอมสายตา 24 หน้า\nพิมพ์ 1 สี',
    { size: 'A6', coverColor: '4สี', paperInner: 'ถนอมสายตา', innerColor: '1สี' }],
  ['46 calendar whose first line does not say ปฏิทิน',
    'วารสารประชาสัมพันธ์\nขนาดป้าย 15x21 นิ้ว พิมพ์ 4 สี\nกระดาษอาร์ต 230 แกรม เคลือบเงา\nภู่ปฏิทิน ขนาด 7x15 นิ้ว\nพิมพ์ 4สี กระดาษปอนด์ 55g\nเพิ่มภู่โฆษณาของลูกค้า',
    { size: '15x21', sizeUnit: 'นิ้ว', paperInner: 'อาร์ต 230 แกรม', innerColor: '4สี', coatGloss: true }],
  ['48 calendar: the ภู่ part (size, colour, paper, weight) written on one line — the first real /order after go-live',
    'ปฏิทินแขวน ขนาด 15x21 นิ้ว\nปฏิทินขนาดป้าย 15x21 นิ้ว พิมพ์ 4 สี\nกระดาษการ์ดอาร์ตหน้าเดียว 230 แกรม เคลือบเงา\nภู่ปฏิทิน ขนาด 7x15 นิ้ว พิมพ์ 4 สี กระดาษปอนด์ 55 แกรม\nเข้าหัวเหล็ก',
    { size: '15x21', sizeUnit: 'นิ้ว', paperInner: 'การ์ดอาร์ตหน้าเดียว 230 แกรม', innerColor: '4สี', coatGloss: true }],
  ['49 the paper on a line of its own, with no "กระดาษ" before it — a real /order, 2026-11-30 (the paper field came out blank)',
    'แผ่นพับไขมันพอกตับ A4\nอาร์ตมัน 120g',
    { size: 'A4', paperInner: 'อาร์ตมัน 120g' }],
  // Rows 50–57: real /order quotation lines from the production census of 2026-12-19 (spec §15).
  ['50 the A size said again in millimetres, in parentheses — how the quotations are written since 2026-12-10 (the size field came out blank)',
    'ใบปลิว T8\nขนาด A4 (210 x 297 มม.)\nพิมพ์ 4 สี หน้า-หลัง\nกระดาษปอนด์ 70 แกรม',
    { size: 'A4', paperInner: 'ปอนด์ 70 แกรม', innerColor: '4สี' }],
  ['51 the same, on the line that names a book',
    'หนังสือสวดมนต์ ขนาด A4 (210 x 297 มม.)\nปกกระดาษอาร์ต 230 แกรม พิมพ์ 4 สี เคลือบเงา\nเนื้อในกระดาษถนอมสายตา 75 แกรม พิมพ์ 4 สี 3 หน้า และพิมพ์ 1 สี (ดำ) 120 หน้า\nเข้าเล่มไสกาว',
    { size: 'A4', paperCover: 'อาร์ต 230 แกรม', paperInner: 'ถนอมสายตา 75 แกรม', coverColor: '4สี', coatGloss: true, glue: true }],
  ['52 "ขนาดใส่ A4" is what the folder holds, not its size (the order was filled A4; the team corrected it to 12x8.5 นิ้ว)',
    'แฟ้ม ขนาดใส่ A4\nกระดาษการ์ดอาร์ตหน้าเดียว 300g\nพิมพ์ 4 สี หน้าเดียว เคลือบเงา\nไดคัทตามแบบ',
    { paperInner: 'การ์ดอาร์ตหน้าเดียว 300g', innerColor: '4สี', coatGloss: true }],
  ['53 "1/3 A4" goes into the size as written (the owner\'s decision, 2026-12-19)',
    'ใบปลิว Bonage ขนาด 1/3 A4\nพิมพ์ 4 สี หน้าหลัง กระดาษอาร์ต 120g',
    { size: '1/3 A4', paperInner: 'อาร์ต 120g', innerColor: '4สี' }],
  ['54 "1/3 A4" without "ขนาด"', 'ใบปลิว 1/3 A4 Bonage', { size: '1/3 A4' }],
  ['55 "1/3A4" written as one word', 'ใบปลิว origani 1/3A4', { size: '1/3 A4' }],
  ['56 an A size with another A size in parentheses is two sizes: blank, as before',
    'แผ่นพับกรุงไทยคลังไฟฟ้า\nขนาด A3 (A4 4 หน้า)\nพิมพ์ 4 สี หน้าหลัง\nกระดาษปอนด์ 70g',
    { paperInner: 'ปอนด์ 70g', innerColor: '4สี' }],
  ['57 "ใส่" in the product name, then "ขนาด" and the box\'s own dimensions: read, as before',
    'กล่องใส่ passport ขนาด 11.5x15x3 cm\nพิมพ์ 4 สี หน้าเดียว · กระดาษการ์ดอาร์ตหน้าเดียว 300g · ปริ้นดิจิตอล',
    { size: '11.5x15x3', sizeUnit: 'ซม.', paperInner: 'การ์ดอาร์ตหน้าเดียว 300g', innerColor: '4สี', digital: true }],
];

describe('specFromText — real quotation lines', () => {
  it.each(ROWS)('%s', (_name, description, expected) => {
    expect(specFromText(description).fields).toEqual(expected);
  });

  it.each(['ค่าจัดส่ง', 'สติ๊กเกอร์', 'ขออนุญาติติดตั้ง 2 เดือน', ''])('no spec in %j', (d) => {
    expect(specFromText(d)).toEqual({ fields: {}, summary: '' });
  });
});

describe('specFromText — never throws', () => {
  it('non-string input gives the empty spec', () => {
    for (const v of [null, undefined, 42, {}, []]) expect(specFromText(v)).toEqual(EMPTY_SPEC);
    expect(EMPTY_SPEC).toEqual({ fields: {}, summary: '' });
  });
  it('CRLF line ends', () => {
    expect(specFromText('ขนาด A4\r\nพิมพ์ 4 สี\r\nกระดาษปอนด์ 80g').fields).toEqual({
      size: 'A4', innerColor: '4สี', paperInner: 'ปอนด์ 80g',
    });
  });
  it('very long text returns', () => {
    expect(() => specFromText('ขนาด 1x1 '.repeat(2500))).not.toThrow();
    expect(() => specFromText('ก'.repeat(20000))).not.toThrow();
    expect(() => specFromText('กระดาษ'.repeat(4000) + '\n'.repeat(5000))).not.toThrow();
  });
});

describe('specFromText — look-alikes', () => {
  it.each<[string, SpecFields]>([
    ['หนังสือปรับปรุงครั้งที่ 2', {}],
    ['เส้นใหญ่ ปกติ กระดาษปอนด์ 70g พิมพ์ 1 สี', { paperInner: 'ปอนด์ 70g', innerColor: '1สี' }],
    ['ขนาด 15x21', {}],
    ['พิมพ์ 5 สี', {}],
    ['พิมพ์ 14 สี', {}],
    ['ใบปลิว A4 สี 2 หน้า', { size: 'A4' }],
    ['โปสเตอร์ เอ 3 สี', { size: 'A3' }],
    ['พิมพ์ป้าย 3 สีเดียว-ดำ', { innerColor: '1สี', innerColorNote: 'ดำ' }],
    ['พิมพ์ 4 สี 12 หน้า ขาวดำ 128 หน้า', {}],
    ['ขนาด a4', { size: 'A4' }],
    ['ขนาด 10.5X15 นิ้ว', { size: '10.5x15', sizeUnit: 'นิ้ว' }],
    ['ขนาด 100x200 มม.', { size: '100x200', sizeUnit: 'มม.' }],
    ['เคลือบ Spot UV', { coatSpotUV: true }],
    ['กระดาษอาร์ต 230g ไม่เคลือบเงา', { paperInner: 'อาร์ต 230g' }],
    ['พิมพ์ 1 สี กระดาษการ์ดสีชมพู 150g', { innerColor: '1สี', paperInner: 'การ์ดสีชมพู 150g' }],
  ])('%j', (d, expected) => {
    expect(specFromText(d).fields).toEqual(expected);
  });
});

describe("specFromText — rules from คุณนุ๊ก's review of the real-line table (2026-11-18)", () => {
  it.each<[string, SpecFields]>([
    // ครึ่ง + an A size = the next A size; anything else halved or qualified stays blank
    // ("ขนาด 1/3 A4" was blank here until 2026-12-19 — see the 2026-12-19 rules below)
    ['ขนาดครึ่ง A4', { size: 'A5' }],
    ['ขนาดครึ่งเอ 3', { size: 'A4' }],
    ['ขนาดครึ่ง 21x29.7 ซม.', {}],
    // "N สี ทั้งเล่ม" outside a section = cover and inner; inside a section it is that section's colour
    ['หนังสือ A4 พิมพ์ 4 สี ทั้งเล่ม', { size: 'A4', coverColor: '4สี', innerColor: '4สี' }],
    ['พิมพ์ 4 สี ทั้งเล่ม\nปก พิมพ์ 1 สี', { innerColor: '4สี' }],
    ['ปก พิมพ์ 1 สี\nเนื้อใน 4 สีทั้งเล่ม', { coverColor: '1สี', innerColor: '4สี' }],
    // a colour before the first section, without "ทั้งเล่ม", belongs to neither part
    ['สมุด A5 พิมพ์ 2 สี\nปกอาร์ต 230 แกรม\nเนื้อในปอนด์ 80 แกรม พิมพ์ 1 สี',
      { size: 'A5', paperCover: 'อาร์ต 230 แกรม', paperInner: 'ปอนด์ 80 แกรม', innerColor: '1สี' }],
    // calendars: nothing about ภู่ / ไส้ reaches a field; ป้าย ends that part; other products are not affected
    ['ปฏิทินแขวนขนาด 15x21 นิ้ว\nป้าย กระดาษอาร์ต 230g เคลือบเงา\nไส้ กระดาษปอนด์ เคลือบด้าน เข้ากระดูกงู',
      { size: '15x21', sizeUnit: 'นิ้ว', paperInner: 'อาร์ต 230g', coatGloss: true }],
    ['ปฏิทินตั้งโต๊ะ\nไส้ 7x15 นิ้ว กระดาษปอนด์\nป้าย ขนาด 15x21 นิ้ว กระดาษอาร์ต 230g',
      { size: '15x21', sizeUnit: 'นิ้ว', paperInner: 'อาร์ต 230g' }],
    ['โปสเตอร์ A3\nกระดาษอาร์ต 120g\nไส้ กระดาษปอนด์ 80g', { size: 'A3' }],
  ])('%j', (d, expected) => {
    expect(specFromText(d).fields).toEqual(expected);
  });
  it('summary names cover and inner when the whole book has one colour', () => {
    expect(specFromText('หนังสือ A4 พิมพ์ 4 สี ทั้งเล่ม').summary).toBe('ขนาด A4 · ปก 4สี · เนื้อใน 4สี');
  });
});

// The size rules of 2026-12-19 (spec §15). The real lines behind them are rows 50–57 above.
describe('specFromText — size rules of 2026-12-19', () => {
  // An A size, then its own standard dimensions in parentheses = the same size said twice.
  it.each<[string, SpecFields]>([
    ['ขนาด A4 (210x297 มม.)', { size: 'A4' }],
    ['ขนาด A4 (297 x 210 มม.)', { size: 'A4' }],
    ['ขนาด A4 (21 x 29.7 ซม.)', { size: 'A4' }],
    ['ขนาด A4 ( 210 × 297 mm )', { size: 'A4' }],
    ['ขนาด A3 (297 x 420 มม.)', { size: 'A3' }],
    ['ขนาด A5 (148 x 210 มม.)', { size: 'A5' }],
    ['ขนาด A6 (10.5 x 14.8 cm)', { size: 'A6' }],
    ['ขนาดเอ 4 (210 x 297 มม.)', { size: 'A4' }],
    ['ขนาดครึ่ง A4 (148 x 210 มม.)', { size: 'A5' }],
    ['ใบปลิว A4 (210 x 297 มม.) พิมพ์ 4 สี', { size: 'A4', innerColor: '4สี' }],
  ])('said twice: %j', (d, expected) => {
    expect(specFromText(d).fields).toEqual(expected);
  });

  // Anything else in the parentheses is a second size: blank, as before.
  it.each<[string, string]>([
    ['not the standard dimensions', 'ขนาด A4 (200 x 300 มม.)'],
    ['nearly the standard dimensions', 'ขนาด A4 (210 x 296 มม.)'],
    ["another A size's dimensions", 'ขนาด A5 (210 x 297 มม.)'],
    ['the size before it was halved', 'ขนาดครึ่ง A4 (210 x 297 มม.)'],
    ['centimetre numbers written as millimetres', 'ขนาด A4 (21 x 29.7 มม.)'],
    ['millimetre numbers written as centimetres', 'ขนาด A4 (210 x 297 ซม.)'],
    ['inches', 'ขนาด A4 (210 x 297 นิ้ว)'],
    ['no unit', 'ขนาด A4 (210 x 297)'],
    ['centimetre numbers with no unit', 'ขนาด A4 (21 x 29.7)'],
    ['centimetre numbers in inches', 'ขนาด A4 (21 x 29.7 นิ้ว)'],
    ['only the long side is right', 'ขนาด A4 (200 x 297 มม.)'],
    ['three dimensions', 'ขนาด A4 (210 x 297 x 3 มม.)'],
    ['no parentheses', 'ขนาด A4 210 x 297 มม.'],
    ['a word before the dimensions', 'ขนาด A4 (กางออก 210 x 297 มม.)'],
    ['a word after the dimensions', 'ขนาด A4 (210 x 297 มม. ก่อนพับ)'],
    ['a word between the size and the parentheses', 'ขนาด A4 หรือ (210 x 297 มม.)'],
    ['halved after the parentheses', 'ขนาด A4 (210 x 297 มม.) ครึ่งแผ่น'],
    ['unfolded size', 'ขนาดกางออก A4 (210 x 297 มม.)'],
    ['a second size after the parentheses', 'ขนาด A4 (210 x 297 มม.) หรือ A5'],
    ['a second pair of parentheses', 'ขนาด A4 (210 x 297 มม.) (148 x 210 มม.)'],
    ['another "ขนาด" that disagrees', 'ขนาด A4 (210 x 297 มม.)\nพร้อมซองขนาด 6.5x9 นิ้ว'],
    ['the dimensions of the whole sheet after "1/3 A4"', 'ขนาด 1/3 A4 (210 x 297 มม.)'],
    // not seen in a real quotation yet — no rule until one is
    ['the dimensions first, the A size in parentheses', 'ขนาด 21x29.7 ซม. (A4)'],
    ['the dimensions of "1/3 A4"', 'ขนาด 1/3 A4 (99 x 210 มม.)'],
  ])('not said twice — %s', (_name, d) => {
    expect(specFromText(d).fields).toEqual({});
  });

  // "ขนาดใส่ …", or "ใส่" right before the size: the size of what goes inside. For an A size,
  // "ใส่" up to 15 characters before it is enough ("แฟ้มใส่เอกสาร A4" — the independent review, 2026-12-19).
  it.each<[string, SpecFields]>([
    ['ขนาดใส่ A4', {}],
    ['แฟ้มใส่ A4 พิมพ์ 4 สี', { innerColor: '4สี' }],
    ['ซองขนาดใส่เอกสาร A4', {}],
    ['กล่องขนาดใส่ 9x5.5 ซม.', {}],
    ['กล่องขนาดใส่ 2 ชิ้น 10x15 ซม.', {}],
    ['กรอบรูปใส่ 4x6 นิ้ว', {}],
    ['ซองใส่ 2 ใบ A4', {}],
    ['ขนาดใส่ 1/3 A4', {}],
    ['ขนาดใส่ครึ่ง A4', {}],
    ['แฟ้มใส่เอกสาร A4', {}],
    ['แฟ้มใส่เอกสาร A4 (210 x 297 มม.)', {}],
    ['แฟ้มใส่เอกสารขนาด A4 (210 x 297 มม.)', {}],
    ['แฟ้มสำหรับใส่เอกสาร A4 (210 x 297 มม.)', {}],
    ['ซองใส่เอกสาร เอ 4', {}],
    ['ซองใส่ใบปลิว 1/3 A4', {}],
    // the window: 15 characters after "ใส่" / "ขนาดใส่", not 16
    ['ใส่' + 'ก'.repeat(14) + ' A4', {}],
    ['ใส่' + 'ก'.repeat(15) + ' A4', { size: 'A4' }],
    ['ขนาดใส่' + 'ก'.repeat(14) + ' 9x5.5 ซม.', {}],
    ['ขนาดใส่' + 'ก'.repeat(15) + ' 9x5.5 ซม.', { size: '9x5.5', sizeUnit: 'ซม.' }],
    // dimensions after "ใส่ …" with no "ขนาดใส่" are the product's own; a second "ขนาด" starts again
    ['กล่องใส่แก้ว 10x10x12 ซม.', { size: '10x10x12', sizeUnit: 'ซม.' }],
    ['กล่องใส่นามบัตร ขนาด 9.5x6x2 ซม.', { size: '9.5x6x2', sizeUnit: 'ซม.' }],
    ['กล่องขนาดใส่นามบัตร ขนาด 9.5x6x2 ซม.', { size: '9.5x6x2', sizeUnit: 'ซม.' }],
  ])('what it holds: %j', (d, expected) => {
    expect(specFromText(d).fields).toEqual(expected);
  });

  // "1/3" + an A size is copied into the size; every other fraction stays blank.
  it.each<[string, SpecFields]>([
    ['ขนาด 1/3 A4', { size: '1/3 A4' }],
    ['ขนาด 1 / 3 A4', { size: '1/3 A4' }],
    ['ขนาด 1/3 เอ 4', { size: '1/3 A4' }],
    ['ขนาด 1/3 A5', { size: '1/3 A5' }],
    ['ใบปลิว 1/3 A4\nพิมพ์ 4 สี 2 หน้า จำนวน 2 แบบ', { size: '1/3 A4', innerColor: '4สี' }],
    ['ขนาด 1/3 A4\nพิมพ์ลง A4 แล้วตัด', { size: '1/3 A4' }],
    ['ใบปลิว ขนาด 1/3A4\nพิมพ์ลงกระดาษ A4 แล้วตัด 3', { size: '1/3 A4' }],
    ['ใบปลิว 1/3 A4\nพิมพ์ 4/4', { size: '1/3 A4' }],
    ['พิมพ์ 4/4 ขนาด A4', { size: 'A4' }],
    ['ขนาด 1/4 A4', {}],
    ['ขนาด 2/3 A4', {}],
    ['ขนาด 1/2 A4', {}],
    ['ขนาด 11/3 A4', {}],
    ['ขนาด 2 1/3 A4', {}],
    ['ขนาด 2.1/3 A4', {}],
    ['ส่ง 21/3A4', {}],
    ['ขนาดกางออก 1/3 A4', {}],
    ['ขนาดครึ่ง 1/3 A4', {}],
    ['ขนาด 1/3 A4 ครึ่งแผ่น', {}],
    ['ขนาด 1/3 A4 หรือ A5', {}],
    ['ใบปลิว 1/3 A4 และ A4', {}],
    ['ขนาด 1/3 A3+', {}],
    ['ขนาด 1/3 21x29.7 ซม.', {}],
    // a word between the fraction and the size: a part of that size, not read
    ['ขนาด 1/3 ของ A4', {}],
    ['ขนาด 1/3 ของกระดาษ A4 (210 x 297 มม.)', {}],
    ['โฆษณา 1/3 หน้า A4', {}],
    ['ขนาด 1/4 แผ่น A4', {}],
    // a second fraction on the line is a choice
    ['ขนาด 1/2 หรือ 1/3 A4', {}],
    ['ขนาด 1/2, 1/3 A4', {}],
    ['ขนาด 1/3 A4 หรือ 1/2', {}],
    ['ใบปลิว 1/3 A4 พิมพ์ 4/4', {}],
    // "1/3" inside a longer number, or "A" glued to something that is not "1/3"
    ['ขนาด 5/1/3 A4', {}],
    ['รหัส T3A4', {}],
    ['13A4', {}],
    ['หน้า/3A4', {}],
    // another "ขนาด" that disagrees, or the third's own dimensions: two sizes
    ['หนังสือ ขนาด A4\nแทรกคูปอง ขนาด 1/3 A4', {}],
    ['ใบปลิว 1/3A4 (99 x 210 มม.)', {}],
  ])('a third: %j', (d, expected) => {
    expect(specFromText(d).fields).toEqual(expected);
  });

  it('the summary shows "1/3 A4" the way the size field holds it', () => {
    expect(specFromText('ใบปลิว origani 1/3A4').summary).toBe('ขนาด 1/3 A4');
  });
});

// Wrong fills an independent reviewer found on plausible wording (2026-11-18). Each row failed first.
describe('specFromText — plausible wording that must not be misread', () => {
  it.each<[string, string, SpecFields]>([
    // cover section: binding-type words are not a section; a cover never carries to the next line
    ['ปกอ่อน is a binding type', 'หนังสือ ปกอ่อน ขนาด A5\nกระดาษปอนด์ 80 แกรม พิมพ์ 1 สี 200 หน้า\nเข้าเล่มไสกาว',
      { size: 'A5', paperInner: 'ปอนด์ 80 แกรม', innerColor: '1สี', glue: true }],
    ['ปกแข็ง heading a line, then an unmarked paper line', 'photobook ขนาด 26x26 ซม.\nปกแข็ง เคลือบด้าน\nกระดาษอาร์ต 160 แกรม 40 หน้า พิมพ์ 4 สี',
      { size: '26x26', sizeUnit: 'ซม.', coatMatte: true }],
    ['ปกแข็ง inside a line is a binding type', 'สมุด ปกแข็ง พิมพ์ 1 สี 100 แผ่น', { innerColor: '1สี' }],
    ['a sheet count is not part of the paper', 'กระดาษปอนด์ 100 แผ่น พิมพ์ 1 สี', { paperInner: 'ปอนด์', innerColor: '1สี' }],
    ['line after a cover line is not the cover', 'หนังสือ A4\nปกอาร์ต 230 แกรม พิมพ์ 4 สี\nกระดาษปอนด์ 80 แกรม พิมพ์ 1 สี 100 หน้า',
      { size: 'A4', paperCover: 'อาร์ต 230 แกรม', coverColor: '4สี' }],
    ['ปกหนัง PU then a paper line', 'สมุดโน้ต A5 ปกหนัง PU\nกระดาษปอนด์ 80 แกรม พิมพ์ 1 สี', { size: 'A5' }],
    // coating
    ['gloss / matte with a slash', 'กระดาษอาร์ต 350g เคลือบเงา/ด้าน', { paperInner: 'อาร์ต 350g' }],
    ['หรือ far from the word', 'เคลือบลามิเนตด้าน 1 หน้า หรือเงา', {}],
    ['ด้านหน้า is a side', 'เคลือบด้านหน้า UV', {}],
    ['ด้านเดียว is a side', 'เคลือบด้านเดียว เงา', {}],
    ['ด้านนอก is a side', 'เคลือบด้านนอกเงา', {}],
    ['ไม่ต้องเคลือบ', 'ไม่ต้องเคลือบด้าน', {}],
    ['ไม่รวมเคลือบ', 'ไม่รวมเคลือบเงา', {}],
    ['ไม่มีเคลือบ UV', 'ไม่มีเคลือบ UV', {}],
    ['ไม่มี Spot UV', 'ไม่มี Spot UV', {}],
    ['UV เฉพาะจุด is spot UV', 'เคลือบ UV เฉพาะจุด', { coatSpotUV: true }],
    ['ยูวีเฉพาะจุด is spot UV', 'เคลือบยูวีเฉพาะจุด', { coatSpotUV: true }],
    ['conditional', 'หากเคลือบด้าน เพิ่ม 0.50 บาท/ใบ', {}],
    ['option list: gloss and matte both named', '- เคลือบเงา 3,500\n- เคลือบด้าน 3,800', {}],
    ['gloss on two sides', 'เคลือบเงา 2 ด้าน', { coatGloss: true }],
    // size
    ['two sizes offered', 'ใบปลิวขนาด A4 หรือ A5', {}],
    ['two sizes with a slash', 'ขนาด A4/A5', {}],
    ['two sizes on one line', 'ขนาด 5x5 ซม. และ 3x3 ซม. อย่างละ 500 ดวง', {}],
    ['envelope size after the product size', 'การ์ดเชิญ A5 พิมพ์ 4 สี\nพร้อมซองขนาด 6.5x9 นิ้ว', { innerColor: '4สี' }],
    ['foil block size after the product size', 'นามบัตร 9x5.5 ซม.\nปั๊มฟอยล์ทอง ขนาดบล็อก 3x3 ซม.', {}],
    ['two different sizes each after ขนาด', 'โบรชัวร์ขนาด A4\nพร้อมซองขนาด 6.5x9 นิ้ว', {}],
    ['1/4 A4', 'ขนาด 1/4 A4', {}],
    ['2/3 A4', 'ขนาด 2/3 A4', {}],
    ['1/2 A4', 'ขนาด 1/2 A4', {}],
    ['ครึ่งหน้า A4', 'ขนาดครึ่งหน้า A4', {}],
    ['A4 ครึ่งแผ่น', 'ขนาด A4 ครึ่งแผ่น', {}],
    ['กาง A3 folded to A4', 'ขนาดกาง A3 พับครึ่งเป็น A4', {}],
    ['กาง A3', 'ขนาดกาง A3', {}],
    ['mixed fraction 8 1/2', 'ขนาด 8 1/2 x 11 นิ้ว', {}],
    ['mixed fraction 5 1/2', '5 1/2 x 8 นิ้ว', {}],
    ['นิ้วครึ่ง', 'ขนาด 2 x 3 นิ้วครึ่ง', {}],
    ['an opening quote is not inches', 'ป้าย 60x160 "เปิดร้านใหม่"', {}],
    ['a closing inch mark is inches', 'ขนาด 4x6"', { size: '4x6', sizeUnit: 'นิ้ว' }],
    ['เอ inside another word', 'หนังสือ ดีเอ็นเอ 5 เล่ม', {}],
    ['A3+ is not A3', 'ขนาด A3+', {}],
    // colour count
    ['4/1', 'พิมพ์ 4/1 สี', {}],
    ['4+1', 'พิมพ์ 4+1 สี (CMYK + ทอง)', {}],
    ['1-2', 'พิมพ์ 1-2 สี', {}],
    ['colours of carbon paper', 'กระดาษคาร์บอน 3 ชั้น 3 สี (ขาว ชมพู ฟ้า)', { paperInner: 'คาร์บอน 3 ชั้น 3 สี (ขาว ชมพู ฟ้า)' }],
    ['paper colours after the ink count', 'พิมพ์ 1 สี กระดาษคาร์บอน 3 ชั้น 3 สี (ขาว ชมพู ฟ้า)',
      { innerColor: '1สี', paperInner: 'คาร์บอน 3 ชั้น 3 สี (ขาว ชมพู ฟ้า)' }],
    ['paper colours right after เนื้อใน', 'สมุดโน้ต\nเนื้อใน กระดาษโน้ต 4 สี (ชมพู ฟ้า เขียว เหลือง)', {}],
    ['foil colours', 'ปั๊มฟอยล์ 2 สี (ทอง เงิน)', {}],
    ['sticker colours', 'สติ๊กเกอร์ PVC ขาว ดำ', {}],
    ['same colour as before', 'พิมพ์สีเดียวกับงานเดิม', {}],
    ['same colour for both', 'ปกและเนื้อในพิมพ์สีเดียวกัน', {}],
    // colour name
    ['rope colour', 'ถุงกระดาษ พิมพ์ 1 สี หูเชือกสีดำ', { innerColor: '1สี' }],
    ['foil colour', 'พิมพ์ 1 สี ปั๊มฟอยล์สีทอง 1 จุด', { innerColor: '1สี' }],
    ['parenthesis that is not a colour', 'พิมพ์ 1 สี (ใบเสร็จรับเงิน)', { innerColor: '1สี' }],
    ['parenthesis with sides', 'พิมพ์ 1 สี (2 หน้า)', { innerColor: '1สี' }],
    ['two names after a space', 'พิมพ์ 2 สี แดง ดำ', { innerColor: '2สี', innerColorNote: 'แดง ดำ' }],
    ['two names after a dash', 'พิมพ์ 2 สี-แดง,ดำ', { innerColor: '2สี', innerColorNote: 'แดง,ดำ' }],
    ['a shade is not copied half', 'พิมพ์ 1 สี น้ำเงินเข้ม', { innerColor: '1สี' }],
    ['no name for four colours', 'พิมพ์ 4 สี (ทอง)', { innerColor: '4สี' }],
    ['two different names', 'พิมพ์ 1 สี-ดำ\nพิมพ์ 1 สี-แดง', { innerColor: '1สี' }],
    // digital
    ['Digital in a title', 'หนังสือ Digital Marketing 101 ขนาด A5\nพิมพ์ออฟเซ็ท 4 สี', { size: 'A5', innerColor: '4สี' }],
    ['digital proof', 'ปรู๊ฟดิจิตอล 1 ครั้งก่อนพิมพ์ออฟเซ็ท', {}],
    ['not digital', 'พิมพ์ออฟเซ็ท (ไม่ใช่ดิจิตอล)', {}],
    ['พิมพ์ดิจิทัล', 'พิมพ์ดิจิทัล', { digital: true }],
    // paper
    ['two weights offered', 'กระดาษอาร์ต 230 แกรม หรือ 260 แกรม', { paperInner: 'อาร์ต 230 แกรม หรือ 260 แกรม' }],
    ['two weights with a slash', 'กระดาษอาร์ต 230g/260g', { paperInner: 'อาร์ต 230g/260g' }],
    ['a load, not a paper weight', 'ถุงกระดาษรับน้ำหนักได้ 500 กรัม', {}],
    ['artwork is not art paper', 'ปก artwork เดิม พิมพ์ 4 สี', { coverColor: '4สี' }],
    ['paper glued to a verb', 'พิมพ์บนกระดาษอาร์ต 120 แกรม', { paperInner: 'อาร์ต 120 แกรม' }],
    ['paper name ends at จำนวน', 'กระดาษปอนด์ จำนวน 500 แผ่น', { paperInner: 'ปอนด์' }],
    ['paper name ends at พิมพ์', 'กระดาษปอนด์ พิมพ์ 1 สี', { paperInner: 'ปอนด์', innerColor: '1สี' }],
    ['paper name ends at ปริ้น', 'กระดาษปอนด์ ปริ้น 4 สี', { paperInner: 'ปอนด์', innerColor: '4สี' }],
    ['paper name ends at เคลือบ', 'กระดาษอาร์ต เคลือบเงา', { paperInner: 'อาร์ต', coatGloss: true }],
    ['paper name ends at ขนาด', 'กระดาษอาร์ต ขนาด A4', { paperInner: 'อาร์ต', size: 'A4' }],
    ['paper name ends at เข้าเล่ม', 'กระดาษอาร์ต เข้าเล่มไสกาว', { paperInner: 'อาร์ต', glue: true }],
    ['paper name ends at ไดคัท', 'กระดาษการ์ด ไดคัทตามแบบ', { paperInner: 'การ์ด' }],
    ['a paper colour after a space is not the ink colour', 'พิมพ์ 1 สี กระดาษการ์ด สีชมพู 150g', { innerColor: '1สี', paperInner: 'การ์ด สีชมพู 150g' }],
    ['paper text longer than a paper name', 'กระดาษอาร์ต' + 'ก'.repeat(70), {}],
    // binding
    ['two bindings offered', 'เข้าเล่มไสกาว หรือ เย็บมุงหลังคา', {}],
    ['ไม่ปรุ', 'ไม่ปรุ', {}],
    ['ไม่ไสกาว', 'ไม่ไสกาว', {}],
    ['roofing company', 'ใบปลิว บริษัทรับมุงหลังคาเมทัลชีท A5', { size: 'A5' }],
    ['ห่วงลวด alone', 'เข้าเล่มห่วงลวด', { spine: true }],
    // odd spacing and length
    ['tabs', 'ขนาด\tA4\tพิมพ์\t4 สี', { size: 'A4', innerColor: '4สี' }],
    ['cut inside a token: the cut line is not read', 'ก '.repeat(1993) + 'กระดาษอาร์ต 230 แกรม', {}],
    ['too long: only whole lines before the limit are read', 'ขนาด A4\n' + 'ก '.repeat(1989) + 'กระดาษอาร์ต 230 แกรม\nเคลือบด้าน', { size: 'A4' }],
    ['zero-width space inside a phrase', 'พิมพ์ 4' + String.fromCharCode(0x200b) + 'สี', { innerColor: '4สี' }],
  ])('%s', (_name, d, expected) => {
    expect(specFromText(d).fields).toEqual(expected);
  });
});

// The rule of row 49 (2026-12-02). A paper written with no "กระดาษ" before it only ever fills a blank:
//   - the line opens (after a list mark) with อาร์ต / อาร์ตมัน / อาร์ตด้าน / อาร์ตการ์ด (also spelt อาร์ท),
//     ปอนด์ or ถนอมสายตา, the weight comes right after that name, and nothing is joined on after it;
//   - the job has no ปก / เนื้อใน / ภู่ / ไส้ part and no "ปก" at all (there, whose paper it is is a guess);
//   - the rules above read no paper from the text;
//   - no other line opens with a paper's name (those above, or คาร์บอน / ปรู๊ฟ / กล่องแป้ง), weight or not;
//   - the text gives no weight but that paper's own.
// The rows marked "review" come from two rounds of independent review (2026-12-02) of wider versions of the
// rule, where they were wrong fills or lost fills: each is pinned to what the reader gave before the rule existed.
describe('specFromText — a paper that opens a line, without "กระดาษ"', () => {
  it.each<[string, string, SpecFields]>([
    ['list mark "-"', 'แผ่นพับ A4\n- อาร์ตมัน 120g\n- พับ 3', { size: 'A4', paperInner: 'อาร์ตมัน 120g' }],
    ['list mark "•"', 'ใบปลิว A5\n• อาร์ตมัน 120g', { size: 'A5', paperInner: 'อาร์ตมัน 120g' }],
    ['list mark "*"', 'ใบปลิว A5\n* อาร์ตมัน 120g', { size: 'A5', paperInner: 'อาร์ตมัน 120g' }],
    ['what follows the weight is read as usual', 'โปสเตอร์ A3\nอาร์ต 160 แกรม เคลือบเงา', { size: 'A3', paperInner: 'อาร์ต 160 แกรม', coatGloss: true }],
    ['อาร์ท', 'ใบปลิว A5\nอาร์ท 120g', { size: 'A5', paperInner: 'อาร์ท 120g' }],
    ['อาร์ทมัน', 'ใบปลิว A5\nอาร์ทมัน 120g', { size: 'A5', paperInner: 'อาร์ทมัน 120g' }],
    ['อาร์ทการ์ด', 'ใบปลิว A5\nอาร์ทการ์ด 260 แกรม', { size: 'A5', paperInner: 'อาร์ทการ์ด 260 แกรม' }],
    ['อาร์ตด้าน', 'ใบปลิว A5\nอาร์ตด้าน 160 แกรม', { size: 'A5', paperInner: 'อาร์ตด้าน 160 แกรม' }],
    ['อาร์ตการ์ด', 'นามบัตร 9x5.5 ซม.\nอาร์ตการ์ด 260 แกรม เคลือบด้าน',
      { size: '9x5.5', sizeUnit: 'ซม.', paperInner: 'อาร์ตการ์ด 260 แกรม', coatMatte: true }],
    ['ปอนด์, then the colour', 'ใบปลิว A4\nปอนด์ 80 แกรม พิมพ์ 1 สี', { size: 'A4', paperInner: 'ปอนด์ 80 แกรม', innerColor: '1สี' }],
    ['ถนอมสายตา', 'สมุด A5\nถนอมสายตา 75 แกรม', { size: 'A5', paperInner: 'ถนอมสายตา 75 แกรม' }],
    ['unit กรัม', 'ใบปลิว A5\nอาร์ตมัน 120 กรัม', { size: 'A5', paperInner: 'อาร์ตมัน 120 กรัม' }],
    ['unit gsm', 'ใบปลิว A5\nอาร์ตมัน 120gsm', { size: 'A5', paperInner: 'อาร์ตมัน 120gsm' }],
    ['unit in upper case', 'ใบปลิว A5\nอาร์ตมัน 120 G', { size: 'A5', paperInner: 'อาร์ตมัน 120 G' }],
    ['spacing is tidied', 'ใบปลิว A5\n  อาร์ตมัน    120g', { size: 'A5', paperInner: 'อาร์ตมัน 120g' }],
    ['a quantity after the weight is not part of the paper', 'ใบปลิว A5\nอาร์ตมัน 120g 2,000 ใบ', { size: 'A5', paperInner: 'อาร์ตมัน 120g' }],
    ['an alternative weight is copied along', 'ใบปลิว A5\nอาร์ตมัน 120g หรือ 160g', { size: 'A5', paperInner: 'อาร์ตมัน 120g หรือ 160g' }],
    ['an alternative weight after a slash is copied along', 'ใบปลิว A5\nอาร์ตมัน 120g/160g', { size: 'A5', paperInner: 'อาร์ตมัน 120g/160g' }],
    ['three weights are copied along', 'ใบปลิว A5\nอาร์ตมัน 120g หรือ 130g หรือ 160g', { size: 'A5', paperInner: 'อาร์ตมัน 120g หรือ 130g หรือ 160g' }],
    ['a calendar with no ภู่ / ไส้ part', 'ปฏิทินแขวน 15x21 นิ้ว\nพิมพ์ 4 สี เข้าหัวเหล็ก\nอาร์ตการ์ด 230 แกรม',
      { size: '15x21', sizeUnit: 'นิ้ว', paperInner: 'อาร์ตการ์ด 230 แกรม', innerColor: '4สี' }],
    ['tab, no-break space and CRLF', 'ใบปลิว A5\r\n\tอาร์ตมัน' + String.fromCharCode(0xa0) + '120g', { size: 'A5', paperInner: 'อาร์ตมัน 120g' }],
    ['zero-width space before the weight', 'ใบปลิว A5\nอาร์ตมัน' + String.fromCharCode(0x200b) + '120g', { size: 'A5', paperInner: 'อาร์ตมัน 120g' }],

    // not a paper line: stays blank
    ['no weight', 'ใบปลิว A5\nอาร์ตมัน', { size: 'A5' }],
    ['no weight, then the colour', 'ใบปลิว A5\nปอนด์ พิมพ์ 1 สี', { size: 'A5', innerColor: '1สี' }],
    ['"grams" is not a unit', 'ใบปลิว A5\nอาร์ตมัน 120 grams', { size: 'A5' }],
    ['a one-digit number is not a weight', 'ใบปลิว A5\nอาร์ตมัน 5g', { size: 'A5' }],
    ['a four-digit number is not a weight', 'ใบปลิว A5\nอาร์ตมัน 1200g', { size: 'A5' }],
    ['an artwork fee', 'อาร์ตเวิร์ค ออกแบบ 2 หน้า', {}],
    ['a count that is not a weight', 'ใบปลิว A5\nอาร์ตเวิร์คเดิม 100 ชุด', { size: 'A5' }],
    ['not at the start of the line', 'แผ่นพับ A4 พิมพ์ 4 สี 2 หน้า อาร์ต 120g พับ 3', { size: 'A4', innerColor: '4สี' }],
    ['glued to a word before it', 'ใบปลิว A5\nใช้อาร์ตมัน 120g', { size: 'A5' }],
    ['numbered', 'ใบปลิว A5\n1. อาร์ตมัน 120g', { size: 'A5' }],
    ['in a parenthesis', 'ใบปลิว A5\n(อาร์ตมัน 120g)', { size: 'A5' }],
    ['after a plus', 'ใบปลิว A5\n+ อาร์ตมัน 120g', { size: 'A5' }],
    ['review: the weight is not right after the name', 'นามบัตร 9x5.5 ซม.\nอาร์ตการ์ด 2 หน้า 300g', { size: '9x5.5', sizeUnit: 'ซม.' }],
    ['review: a count between the name and the weight', 'ใบปลิว A5\nอาร์ตมัน 1,000 ใบ 120g', { size: 'A5' }],
    ['review: a note between the name and the weight', 'ใบปลิว A5\nอาร์ตมัน (เดิม 120g เปลี่ยนเป็น 160g)', { size: 'A5' }],
    ['review: longer than a paper name', 'ใบปลิว A5\nอาร์ตมัน 120 แกรม หรือ 130 แกรม หรือ 160 แกรม หรือ 190 แกรม หรือ 210 แกรม', { size: 'A5' }],
    ['review: a note in a parenthesis between the name and the weight', 'สมุด A5\nถนอมสายตา(จริงใจ AA) 75 แกรม', { size: 'A5' }],
    ['review: a word between the name and the weight', 'กล่องเค้ก\nปอนด์ ครึ่ง 700 กรัม', {}],
    ['review: the weight belongs to a paper named later on the line', 'ใบปลิว A5\nอาร์ตมัน หรือ ปอนด์ 80g', { size: 'A5' }],

    // a name that is not one of those read
    ['การ์ด can be the product', 'การ์ดเชิญ A5\nการ์ดขาว 300g', { size: 'A5' }],
    ['การ์ด alone', 'นามบัตร\nการ์ด 300g', {}],
    ['การ์ดอาร์ต', 'กล่อง\nการ์ดอาร์ต 230g', {}],
    ['กล่องแป้ง', 'กล่อง\nกล่องแป้ง 270g', {}],
    ['น้ำตาล can be the weight of a product', 'สติ๊กเกอร์ฉลาก\nน้ำตาล 250 กรัม', {}],
    ['English "Art"', 'ใบปลิว A5\nArt 120g', { size: 'A5' }],
    ['ปรู๊ฟ', 'ใบปลิว A5\nปรู๊ฟ 48 แกรม', { size: 'A5' }],
    ['คาร์บอน', 'ใบปลิว A5\nคาร์บอน 55 แกรม', { size: 'A5' }],
    ['a longer paper name than those read', 'กล่อง\nอาร์ตการ์ดหน้าเดียว 350 แกรม', {}],
    ['review: a product whose name starts with ปอนด์', 'สติ๊กเกอร์ฉลาก\nปอนด์เค้กเนยสด 250 กรัม', {}],
    ['review: a product whose name starts with อาร์ต', 'อาร์ตบุ๊ค A5 อาร์ตมัน 160g 40 หน้า', { size: 'A5' }],
    ['review: a sentence that starts with อาร์ต', 'ใบปลิว A5 พิมพ์ 4 สี\nอาร์ตเวิร์คเดิม เปลี่ยนกระดาษเป็นอาร์ตมัน 120g', { size: 'A5', innerColor: '4สี' }],

    // something joined on after the weight: more than this one paper
    ['review: another paper offered after the weight', 'ใบปลิว A5\nอาร์ตมัน 120g หรือ อาร์ตการ์ด 210g', { size: 'A5' }],
    ['another paper offered, with no weight of its own', 'ใบปลิว A5\nอาร์ตมัน 120g หรือ อาร์ตการ์ด', { size: 'A5' }],
    ['another paper after a slash', 'ใบปลิว A5\nอาร์ตมัน 120g / อาร์ตการ์ด', { size: 'A5' }],
    ['review: a second paper after a comma', 'บิล A5\nปอนด์ 55 แกรม, ปรู๊ฟ 48 แกรม', { size: 'A5' }],
    ['a second paper after a comma, with no weight of its own', 'บิล A5\nปอนด์ 55 แกรม, ปรู๊ฟ', { size: 'A5' }],
    ['review: a second paper after และ', 'บิลเงินสด A5 2 ชั้น\nปอนด์ 55 แกรม และ ปรู๊ฟ 48 แกรม', { size: 'A5' }],
    ['a second paper after และ, with no weight of its own', 'บิล A5\nปอนด์ 55 แกรม และปรู๊ฟ', { size: 'A5' }],
    ['review: a second part after a plus', 'การ์ดแต่งงานพร้อมซอง\nอาร์ตการ์ด 300 แกรม + ซองปอนด์ 100 แกรม', {}],
    ['a second part after a plus, with no weight of its own', 'การ์ด\nอาร์ตการ์ด 300 แกรม + ซอง', {}],
    ['review: a second part after "&"', 'การ์ด\nอาร์ตการ์ด 300 แกรม & ซอง', {}],

    // another line opens with a paper's name, with no weight: left blank
    ['another line is a paper name alone', 'ใบปลิว A5\nอาร์ต\nปอนด์ 70 แกรม', { size: 'A5' }],
    ['another line opens with a paper name, then the colour', 'ใบปลิว A5\nปอนด์ พิมพ์ 1 สี\nอาร์ตมัน 120g', { size: 'A5', innerColor: '1สี' }],
    ['review: another line names a paper that has no weight', 'ใบเสร็จ A5\nปอนด์ 55 แกรม\nคาร์บอน 2 ชั้น', { size: 'A5' }],
    ['ปรู๊ฟ on another line', 'บิล A5\nปอนด์ 55 แกรม\nปรู๊ฟ', { size: 'A5' }],
    ['review: ปรุ๊ฟ (the other spelling) on another line', 'บิล A5\nปอนด์ 55 แกรม\nปรุ๊ฟ', { size: 'A5' }],
    ['กล่องแป้ง on another line', 'กล่อง\nอาร์ตการ์ด 300 แกรม\n- กล่องแป้งหลังเทา', {}],
    ['a word that only starts with อาร์ต is not a paper line', 'อาร์ตเวิร์คลูกค้าส่งเอง\nอาร์ตมัน 120g', { paperInner: 'อาร์ตมัน 120g' }],

    // another weight anywhere in the text: left blank
    ['two papers, each opening a line', 'ใบปลิว A5\nอาร์ตมัน 120g\nปอนด์ 80g', { size: 'A5' }],
    ['the same line written twice', 'ใบปลิว A5\nอาร์ตมัน 120g\nอาร์ตมัน 120g', { size: 'A5' }],
    ['the same paper once as a choice and once alone', 'ใบปลิว A5\nอาร์ตมัน 120g หรือ อาร์ตการ์ด 210g\nอาร์ตมัน 120g', { size: 'A5' }],
    ['review: the second line names a paper that is not read', 'บิลเงินสด A5 2 ชั้น\nปอนด์ 55 แกรม\nปรู๊ฟ 48 แกรม', { size: 'A5' }],
    ['review: the second line names a paper that is not read (2)', 'ถุง\nอาร์ตมัน 120g\nน้ำตาล KI 185g', {}],
    ['review: the second paper stands later on its line', 'บิลเงินสด A5\nปอนด์ 55 แกรม\n2 ชั้น สำเนาปรู๊ฟ 48 แกรม', { size: 'A5' }],
    ['review: half a weight range', 'เมนู A3\nอาร์ตการ์ด 260g-300g', { size: 'A3' }],
    ['review: a second weight on the line', 'ใบปลิว A5\nอาร์ตมัน 120g ไม่มี ใช้ 130g แทน', { size: 'A5' }],
    ['a weight that is not a paper, on another line', 'สติ๊กเกอร์ฉลากน้ำพริก 100 กรัม\nอาร์ตมัน 120g', {}],
    ['a weight with no name, on another line', 'แผ่นพับ A4 120g\nอาร์ตมัน 120g', { size: 'A4' }],
    ['review: a weight with its unit in upper case, on another line', 'แผ่นพับ A4 120 G\nอาร์ตมัน 120g', { size: 'A4' }],
    ['review: "กระดาษ" inside a product name, with its weight', 'ถุงกระดาษคราฟท์ 125 แกรม\nอาร์ตมัน 120g', {}],
    ['review: the envelope has its own paper line', 'การ์ดแต่งงาน 5x7 นิ้ว อาร์ตการ์ด 300 แกรม พิมพ์ 4 สี\nซองขนาด 5.5x7.5 นิ้ว\nปอนด์ 100 แกรม', { innerColor: '4สี' }],
    ['review: a book written without ปก / เนื้อใน', 'หนังสือ A5\n100 หน้า ปอนด์ 80 แกรม ขาวดำ\nอาร์ตการ์ด 260 แกรม 4 สี เคลือบด้าน\nไสกาว',
      { size: 'A5', coatMatte: true, glue: true }],
    ['review: parts named with other words', 'สมุดโน้ต A5\nหน้าปก\nอาร์ตการ์ด 300 แกรม\nข้างใน 80 แผ่น ถนอมสายตา 70 แกรม', { size: 'A5' }],
    ['review: a calendar that does not say ปฏิทิน', 'วารสารแขวน\nป้าย 15x21 นิ้ว อาร์ตการ์ด 230 แกรม\nไส้ 7x15 นิ้ว\nปอนด์ 55 แกรม', {}],

    // the rules above already read a paper: the result is theirs, as before
    ['the same paper after "กระดาษ"', 'ใบปลิว A5 กระดาษอาร์ตมัน 120g\nอาร์ตมัน 120g', { size: 'A5', paperInner: 'อาร์ตมัน 120g' }],
    ['review: the same paper after "กระดาษ", written another way', 'ใบปลิว A5 กระดาษอาร์ตมัน 120 แกรม\nอาร์ตมัน 120g', { size: 'A5', paperInner: 'อาร์ตมัน 120 แกรม' }],
    ['another paper after "กระดาษ"', 'ใบปลิว A5 กระดาษอาร์ต 230g\nอาร์ตมัน 120g', { size: 'A5', paperInner: 'อาร์ต 230g' }],
    ['another paper after "กระดาษ", with no weight', 'ใบปลิว A5\nกระดาษปอนด์\nอาร์ตมัน 120g', { size: 'A5', paperInner: 'ปอนด์' }],
    ['review: the paper after "กระดาษ" on a line that starts with อาร์ต', 'อาร์ตบุ๊ค A5 กระดาษอาร์ตมัน 160g\nพิมพ์ 4 สี',
      { size: 'A5', paperInner: 'อาร์ตมัน 160g', innerColor: '4สี' }],
    ['review: the paper after "กระดาษ" on a line that starts with อาร์ต (2)', 'ใบปลิว A5 พิมพ์ 4 สี 2 หน้า\nอาร์ตเวิร์คเดิม กระดาษอาร์ตมัน 120g',
      { size: 'A5', paperInner: 'อาร์ตมัน 120g', innerColor: '4สี' }],

    // a job with parts, or any "ปก": nothing changes
    ['under เนื้อใน', 'สมุด A5\nเนื้อใน 80 แผ่น\nปอนด์ 80 แกรม พิมพ์ 1 สี', { size: 'A5', innerColor: '1สี' }],
    ['the line after a cover line', 'หนังสือ A4\nปกอาร์ต 230 แกรม พิมพ์ 4 สี\nปอนด์ 80 แกรม พิมพ์ 1 สี 100 หน้า',
      { size: 'A4', paperCover: 'อาร์ต 230 แกรม', coverColor: '4สี' }],
    ['"หน้าปก" opens no part, but the job has a cover', 'สมุดโน้ต A5\nหน้าปก\nอาร์ตการ์ด 300 แกรม', { size: 'A5' }],
    ['"ปกอ่อน" opens no part, but the job has a cover', 'หนังสือ ปกอ่อน ขนาด A5\nปอนด์ 80 แกรม พิมพ์ 1 สี 200 หน้า', { size: 'A5', innerColor: '1สี' }],
    ['review: any "ปก" blocks, "ปกติ" included (the price of a simple test)', 'ใบปลิว A5 ราคาปกติ\nอาร์ตมัน 120g', { size: 'A5' }],
    ['review: the cover paper written before "ปก", under เนื้อใน', 'สมุดโน้ต A5\nเนื้อใน 80 แผ่น ปอนด์ 80 แกรม พิมพ์ 1 สี\nอาร์ตการ์ด 300 แกรม ปกพิมพ์ 4 สี เคลือบด้าน',
      { size: 'A5', coverColor: '4สี', innerColor: '1สี', coatMatte: true }],
    ['review: a cover line with no "ปก", under เนื้อใน', 'หนังสือ A5\nเนื้อใน 100 หน้า ขาวดำ\nอาร์ตการ์ด 260 แกรม พิมพ์ 4 สี เคลือบด้าน ไสกาว',
      { size: 'A5', coatMatte: true, glue: true }],
    ['review: "ทำปก" at the end of the line', 'สมุดโน้ต A5\nเนื้อใน 80 แผ่น พิมพ์ 1 สี\nอาร์ตการ์ด 300 แกรม ทำปก', { size: 'A5', innerColor: '1สี' }],
    ['review: the inner paper stays when a cover paper line follows', 'หนังสือขนาด A4\nเนื้อในปอนด์ 80 แกรม พิมพ์ 1 สี 32 หน้า\nอาร์ตการ์ด 230 แกรม เคลือบด้าน พิมพ์ 4 สี\nเข้าเล่มไสกาว',
      { size: 'A4', paperInner: 'ปอนด์ 80 แกรม', coatMatte: true, glue: true }],
    ['review: the inner paper stays when an end-paper line follows', 'แคตตาล็อคขนาด 19x26 cm\nปกกระดาษอาร์ต 230g\nเนื้อในกระดาษปอนด์ 80g\nปอนด์ 100g ใบรองปก 2 แผ่น\nมุงหลังคา',
      { size: '19x26', sizeUnit: 'ซม.', paperCover: 'อาร์ต 230g', paperInner: 'ปอนด์ 80g', saddle: true }],
    ['calendar: under ไส้ it stays in the notes', 'ปฏิทินแขวน\nป้าย กระดาษอาร์ต 230g\nไส้ 7x15 นิ้ว\nปอนด์ 55 แกรม', { paperInner: 'อาร์ต 230g' }],
    ['calendar: after ป้าย', 'ปฏิทินตั้งโต๊ะ\nไส้ 7x15 นิ้ว กระดาษปอนด์\nป้าย อาร์ต 230g', {}],
    ['review: calendar — the ภู่ paper written before "ภู่"', 'ปฏิทินแขวน 15x21 นิ้ว\nป้าย กระดาษอาร์ตการ์ด 230 แกรม พิมพ์ 4 สี\nปอนด์ 55 แกรม ภู่ปฏิทิน 7x15 นิ้ว',
      { size: '15x21', sizeUnit: 'นิ้ว', paperInner: 'อาร์ตการ์ด 230 แกรม', innerColor: '4สี' }],
    ['review: calendar — the ไส้ paper written before "ไส้"', 'ปฏิทินแขวน 15x21 นิ้ว\nพิมพ์ 4 สี เข้าหัวเหล็ก\nปอนด์ 55 แกรม ไส้ปฏิทิน 12 แผ่น',
      { size: '15x21', sizeUnit: 'นิ้ว', innerColor: '4สี' }],
    ['calendar: the ไส้ paper on its own line before the ไส้ line', 'ปฏิทินแขวน 15x21 นิ้ว\nพิมพ์ 4 สี\nปอนด์ 55 แกรม\nไส้ปฏิทิน 12 แผ่น',
      { size: '15x21', sizeUnit: 'นิ้ว', innerColor: '4สี' }],
  ])('%s', (_name, d, expected) => {
    expect(specFromText(d).fields).toEqual(expected);
  });

  it('the summary card shows the paper', () => {
    expect(specFromText('แผ่นพับไขมันพอกตับ A4\nอาร์ตมัน 120g').summary).toBe('ขนาด A4 · อาร์ตมัน 120g');
  });

  it('a paper of 60 characters is read, one of 61 is not', () => {
    const p60 = 'อาร์ตมัน 120g / 130g' + ' หรือ 130g'.repeat(4);
    const p61 = 'อาร์ตมัน 120g / 130 g' + ' หรือ 130g'.repeat(4);
    expect([Array.from(p60).length, Array.from(p61).length]).toEqual([60, 61]);
    expect(specFromText('ใบปลิว A5\n' + p60).fields).toEqual({ size: 'A5', paperInner: p60 });
    expect(specFromText('ใบปลิว A5\n' + p61).fields).toEqual({ size: 'A5' });
  });

  it('a line of nothing but spaces or digits is read at once', () => {
    for (const text of [' '.repeat(3990), '\t'.repeat(3990), 'อาร์ต' + '1'.repeat(3990), 'อาร์ตมัน 120g' + '/130g'.repeat(700)]) {
      const t0 = performance.now();
      expect(specFromText(text).fields).toEqual({});
      expect(performance.now() - t0).toBeLessThan(200);
    }
  });
});

describe('specFromText — summary', () => {
  it('book: size, cover, inner, coating, binding', () => {
    expect(specFromText(ROWS[4][1]).summary).toBe(
      'ขนาด A5 · ปก อาร์ทการ์ดหน้าเดียว 350 แกรม 4สี · เนื้อใน ถนอมสายตา(จริงใจ AA) 75 แกรม 1สี (น้ำเงิน) · เคลือบด้าน · กระดูกงู',
    );
  });
  it('single sheet: no cover / inner label', () => {
    expect(specFromText(ROWS[0][1]).summary).toBe('ขนาด 9x5.5 ซม. · อาร์ตมัน 260 แกรม 4สี');
  });
});

describe('specForUnit', () => {
  const q: PeakQuotation = {
    code: 'QO-1', status: 'Approve', issuedDate: '2026-11-18', contactCode: 'C1', netAmount: null,
    lines: [
      { key: 'a', description: ROWS[0][1], quantity: 100, price: 1 },
      { key: 'b', description: 'ค่าจัดส่ง', quantity: 1, price: 1 },
    ],
  };
  it('one line key -> that line read', () => {
    expect(specForUnit(q, ['a'])).toEqual(specFromText(ROWS[0][1]));
    expect(specForUnit(q, ['a']).fields.size).toBe('9x5.5');
  });
  it('merged unit, unknown key, missing snapshot -> empty', () => {
    expect(specForUnit(q, ['a', 'b'])).toEqual(EMPTY_SPEC);
    expect(specForUnit(q, ['zzz'])).toEqual(EMPTY_SPEC);
    expect(specForUnit(q, [])).toEqual(EMPTY_SPEC);
    expect(specForUnit(null, ['a'])).toEqual(EMPTY_SPEC);
    expect(specForUnit(undefined, ['a'])).toEqual(EMPTY_SPEC);
    expect(specForUnit(q, null)).toEqual(EMPTY_SPEC);
    expect(specForUnit({ ...q, lines: undefined as unknown as PeakQuotation['lines'] }, ['a'])).toEqual(EMPTY_SPEC);
  });
});

// Independent review of 2026-11-18: values that went into the wrong field. Blank instead.
describe('specFromText — a doubtful part fills nothing (independent review)', () => {
  it.each<[string, string, SpecFields]>([
    ['paper followed by "(ปก)" under an inner line is not the inner paper',
      'หนังสือ\nเนื้อใน 100 หน้า\nกระดาษอาร์ตการ์ด 260 แกรม (ปก)', {}],
    ['"+ ปก" after the colour: neither colour is read from that line',
      'หนังสือ A5\nเนื้อใน 16 หน้า\nพิมพ์ 4 สี + ปก', { size: 'A5' }],
    ['"- ปก" after paper and colour',
      'สมุดโน้ต A5\nเนื้อใน 50 แผ่น ไม่พิมพ์\nกระดาษอาร์ตการ์ด 300 แกรม พิมพ์ 4 สี - ปก', { size: 'A5' }],
    ['coating followed by "(เนื้อใน)" is still a coating; the cover values stand',
      'หนังสือ\nปก อาร์ตการ์ด 260 แกรม พิมพ์ 4 สี 4 หน้า\nเคลือบเงา (เนื้อใน)',
      { paperCover: 'อาร์ตการ์ด 260 แกรม', coverColor: '4สี', coatGloss: true }],
    ['a paper line under a ปก line is not the inner paper',
      'สมุดบันทึก ขนาดเอ 5\nเนื้อใน 80 แผ่น(160หน้า) พิมพ์ 1 สี-น้ำเงิน\nปก พิมพ์ 4 สี\nกระดาษอาร์ทการ์ดหน้าเดียว 350 แกรม\nเข้าเล่มแบบห่วงลวดกระดูกงู',
      { size: 'A5', innerColor: '1สี', innerColorNote: 'น้ำเงิน', coverColor: '4สี', spine: true }],
    ['a colour line under a ปก line is not the inner colour',
      'หนังสือ A5\nเนื้อใน กระดาษปอนด์ 80 แกรม 100 หน้า\nปก กระดาษอาร์ตการ์ด 260 แกรม\nพิมพ์ 4 สี\nเคลือบด้าน',
      { size: 'A5', paperInner: 'ปอนด์ 80 แกรม', paperCover: 'อาร์ตการ์ด 260 แกรม', coatMatte: true }],
    ['เนื้อใน alone on a line heads the lines under it',
      'หนังสือ\nปก อาร์ตการ์ด 260 แกรม\nเนื้อใน\nกระดาษปอนด์ 80 แกรม พิมพ์ 1 สี',
      { paperCover: 'อาร์ตการ์ด 260 แกรม', paperInner: 'ปอนด์ 80 แกรม', innerColor: '1สี' }],
    ['an inner line after the cover line still carries on',
      'หนังสือ\nปก อาร์ตการ์ด 260 แกรม\nเนื้อใน 100 หน้า\nกระดาษปอนด์ 80 แกรม พิมพ์ 1 สี',
      { paperCover: 'อาร์ตการ์ด 260 แกรม', paperInner: 'ปอนด์ 80 แกรม', innerColor: '1สี' }],
    ['calendar: ป้าย inside the ภู่ line does not end the ภู่ part',
      'ปฏิทินแขวน\nขนาดป้าย 15x21 นิ้ว\nภู่ปฏิทิน พิมพ์ 4 สี เพิ่มป้ายโฆษณา\nกระดาษปอนด์ 55 แกรม', { size: '15x21', sizeUnit: 'นิ้ว' }],
    ['calendar: ป้าย at the start of a line ends the ไส้ part',
      'ปฏิทินตั้งโต๊ะ\nไส้ 7x15 นิ้ว กระดาษปอนด์\nป้าย ขนาด 15x21 นิ้ว กระดาษอาร์ต 230 แกรม',
      { size: '15x21', sizeUnit: 'นิ้ว', paperInner: 'อาร์ต 230 แกรม' }],
    ['the wire colour is not the ink colour',
      'สมุด\nเนื้อใน พิมพ์ 1 สี เข้าเล่มห่วงลวด สีดำ', { innerColor: '1สี', spine: true }],
    ['a colour word after the coating is not the ink colour',
      'ถุง\nพิมพ์ 1 สี เคลือบด้าน สีทอง', { innerColor: '1สี', coatMatte: true }],
    ['a colour word glued to more text is not a plain colour name',
      'แบบฟอร์ม\nพิมพ์ 1 สี 1 หน้า สีทองเหลือง', { innerColor: '1สี' }],
    ['a colour name after a page count is the ink colour (real row 33)',
      'กระดาษหัวจดหมาย ขนาด เอ 4\nกระดาษปอนด์ 80 แกรม พิมพ์ 1 สี 1 หน้า สีทอง',
      { size: 'A4', paperInner: 'ปอนด์ 80 แกรม', innerColor: '1สี', innerColorNote: 'ทอง' }],
  ])('%s', (_name, d, expected) => {
    expect(specFromText(d).fields).toEqual(expected);
  });
});

describe('withoutPrintMethod — the spec for an order whose PLATE fields were chosen in LINE', () => {
  const digitalRows = ROWS.filter(([, , f]) => f.digital === true);

  it('the corpus has real lines that read Digital next to other fields', () => {
    expect(digitalRows.length).toBeGreaterThanOrEqual(2);
    expect(digitalRows.some(([, , f]) => Object.keys(f).length > 1)).toBe(true);
  });

  it.each(digitalRows)('%s: drops only the print method, from the fields and from the summary', (_n, d) => {
    const spec = specFromText(d);
    const out = withoutPrintMethod(spec);
    const { digital, ...rest } = spec.fields;
    expect(digital).toBe(true);
    expect(out.fields).toEqual(rest);
    expect(spec.summary.endsWith('Digital')).toBe(true);
    expect(out.summary).toBe(spec.summary.slice(0, -' · Digital'.length));
    expect(out.summary).not.toContain('Digital');
    expect(out.summary).not.toMatch(/·\s*$/);
    // the input is left as it was
    expect(spec.fields.digital).toBe(true);
    expect(specFromText(d)).toEqual(spec);
  });

  it('a line that reads nothing but the print method → the empty spec', () => {
    const spec = specFromText('พิมพ์ดิจิทัล');
    expect(spec).toEqual({ fields: { digital: true }, summary: 'Digital' });
    expect(withoutPrintMethod(spec)).toEqual({ fields: {}, summary: '' });
  });

  it.each(ROWS.filter(([, , f]) => f.digital !== true))('%s: no print method read → the same spec', (_n, d) => {
    const spec = specFromText(d);
    expect(withoutPrintMethod(spec)).toBe(spec);
  });

  it('the word Digital inside a value is not the print method', () => {
    const spec = { fields: { paperInner: 'Digital Art 200 แกรม' }, summary: 'Digital Art 200 แกรม' };
    expect(withoutPrintMethod(spec)).toBe(spec);
    const both = { fields: { paperInner: 'กระดาษ Digital', digital: true }, summary: 'กระดาษ Digital · Digital' };
    expect(withoutPrintMethod(both)).toEqual({ fields: { paperInner: 'กระดาษ Digital' }, summary: 'กระดาษ Digital' });
  });

  it('the empty spec stays the empty spec', () => {
    expect(withoutPrintMethod(EMPTY_SPEC)).toBe(EMPTY_SPEC);
  });

  it('only the LAST part is the print method: the same words earlier in the summary stay', () => {
    // a paper name that itself holds the separator and the word (found by the independent review)
    const spec = specFromText('ใบปลิว\nกระดาษอาร์ต · Digital 150 แกรม\nพิมพ์ดิจิตอล');
    expect(spec.fields.digital).toBe(true);
    expect(spec.summary.split(' · Digital').length).toBeGreaterThan(2); // the words appear twice
    const out = withoutPrintMethod(spec);
    expect(out.summary).toBe(spec.summary.slice(0, -' · Digital'.length));
    expect(out.summary).toContain('Digital 150 แกรม');
    const made = { fields: { paperInner: 'อาร์ต · Digital 150 แกรม', digital: true }, summary: 'อาร์ต · Digital 150 แกรม · Digital' };
    expect(withoutPrintMethod(made).summary).toBe('อาร์ต · Digital 150 แกรม');
  });
});
