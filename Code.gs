/**
 * 모어(MORE) 생딸기 주문·정산 — Google Apps Script 웹앱
 *
 * 쓰는 방법
 *  1. 구글 시트 `모어 생딸기 주문·정산`을 연다
 *  2. 확장 프로그램 → Apps Script
 *  3. 기본 Code.gs 내용을 모두 지우고 이 파일 전체를 붙여 넣고 저장(Ctrl+S)
 *  4. 배포 → 새 배포 → 유형: 웹 앱
 *       설명: 모어 생딸기 API
 *       다음 사용자로 실행: 나
 *       액세스 권한: 모든 사용자
 *     → 배포 → 나오는 웹앱 URL(.../exec)을 복사
 *  5. 사장님 관리 앱(admin.html) → 설정 → 구글 시트 연결 칸에 붙여 넣고 저장
 *
 * 코드를 고친 뒤에는 배포 → 배포 관리 → 수정 → 새 버전으로 다시 배포해야 반영됩니다.
 */

/* ===== 설정 ===== */
var SHEET_ID = '15rufTa0CiavMWL5dj_NQbzv6oPNHrNZHlbVFPGg2Rd0';
var KEY = '';                     // 고정 키를 직접 쓰고 싶을 때만 넣으세요. 비워 두면 관리 화면이 처음 연결할 때 자동으로 정합니다.
var NOTIFY_EMAIL = 'hapyeong2@gmail.com';  // 새 주문 알림 받을 메일. 알림을 끄려면 ''
var PAYAPP_LINKVAL = '';          // 페이앱 '연동 VALUE'(설정 > 연동정보). 비워 두면 검사하지 않습니다.
var TZ = 'Asia/Seoul';

var TAB_PRICE = '가격설정';
var TAB_ORDER = '주문내역';
var TAB_FARM = '농장정산';

var ORDER_HEAD = ['주문ID', '주문일시', '고객명', '연락처', '규격', '수량', '수령방식', '수령희망일', '주소_메모', '결제방식', '금액', '입금_결제상태', '전달상태', '비고'];
var FARM_HEAD = ['정산ID', '입고일', '팩수(500g)', '매입단가', '총금액', '송금여부', '메모'];
var PACKS = { '500g': 1, '1kg': 2, '2kg': 4 };
var GRAMS = { '500g': 500, '1kg': 1000, '2kg': 2000 };
var DEFAULT_PRICES = { '500g': 12900, '1kg': 23800, '2kg': 46600 };
var SHIP_FEE_500 = 3000;

/* ===== 진입점 ===== */
function doGet(e) {
  var p = (e && e.parameter) || {};
  var out;
  try {
    var action = p.action || 'prices';
    if (action === 'ping') {
      out = { ok: true, now: nowText(), version: '1.2' };
    } else if (action === 'prices') {
      out = { ok: true, prices: getPrices() };
    } else if (action === 'myorders') {
      // 손님용: 로그인 없이 성함 + 휴대폰 번호가 둘 다 맞을 때만 내 주문을 돌려줍니다
      var qName = String(p.name || '').trim();
      var qPhone = String(p.phone || '').trim();
      if (!nameKey_(qName) || !phoneKey_(qPhone)) {
        out = { ok: false, error: '성함과 휴대폰 번호를 모두 입력해 주세요' };
      } else {
        out = { ok: true, orders: getMyOrders(qName, qPhone) };
      }
    } else if (action === 'orders') {
      requireKey(p.key);
      out = { ok: true, orders: getOrders() };
    } else if (action === 'settlement') {
      requireKey(p.key);
      out = { ok: true, farm: getFarm() };
    } else if (action === 'all') {
      requireKey(p.key);
      out = { ok: true, prices: getPrices(), orders: getOrders(), farm: getFarm(), summary: getSummary() };
    } else if (p.data && ['createOrder', 'updateOrder', 'deleteOrder', 'setPrices', 'addSettlement', 'updateSettlement', 'setKey'].indexOf(action) >= 0) {
      // POST 가 막히는 환경을 위한 GET 대체 경로 (앱이 자동으로 넘어옵니다)
      var payload = JSON.parse(p.data);
      payload.action = action;
      out = handleAction_(payload);
    } else {
      out = { ok: false, error: 'unknown action: ' + action };
    }
  } catch (err) {
    out = { ok: false, error: String(err && err.message ? err.message : err) };
  }
  return jsonOut(out, p.callback);
}

