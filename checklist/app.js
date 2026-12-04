'use strict';

/* ── 데이터 ───────────────────────────────────────────── */

const CHECK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.6l4.5 4.5L19 7.3"/></svg>';

const SECTIONS = {
  morning: { label: '아침', emoji: '🌅' },
  lunch:   { label: '점심', emoji: '☀️' },
  evening: { label: '저녁', emoji: '🌙' },
  weekly:  { label: '주간', emoji: '📅' }
};
const DAILY_SECTIONS = ['morning', 'lunch', 'evening'];

const DEFAULTS = [
  { id: 'm1', section: 'morning', text: '08:00 생딸기 마감 정리 확인 및 농장 발주 완료' },
  { id: 'm2', section: 'morning', text: '에스프레소 머신 예열 · 보일러 압력 · 첫 샷 추출 테스트' },
  { id: 'm3', section: 'morning', text: '제빙기 얼음 상태 확인 및 스쿱 소독' },
  { id: 'm4', section: 'morning', text: '오븐 예열 · 에그타르트 & 구움과자 1차 굽기 (남은 흰자 머랭롤용 분리)' },
  { id: 'm5', section: 'morning', text: '생딸기 입고 검수 (무른 과 선별 · 2~5°C 냉장 보관)' },
  { id: 'm6', section: 'morning', text: '오늘 판매 수량 확정 (두쫀쿠 · 머랭롤 · 구움과자)' },
  { id: 'm7', section: 'morning', text: '09:50 배달앱 3사(배민 · 요기요 · 먹깨비) 품절 동기화 및 오픈' },
  { id: 'm8', section: 'morning', text: '포스 시재 확인 · 홀 테이블 · 화장실 휴지/핸드워시 체크' },

  { id: 'l1', section: 'lunch', text: '11:55 배민 품절 자동해제 재확인 (3사 재고 맞추기)' },
  { id: 'l2', section: 'lunch', text: '네이버폼 · 웹앱 신규 주문 및 입금/김제사랑카드/페이앱 대조' },
  { id: 'l3', section: 'lunch', text: '스팀완드 즉시 세척 · 바(Bar) 행주 구분 및 얼음/컵/원두 보충' },
  { id: 'l4', section: 'lunch', text: '두쫀쿠 · 머랭롤 소진 임박 시(1~2개 남음) 배달앱 즉시 품절 처리' },
  { id: 'l5', section: 'lunch', text: '픽업 손님 응대 (카톡 채널 쿠폰 QR · 연말 예약 안내)' },
  { id: 'l6', section: 'lunch', text: '오후 추가 베이킹 & 당근/인스타/스레드 실물 사진 1건 업로드' },
  { id: 'l7', section: 'lunch', text: '배민 · 요기요 · 네이버 플레이스 리뷰 답글 확인' },

  { id: 'e1', section: 'evening', text: '퇴근길 생딸기 픽업 및 2차 직배송 완료 확인' },
  { id: 'e2', section: 'evening', text: '19:20 배달앱 3사 먼저 영업 종료 (마감 직전 취소 방지)' },
  { id: 'e3', section: 'evening', text: '에스프레소 머신 백플러싱 · 스팀완드 팁 & 드립 트레이 세척' },
  { id: 'e4', section: 'evening', text: '그라인더 원두 보관 · 블렌더 건조 · 싱크대/배수구 마감 청소' },
  { id: 'e5', section: 'evening', text: '개봉 재료(생크림 · 우유 · 디저트) 밀봉 및 날짜 라벨링' },
  { id: 'e6', section: 'evening', text: '포스 · 현금 시재 정산 및 오늘 생딸기 판매/입고 시트 기록' },
  { id: 'e7', section: 'evening', text: '내일 품절 메뉴 미리 걸기 · 내일 생딸기 발주 가집계' },
  { id: 'e8', section: 'evening', text: '오븐 · 냉장고 문 · 냉난방기 · 조명 · 출입문 잠금 최종 확인' },

  { id: 'w1', section: 'weekly', text: '제빙기 내부 청소 · 스쿱 열탕 소독' },
  { id: 'w2', section: 'weekly', text: '냉장고 · 쇼케이스 선반 닦기' },
  { id: 'w3', section: 'weekly', text: '시럽 펌프 세척' },
  { id: 'w4', section: 'weekly', text: '그라인더 날 분해 청소' },
  { id: 'w5', section: 'weekly', text: '생딸기 시세 대비 판매가 · 포장재 재고 점검' }
];

