/**
 * 모어(MORE) 생딸기 주문·정산 — Google Apps Script 웹앱 (v2.0)
 *
 * 쓰는 방법
 *  1. 구글 시트 `모어 생딸기 주문·정산`을 연다
 *  2. 확장 프로그램 → Apps Script
 *  3. 기본 Code.gs 내용을 모두 지우고 이 파일 전체를 붙여 넣고 저장(Ctrl+S)
 *  4. 배포 → 배포 관리 → 수정(연필) → 버전: 새 버전 → 배포
 *     (처음이면 배포 → 새 배포 → 웹 앱 · 실행: 나 · 액세스: 모든 사용자)
 *  5. 나오는 웹앱 URL(.../exec)은 그대로 씁니다. 주소가 바뀌면 관리 화면 설정에 다시 넣어 주세요.
 *
 * v2.0에서 늘어난 것
 *  - 설정 · 추가메뉴 · 로스메모 · 피드백 · 요청 · 대량문의 · 시세메모 탭을 처음 쓸 때 자동으로 만듭니다.
 *  - 기존 주문내역 · 가격설정 · 농장정산 탭은 그대로 읽고 씁니다(헤더·열 순서 유지).
 */

/* ===== 설정 ===== */
var SHEET_ID = '15rufTa0CiavMWL5dj_NQbzv6oPNHrNZHlbVFPGg2Rd0';
var KEY = '';                     // 고정 키를 직접 쓰고 싶을 때만 넣으세요. 비워 두면 관리 화면이 처음 연결할 때 자동으로 정합니다.
var NOTIFY_EMAIL = 'hapyeong2@gmail.com';  // 새 주문 알림 받을 메일. 알림을 끄려면 ''
var PAYAPP_LINKVAL = '';          // 페이앱 '연동 VALUE'(설정 > 연동정보). 비워 두면 검사하지 않습니다.
var TZ = 'Asia/Seoul';
var VERSION = '2.0';

var TAB_PRICE = '가격설정';
var TAB_ORDER = '주문내역';
var TAB_FARM = '농장정산';
var TAB_SETTING = '설정';
var TAB_EXTRA = '추가메뉴';
var TAB_LOSS = '로스메모';
var TAB_FEED = '피드백';
var TAB_REQ = '요청';
var TAB_QUOTE = '대량문의';
var TAB_MARKET = '시세메모';

var ORDER_HEAD = ['주문ID', '주문일시', '고객명', '연락처', '규격', '수량', '수령방식', '수령희망일', '주소_메모', '결제방식', '금액', '입금_결제상태', '전달상태', '비고'];
var FARM_HEAD = ['정산ID', '입고일', '팩수(500g)', '매입단가', '총금액', '송금여부', '메모'];
var SETTING_HEAD = ['항목', '값', '수정일시'];
var EXTRA_HEAD = ['이름', '구분', '가격', '사용', '품절', '메모', '수정일시'];
var LOSS_HEAD = ['기록ID', '날짜', '팩수', '이유', '메모', '기록일시'];
var FEED_HEAD = ['기록ID', '주문ID', '고객명', '별점', '한줄', '기록일시'];
var REQ_HEAD = ['요청ID', '주문ID', '고객명', '연락처', '종류', '희망시간', '사유', '상태', '요청일시'];
var QUOTE_HEAD = ['문의ID', '문의일시', '고객명', '연락처', '수량kg', '희망일', '메모', '상태'];
var MARKET_HEAD = ['날짜', '시세', '메모', '기록일시'];

var PACKS = { '500g': 1, '1kg': 2, '2kg': 4 };
var GRAMS = { '500g': 500, '1kg': 1000, '2kg': 2000 };
var DEFAULT_PRICES = { '500g': 12900, '1kg': 23800, '2kg': 46600 };
var SHIP_FEE_500 = 3000;

var CUTOFF_HOUR = 8;              // 당일 전달 주문 마감 시각(KST)
var PICKUP_SLOTS = ['12:00~14:00', '14:00~16:00', '16:00~18:00'];
var DELIVERY_SLOTS = ['오후 6시 이후', '아무때나'];