function doPost(e) {
  var p = (e && e.parameter) || {};

  // 1) 페이앱 결제 통보 (폼 전송) — 반드시 문자열 'SUCCESS' 로 답해야 결제가 진행됩니다
  if (p.pay_state !== undefined && p.pay_state !== '') {
    try { handlePayapp(p); } catch (err) { /* 기록 실패해도 결제는 막지 않습니다 */ }
    return textOut('SUCCESS');
  }

  // 2) 앱에서 보낸 JSON
  var body = {};
  try {
    if (e && e.postData && e.postData.contents) body = JSON.parse(e.postData.contents);
  } catch (err) {
    body = {};
  }
  if (!body.action && p.action) body = p;

  var out;
  try {
    out = handleAction_(body);
  } catch (err) {
    out = { ok: false, error: String(err && err.message ? err.message : err) };
  }
  return jsonOut(out, body.callback);
}

/* 앱이 보낸 요청 처리 (POST · GET 대체 경로 공용) */
function handleAction_(body) {
  var action = body.action;
  if (action === 'createOrder') {
    var res = createOrder(body.order || {}, body.key);
    return { ok: true, orderId: res.orderId, amount: res.amount, packs: res.packs };
  }
  if (action === 'updateOrder') {
    requireKey(body.key);
    updateOrder(body.orderId, body.field, body.value);
    return { ok: true };
  }
  if (action === 'deleteOrder') {
    requireKey(body.key);
    deleteOrder(body.orderId);
    return { ok: true };
  }
  if (action === 'setPrices') {
    requireKey(body.key);
    return setPrices(body.prices || {});
  }
  if (action === 'addSettlement') {
    requireKey(body.key);
    return addSettlement(body.farm || {});
  }
  if (action === 'updateSettlement') {
    requireKey(body.key);
    updateSettlement(body.settlementId, body.field, body.value);
    return { ok: true };
  }
  if (action === 'setKey') {
    return setKey_(body.newKey, body.oldKey);
  }
  return { ok: false, error: 'unknown action: ' + action };
}