const DATE_KEY = d => `more_checklist_${d}`;
const WEEK_KEY = w => `more_checklist_week_${w}`;
const CUSTOM_KEY = 'more_checklist_custom_v1';
const HIDDEN_KEY = 'more_checklist_hidden_v1';
const INSTALL_KEY = 'more_checklist_install_dismissed';

/* ── 날짜 도우미 ──────────────────────────────────────── */

const pad2 = n => String(n).padStart(2, '0');
const toISO = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const fromISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const todayISO = () => toISO(new Date());
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const fmtLabel = s => `${s} (${WEEKDAYS[fromISO(s).getDay()]})`;
const addDays = (s, n) => { const d = fromISO(s); d.setDate(d.getDate() + n); return toISO(d); };
const diffDays = (a, b) => Math.round((fromISO(a) - fromISO(b)) / 86400000);
const isValidDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(fromISO(s).getTime());

function weekKeyOf(dateStr) {
  const d = fromISO(dateStr);
  const t = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = (t.getDay() + 6) % 7;
  t.setDate(t.getDate() - day + 3);
  const year = t.getFullYear();
  const jan4 = new Date(year, 0, 4);
  const jan4Day = (jan4.getDay() + 6) % 7;
  const week1Thu = new Date(year, 0, 4 - jan4Day + 3);
  const week = Math.round((t - week1Thu) / (7 * 86400000)) + 1;
  return `${year}-W${pad2(week)}`;
}
function weekStart(dateStr) {
  const d = fromISO(dateStr);
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day);
  return d;
}
function weekRangeLabel(dateStr) {
  const s = weekStart(dateStr);
  const e = new Date(s.getFullYear(), s.getMonth(), s.getDate() + 6);
  return `${s.getMonth() + 1}/${s.getDate()} ~ ${e.getMonth() + 1}/${e.getDate()}`;
}
function fmtTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/* ── 저장 ─────────────────────────────────────────────── */

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const v = JSON.parse(raw);
    return v == null ? fallback : v;
  } catch (e) { return fallback; }
}
function writeJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch (e) { toast('이 브라우저에 저장할 수 없어요'); return false; }
}
function loadDay(date) {
  const raw = readJSON(DATE_KEY(date), null);
  if (!raw || typeof raw !== 'object') return { done: {}, memo: '' };
  return {
    done: (raw.done && typeof raw.done === 'object') ? raw.done : {},
    memo: typeof raw.memo === 'string' ? raw.memo : ''
  };
}
function loadWeek(key) {
  const raw = readJSON(WEEK_KEY(key), null);
  if (!raw || typeof raw !== 'object' || !raw.done || typeof raw.done !== 'object') return { done: {} };
  return { done: raw.done };
}

/* ── 상태 ─────────────────────────────────────────────── */

let currentDate = todayISO();
let record = loadDay(currentDate);
let weekKeyStr = weekKeyOf(currentDate);
let weekRecord = loadWeek(weekKeyStr);
let custom = Array.isArray(readJSON(CUSTOM_KEY, [])) ? readJSON(CUSTOM_KEY, []).filter(i => i && i.id && i.section && i.text) : [];
let hidden = new Set((Array.isArray(readJSON(HIDDEN_KEY, [])) ? readJSON(HIDDEN_KEY, []) : []).filter(x => typeof x === 'string'));
let editing = false;
let filterMode = 'all';
let lastPct = -1;
let memoTimer = null;
let toastTimer = null;
let knownToday = todayISO();

/* ── DOM ──────────────────────────────────────────────── */