var SETTING_DEFAULTS = {
  '공지': '당일 전달은 오전 8시까지 주문해 주세요. 8시가 지나면 다음 날로 예약됩니다.',
  '품절': 'N',
  '오늘준비팩': '',
  '매장주소': '전북 김제시 신풍길 144',
  '매장전화': '010-9799-0355',
  '운영시간': '매일 10:00~19:00 · 일요일은 매장 픽업 없이 직배송만',
  '픽업안내': '12:00~14:00 / 14:00~16:00 / 16:00~18:00',
  '배송안내': '저녁 6시 이후 순차 배달 · 1kg 이상 무료',
  '계좌은행': '토스뱅크',
  '계좌번호': '1002-7497-6423',
  '예금주': '김하평 (모어)',
  '카톡채널': 'https://open.kakao.com/o/sENyBhYi',   // 손님 문의는 1:1 오픈채팅으로 바로 이어짐
  '오픈채팅': 'https://open.kakao.com/o/sENyBhYi',
  '공구방': 'https://open.kakao.com/o/g6s7ChYi',
  '대량단가': '28000',
  '대량최소': '5',
  '월목표': '10000000',
  '마감시각': String(CUTOFF_HOUR),
  '선물세트안내': '크리스마스 딸기 15구 선물박스 · 매장 픽업 전용 · 예약 12월 8일~10일 · 픽업 12월 15일~25일'
};

var DEFAULT_EXTRAS = [
  { name: '머랭롤', kind: '추가', price: 7500, on: 'Y', soldOut: 'N', memo: '' },
  { name: '크리스마스 딸기 15구 선물세트', kind: '선물세트', price: 0, on: 'N', soldOut: 'N', memo: '가격을 넣으면 손님 화면에서 바로 담을 수 있어요' }
];