/* ===== 응답 ===== */
function jsonOut(obj, callback) {
  var s = JSON.stringify(obj);
  if (callback) {
    return ContentService.createTextOutput(callback + '(' + s + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(s).setMimeType(ContentService.MimeType.JSON);
}

function textOut(s) {
  return ContentService.createTextOutput(s).setMimeType(ContentService.MimeType.TEXT);
}

function requireKey(key) {
  var saved = currentKey_();
  if (!saved) throw new Error('접속 키가 아직 없습니다. 관리 화면에서 먼저 연결해 주세요');
  if (String(key || '') !== String(saved)) throw new Error('키가 맞지 않습니다');
}

// 관리 화면이 처음 연결할 때 키를 정합니다(시트 스크립트 속성에만 저장 · 공개되지 않음)
function currentKey_() {
  if (KEY) return String(KEY);
  return PropertiesService.getScriptProperties().getProperty('ORDER_KEY') || '';
}

function setKey_(newKey, oldKey) {
  if (KEY) throw new Error('코드에 고정 키가 있어 바꿀 수 없습니다');
  var k = String(newKey || '');
  if (k.length < 8) throw new Error('접속 키가 너무 짧습니다');
  var saved = currentKey_();
  if (saved && String(oldKey || '') !== String(saved)) throw new Error('다른 기기에서 정한 접속 키가 있습니다');
  PropertiesService.getScriptProperties().setProperty('ORDER_KEY', k);
  return { ok: true, provisioned: !saved };
}

/* ===== 시트 도우미 ===== */
function ss_() {
  if (SHEET_ID) return SpreadsheetApp.openById(SHEET_ID);
  return SpreadsheetApp.getActiveSpreadsheet();
}

function sheet_(name) {
  var sh = ss_().getSheetByName(name);
  if (!sh) throw new Error('시트 탭을 찾을 수 없습니다: ' + name);
  return sh;
}

function readTable_(name) {
  var sh = sheet_(name);
  var last = sh.getLastRow();
  if (last < 1) return { sheet: sh, head: [], rows: [] };
  var values = sh.getRange(1, 1, last, sh.getLastColumn()).getValues();
  var head = values[0].map(function (v) { return String(v).trim(); });
  var rows = [];
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    var empty = row.every(function (v) { return v === '' || v === null; });
    if (empty) continue;
    var o = { _row: i + 1 };
    for (var c = 0; c < head.length; c++) o[head[c]] = row[c];
    rows.push(o);
  }
  return { sheet: sh, head: head, rows: rows };
}

function nowDate_() { return new Date(); }

function nowText() {
  return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
}

function dateText_(d) {
  if (!d) return '';
  if (typeof d === 'string') return d;
  return Utilities.formatDate(d, TZ, 'yyyy-MM-dd');
}

function num_(v) {
  if (v === '' || v === null || v === undefined) return 0;
  var n = Number(String(v).replace(/[^0-9.\-]/g, ''));
  return isNaN(n) ? 0 : n;
}

/* ===== 가격 ===== */
function getPrices() {
  var t = readTable_(TAB_PRICE);
  var out = [];
  t.rows.forEach(function (r) {
    var size = String(r['규격'] || '').trim();
    if (!size) return;
    out.push({
      size: size,
      price: num_(r['판매가']),
      unit: String(r['기준단위'] || ''),
      shipping: String(r['배송안내'] || ''),
      updated: String(r['수정일시'] || '')
    });
  });
  if (!out.length) {
    ['500g', '1kg', '2kg'].forEach(function (s) {
      out.push({ size: s, price: DEFAULT_PRICES[s], unit: PACKS[s] + '팩', shipping: '', updated: '' });
    });
  }
  return out;
}

function priceOf_(size) {
  var list = getPrices();
  for (var i = 0; i < list.length; i++) if (list[i].size === size && list[i].price > 0) return list[i].price;
  return DEFAULT_PRICES[size] || 0;
}

function setPrices(prices) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = sheet_(TAB_PRICE);
    var t = readTable_(TAB_PRICE);
    var stamp = nowText();
    ['500g', '1kg', '2kg'].forEach(function (size) {
      var next = num_(prices[size]);
      if (!next) return;
      var target = null;
      t.rows.forEach(function (r) { if (String(r['규격']).trim() === size) target = r; });
      if (target) {
        sh.getRange(target._row, 2).setValue(next);
        sh.getRange(target._row, 5).setValue(stamp);
      } else {
        sh.appendRow([size, next, PACKS[size] + '팩', '', stamp]);
      }
    });
    return { ok: true, updated: stamp };
  } finally {
    lock.releaseLock();
  }
}

/* ===== 주문 ===== */
function getOrders() {
  var t = readTable_(TAB_ORDER);
  return t.rows.map(function (r) {
    return {
      id: String(r['주문ID'] || ''),
      orderAt: String(r['주문일시'] || ''),
      name: String(r['고객명'] || ''),
      phone: String(r['연락처'] || '').replace(/^'/, ''),
      size: String(r['규격'] || ''),
      qty: num_(r['수량']) || 1,
      method: String(r['수령방식'] || ''),
      hopeDate: dateText_(r['수령희망일']),
      address: String(r['주소_메모'] || ''),
      payMethod: String(r['결제방식'] || ''),
      amount: num_(r['금액']),
      paid: String(r['입금_결제상태'] || ''),
      delivered: String(r['전달상태'] || ''),
      note: String(r['비고'] || '')
    };
  });
}

/* ===== 손님용 내 주문 확인 ===== */
var MY_ORDER_LIMIT = 30;          // 한 번에 돌려줄 최대 건수

function digits_(v) {
  return String(v === null || v === undefined ? '' : v).replace(/[^0-9]/g, '');
}

/* 비교용 번호: 하이픈·국가번호·앞자리 0 유무가 달라도 같은 번호로 봅니다
   (시트에 숫자로 저장되어 앞의 0이 사라진 경우도 손님이 그대로 조회할 수 있게) */
function phoneKey_(v) {
  var d = digits_(v);
  if (!d) return '';
  if (d.indexOf('0082') === 0) d = d.slice(4);
  else if (d.indexOf('82') === 0 && d.length > 10) d = d.slice(2);
  if (d.length > 10) d = d.slice(-10);
  return d;
}

/* 비교용 성함: 앞뒤·중간 공백만 무시하고 글자는 정확히 같아야 합니다 */
function nameKey_(v) {
  return String(v === null || v === undefined ? '' : v).replace(/\s+/g, '').toLowerCase();
}

function timeText_(v) {
  if (!v) return '';
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd HH:mm');
  var s = String(v).trim();
  var m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})[ T]+(\d{1,2}):(\d{2})/);
  if (m) {
    return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2) +
      ' ' + ('0' + m[4]).slice(-2) + ':' + m[5];
  }
  return s;
}