const $ = id => document.getElementById(id);
const dateInput = $('dateInput');
const dateText = $('dateText');
const relChip = $('relChip');
const prevBtn = $('prevBtn');
const nextBtn = $('nextBtn');
const todayBtn = $('todayBtn');
const progressCard = $('progressCard');
const progressTitle = $('progressTitle');
const progressText = $('progressText');
const progressFill = $('progressFill');
const board = $('board');
const filters = $('filters');
const chips = Array.from(filters.querySelectorAll('.chip'));
const listEls = {
  morning: $('list-morning'), lunch: $('list-lunch'),
  evening: $('list-evening'), weekly: $('list-weekly')
};
const countEls = {
  morning: $('count-morning'), lunch: $('count-lunch'),
  evening: $('count-evening'), weekly: $('count-weekly')
};
const weekRangeEl = $('weekRange');
const memoEl = $('memo');
const memoStatus = $('memoStatus');
const editBtn = $('editBtn');
const toastEl = $('toast');
const sheet = $('sheet');
const installBar = $('installBar');
const importFile = $('importFile');

/* ── 토스트 ───────────────────────────────────────────── */

function hideToast() {
  toastEl.classList.remove('show');
  clearTimeout(toastTimer);
}
function toast(msg, actionLabel, actionFn) {
  toastEl.textContent = '';
  const span = document.createElement('span');
  span.textContent = msg;
  toastEl.appendChild(span);
  if (actionLabel && typeof actionFn === 'function') {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = actionLabel;
    b.addEventListener('click', () => { hideToast(); actionFn(); });
    toastEl.appendChild(b);
  }
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, actionLabel ? 6000 : 2400);
}

/* ── 항목 ─────────────────────────────────────────────── */

function itemsFor(section) {
  return [
    ...DEFAULTS.filter(i => i.section === section),
    ...custom.filter(i => i.section === section)
  ];
}
function isCustomId(id) {
  return custom.some(c => c.id === id);
}
function recordFor(section, dateOverrideWeek) {
  return section === 'weekly' ? weekRecord : record;
}

function buildItem(item, section, doneAt, isHidden) {
  const li = document.createElement('li');
  li.className = 'item' + (doneAt ? ' done' : '') + (isHidden ? ' is-hidden' : '');
  li.dataset.id = item.id;
  li.dataset.section = section;
  li.setAttribute('role', 'checkbox');
  li.setAttribute('aria-checked', doneAt ? 'true' : 'false');
  li.tabIndex = 0;

  const box = document.createElement('span');
  box.className = 'box';
  box.setAttribute('aria-hidden', 'true');
  box.innerHTML = CHECK_SVG;

  const label = document.createElement('span');
  label.className = 'label';
  label.textContent = item.text;
  if (isHidden) {
    const tag = document.createElement('em');
    tag.className = 'hid-tag';
    tag.textContent = '숨김';
    label.appendChild(tag);
  }

  const stamp = document.createElement('span');
  stamp.className = 'stamp';
  stamp.textContent = doneAt ? fmtTime(doneAt) : '';

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'row-btn';
  btn.textContent = isHidden ? '되살리기' : (isCustomId(item.id) ? '삭제' : '숨기기');

  li.append(box, label, stamp, btn);
  return li;
}

function renderSection(section) {
  const ul = listEls[section];
  if (!ul) return;
  ul.textContent = '';
  const rec = recordFor(section);
  let total = 0;
  let done = 0;

  for (const item of itemsFor(section)) {
    const isHidden = hidden.has(item.id);
    const doneAt = rec.done[item.id];
    if (isHidden) {
      if (editing) ul.appendChild(buildItem(item, section, doneAt, true));
      continue;
    }
    total += 1;
    if (doneAt) done += 1;
    ul.appendChild(buildItem(item, section, doneAt, false));
  }

  if (countEls[section]) countEls[section].textContent = `${done}/${total}`;
}

function renderAll() {
  dateInput.value = currentDate;
  dateText.textContent = fmtLabel(currentDate);

  const rel = relText(currentDate);
  relChip.textContent = rel.text;
  relChip.classList.toggle('is-other', rel.other);

  weekRangeEl.textContent = (weekKeyStr === weekKeyOf(todayISO()) ? '이번 주 ' : '') + weekRangeLabel(currentDate);

  if (memoEl.value !== record.memo) memoEl.value = record.memo;

  for (const section of Object.keys(SECTIONS)) renderSection(section);
  updateProgress();
}

