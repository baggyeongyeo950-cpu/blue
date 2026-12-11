/* AI 에이전트 파트너스 | 땅끝 해남 컨트롤 타워
   화면(index.html) + 데이터(data.json) 분리 구조.
   data.json 만 새로 만들면 화면은 그대로 최신 내용을 보여 줍니다. */
(function () {
  'use strict';

  /* ── 설정 ───────────────────────────────────────────── */
  var PIN = '1234';                       // 임시 PIN (4자리)
  var SESSION_KEY = 'tt.unlocked.v1';
  var MEMO_KEY = 'tt.memos.v1';
  var TODO_KEY = 'tt.todos.v1';

  var DATA_FALLBACK = {
    site: { brandSub: 'AI 에이전트 파트너스', brandTitle: '땅끝 해남 컨트롤 타워' },
    updatedAt: '',
    calendar: { events: [] },
    drive: { files: [] },
    quickLinks: [
      { label: '구글 캘린더', url: 'https://calendar.google.com/calendar/r', color: '#2f6bff' },
      { label: '구글 드라이브', url: 'https://drive.google.com/drive/my-drive', color: '#0f9b8a' },
      { label: '지메일', url: 'https://mail.google.com/', color: '#e8a13a' },
      { label: '네이버 메일', url: 'https://mail.naver.com/', color: '#14b8a6' }
    ]
  };

  var state = { data: DATA_FALLBACK, view: 'home', loaded: false };

  /* ── 작은 도우미 ─────────────────────────────────────── */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad(n) { return n < 10 ? '0' + n : String(n); }
  var WEEK = ['일', '월', '화', '수', '목', '금', '토'];

  function todayMidnight() {
    var d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }
  function parseYMD(s) {
    if (!s) return null;
    var p = String(s).slice(0, 10).split('-');
    if (p.length !== 3) return null;
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }
  function dayDiff(a, b) { return Math.round((a - b) / 86400000); }

  function longDate(d) {
    return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + WEEK[d.getDay()] + '요일';
  }
  function shortDate(d) { return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate()); }
  function relative(d) {
    var diff = dayDiff(todayMidnight(), d);
    if (diff === 0) return '오늘';
    if (diff === 1) return '내일';
    if (diff === 2) return '모레';
    if (diff === -1) return '어제';
    if (diff > 0) return diff + '일 뒤';
    return Math.abs(diff) + '일 전';
  }
  function greeting() {
    var h = new Date().getHours();
    if (h < 5) return '늦은 밤이네요';
    if (h < 11) return '좋은 아침입니다';
    if (h < 14) return '점심시간입니다';
    if (h < 18) return '좋은 오후입니다';
    if (h < 22) return '좋은 저녁입니다';
    return '오늘도 수고 많으셨습니다';
  }

  function toast(msg) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.classList.remove('show'); }, 1900);
  }

  /* ── PIN 잠금 ───────────────────────────────────────── */
  var pinBuf = '';
  var lockScreen = $('#lockScreen');
  var lockHint = $('#lockHint');
  var pinDots = $$('#pinDots span');
  var app = $('#app');

  function renderPin() {
    pinDots.forEach(function (d, i) { d.classList.toggle('on', i < pinBuf.length); });
  }
  function setHint(text, bad) {
    lockHint.textContent = text;
    lockHint.classList.toggle('bad', !!bad);
  }

  function openApp() {
    lockScreen.classList.add('hide');
    app.hidden = false;
    if (!state.loaded) { state.loaded = true; loadData(); }
    paintClock();
  }
  function lockApp() {
    try { sessionStorage.removeItem(SESSION_KEY); } catch (e) {}
    pinBuf = '';
    renderPin();
    setHint('4자리 PIN을 눌러 주세요', false);
    app.hidden = true;
    lockScreen.classList.remove('hide');
    try { window.scrollTo(0, 0); } catch (e) {}
  }

  function submitPin() {
    if (pinBuf.length < 4) { setHint('네 자리를 모두 눌러 주세요', true); return; }
    if (pinBuf === PIN) {
      try { sessionStorage.setItem(SESSION_KEY, '1'); } catch (e) {}
      pinBuf = '';
      renderPin();
      setHint('확인되었습니다', false);
      openApp();
    } else {
      var card = $('#lockCard');
      card.classList.add('shake');
      setTimeout(function () { card.classList.remove('shake'); }, 420);
      setHint('PIN이 맞지 않습니다. 다시 눌러 주세요', true);
      pinBuf = '';
      renderPin();
    }
  }

  function pressKey(k) {
    if (pinBuf.length >= 4) return;
    pinBuf += k;
    renderPin();
    setHint('', false);
    if (pinBuf.length === 4) setTimeout(submitPin, 130);
  }

  $('#keypad').addEventListener('click', function (e) {
    var btn = e.target.closest('button');
    if (!btn) return;
    var act = btn.getAttribute('data-act');
    if (act === 'clear') { pinBuf = ''; renderPin(); setHint('', false); return; }
    if (act === 'enter') { submitPin(); return; }
    var k = btn.getAttribute('data-key');
    if (k) pressKey(k);
  });

  document.addEventListener('keydown', function (e) {
    if (lockScreen.classList.contains('hide')) return;
    if (/^[0-9]$/.test(e.key)) pressKey(e.key);
    else if (e.key === 'Backspace') { pinBuf = pinBuf.slice(0, -1); renderPin(); }
    else if (e.key === 'Enter') submitPin();
  });

  /* ── 시계 / 날짜 ─────────────────────────────────────── */
  function paintClock() {
    var now = new Date();
    var line = longDate(now) + ' · ' + pad(now.getHours()) + ':' + pad(now.getMinutes());
    var side = $('#sideToday');
    if (side) side.innerHTML = longDate(now) + '<br>현재 ' + pad(now.getHours()) + ':' + pad(now.getMinutes());
    var hd = $('#heroDate');
    if (hd) hd.textContent = line;
  }
  setInterval(paintClock, 30000);

  /* ── 화면 이동 ──────────────────────────────────────── */
  var VIEWS = ['home', 'calendar', 'drive', 'memo'];

  function go(view, skipHash) {
    if (VIEWS.indexOf(view) === -1) view = 'home';
    state.view = view;
    $$('.view').forEach(function (s) { s.classList.toggle('active', s.id === 'view-' + view); });
    $$('#nav button').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-view') === view); });
    if (!skipHash) {
      try { history.replaceState(null, '', '#' + view); } catch (e) { location.hash = view; }
    }
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
  }

  $('#nav').addEventListener('click', function (e) {
    var btn = e.target.closest('button[data-view]');
    if (btn) go(btn.getAttribute('data-view'));
  });
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-view]');
    if (btn && !btn.closest('#nav')) go(btn.getAttribute('data-view'));
  });
  $('#brandBtn').addEventListener('click', function () { go('home'); });
  $('#lockBtn').addEventListener('click', lockApp);

  function viewFromHash() {
    var h = (location.hash || '').replace('#', '').replace('/', '');
    return VIEWS.indexOf(h) !== -1 ? h : 'home';
  }
  window.addEventListener('hashchange', function () { go(viewFromHash(), true); });

  /* ── 데이터 ─────────────────────────────────────────── */
  function loadData() {
    fetch('data.json', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (json) {
        state.data = Object.assign({}, DATA_FALLBACK, json || {});
        renderAll();
      })
      .catch(function () {
        state.data = DATA_FALLBACK;
        renderAll();
        var u = $('#updatedLine');
        if (u) u.textContent = 'data.json 을 불러오지 못했습니다. 잠시 뒤 새로 고침해 주세요.';
      });
  }

  function events() {
    var list = (state.data.calendar && state.data.calendar.events) || [];
    return list
      .map(function (e) {
        var d = parseYMD(e.date);
        return d ? { date: d, title: e.title || '일정', note: e.note || '', raw: e } : null;
      })
      .filter(Boolean)
      .sort(function (a, b) { return a.date - b.date; });
  }
  function files() { return (state.data.drive && state.data.drive.files) || []; }
  function upcoming(limit) {
    var t = todayMidnight();
    var ev = events().filter(function (e) { return dayDiff(e.date, t) >= 0; });
    return limit ? ev.slice(0, limit) : ev;
  }
  function past() {
    var t = todayMidnight();
    return events().filter(function (e) { return dayDiff(e.date, t) < 0; }).reverse();
  }

  function eventRow(e) {
    var diff = dayDiff(e.date, todayMidnight());
    var badge, cls;
    if (diff === 0) { badge = '오늘'; cls = 'today'; }
    else if (diff > 0 && diff <= 3) { badge = 'D-' + diff; cls = 'soon'; }
    else if (diff > 3) { badge = 'D-' + diff; cls = 'future'; }
    else { badge = '지난 일정'; cls = 'past'; }
    return '<div class="ev">' +
      '<div class="ev-date' + (diff === 0 ? ' today' : '') + '">' +
        '<span class="m">' + (e.date.getMonth() + 1) + '월</span>' +
        '<span class="d">' + e.date.getDate() + '</span>' +
      '</div>' +
      '<div class="ev-body">' +
        '<p class="ev-title">' + esc(e.title) + '</p>' +
        '<p class="ev-sub">' + esc(shortDate(e.date) + ' (' + WEEK[e.date.getDay()] + ')') +
          (e.note ? ' · ' + esc(e.note) : '') + '</p>' +
      '</div>' +
      '<span class="badge ' + cls + '">' + badge + '</span>' +
    '</div>';
  }

  var TYPE_META = {
    spreadsheet: { cls: 'ico-sheet', tag: 'SHEET', label: '시트' },
    document: { cls: 'ico-doc', tag: 'DOC', label: '문서' },
    folder: { cls: 'ico-folder', tag: 'DIR', label: '폴더' },
    video: { cls: 'ico-video', tag: 'VIDEO', label: '동영상' },
    file: { cls: 'ico-file', tag: 'FILE', label: '파일' }
  };

  function fileCard(f) {
    var meta = TYPE_META[f.type] || TYPE_META.file;
    var openable = !!f.url;
    var inner =
      '<div class="file-top">' +
        '<span class="file-ico ' + meta.cls + '">' + meta.tag + '</span>' +
        '<span class="file-type">' + esc(f.category || meta.label) + '</span>' +
      '</div>' +
      '<p class="file-name">' + esc(f.name) + '</p>' +
      (f.note ? '<p class="file-desc">' + esc(f.note) + '</p>' : '') +
      '<div class="file-foot">' +
        '<span>' + (f.modified ? '수정 ' + esc(f.modified) : '') + '</span>' +
        (openable ? '<span class="open">열기 ↗</span>' : '<span class="closed">링크 비공개</span>') +
      '</div>';
    if (!openable) return '<div class="file">' + inner + '</div>';
    return '<a class="file" href="' + esc(f.url) + '" target="_blank" rel="noopener noreferrer">' + inner + '</a>';
  }

  function renderHome() {
    var d = state.data;
    $('#heroDate').textContent = longDate(new Date()) + ' · ' + pad(new Date().getHours()) + ':' + pad(new Date().getMinutes());
    $('#heroGreet').textContent = greeting() + ', 바비님';

    var up = upcoming();
    var evs = events();
    var openTodos = todos().filter(function (t) { return !t.done; }).length;
    var next = up[0];

    $('#heroLine').textContent = next
      ? '다음 일정은 ' + relative(next.date) + ' · ' + next.title + ' 입니다.'
      : '등록된 일정 중 다가오는 일정은 없습니다. 오늘 하루도 차분히 시작해 보세요.';

    $('#heroMeta').innerHTML =
      '<span class="pill">등록 일정 <b>' + evs.length + '건</b></span>' +
      '<span class="pill">드라이브 문서 <b>' + files().length + '개</b></span>' +
      '<span class="pill">남은 할 일 <b>' + openTodos + '개</b></span>';

    var stats = [
      { k: '다가오는 일정', v: up.length ? up.length + '건' : '없음', c: next ? relative(next.date) + ' · ' + next.title : '새 일정을 넣어 보세요', ic: 'blue', svg: '<path d="M12 7v5l3.2 1.8"/><circle cx="12" cy="12" r="8.2"/>' },
      { k: '등록된 일정', v: evs.length + '건', c: '올해 캘린더 기준', ic: 'teal', svg: '<rect x="4" y="5.5" width="16" height="14" rx="3"/><path d="M8 3.5v3M16 3.5v3M4 10h16"/>' },
      { k: '드라이브 문서', v: files().length + '개', c: '주요 시트 · 문서', ic: 'amber', svg: '<path d="M3.5 8.2a2.5 2.5 0 0 1 2.5-2.5h3.2l2 2.4h6.8a2.5 2.5 0 0 1 2.5 2.5v7.2a2.5 2.5 0 0 1-2.5 2.5H6a2.5 2.5 0 0 1-2.5-2.5z"/>' },
      { k: '오늘의 할 일', v: openTodos + '개', c: todos().length ? '완료 ' + (todos().length - openTodos) + ' / 전체 ' + todos().length : '메모 화면에서 추가', ic: 'rose', svg: '<path d="M5 12.5l4.2 4.2L19 7"/>' }
    ];
    $('#stats').innerHTML = stats.map(function (s) {
      return '<div class="stat">' +
        '<span class="ic ' + s.ic + '"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + s.svg + '</svg></span>' +
        '<p class="k">' + esc(s.k) + '</p>' +
        '<p class="v">' + esc(s.v) + '</p>' +
        '<p class="c">' + esc(s.c) + '</p>' +
      '</div>';
    }).join('');

    var evHtml = up.length
      ? up.slice(0, 4).map(eventRow).join('')
      : (function () {
          var last = past()[0];
          return '<div class="empty">다가오는 일정이 아직 없습니다.<br>캘린더에 새 일정을 넣으시면 여기에 함께 보입니다.</div>' +
                 (last ? eventRow(last) : '');
        })();
    $('#homeEvents').innerHTML = evHtml;

    $('#quickLinks').innerHTML = (d.quickLinks || []).map(function (q) {
      return '<a href="' + esc(q.url) + '" target="_blank" rel="noopener noreferrer">' +
        '<span class="dot" style="background:' + esc(q.color || '#2f6bff') + '"></span>' + esc(q.label) + '</a>';
    }).join('');

    $('#homeTodoNote').innerHTML = openTodos
      ? '남은 할 일 <b>' + openTodos + '개</b>가 있습니다. <a href="#memo" data-view="memo">메모 · 할 일 열기 →</a>'
      : '할 일을 모두 마쳤습니다. <a href="#memo" data-view="memo">새 할 일 적기 →</a>';

    var fl = files().slice(0, 6);
    $('#homeFiles').innerHTML = fl.length
      ? fl.map(function (f) {
          var meta = TYPE_META[f.type] || TYPE_META.file;
          var label = '<span class="tag">' + esc(meta.label) + '</span>' + esc(f.name);
          if (!f.url) return '<span class="mini-file locked">' + label + ' · 비공개</span>';
          return '<a class="mini-file" href="' + esc(f.url) + '" target="_blank" rel="noopener noreferrer">' + label + '</a>';
        }).join('')
      : '<p class="empty">표시할 문서가 없습니다.</p>';

    var upd = $('#updatedLine');
    if (upd && d.updatedAt) {
      var ud = new Date(d.updatedAt);
      upd.textContent = '데이터 마지막 갱신 · ' + longDate(ud) + ' ' + pad(ud.getHours()) + ':' + pad(ud.getMinutes());
    }
  }

  function renderCalendar() {
    var evs = events();
    var t = todayMidnight();
    var up = evs.filter(function (e) { return dayDiff(e.date, t) >= 0; });
    $('#calSub').textContent = evs.length
      ? '모두 ' + evs.length + '건 · 다가오는 일정 ' + up.length + '건'
      : '등록된 일정이 없습니다';
    $('#calList').innerHTML = evs.length
      ? evs.map(eventRow).join('')
      : '<div class="empty">아직 등록된 일정이 없습니다.</div>';
  }

  function renderDrive() {
    var fl = files();
    $('#driveSub').textContent = fl.length
      ? '내 드라이브와 공유받은 문서 중 ' + fl.length + '개'
      : '표시할 문서가 없습니다';
    $('#fileList').innerHTML = fl.length
      ? fl.map(fileCard).join('')
      : '<div class="empty">표시할 문서가 없습니다.</div>';
    if (state.data.drive && state.data.drive.note) $('#driveNote').textContent = state.data.drive.note;
  }

  /* ── 메모 · 할 일 (localStorage) ─────────────────────── */
  function readStore(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      var v = JSON.parse(raw);
      return Array.isArray(v) ? v : fallback;
    } catch (e) { return fallback; }
  }
  function writeStore(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); }
    catch (e) { toast('이 브라우저에는 저장할 수 없습니다'); }
  }
  function memos() { return readStore(MEMO_KEY, []); }
  function todos() { return readStore(TODO_KEY, []); }
  function stamp(d) {
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function renderMemos() {
    var list = memos();
    $('#memoCount').textContent = list.length ? list.length + '개' : '';
    $('#memoList').innerHTML = list.length
      ? list.map(function (m) {
          return '<div class="memo" data-id="' + esc(m.id) + '">' +
            '<div class="txt">' + esc(m.text) + '<span class="when">' + esc(m.when || '') + '</span></div>' +
            '<button type="button" class="del" data-del-memo="' + esc(m.id) + '" title="지우기">✕</button>' +
          '</div>';
        }).join('')
      : '<p class="empty">아직 적어 둔 메모가 없습니다.</p>';
  }

  function renderTodos() {
    var list = todos();
    var done = list.filter(function (t) { return t.done; }).length;
    $('#todoCount').textContent = list.length ? done + ' / ' + list.length + ' 완료' : '';
    $('#todoBar').style.width = list.length ? Math.round((done / list.length) * 100) + '%' : '0%';
    $('#todoList').innerHTML = list.length
      ? list.map(function (t) {
          return '<div class="todo' + (t.done ? ' done' : '') + '">' +
            '<input type="checkbox" data-toggle="' + esc(t.id) + '"' + (t.done ? ' checked' : '') + ' aria-label="완료 표시">' +
            '<span class="txt">' + esc(t.text) + '</span>' +
            '<button type="button" class="del" data-del-todo="' + esc(t.id) + '" title="지우기">✕</button>' +
          '</div>';
        }).join('')
      : '<p class="empty">오늘 할 일을 적어 두면 여기에 쌓입니다.</p>';
  }

  function addMemo() {
    var el = $('#memoInput');
    var text = (el.value || '').trim();
    if (!text) { el.focus(); return; }
    var list = memos();
    list.unshift({ id: 'm' + Date.now(), text: text, when: stamp(new Date()) });
    writeStore(MEMO_KEY, list);
    el.value = '';
    renderMemos();
    renderHome();
    toast('메모를 저장했습니다');
  }
  function addTodo() {
    var el = $('#todoInput');
    var text = (el.value || '').trim();
    if (!text) { el.focus(); return; }
    var list = todos();
    list.push({ id: 't' + Date.now(), text: text, done: false });
    writeStore(TODO_KEY, list);
    el.value = '';
    renderTodos();
    renderHome();
    toast('할 일을 추가했습니다');
  }

  $('#memoAdd').addEventListener('click', addMemo);
  $('#memoInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') addMemo(); });
  $('#todoAdd').addEventListener('click', addTodo);
  $('#todoInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') addTodo(); });

  $('#memoList').addEventListener('click', function (e) {
    var b = e.target.closest('[data-del-memo]');
    if (!b) return;
    writeStore(MEMO_KEY, memos().filter(function (m) { return m.id !== b.getAttribute('data-del-memo'); }));
    renderMemos();
    renderHome();
  });
  $('#todoList').addEventListener('click', function (e) {
    var b = e.target.closest('[data-del-todo]');
    if (!b) return;
    writeStore(TODO_KEY, todos().filter(function (t) { return t.id !== b.getAttribute('data-del-todo'); }));
    renderTodos();
    renderHome();
  });
  $('#todoList').addEventListener('change', function (e) {
    var c = e.target.closest('[data-toggle]');
    if (!c) return;
    var id = c.getAttribute('data-toggle');
    var list = todos().map(function (t) {
      if (t.id === id) t.done = !!c.checked;
      return t;
    });
    writeStore(TODO_KEY, list);
    renderTodos();
    renderHome();
  });
  $('#todoClear').addEventListener('click', function () {
    var list = todos();
    var remain = list.filter(function (t) { return !t.done; });
    if (remain.length === list.length) { toast('완료한 일이 없습니다'); return; }
    writeStore(TODO_KEY, remain);
    renderTodos();
    renderHome();
    toast('완료한 일을 지웠습니다');
  });

  /* ── 전체 렌더 ──────────────────────────────────────── */
  function renderAll() {
    renderHome();
    renderCalendar();
    renderDrive();
    renderMemos();
    renderTodos();
  }

  /* ── 시작 ───────────────────────────────────────────── */
  renderPin();
  setHint('4자리 PIN을 눌러 주세요', false);
  renderMemos();
  renderTodos();

  var unlocked = false;
  try { unlocked = sessionStorage.getItem(SESSION_KEY) === '1'; } catch (e) {}
  if (unlocked) {
    go(viewFromHash(), true);
    openApp();
  } else {
    lockScreen.classList.remove('hide');
    app.hidden = true;
  }
  paintClock();
})();