function sortKey_(v) {
  if (v instanceof Date) return Number(Utilities.formatDate(v, TZ, 'yyyyMMddHHmmss')) || 0;
  var d = digits_(v);
  return d ? Number(d) || 0 : 0;
}

/* 주소는 시/군 + 동/읍/면까지만 남기고 나머지는 가립니다 (개인정보 보호) */
function areaText_(v) {
  var s = String(v === null || v === undefined ? '' : v).replace(/\([^)]*\)/g, ' ').trim();
  if (!s) return '';
  var parts = s.split(/[\s,\/]+/);
  var keep = [];
  for (var i = 0; i < parts.length && keep.length < 2; i++) {
    var part = parts[i];
    if (!part) continue;
    if (!keep.length) {
      if (/(시|군)$/.test(part)) keep.push(part);
      else if (i >= 2) break;
    } else if (/(구|동|읍|면)$/.test(part) && !/[0-9]/.test(part)) {
      keep.push(part);
    }
  }
  return keep.join(' ');
}

/* 성함과 번호가 둘 다 맞는 주문만 최신순으로 · 주소·메모 원문은 담지 않습니다 */
function getMyOrders(name, phone) {
  var nm = nameKey_(name);
  var ph = phoneKey_(phone);
  if (!nm || !ph) return [];
  var t = readTable_(TAB_ORDER);
  var hits = [];
  t.rows.forEach(function (r) {
    if (nameKey_(r['고객명']) !== nm) return;
    if (phoneKey_(r['연락처']) !== ph) return;
    var size = String(r['규격'] || '').trim();
    var qty = Math.max(1, num_(r['수량']) || 1);
    hits.push({
      id: String(r['주문ID'] || ''),
      orderAt: timeText_(r['주문일시']),
      size: size,
      qty: qty,
      packs: (PACKS[size] || 1) * qty,
      method: String(r['수령방식'] || ''),
      hopeDate: dateText_(r['수령희망일']),
      payMethod: String(r['결제방식'] || ''),
      amount: num_(r['금액']),
      paid: String(r['입금_결제상태'] || ''),
      delivered: String(r['전달상태'] || ''),
      area: areaText_(r['주소_메모']),
      _sort: sortKey_(r['주문일시'])
    });
  });
  hits.sort(function (a, b) { return b._sort - a._sort; });
  return hits.slice(0, MY_ORDER_LIMIT).map(function (o) {
    delete o._sort;
    return o;
  });
}

function nextId_(prefix, head) {
  var t = readTable_(prefix === 'M' ? TAB_ORDER : TAB_FARM);
  var idHead = prefix === 'M' ? '주문ID' : '정산ID';
  var day = Utilities.formatDate(new Date(), TZ, 'yyMMdd');
  var base = prefix + day + '-';
  var max = 0;
  t.rows.forEach(function (r) {
    var id = String(r[idHead] || '');
    if (id.indexOf(base) === 0) {
      var n = parseInt(id.slice(base.length), 10);
      if (!isNaN(n) && n > max) max = n;
    }
  });
  return base + ('0' + (max + 1)).slice(-2);
}