function relText(date) {
  const diff = diffDays(date, todayISO());
  if (diff === 0) return { text: '오늘', other: false };
  if (diff === -1) return { text: '어제', other: true };
  if (diff === 1) return { text: '내일', other: true };
  if (diff < 0) return { text: `${-diff}일 전`, other: true };
  return { text: `${diff}일 후`, other: true };
}

function sectionStats(section) {
  const rec = recordFor(section);
  let total = 0;
  let done = 0;
  for (const item of itemsFor(section)) {
    if (hidden.has(item.id)) continue;
    total += 1;
    if (rec.done[item.id]) done += 1;
  }
  return { total, done };
}

function updateProgress(allowToast) {
  let total = 0;
  let done = 0;
  for (const section of DAILY_SECTIONS) {
    const s = sectionStats(section);
    total += s.total;
    done += s.done;
  }
  const pct = total ? Math.round((done / total) * 100) : 0;
  progressFill.style.width = `${pct}%`;
  progressText.textContent = `${done} / ${total} 완료 · ${pct}%`;

  const complete = total > 0 && done === total;
  progressCard.classList.toggle('done', complete);
  progressTitle.textContent = complete
    ? '오늘 마감 완료'
    : (currentDate === todayISO() ? '오늘 진행률' : '이날 진행률');

  if (allowToast && complete && lastPct >= 0 && lastPct < 100) {
    toast('오늘 체크리스트 완료 🎉');
  }
  lastPct = pct;

  for (const section of Object.keys(SECTIONS)) {
    const s = sectionStats(section);
    if (countEls[section]) countEls[section].textContent = `${s.done}/${s.total}`;
  }
}

/* ── 체크 토글 ────────────────────────────────────────── */

function toggleItem(li) {
  if (!li || li.classList.contains('is-hidden')) return;
  const section = li.dataset.section;
  const id = li.dataset.id;
  const rec = recordFor(section);

  if (rec.done[id]) delete rec.done[id];
  else rec.done[id] = new Date().toISOString();

  if (section === 'weekly') saveWeek();
  else saveDay();

  const done = Boolean(rec.done[id]);
  li.classList.toggle('done', done);
  li.setAttribute('aria-checked', done ? 'true' : 'false');
  const stamp = li.querySelector('.stamp');
  if (stamp) stamp.textContent = done ? fmtTime(rec.done[id]) : '';

  updateProgress(true);
}

/* ── 저장 실행 ────────────────────────────────────────── */

function saveDay() {
  const empty = Object.keys(record.done).length === 0 && !record.memo.trim();
  if (empty) {
    try { localStorage.removeItem(DATE_KEY(currentDate)); } catch (e) { /* noop */ }
    return;
  }
  writeJSON(DATE_KEY(currentDate), { ...record, updatedAt: new Date().toISOString() });
}
function saveWeek() {
  if (Object.keys(weekRecord.done).length === 0) {
    try { localStorage.removeItem(WEEK_KEY(weekKeyStr)); } catch (e) { /* noop */ }
    return;
  }
  writeJSON(WEEK_KEY(weekKeyStr), { ...weekRecord, updatedAt: new Date().toISOString() });
}
function persistCustom() { writeJSON(CUSTOM_KEY, custom); }
function persistHidden() { writeJSON(HIDDEN_KEY, Array.from(hidden)); }

/* ── 편집: 숨기기 · 되살리기 · 삭제 · 추가 ────────────── */

function hideItem(id, section) {
  hidden.add(id);
  persistHidden();
  renderSection(section);
  updateProgress(false);
  toast('항목을 숨겼어요', '되돌리기', () => {
    hidden.delete(id);
    persistHidden();
    renderSection(section);
    updateProgress(false);
  });
}

function restoreItem(id, section) {
  hidden.delete(id);
  persistHidden();
  renderSection(section);
  updateProgress(false);
  toast('항목을 되살렸어요');
}

function deleteCustom(id, section) {
  const index = custom.findIndex(c => c.id === id);
  if (index < 0) return;
  const removed = custom.splice(index, 1)[0];
  const previousDone = record.done[id];
  delete record.done[id];
  saveDay();
  persistCustom();
  renderSection(section);
  updateProgress(false);
  toast('항목을 삭제했어요', '되돌리기', () => {
    custom.splice(Math.min(index, custom.length), 0, removed);
    persistCustom();
    if (previousDone) { record.done[id] = previousDone; saveDay(); }
    renderSection(section);
    updateProgress(false);
  });
}