/* ===== 진입점 ===== */
function doGet(e) {
  var p = (e && e.parameter) || {};
  var out;
  try {
    var action = p.action || 'prices';
    if (action === 'ping') {
      out = { ok: true, now: nowText(), version: VERSION };
    } else if (action === 'prices') {
      out = { ok: true, prices: getPrices() };
    } else if (action === 'settings') {
      out = { ok: true, info: getPublicInfo(), extras: getExtras(true), reviews: getReviews(5) };
    } else if (action === 'myorders') {
      // 손님용: 로그인 없이 성함 + 휴대폰 번호가 둘 다 맞을 때만 내 주문을 돌려줍니다
      var qName = String(p.name || '').trim();
      var qPhone = String(p.phone || '').trim();
      if (!nameKey_(qName) || !phoneKey_(qPhone)) {
        out = { ok: false, error: '성함과 휴대폰 번호를 모두 입력해 주세요' };
      } else {
        var all = getMyOrders(qName, qPhone);
        out = { ok: true, orders: all, count: countMyOrders_(qName, qPhone) };
      }
    } else if (action === 'orders') {
      requireKey(p.key);
      out = { ok: true, orders: getOrders() };
    } else if (action === 'settlement') {
      requireKey(p.key);
      out = { ok: true, farm: getFarm() };
    } else if (action === 'all') {
      requireKey(p.key);
      out = getAll();
    } else if (p.data && WRITE_ACTIONS.indexOf(action) >= 0) {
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

var WRITE_ACTIONS = ['createOrder', 'updateOrder', 'deleteOrder', 'setPrices', 'addSettlement', 'updateSettlement', 'setKey',
  'setSettings', 'saveExtras', 'addLoss', 'deleteLoss', 'addFeedback', 'requestChange', 'updateRequest',
  'addQuote', 'updateQuote', 'addMarket', 'deleteMarket'];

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
    return { ok: true, orderId: res.orderId, amount: res.amount, packs: res.packs, extras: res.extras };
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

  /* ---- v2.0 ---- */
  if (action === 'setSettings') {
    requireKey(body.key);
    return saveSettings_(body.settings || {});
  }
  if (action === 'saveExtras') {
    requireKey(body.key);
    return saveExtras_(body.items || []);
  }
  if (action === 'addLoss') {
    requireKey(body.key);
    return addLoss_(body.loss || {});
  }
  if (action === 'deleteLoss') {
    requireKey(body.key);
    deleteRowById_(TAB_LOSS, '기록ID', body.id);
    return { ok: true };
  }
  if (action === 'addFeedback') {
    return addFeedback_(body.feedback || {});
  }
  if (action === 'requestChange') {
    return requestChange_(body.request || {});
  }
  if (action === 'updateRequest') {
    requireKey(body.key);
    updateRequest_(body.id, body.status);
    return { ok: true };
  }
  if (action === 'addQuote') {
    return addQuote_(body.quote || {});
  }
  if (action === 'updateQuote') {
    requireKey(body.key);
    updateQuote_(body.id, body.status);
    return { ok: true };
  }
  if (action === 'addMarket') {
    requireKey(body.key);
    return addMarket_(body.market || {});
  }
  if (action === 'deleteMarket') {
    requireKey(body.key);
    deleteRowById_(TAB_MARKET, '기록일시', body.id);
    return { ok: true };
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

/* 없으면 null — 새 탭이 아직 없는 예전 시트에서도 나머지 기능이 돌아가게 합니다 */
function sheetOpt_(name) {
  try { return ss_().getSheetByName(name); } catch (e) { return null; }
}

var TABS_SPEC = [
  [TAB_SETTING, SETTING_HEAD],
  [TAB_EXTRA, EXTRA_HEAD],
  [TAB_LOSS, LOSS_HEAD],
  [TAB_FEED, FEED_HEAD],
  [TAB_REQ, REQ_HEAD],
  [TAB_QUOTE, QUOTE_HEAD],
  [TAB_MARKET, MARKET_HEAD]
];

/* 새 탭을 필요한 순간에 만듭니다. 만들 수 없는 환경이면 조용히 넘어갑니다. */
function ensureTabs_() {
  var made = [];
  var ss;
  try { ss = ss_(); } catch (e) { return made; }
  for (var i = 0; i < TABS_SPEC.length; i++) {
    var name = TABS_SPEC[i][0];
    var head = TABS_SPEC[i][1];
    try {
      if (ss.getSheetByName(name)) continue;
      if (typeof ss.insertSheet !== 'function') continue;
      var sh = ss.insertSheet(name);
      sh.getRange(1, 1, 1, head.length).setValues([head]);
      try {
        sh.getRange(1, 1, 1, head.length).setFontWeight('bold').setBackground('#FDEEF0');
        sh.setFrozenRows(1);
      } catch (e2) { /* 꾸미기 실패는 무시 */ }
      made.push(name);
    } catch (e3) { /* 권한·이름 문제 등은 무시하고 기본값으로 동작 */ }
  }
  return made;
}

function readTable_(name) {
  var sh = sheet_(name);
  var last = sh.getLastRow();
  if (last < 1) return { sheet: sh, head: [], rows: [] };
  var width = Math.max(1, sh.getLastColumn());
  var values = sh.getRange(1, 1, last, width).getValues();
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

function readOpt_(name) {
  var sh = sheetOpt_(name);
  if (!sh) return [];
  var last = sh.getLastRow();
  if (last < 2) return [];
  var width = Math.max(1, sh.getLastColumn());
  var values = sh.getRange(1, 1, last, width).getValues();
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
  return rows;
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

function text_(v, max) {
  var s = String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim();
  if (max && s.length > max) s = s.slice(0, max);
  return s;
}

function shiftDate_(dayText, days) {
  var m = String(dayText || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return dayText;
  var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  d.setDate(d.getDate() + days);
  return dateText_(d);
}

function weekday_(dayText) {
  var m = String(dayText || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return -1;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getDay();
}

/* 'yyyy-MM-dd' 오늘 */
function todayText_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }

/* 오늘 받으실 수 있는 가장 이른 날 (8시가 지났으면 내일) */
function firstHopeDate_() {
  var now = new Date();
  var h = Number(Utilities.formatDate(now, TZ, 'HH'));
  var t = todayText_();
  return h >= (num_(getSettingsMap_()['마감시각']) || CUTOFF_HOUR) ? shiftDate_(t, 1) : t;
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

function packsOf_(o) { return (PACKS[o.size] || 1) * (Number(o.qty) || 0); }

/* 수령방식 문자열에서 매장 픽업 / 직배송 / 택배를 구분합니다 */
function methodKind_(method) {
  var m = String(method || '');
  if (m.indexOf('픽업') >= 0) return 'pickup';
  if (m.indexOf('직배송') >= 0) return 'delivery';
  if (m.indexOf('택배') >= 0) return 'parcel';
  return '';
}

function methodSlot_(method) {
  var m = String(method || '');
  var i = m.indexOf('·');
  return i >= 0 ? m.slice(i + 1).trim() : '';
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

/* 같은 성함·번호로 들어온 전체 주문 수 (단골 뱃지에 씁니다) */
function countMyOrders_(name, phone) {
  var nm = nameKey_(name);
  var ph = phoneKey_(phone);
  if (!nm || !ph) return 0;
  var n = 0;
  readTable_(TAB_ORDER).rows.forEach(function (r) {
    if (nameKey_(r['고객명']) === nm && phoneKey_(r['연락처']) === ph) n++;
  });
  return n;
}

/* ===== 번호 만들기 ===== */
function nextId_(prefix, tabName, idHead) {
  var t = readTable_(tabName);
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

function deleteRowById_(tabName, idHead, id) {
  var sh = sheet_(tabName);
  var t = readTable_(tabName);
  var target = null;
  t.rows.forEach(function (r) { if (String(r[idHead]) === String(id)) target = r; });
  if (!target) throw new Error('기록을 찾을 수 없습니다: ' + id);
  sh.deleteRow(target._row);
}

/* ===== 주문 만들기 ===== */
function createOrder(order, key) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var name = String(order.name || '').trim();
    var phone = String(order.phone || '').replace(/[^0-9]/g, '');
    var size = String(order.size || '500g').trim();
    var qty = Math.min(99, Math.max(1, Math.round(num_(order.qty) || 1)));
    var method = String(order.method || '매장 픽업').trim();
    var slot = String(order.slot || '').trim();
    var hopeDate = String(order.hopeDate || '').trim();
    var address = String(order.address || '').trim();
    var memo = String(order.memo || '').trim();
    var payMethod = String(order.payMethod || order.pay || '계좌이체').trim();

    if (!name) throw new Error('고객명이 없습니다');
    if (!PACKS[size]) size = '500g';
    if (method === '전국 택배' && size === '500g') throw new Error('택배는 1kg·2kg만 가능합니다');

    // 관리자가 직접 넣은 주문은 금액·날짜를 지정할 수 있습니다(키가 맞을 때만)
    var manual = !!order.manual;
    var keyOk = false;
    try { requireKey(key); keyOk = true; } catch (e) { keyOk = false; }
    var manualOk = manual && keyOk;

    // 수령일은 8시 마감을 지킵니다 (관리자 수동 입력은 예외)
    if (!manualOk) {
      var first = firstHopeDate_();
      if (!hopeDate || hopeDate < first) hopeDate = first;
      if (method === '매장 픽업' && weekday_(hopeDate) === 0) {
        throw new Error('일요일은 매장 픽업이 없습니다. 직배송으로 골라 주세요');
      }
    }
    if (!hopeDate) hopeDate = dateText_(new Date());

    var unit = priceOf_(size);
    var goods = unit * qty;

    // 추가 메뉴 · 선물세트 (서버에 저장된 가격만 인정합니다)
    var picked = [];
    var extrasSum = 0;
    var wanted = Array.isArray(order.extras) ? order.extras : [];
    if (wanted.length) {
      var catalog = getExtras(false);
      var byName = {};
      catalog.forEach(function (it) { byName[nameKey_(it.name)] = it; });
      wanted.forEach(function (w) {
        var it = byName[nameKey_(w && w.name)];
        if (!it) return;
        if (it.on !== 'Y' || it.soldOut === 'Y' || !it.price) return;
        var n = Math.min(20, Math.max(1, Math.round(num_(w.qty) || 1)));
        extrasSum += it.price * n;
        picked.push({ name: it.name, kind: it.kind, price: it.price, qty: n });
      });
    }

    var ship = 0;
    if (method === '김제 직배송') ship = (GRAMS[size] * qty >= 1000) ? 0 : SHIP_FEE_500;
    var amount = goods + extrasSum + ship;
    if (manualOk && num_(order.amount) > 0) amount = num_(order.amount);

    var id = nextId_('M', TAB_ORDER, '주문ID');
    var noteParts = [];
    if (manualOk) noteParts.push('직접 추가');
    var extraText = picked.map(function (p) { return p.name + ' ' + p.qty + ' · ' + p.price * p.qty + '원'; }).join(' / ');
    if (extraText) noteParts.push('추가 ' + extraText);

    var parts = [];
    if (address) parts.push(address);
    if (memo) parts.push(memo);
    var addrMemo = parts.join(' / ');

    // 연락처는 앞자리 0이 사라지지 않도록 텍스트로 저장합니다(시트에 '010… 형태)
    var phoneCell = "'" + phone;
    var methodCell = method + (slot ? ' · ' + slot : '');

    sheet_(TAB_ORDER).appendRow([
      id, nowText(), name, phoneCell, size, qty, methodCell, hopeDate, addrMemo,
      payMethod, amount, '미결제', '미전달', noteParts.join(' · ')
    ]);

    if (!manualOk) notifyOwner_(id, name, phone, size, qty, methodCell, hopeDate, addrMemo, payMethod, amount, picked);

    return { orderId: id, amount: amount, packs: PACKS[size] * qty, extras: picked };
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
  deleteRowById_(TAB_ORDER, '주문ID', orderId);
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
    var id = nextId_('F', TAB_FARM, '정산ID');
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

/* ===== 설정 ===== */
function readSettingsRows_() {
  return readOpt_(TAB_SETTING);
}

function getSettingsMap_() {
  var map = {};
  readSettingsRows_().forEach(function (r) {
    var k = String(r['항목'] || '').trim();
    if (!k) return;
    map[k] = String(r['값'] === null || r['값'] === undefined ? '' : r['값']);
  });
  return map;
}

function getSetting_(map, key) {
  if (map[key] !== undefined && map[key] !== '') return map[key];
  return SETTING_DEFAULTS[key] !== undefined ? SETTING_DEFAULTS[key] : '';
}

/* 손님 화면에 내보내는 값 (개인정보·내부 메모는 넣지 않습니다) */
function getPublicInfo() {
  ensureTabs_();
  var m = getSettingsMap_();
  var cutoff = num_(getSetting_(m, '마감시각')) || CUTOFF_HOUR;
  var prep = num_(getSetting_(m, '오늘준비팩'));
  var today = todayText_();
  var sold = 0;
  readOpt_(TAB_ORDER).forEach(function (r) {
    if (dateText_(r['수령희망일']) !== today) return;
    if (/취소|환불/.test(String(r['전달상태'] || '') + String(r['비고'] || ''))) return;
    sold += packsOf_({ size: String(r['규격'] || ''), qty: num_(r['수량']) || 1 });
  });
  var loss = 0;
  readOpt_(TAB_LOSS).forEach(function (r) {
    if (dateText_(r['날짜']) === today) loss += num_(r['팩수']);
  });
  var remain = prep > 0 ? Math.max(0, prep - sold - loss) : null;

  return {
    version: VERSION,
    notice: getSetting_(m, '공지'),
    soldout: String(getSetting_(m, '품절')).toUpperCase() === 'Y',
    cutoffHour: cutoff,
    pickupSlots: PICKUP_SLOTS,
    deliverySlots: DELIVERY_SLOTS,
    remainPacks: remain,
    prepPacks: prep,
    address: getSetting_(m, '매장주소'),
    phone: getSetting_(m, '매장전화'),
    hours: getSetting_(m, '운영시간'),
    pickupNote: getSetting_(m, '픽업안내'),
    deliverNote: getSetting_(m, '배송안내'),
    bank: getSetting_(m, '계좌은행'),
    account: getSetting_(m, '계좌번호'),
    holder: getSetting_(m, '예금주'),
    kakao: getSetting_(m, '카톡채널'),
    openChat: getSetting_(m, '오픈채팅'),
    groupChat: getSetting_(m, '공구방'),
    bulkUnit: num_(getSetting_(m, '대량단가')) || 28000,
    bulkMin: num_(getSetting_(m, '대량최소')) || 5,
    goal: num_(getSetting_(m, '월목표')) || 10000000,
    giftNote: getSetting_(m, '선물세트안내')
  };
}

function saveSettings_(settings) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    ensureTabs_();
    var sh = sheet_(TAB_SETTING);
    var t = readTable_(TAB_SETTING);
    var stamp = nowText();
    var saved = 0;
    Object.keys(settings || {}).forEach(function (key) {
      var k = String(key || '').trim();
      if (!k) return;
      var v = settings[key];
      v = (v === null || v === undefined) ? '' : String(v);
      if (v.length > 500) v = v.slice(0, 500);
      var target = null;
      t.rows.forEach(function (r) { if (String(r['항목']).trim() === k) target = r; });
      if (target) {
        sh.getRange(target._row, 2).setValue(v);
        sh.getRange(target._row, 3).setValue(stamp);
      } else {
        sh.appendRow([k, v, stamp]);
      }
      saved++;
    });
    return { ok: true, saved: saved, updated: stamp };
  } finally {
    lock.releaseLock();
  }
}

/* ===== 추가 메뉴 · 선물세트 ===== */
function getExtras(publicOnly) {
  var rows = readOpt_(TAB_EXTRA);
  var out = rows.map(function (r) {
    return {
      name: String(r['이름'] || '').trim(),
      kind: String(r['구분'] || '추가').trim() || '추가',
      price: num_(r['가격']),
      on: String(r['사용'] || 'N').toUpperCase() === 'Y' ? 'Y' : 'N',
      soldOut: String(r['품절'] || 'N').toUpperCase() === 'Y' ? 'Y' : 'N',
      memo: String(r['메모'] || '')
    };
  }).filter(function (it) { return !!it.name; });
  if (!out.length) out = DEFAULT_EXTRAS.map(function (x) { return { name: x.name, kind: x.kind, price: x.price, on: x.on, soldOut: x.soldOut, memo: x.memo }; });
  if (publicOnly) {
    return out.filter(function (it) { return it.on === 'Y'; });
  }
  return out;
}

function saveExtras_(items) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    ensureTabs_();
    var sh = sheet_(TAB_EXTRA);
    var last = sh.getLastRow();
    for (var r = last; r >= 2; r--) sh.deleteRow(r);
    var stamp = nowText();
    var n = 0;
    (items || []).forEach(function (it) {
      var name = text_(it && it.name, 40);
      if (!name) return;
      var kind = String(it.kind || '추가') === '선물세트' ? '선물세트' : '추가';
      var price = Math.max(0, Math.round(num_(it.price)));
      var on = it.on === true || String(it.on).toUpperCase() === 'Y' ? 'Y' : 'N';
      var sold = it.soldOut === true || String(it.soldOut).toUpperCase() === 'Y' ? 'Y' : 'N';
      sh.appendRow([name, kind, price, on, sold, text_(it.memo, 120), stamp]);
      n++;
    });
    return { ok: true, count: n };
  } finally {
    lock.releaseLock();
  }
}

/* ===== 로스 ===== */
function getLosses() {
  return readOpt_(TAB_LOSS).map(function (r) {
    return {
      id: String(r['기록ID'] || ''),
      date: dateText_(r['날짜']),
      packs: num_(r['팩수']),
      reason: String(r['이유'] || ''),
      memo: String(r['메모'] || ''),
      at: String(r['기록일시'] || '')
    };
  });
}

function addLoss_(loss) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    ensureTabs_();
    var packs = Math.round(num_(loss.packs));
    if (packs <= 0) throw new Error('로스 팩수를 넣어 주세요');
    var date = String(loss.date || '').trim() || todayText_();
    var id = nextId_('L', TAB_LOSS, '기록ID');
    sheet_(TAB_LOSS).appendRow([id, date, packs, text_(loss.reason, 40), text_(loss.memo, 200), nowText()]);
    return { ok: true, id: id };
  } finally {
    lock.releaseLock();
  }
}

/* ===== 피드백 ===== */
function maskName_(name) {
  var s = String(name || '').trim();
  if (!s) return '손님';
  if (s.length === 1) return s + '님';
  if (s.length === 2) return s.charAt(0) + '*';
  return s.charAt(0) + new Array(s.length - 1).join('*');
}

function getReviews(limit) {
  return readOpt_(TAB_FEED).slice(-(limit || 5)).reverse().map(function (r) {
    return {
      name: maskName_(r['고객명']),
      star: num_(r['별점']) || 5,
      text: String(r['한줄'] || ''),
      at: String(r['기록일시'] || '').slice(0, 10)
    };
  });
}

function getFeedback() {
  return readOpt_(TAB_FEED).map(function (r) {
    return {
      id: String(r['기록ID'] || ''),
      orderId: String(r['주문ID'] || ''),
      name: String(r['고객명'] || ''),
      star: num_(r['별점']) || 5,
      text: String(r['한줄'] || ''),
      at: String(r['기록일시'] || '')
    };
  });
}

function addFeedback_(fb) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    ensureTabs_();
    var orderId = String(fb.orderId || '').trim();
    var name = String(fb.name || '').trim();
    var text = text_(fb.text, 200);
    if (!orderId) throw new Error('주문번호가 없습니다');
    if (!text) throw new Error('한 줄 소감을 적어 주세요');
    var order = findOrder_(orderId);
    if (!order) throw new Error('주문을 찾을 수 없습니다');
    if (nameKey_(order['고객명']) !== nameKey_(name)) throw new Error('주문하신 성함과 달라요');
    var id = nextId_('FB', TAB_FEED, '기록ID');
    var star = Math.min(5, Math.max(1, Math.round(num_(fb.star) || 5)));
    sheet_(TAB_FEED).appendRow([id, orderId, text_(order['고객명'], 20), star, text, nowText()]);
    return { ok: true, id: id };
  } finally {
    lock.releaseLock();
  }
}

/* ===== 픽업 시간 변경 · 취소 요청 ===== */
function getRequests() {
  return readOpt_(TAB_REQ).map(function (r) {
    return {
      id: String(r['요청ID'] || ''),
      orderId: String(r['주문ID'] || ''),
      name: String(r['고객명'] || ''),
      phone: String(r['연락처'] || '').replace(/^'/, ''),
      kind: String(r['종류'] || ''),
      slot: String(r['희망시간'] || ''),
      reason: String(r['사유'] || ''),
      status: String(r['상태'] || '대기'),
      at: String(r['요청일시'] || '')
    };
  });
}

function requestChange_(req) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    ensureTabs_();
    var orderId = String(req.orderId || '').trim();
    var name = String(req.name || '').trim();
    var phone = String(req.phone || '').replace(/[^0-9]/g, '');
    if (!orderId) throw new Error('주문번호가 없습니다');
    var order = findOrder_(orderId);
    if (!order) throw new Error('주문을 찾을 수 없습니다');
    if (nameKey_(order['고객명']) !== nameKey_(name)) throw new Error('주문하신 성함과 달라요');
    if (phoneKey_(order['연락처']) !== phoneKey_(phone)) throw new Error('주문하실 때 적은 번호와 달라요');
    var kind = String(req.kind || '').trim();
    if (['픽업 시간 변경', '배송 시간 변경', '주문 취소'].indexOf(kind) < 0) throw new Error('요청 종류를 골라 주세요');
    var id = nextId_('R', TAB_REQ, '요청ID');
    sheet_(TAB_REQ).appendRow([
      id, orderId, text_(order['고객명'], 20), "'" + phone, kind,
      text_(req.slot, 40), text_(req.reason, 200), '대기', nowText()
    ]);
    return { ok: true, id: id };
  } finally {
    lock.releaseLock();
  }
}

function updateRequest_(id, status) {
  var sh = sheet_(TAB_REQ);
  var t = readTable_(TAB_REQ);
  var target = null;
  t.rows.forEach(function (r) { if (String(r['요청ID']) === String(id)) target = r; });
  if (!target) throw new Error('요청을 찾을 수 없습니다: ' + id);
  sh.getRange(target._row, 8).setValue(String(status || '처리완료'));
}

/* ===== 대량 문의 ===== */
function getQuotes() {
  return readOpt_(TAB_QUOTE).map(function (r) {
    return {
      id: String(r['문의ID'] || ''),
      at: String(r['문의일시'] || ''),
      name: String(r['고객명'] || ''),
      phone: String(r['연락처'] || '').replace(/^'/, ''),
      kg: num_(r['수량kg']),
      hopeDate: dateText_(r['희망일']),
      memo: String(r['메모'] || ''),
      status: String(r['상태'] || '대기')
    };
  });
}

function addQuote_(q) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    ensureTabs_();
    var name = text_(q.name, 30);
    var phone = String(q.phone || '').replace(/[^0-9]/g, '');
    var kg = num_(q.kg);
    if (!name) throw new Error('성함을 적어 주세요');
    if (phone.length < 9) throw new Error('연락처를 정확히 적어 주세요');
    if (kg <= 0) throw new Error('필요한 양을 적어 주세요');
    var id = nextId_('Q', TAB_QUOTE, '문의ID');
    sheet_(TAB_QUOTE).appendRow([
      id, nowText(), name, "'" + phone, kg, String(q.hopeDate || ''), text_(q.memo, 200), '대기'
    ]);
    var unit = getPublicInfo().bulkUnit;
    return { ok: true, id: id, unit: unit, estimate: Math.round(kg * unit) };
  } finally {
    lock.releaseLock();
  }
}