function createOrder(order, key) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var name = String(order.name || '').trim();
    var phone = String(order.phone || '').replace(/[^0-9]/g, '');
    var size = String(order.size || '500g').trim();
    var qty = Math.min(99, Math.max(1, Math.round(num_(order.qty) || 1)));
    var method = String(order.method || '매장 픽업').trim();
    var hopeDate = String(order.hopeDate || '').trim() || dateText_(new Date());
    var address = String(order.address || '').trim();
    var memo = String(order.memo || '').trim();
    var payMethod = String(order.payMethod || order.pay || '계좌이체').trim();

    if (!name) throw new Error('고객명이 없습니다');
    if (!PACKS[size]) size = '500g';
    if (method === '전국 택배' && size === '500g') throw new Error('택배는 1kg·2kg만 가능합니다');

    var unit = priceOf_(size);
    var goods = unit * qty;
    var ship = 0;
    if (method === '김제 직배송') ship = (GRAMS[size] * qty >= 1000) ? 0 : SHIP_FEE_500;
    var amount = goods + ship;

    // 관리자가 직접 넣은 주문은 금액을 지정할 수 있습니다(키가 맞을 때만)
    var manual = !!order.manual;
    var keyOk = false;
    try { requireKey(key); keyOk = true; } catch (e) { keyOk = false; }
    if (manual && keyOk && num_(order.amount) > 0) amount = num_(order.amount);

    var id = nextId_('M');
    var note = manual ? '직접 추가' : '';
    var parts = [];
    if (address) parts.push(address);
    if (memo) parts.push(memo);
    var addrMemo = parts.join(' / ');

    // 연락처는 앞자리 0이 사라지지 않도록 텍스트로 저장합니다(시트에 '010… 형태)
    var phoneCell = "'" + phone;

    sheet_(TAB_ORDER).appendRow([
      id, nowText(), name, phoneCell, size, qty, method, hopeDate, addrMemo,
      payMethod, amount, '미결제', '미전달', note
    ]);

    if (!manual) notifyOwner_(id, name, phone, size, qty, method, hopeDate, addrMemo, payMethod, amount);

    return { orderId: id, amount: amount, packs: PACKS[size] * qty };
  } finally {
    lock.releaseLock();
  }
}

function updateOrder(orderId, field, value) {
  var sh = sheet_(TAB_ORDER);
  var t = readTable_(TAB_ORDER);
  var target = null;
  t.rows.forEach(function (r) { if (String(r['주문ID']) === String(orderId)) target = r; });
  if (!target) throw new Error('주문을 찾을 수 없습니다: ' + orderId);
  var col = { paid: 12, delivered: 13, note: 14, amount: 11, address: 9 }[field];
  if (!col) throw new Error('바꿀 수 없는 항목입니다: ' + field);
  sh.getRange(target._row, col).setValue(value);
}

function deleteOrder(orderId) {
  var sh = sheet_(TAB_ORDER);
  var t = readTable_(TAB_ORDER);
  var target = null;
  t.rows.forEach(function (r) { if (String(r['주문ID']) === String(orderId)) target = r; });
  if (!target) throw new Error('주문을 찾을 수 없습니다: ' + orderId);
  sh.deleteRow(target._row);
}

/* ===== 농장 정산 ===== */
function getFarm() {
  var t = readTable_(TAB_FARM);
  return t.rows.map(function (r) {
    return {
      id: String(r['정산ID'] || ''),
      date: dateText_(r['입고일']),
      packs: num_(r['팩수(500g)']),
      unit: num_(r['매입단가']),
      amount: num_(r['총금액']),
      sent: String(r['송금여부'] || ''),
      memo: String(r['메모'] || '')
    };
  });
}

function addSettlement(farm) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var packs = Math.round(num_(farm.packs));
    var unit = Math.round(num_(farm.unit));
    if (packs <= 0) throw new Error('팩수가 없습니다');
    if (unit <= 0) throw new Error('매입단가가 없습니다');
    var id = nextId_('F');
    var date = String(farm.date || '').trim() || dateText_(new Date());
    sheet_(TAB_FARM).appendRow([id, date, packs, unit, packs * unit, '미송금', String(farm.memo || '')]);
    return { ok: true, settlementId: id, amount: packs * unit };
  } finally {
    lock.releaseLock();
  }
}

function updateSettlement(settlementId, field, value) {
  var sh = sheet_(TAB_FARM);
  var t = readTable_(TAB_FARM);
  var target = null;
  t.rows.forEach(function (r) { if (String(r['정산ID']) === String(settlementId)) target = r; });
  if (!target) throw new Error('정산을 찾을 수 없습니다: ' + settlementId);
  if (field === 'sent') sh.getRange(target._row, 6).setValue(value);
  else if (field === 'memo') sh.getRange(target._row, 7).setValue(value);
  else throw new Error('바꿀 수 없는 항목입니다: ' + field);
}

/* ===== 요약 ===== */
function getSummary() {
  var today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  var month = today.slice(0, 7);
  var orders = getOrders();
  var farm = getFarm();
  var s = { todayPacks: 0, undelivered: 0, unpaidFarm: 0, monthOrders: 0, monthPacks: 0, monthRevenue: 0, monthPaid: 0, monthCost: 0 };
  orders.forEach(function (o) {
    var packs = (PACKS[o.size] || 1) * o.qty;
    if (String(o.orderAt).slice(0, 10) === today) s.todayPacks += packs;
    if (o.delivered !== '전달완료') s.undelivered++;
    if (String(o.orderAt).slice(0, 7) === month) {
      s.monthOrders++; s.monthPacks += packs; s.monthRevenue += o.amount;
      if (o.paid === '결제완료' || o.paid === '입금완료') s.monthPaid += o.amount;
    }
  });
  farm.forEach(function (f) {
    if (f.sent !== '송금완료') s.unpaidFarm += f.amount;
    if (String(f.date).slice(0, 7) === month) s.monthCost += f.amount;
  });
  return s;
}