function handleRowButton(li) {
  const id = li.dataset.id;
  const section = li.dataset.section;
  if (li.classList.contains('is-hidden')) restoreItem(id, section);
  else if (isCustomId(id)) deleteCustom(id, section);
  else hideItem(id, section);
}

function closeAddForm() {
  const open = board.querySelector('.add-form');
  if (open) open.remove();
}

function openAddForm(section) {
  closeAddForm();
  const ul = listEls[section];
  if (!ul) return;
  const row = document.createElement('li');
  row.className = 'add-form';

  const input = document.createElement('input');
  input.type = 'text';
  input.maxLength = 80;
  input.placeholder = '새 체크 항목';
  input.setAttribute('aria-label', '새 체크 항목');

  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.textContent = '추가';

  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'ghost';
  cancelBtn.textContent = '취소';

  const save = () => {
    const text = input.value.trim().replace(/\s+/g, ' ');
    if (!text) { input.focus(); return; }
    const id = `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
    custom.push({ id, section, text });
    persistCustom();
    renderSection(section);
    updateProgress(false);
    closeAddForm();
    toast('항목을 추가했어요');
  };

  saveBtn.addEventListener('click', save);
  cancelBtn.addEventListener('click', closeAddForm);
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); save(); }
    if (e.key === 'Escape') { e.preventDefault(); closeAddForm(); }
  });

  row.append(input, saveBtn, cancelBtn);
  ul.appendChild(row);
  input.focus();
}

/* ── 날짜 이동 ────────────────────────────────────────── */

function setDate(next) {
  if (!isValidDate(next) || next === currentDate) {
    if (next === currentDate) renderAll();
    return;
  }
  currentDate = next;
  record = loadDay(currentDate);
  weekKeyStr = weekKeyOf(currentDate);
  weekRecord = loadWeek(weekKeyStr);
  lastPct = -1;
  closeAddForm();
  renderAll();
}

/* ── 이벤트 ───────────────────────────────────────────── */

board.addEventListener('click', e => {
  const li = e.target.closest('.item');
  if (!li) return;
  const btn = e.target.closest('.row-btn');
  if (btn) {
    e.preventDefault();
    e.stopPropagation();
    handleRowButton(li);
    return;
  }
  toggleItem(li);
});

board.addEventListener('keydown', e => {
  if (e.key !== ' ' && e.key !== 'Enter') return;
  if (e.target.closest('.row-btn') || e.target.closest('.add-form')) return;
  const li = e.target.closest('.item');
  if (!li) return;
  e.preventDefault();
  toggleItem(li);
});

board.addEventListener('click', e => {
  const addBtn = e.target.closest('.add-item');
  if (!addBtn) return;
  openAddForm(addBtn.dataset.section);
});

filters.addEventListener('click', e => {
  const chip = e.target.closest('.chip');
  if (!chip) return;
  filterMode = chip.dataset.filter || 'all';
  board.dataset.filter = filterMode;
  board.classList.toggle('single', filterMode !== 'all');
  chips.forEach(c => c.classList.toggle('is-on', c.dataset.filter === filterMode));
});

prevBtn.addEventListener('click', () => setDate(addDays(currentDate, -1)));
nextBtn.addEventListener('click', () => setDate(addDays(currentDate, 1)));
todayBtn.addEventListener('click', () => {
  if (currentDate === todayISO()) { toast('지금 열린 날짜가 오늘이에요'); return; }
  setDate(todayISO());
});

dateInput.addEventListener('change', () => {
  if (isValidDate(dateInput.value)) setDate(dateInput.value);
  else dateInput.value = currentDate;
});
dateInput.addEventListener('click', () => {
  try { if (typeof dateInput.showPicker === 'function') dateInput.showPicker(); } catch (e) { /* native picker */ }
});

memoEl.addEventListener('input', () => {
  record.memo = memoEl.value;
  saveDay();
  memoStatus.textContent = '저장됨';
  memoStatus.classList.add('is-saved');
  clearTimeout(memoTimer);
  memoTimer = setTimeout(() => {
    memoStatus.textContent = '자동 저장';
    memoStatus.classList.remove('is-saved');
  }, 1500);
});
memoEl.addEventListener('blur', saveDay);

editBtn.addEventListener('click', () => {
  editing = !editing;
  document.body.classList.toggle('editing', editing);
  editBtn.setAttribute('aria-pressed', editing ? 'true' : 'false');
  editBtn.textContent = editing ? '편집 완료' : '편집';
  closeAddForm();
  renderAll();
  if (editing) toast('항목을 숨기거나 새로 추가할 수 있어요');
});

document.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
  if (e.key === 'ArrowLeft') setDate(addDays(currentDate, -1));
  else if (e.key === 'ArrowRight') setDate(addDays(currentDate, 1));
  else if (e.key === 'Escape') { closeAddForm(); sheet.hidden = true; }
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  const now = todayISO();
  if (now === knownToday) return;
  const wasToday = currentDate === knownToday;
  knownToday = now;
  if (wasToday) {
    setDate(now);
    toast('날짜가 바뀌어서 오늘로 이동했어요');
  }
});

window.addEventListener('pagehide', () => { saveDay(); saveWeek(); });

/* ── 홈 화면 추가 안내 ───────────────────────────────── */

const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = window.navigator.standalone === true
  || window.matchMedia('(display-mode: standalone)').matches;

function dismissInstall() {
  try { localStorage.setItem(INSTALL_KEY, '1'); } catch (e) { /* noop */ }
  installBar.hidden = true;
}
if (installBar && isIOS && !isStandalone && readJSON(INSTALL_KEY, null) !== '1') {
  installBar.hidden = false;
}
$('installGo')?.addEventListener('click', () => { sheet.hidden = false; });
$('installClose')?.addEventListener('click', dismissInstall);
$('sheetClose')?.addEventListener('click', () => { sheet.hidden = true; });
$('sheetOk')?.addEventListener('click', () => { sheet.hidden = true; dismissInstall(); });
sheet?.addEventListener('click', e => { if (e.target === sheet) sheet.hidden = true; });

/* ── 백업 · 불러오기 ─────────────────────────────────── */

$('exportBtn')?.addEventListener('click', () => {
  const out = {};
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith('more_checklist_')) out[k] = localStorage.getItem(k);
    }
  } catch (e) { /* noop */ }
  const payload = { app: 'more-checklist', exportedAt: new Date().toISOString(), data: out };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `more-checklist-backup-${todayISO()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  toast('기록을 파일로 내려받았어요');
});

$('importBtn')?.addEventListener('click', () => importFile.click());
importFile?.addEventListener('change', async () => {
  const file = importFile.files && importFile.files[0];
  importFile.value = '';
  if (!file) return;
  try {
    const payload = JSON.parse(await file.text());
    const data = payload.data || payload;
    const keys = Object.keys(data).filter(k => k.startsWith('more_checklist_') && typeof data[k] === 'string');
    if (!keys.length) throw new Error('empty');
    const ok = window.confirm(`기록 ${keys.length}개를 불러올까요?\n같은 날짜의 기존 기록은 덮어써요.`);
    if (!ok) return;
    keys.forEach(k => { try { localStorage.setItem(k, data[k]); } catch (e) { /* noop */ } });
    record = loadDay(currentDate);
    weekRecord = loadWeek(weekKeyStr);
    custom = Array.isArray(readJSON(CUSTOM_KEY, [])) ? readJSON(CUSTOM_KEY, []) : [];
    hidden = new Set((readJSON(HIDDEN_KEY, []) || []).filter(x => typeof x === 'string'));
    lastPct = -1;
    renderAll();
    toast('기록을 불러왔어요');
  } catch (e) {
    window.alert('백업 파일을 읽을 수 없어요. 모어 체크에서 내려받은 JSON 파일인지 확인해 주세요.');
  }
});

/* ── 시작 · 서비스워커 ───────────────────────────────── */

renderAll();

const secureForSW = location.protocol === 'https:'
  || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
if ('serviceWorker' in navigator && secureForSW) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => { /* 오프라인 캐시는 없어도 동작 */ });
  });
}