function updateQuote_(id, status) {
  var sh = sheet_(TAB_QUOTE);
  var t = readTable_(TAB_QUOTE);
  var target = null;
  t.rows.forEach(function (r) { if (String(r['문의ID']) === String(id)) target = r; });
  if (!target) throw new Error('문의를 찾을 수 없습니다: ' + id);
  sh.getRange(target._row, 8).setValue(String(status || '처리완료'));
}

/* ===== 시세 메모 ===== */
function getMarket() {
  return readOpt_(TAB_MARKET).map(function (r) {
    return {
      id: String(r['기록일시'] || ''),
      date: dateText_(r['날짜']),
      price: num_(r['시세']),
      memo: String(r['메모'] || ''),
      at: String(r['기록일시'] || '')
    };
  });
}

function addMarket_(m) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    ensureTabs_();
    var date = String(m.date || '').trim() || todayText_();
    var price = Math.round(num_(m.price));
    if (!price) throw new Error('시세를 넣어 주세요');
    var at = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss');
    sheet_(TAB_MARKET).appendRow([date, price, text_(m.memo, 200), at]);
    return { ok: true, at: at };
  } finally {
    lock.releaseLock();
  }
}

/* ===== 요약 ===== */
function getSummary() {
  var today = todayText_();
  var month = today.slice(0, 7);
  var orders = getOrders();
  var farm = getFarm();
  var s = { todayPacks: 0, undelivered: 0, unpaidFarm: 0, monthOrders: 0, monthPacks: 0, monthRevenue: 0, monthPaid: 0, monthCost: 0 };
  orders.forEach(function (o) {
    var packs = packsOf_(o);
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

function getAll() {
  ensureTabs_();
  return {
    ok: true,
    prices: getPrices(),
    orders: getOrders(),
    farm: getFarm(),
    summary: getSummary(),
    settings: getSettingsMap_(),
    extras: getExtras(false),
    losses: getLosses(),
    feedback: getFeedback(),
    requests: getRequests(),
    quotes: getQuotes(),
    market: getMarket(),
    info: getPublicInfo(),
    version: VERSION,
    now: nowText()
  };
}

function findOrder_(orderId) {
  var t = readTable_(TAB_ORDER);
  var found = null;
  t.rows.forEach(function (r) { if (String(r['주문ID']) === String(orderId)) found = r; });
  return found;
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
function notifyOwner_(id, name, phone, size, qty, method, hopeDate, addrMemo, payMethod, amount, picked) {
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
      (picked && picked.length) ? '추가 ' + picked.map(function (p) { return p.name + ' ' + p.qty + '개'; }).join(' / ') : '',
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
  ensureTabs_();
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
  Logger.log(JSON.stringify({
    prices: getPrices(), orders: getOrders().length, farm: getFarm().length,
    summary: getSummary(), info: getPublicInfo(), tabsMade: ensureTabs_()
  }, null, 2));
}