/* ===== 페이앱 결제 통보 ===== */
function handlePayapp(p) {
  // linkval 검사(설정해 둔 경우)
  if (PAYAPP_LINKVAL && String(p.linkval || '') !== String(PAYAPP_LINKVAL)) {
    throw new Error('linkval mismatch');
  }
  var orderId = String(p.var1 || '').trim();
  var state = String(p.pay_state || '');
  if (!orderId) return;

  // 4 = 결제완료
  if (state !== '4') return;

  var sh = sheet_(TAB_ORDER);
  var t = readTable_(TAB_ORDER);
  var target = null;
  t.rows.forEach(function (r) { if (String(r['주문ID']) === orderId) target = r; });
  if (!target) return;

  // 금액 위변조 확인
  var paid = num_(p.price);
  var expect = num_(target['금액']);
  if (paid && expect && paid !== expect) {
    sh.getRange(target._row, 14).setValue('금액 불일치 ' + paid + '/' + expect + ' · ' + nowText());
    return;
  }

  sh.getRange(target._row, 12).setValue('결제완료');
  var memo = '페이앱 ' + String(p.pay_type || '') + ' ' + String(p.mul_no || '');
  sh.getRange(target._row, 14).setValue(memo.trim() + ' · ' + nowText());
}

/* ===== 알림 ===== */
function notifyOwner_(id, name, phone, size, qty, method, hopeDate, addrMemo, payMethod, amount) {
  if (!NOTIFY_EMAIL) return;
  try {
    var body = [
      '새 주문이 들어왔어요.',
      '',
      '주문번호 ' + id,
      '성함 ' + name + ' / ' + phone,
      '규격 ' + size + ' × ' + qty + ' (' + (PACKS[size] * qty) + '팩)',
      '수령 ' + method + ' / ' + hopeDate,
      addrMemo ? '주소·요청 ' + addrMemo : '',
      '결제 ' + payMethod + ' / ' + amount + '원',
      '',
      '관리 화면에서 확인하세요.'
    ].filter(Boolean).join('\n');
    MailApp.sendEmail({
      to: NOTIFY_EMAIL,
      subject: '[모어 생딸기] 새 주문 ' + name + ' · ' + size + ' ' + qty + '개',
      body: body
    });
  } catch (err) {
    // 메일 발송 실패는 주문 접수를 막지 않습니다
  }
}

/* ===== 시트 모양 정리(한 번만 실행) ===== */
function setupSheets() {
  var ss = ss_();
  [TAB_PRICE, TAB_ORDER, TAB_FARM].forEach(function (name) {
    var sh = ss.getSheetByName(name);
    if (!sh) {
      sh = ss.insertSheet(name);
      var head = name === TAB_PRICE ? ['규격', '판매가', '기준단위', '배송안내', '수정일시']
        : name === TAB_ORDER ? ORDER_HEAD : FARM_HEAD;
      sh.getRange(1, 1, 1, head.length).setValues([head]);
    }
    sh.getRange(1, 1, 1, sh.getLastColumn()).setFontWeight('bold').setBackground('#FDEEF0');
    sh.setFrozenRows(1);
  });
  var p = ss.getSheetByName(TAB_PRICE);
  if (p.getLastRow() < 2) {
    p.getRange(2, 1, 3, 5).setValues([
      ['500g', 12900, '1팩', '매장 픽업 (배달 불가)', nowText()],
      ['1kg', 23800, '2팩', '김제 1kg 이상 무료 직배송', nowText()],
      ['2kg', 46600, '4팩', '김제 1kg 이상 무료 직배송', nowText()]
    ]);
  }
}

/* 관리 화면 없이 브라우저에서 바로 확인할 때 */
function testAll() {
  Logger.log(JSON.stringify({ prices: getPrices(), orders: getOrders().length, farm: getFarm().length, summary: getSummary() }, null, 2));
}
