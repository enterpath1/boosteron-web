/*!
 * wonil-toolbox.js — WONIL 공통 🧰 내 도구 박스 (관리자·직원 전용)
 * v1.6.4 · zero dependency · namespaced wtb- · 글래스 명령 도크 + [핀] 번호 점 격자·연결 화살표 + 전체 핀 격자 통째 드래그 + 닫힌 영역 실시간 컬러 미리보기(화살표 방향 무관) + 20×10 (200) 극정밀 격자 + 화살표 거리(px·cm) 표시 + 200 점 넉넉한 호버·클릭 히트 영역 + [모두 선택] 모드
 * v1.6.0 추가 — 별도 슬림 팝업 창 분리: pc 도크를 window.open 팝업 창으로 띄워 메인 페이지를 새로고침(F5)·이동해도 도구 창과 🔴 영상 수정(getDisplayMedia) 녹화가 끊기지 않는다. 팝업 ↔ 메인은 BroadcastChannel('wonil-toolbox-sync') 양방향 연동 · 팝업 차단·모바일은 인라인 독 폴백 + localStorage 열림 상태 복원.
 * v1.6.1 — 🔴 영상 수정을 인라인·팝업 모두 실제 화면 캡처(getDisplayMedia + MediaRecorder) 우선으로 바꿈(DOM 스냅샷은 <video> 픽셀을 못 그려 빈 박스·티커 overflow 로 찌그러졌음) · getDisplayMedia 미지원 환경만 DOM 캔버스로 폴백 + 안내 · 📸 화면 캡처 캔버스 폭을 documentElement.clientWidth 로 잘라 가로 overflow 에 안 찌그러짐
 * v1.6.2 — 팝업 🔴 영상 수정 녹화 창 수정: Chrome 은 getDisplayMedia() 를 호출한 창 크기로 공유 선택 창을 그려 슬림 팝업(452×190)에서 부르면 목록이 찌그러지고 '공유'가 막혔다 → opener(원래 큰 창)가 살아 있으면 window.opener.focus() 후 opener.navigator.mediaDevices.getDisplayMedia(...) 를 직접 호출해 선택 창이 큰 창 중앙에 정상 크기로 뜨게 함 · 실패·권한 오류 시에만 팝업을 임시 720×560 로 키워(resizeTo) 이 창에서 다시 시도하고 복원 · 옵션에 preferCurrentTab:true · selfBrowserSurface:'include' · surfaceSwitching:'include' · frameRate ideal/max 30 적용(현재 보고 있는 탭이 기본 선택) · opener 리로드로 stream 트랙이 ended 되면 기존 stopRec→finishRec 미리보기로 안전 종료·자동 보관
 * v1.6.4 — 핀 → 컬러 스트립 [글자 색] 옆에 [모두 선택] 모드 추가: 고른 색으로 닫힌 영역 안의 글자(color) · 테두리/가로선(border-color·outline-color) · 작은 포인트 배경(버튼·배지·칩·알약·강조 바 — 큰 섹션·페이지 캔버스 제외) · 인라인 SVG(fill·stroke) 색을 한꺼번에 바꿔 전체 색감을 미리 본다. 배경을 바꾼 버튼 위 글자·아이콘은 밝기에 따라 흑/백으로 자동 대비. 원본 <img>·.png/.webp 로고·<video> 는 절대 건드리지 않는다. 바꾼 인라인 속성은 전부 저장해 두었다가 색을 풀거나 지우기/종료하면 100% 원래대로 복원.
 * v1.6.3 — 팝업 🔴 영상 수정 미리보기 화면 수정: 팝업 <video id="wtbPopRecVideo"> 가 #wtbRecVideo 전용 CSS 를 못 받아 원본 해상도로 넘쳐 잘리고 컨트롤 바가 가려지던 문제 → 두 영상 공용 셀렉터(#wtbRecVideo, #wtbPopRecVideo)에 object-fit:contain · width/height 100% · max-height:100% · background:#000 적용 · 모달을 flex column(header 고정 + .wtb-rec-stage flex:1 min-height:0 overflow hidden + footer 고정) · 카드 고정 높이(.wtb-rec-card height:94vh·max 760px)로 컨트롤 바가 아래로 밀려 잘리지 않게 함 · controls·playsinline·preload="metadata" 보장 · 헤더 옆에 길이·해상도·용량(00:08 · 1280×720 · 1.2MB) 작게 표시 · 팝업 미리보기 열면 window.resizeTo(Math.max(w,860), Math.max(h,620)) 를 screen.availWidth/availHeight 로 clamp 해 키우고 닫기(닫기·×·ESC) 시 452×190 슬림 바 크기로 복원 · v1.6.2 opener getDisplayMedia·720×560 폴백·preferCurrentTab 등 그대로
 *
 * ── 쓰는 법 ────────────────────────────────────────────────────────────────
 *   <script src="/assets/wonil-toolbox.js"></script>
 *   <script>
 *     WonilToolbox.configure({ site: 'boosteron', label: '부스터온' });
 *     // 로그인한 관리자/직원일 때만 true — 로그아웃하면 false
 *     WonilToolbox.setAllowed(!!loggedIn);
 *   </script>
 *
 *   · 기본 상태는 "숨김(비허용)" — setAllowed(true) 를 부르기 전에는 DOM 자체를 만들지 않는다.
 *   · setAllowed(false) 를 부르면 박스·모달·필을 DOM 에서 완전히 지운다 (공개 방문자 0 clutter).
 *
 * ── 공개 API (window.WonilToolbox) ────────────────────────────────────────
 *   configure(opts)      site, label, offsetRight, offsetBottom, zIndex, captureRoot
 *   setAllowed(bool)     허용/비허용 (비허용 → DOM 제거)
 *   setAllowedForEmail(email)  소유자 이메일(OWNER_EMAILS)일 때만 허용 — 사이트 연동은 이 함수를 쓴다
 *   isOwnerEmail(email)  소유자 이메일인지 (소문자·trim 정확 일치)
 *   isAllowed()          현재 허용 여부
 *   isMounted()          DOM 이 붙어 있는지
 *   open() / close() / toggle()          도구 박스 바 열기/닫기
 *   openUrlModal() / closeUrlModal()
 *   validateUrl(raw)     → { state: 'idle'|'blocked'|'warn'|'ok', host, path, url, message }
 *   openCapture() / openIdea()           화면 캡처 / 아이디어 찬스 (캡처 + 펜)
 *   toggleRecord()       영상 수정 (DOM 캔버스 녹화, 지원 브라우저만)
 *   openPopup()          pc 도크를 별도 슬림 팝업 창으로 분리 (차단·모바일은 false → 인라인 폴백)
 *   isPopupAlive()       별도 팝업 창이 연결돼 있는지
 *   resetBoxPosition()   드래그한 박스 위치 초기화
 *   destroy()            완전 정리
 */
(function (global) {
  'use strict';

  if (global.WonilToolbox && global.WonilToolbox.__isWonilToolbox) return;

  var VERSION = '1.6.4';
  var ROOT_ID = 'wtbRoot';
  var BOX_POS_KEY = 'wtb_box_pos_v1';
  var PIN_BAR_POS_KEY = 'wtb_pin_bar_pos_v1';
  var URL_REQ_KEY = 'wtb_last_url_request';

  /* v1.6.0 — 별도 팝업 창 분리 */
  var SYNC_CHANNEL = 'wonil-toolbox-sync';
  var POPUP_NAME = 'wonil_toolbox_win';
  var BOX_OPEN_KEY = 'wtb_box_open_v1';
  var POPUP_BLOCKED_KEY = 'wtb_popup_blocked_v1';
  var TAB_ID_KEY = 'wtb_tab_id_v1';
  var POPUP_W = 452, POPUP_H = 190;        /* 슬림 가로 독 팝업 창 크기 (실측 후 확정) */
  var POPUP_BIG_W = 860, POPUP_BIG_H = 620; /* v1.6.3 — 녹화 결과 미리보기 때 키우는 최소 크기 (screen.avail 안으로 clamp) */
  var POPUP_MIN_W = 720, POPUP_MIN_H = 560; /* v1.6.2 — 폴백 시 공유 선택 창이 찌그러지지 않을 최소 크기 */

  /* 소유자 전용 — 이 이메일(소문자·앞뒤 공백 제거 후 정확히 일치)로 로그인했을 때만 박스를 켠다.
     redmaai.com에서는 슈퍼마스터(enterpath1@gmail.com) 전용. 관리자(admin@redmaai.com)·직원·파트너·구독자·공개 방문자는 모두 제외된다. */
  var OWNER_EMAILS = [
    'enterpath1@gmail.com',
    'enterpath@boosteron.kr',
    'enterpath@wonilpro.com'
  ];

  function normalizeEmail(v) { return String(v == null ? '' : v).trim().toLowerCase(); }
  function isOwnerEmail(v) { return OWNER_EMAILS.indexOf(normalizeEmail(v)) !== -1; }

  var OWNED_HOSTS = ['wonilpro.com', 'boosteron.kr', 'wonilspace.com', 'redmaai.com', 'enterpath1.github.io'];
  var BLOCKED_HOSTS = [
    ['pickle.com', '피클 회사'],
    ['gmail.com', '구글(Gmail)'],
    ['google.com', '구글'],
    ['mail.google.com', '구글(Gmail)'],
    ['naver.com', '네이버'],
    ['daum.net', '카카오(다음)'],
    ['kakao.com', '카카오'],
    ['youtube.com', '유튜브'],
    ['instagram.com', '인스타그램'],
    ['facebook.com', '페이스북'],
    ['github.com', 'GitHub 본사'],
    ['outlook.com', '마이크로소프트'],
    ['hotmail.com', '마이크로소프트'],
    ['yahoo.com', '야후'],
    ['icloud.com', '애플'],
    ['apple.com', '애플'],
    ['microsoft.com', '마이크로소프트']
  ];
  var URL_EXAMPLES = ['wonilpro.com/no1', 'boosteron.kr/no1', 'wonilspace.com/no1', 'redmaai.com/no1', 'enterpath1.github.io/no1'];

  var cfg = {
    site: '',
    label: '',
    offsetRight: 12,
    offsetBottom: 14,
    zIndex: 20000,
    captureRoot: null
  };

  var allowed = false;
  var mounted = false;
  var bootPending = false;
  var boxOpen = false;
  var toastTimer = null;

  /* v1.6.0 팝업 상태 */
  var tabId = '';
  try {
    tabId = global.sessionStorage ? (sessionStorage.getItem(TAB_ID_KEY) || '') : '';
    if (!tabId) {
      tabId = 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      if (global.sessionStorage) sessionStorage.setItem(TAB_ID_KEY, tabId);
    }
  } catch (e) { tabId = 't' + Math.random().toString(36).slice(2, 8); }
  var popupWin = null;
  var syncCh = null;
  var popupAlive = false;
  var popupWatch = null;
  var lastPopupSeen = 0;

  // 화면 캡처 / 아이디어 찬스 상태
  var cap = { baseUrl: '', penOn: false, color: '#EF4444', tool: 'free', strokes: [], cur: null, mode: 'capture' };

  // 영상 수정(녹화) 상태
  var rec = {
    on: false, mr: null, chunks: [], timer: null, frameTimer: null, start: 0, url: '',
    penOn: false, color: '#EF4444', tool: 'free', strokes: [], cur: null,
    vpW: 480, vpH: 720, ctx: null, drawing: false, silent: false,
    stream: null, mime: '', mode: ''
  };

  // 화면 위에 바로 그리는 상시 펜 (녹화 없이도 동작, 녹화 중에도 같은 캔버스)
  var live = { on: false, color: '#EF4444', strokes: [], cur: null };

  // 핀(번호 점 격자 + 연결 화살표) — v1.4.1. density 0 = 화면 폭에 맞춤(PC 24 · 모바일 12) · 프리셋 12·24·40·100·150·200
  // v1.5 미리보기 — 닫힌 화살표 고리가 만든 영역(pin.zone)에 컬러를 실시간으로 입혀 보는 컬러 미리보기 존
  var pin = { on: false, density: 0, sel: null, items: [], move: null, modal: false, lastPng: '', zone: null, gridX: 0, gridY: 0, renderedGX: 0, renderedGY: 0 };
  // v1.5.1 — 전체 핀 격자 통째 드래그: 빈 공간(오버레이)을 잡고 끌면 모든 점·화살표·태그·영역이 (gridX, gridY) 만큼 함께 이동한다
  var pinGridDrag = { active: false, id: null, sx: 0, sy: 0, startGx: 0, startGy: 0, moved: false };
  var pinDocBound = false;
  var PIN_SWATCHES = [
    { hex: '#C6FF00', name: '네온 라임' },
    { hex: '#00E59B', name: '스타디움 에메랄드' },
    { hex: '#FF2A3A', name: '크림슨' },
    { hex: '#F59E0B', name: '앰버 골드' },
    { hex: '#3B82F6', name: '일렉트릭 블루' },
    { hex: '#8B5CF6', name: '로열 퍼플' },
    { hex: '#FFFFFF', name: '화이트' },
    { hex: '#0B111E', name: '딥 블랙' }
  ];
  // locked = 클릭으로 잠근 색(HEX) · hover = 마우스를 대고 있는 동안만 미리 보는 색 · opacity 0.35(35%) · mode 'fill'|'stroke'
  var pinColor = { picker: '#00E59B', locked: null, hover: null, opacity: 0.35, mode: 'fill' };

  function $(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function safeLSGet(key) {
    try { return global.localStorage ? global.localStorage.getItem(key) : null; } catch (e) { return null; }
  }
  function safeLSSet(key, val) {
    try { if (global.localStorage) global.localStorage.setItem(key, val); } catch (e) {}
  }

  function contextLabel() {
    return (cfg.label || cfg.site || '').trim() || (document.title || '').trim() || 'WONIL';
  }

  function copyText(text) {
    var fallback = function () {
      var ok = false;
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;pointer-events:none;';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        ok = document.execCommand('copy');
        ta.parentNode.removeChild(ta);
      } catch (e) { ok = false; }
      return ok;
    };
    try {
      if (global.navigator && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return fallback(); });
      }
    } catch (e) {}
    return Promise.resolve(fallback());
  }

  /* ════════════════════════════════════════════════════════════════════════
   * 1) 스타일 (wtb- 격리)
   * ════════════════════════════════════════════════════════════════════════ */
  var CSS = [
    "#wtbRoot, #wtbRoot * { box-sizing: border-box; }",
    "#wtbRoot { position: fixed; inset: 0; pointer-events: none; font-family: \"Pretendard Variable\", Pretendard, -apple-system, BlinkMacSystemFont, \"Segoe UI\", \"Noto Sans KR\", \"Malgun Gothic\", sans-serif; font-size: 13px; line-height: 1.4; text-align: left; -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; color: var(--wtb-fg);",
    "  --wtb-fg: #F4F5F7;",
    "  --wtb-fg-2: rgba(244, 245, 247, 0.62);",
    "  --wtb-fg-3: rgba(244, 245, 247, 0.36);",
    "  --wtb-glass: rgba(18, 19, 24, 0.72);",
    "  --wtb-glass-2: rgba(255, 255, 255, 0.055);",
    "  --wtb-line: rgba(255, 255, 255, 0.11);",
    "  --wtb-line-2: rgba(255, 255, 255, 0.065);",
    "  --wtb-hover: rgba(255, 255, 255, 0.075);",
    "  --wtb-press: rgba(255, 255, 255, 0.13);",
    "  --wtb-sheen: rgba(255, 255, 255, 0.10);",
    "  --wtb-ring: #16171D;",
    "  --wtb-shadow: 0 28px 64px -18px rgba(0, 0, 0, 0.74), 0 8px 20px -8px rgba(0, 0, 0, 0.52), inset 0 1px 0 var(--wtb-sheen);",
    "  --wtb-shadow-sm: 0 14px 34px -12px rgba(0, 0, 0, 0.66), 0 3px 8px rgba(0, 0, 0, 0.34), inset 0 1px 0 var(--wtb-sheen);",
    "  --wtb-accent-url: #7DD3FC;",
    "  --wtb-accent-idea: #C4B5FD;",
    "  --wtb-accent-cap: #FCD34D;",
    "  --wtb-accent-rec: #FDA4AF;",
    "  --wtb-accent-live: #6EE7B7;",
    "  --wtb-accent-on: #FBBF24;",
    "  --wtb-card: rgba(20, 21, 27, 0.88);",
    "  --wtb-card-line: rgba(255, 255, 255, 0.11);",
    "  --wtb-field: rgba(255, 255, 255, 0.055);",
    "  --wtb-field-line: rgba(255, 255, 255, 0.12);",
    "  --wtb-primary-bg: #F4F5F7;",
    "  --wtb-primary-fg: #0B0C10;",
    "  --wtb-mono: rgba(255, 255, 255, 0.08);",
    "  --wtb-ok: #6EE7B7;",
    "  --wtb-warn: #FCD34D;",
    "  --wtb-bad: #FDA4AF;",
    "}",
    "#wtbRoot.wtb-light {",
    "  --wtb-fg: #0F172A;",
    "  --wtb-fg-2: rgba(15, 23, 42, 0.58);",
    "  --wtb-fg-3: rgba(15, 23, 42, 0.34);",
    "  --wtb-glass: rgba(255, 255, 255, 0.74);",
    "  --wtb-glass-2: rgba(15, 23, 42, 0.035);",
    "  --wtb-line: rgba(15, 23, 42, 0.10);",
    "  --wtb-line-2: rgba(15, 23, 42, 0.065);",
    "  --wtb-hover: rgba(15, 23, 42, 0.055);",
    "  --wtb-press: rgba(15, 23, 42, 0.10);",
    "  --wtb-sheen: rgba(255, 255, 255, 0.85);",
    "  --wtb-ring: #FFFFFF;",
    "  --wtb-shadow: 0 28px 64px -20px rgba(15, 23, 42, 0.30), 0 8px 20px -10px rgba(15, 23, 42, 0.16), inset 0 1px 0 var(--wtb-sheen);",
    "  --wtb-shadow-sm: 0 14px 34px -14px rgba(15, 23, 42, 0.28), 0 3px 8px rgba(15, 23, 42, 0.08), inset 0 1px 0 var(--wtb-sheen);",
    "  --wtb-accent-url: #0369A1;",
    "  --wtb-accent-idea: #6D28D9;",
    "  --wtb-accent-cap: #B45309;",
    "  --wtb-accent-rec: #BE123C;",
    "  --wtb-accent-live: #047857;",
    "  --wtb-accent-on: #B45309;",
    "  --wtb-card: rgba(255, 255, 255, 0.92);",
    "  --wtb-card-line: rgba(15, 23, 42, 0.10);",
    "  --wtb-field: rgba(15, 23, 42, 0.045);",
    "  --wtb-field-line: rgba(15, 23, 42, 0.12);",
    "  --wtb-primary-bg: #0F172A;",
    "  --wtb-primary-fg: #FFFFFF;",
    "  --wtb-mono: rgba(15, 23, 42, 0.065);",
    "  --wtb-ok: #047857;",
    "  --wtb-warn: #B45309;",
    "  --wtb-bad: #BE123C;",
    "}",
    "#wtbRoot [hidden] { display: none !important; }",
    "#wtbRoot button { font-family: inherit; margin: 0; border: 0; background: none; text-transform: none; letter-spacing: normal; -webkit-appearance: none; appearance: none; }",
    "#wtbRoot button:focus-visible { outline: 2px solid var(--wtb-accent-url); outline-offset: 2px; }",
    "",
    "/* ── 플로팅 도크 ─────────────────────────────────────────────────────────── */",
    "#wtbRoot .wtb-dock { position: fixed; z-index: 5; right: calc(var(--wtb-right, 12px) + env(safe-area-inset-right, 0px)); bottom: calc(var(--wtb-bottom, 14px) + env(safe-area-inset-bottom, 0px)); display: flex; flex-direction: column; align-items: flex-end; gap: 10px; max-width: calc(100vw - 16px); pointer-events: none; }",
    "",
    "#wtbRoot .wtb-pill { pointer-events: auto; display: inline-flex; align-items: center; gap: 8px; height: 44px; padding: 0 12px 0 8px; border-radius: 999px; background: var(--wtb-glass); color: var(--wtb-fg); border: 1px solid var(--wtb-line); -webkit-backdrop-filter: blur(24px) saturate(180%); backdrop-filter: blur(24px) saturate(180%); box-shadow: var(--wtb-shadow-sm); font-size: 13px; font-weight: 600; line-height: 1; cursor: pointer; white-space: nowrap; letter-spacing: -0.01em; user-select: none; -webkit-user-select: none; touch-action: manipulation; -webkit-tap-highlight-color: transparent; transition: transform 0.18s cubic-bezier(0.2, 0.8, 0.2, 1), background 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease; }",
    "#wtbRoot .wtb-pill:hover { transform: translateY(-1px); border-color: rgba(255, 255, 255, 0.22); box-shadow: 0 18px 40px -12px rgba(0, 0, 0, 0.72), 0 4px 10px rgba(0, 0, 0, 0.4), inset 0 1px 0 var(--wtb-sheen); }",
    "#wtbRoot.wtb-light .wtb-pill:hover { border-color: rgba(15, 23, 42, 0.18); box-shadow: 0 18px 40px -16px rgba(15, 23, 42, 0.32), 0 4px 10px rgba(15, 23, 42, 0.10), inset 0 1px 0 var(--wtb-sheen); }",
    "#wtbRoot .wtb-pill:active { transform: scale(0.96); }",
    "#wtbRoot .wtb-pill-ic { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 9px; background: linear-gradient(160deg, rgba(255, 255, 255, 0.17), rgba(255, 255, 255, 0.04)); border: 1px solid var(--wtb-line-2); color: var(--wtb-fg); }",
    "#wtbRoot.wtb-light .wtb-pill-ic { background: linear-gradient(160deg, rgba(15, 23, 42, 0.09), rgba(15, 23, 42, 0.025)); }",
    "#wtbRoot .wtb-pill-ic svg { width: 16px; height: 16px; display: block; }",
    "#wtbRoot .wtb-pill-tx { margin-right: 1px; }",
    "#wtbRoot .wtb-pill-chev { width: 12px; height: 12px; display: block; opacity: 0.45; transition: transform 0.18s ease, opacity 0.18s ease; }",
    "#wtbRoot .wtb-pill:hover .wtb-pill-chev { transform: translateY(-2px); opacity: 0.75; }",
    "",
    "/* ── 명령 도크 (열린 박스) ──────────────────────────────────────────────── */",
    "#wtbRoot .wtb-bar { pointer-events: auto; position: relative; display: flex; flex-direction: column; gap: 5px; padding: 8px; border-radius: 22px; background: var(--wtb-glass); border: 1px solid var(--wtb-line); color: var(--wtb-fg); -webkit-backdrop-filter: blur(28px) saturate(180%); backdrop-filter: blur(28px) saturate(180%); box-shadow: var(--wtb-shadow); width: max-content; max-width: min(calc(100vw - 16px), 420px); cursor: grab; touch-action: none; animation: wtb-dock-in 0.22s cubic-bezier(0.2, 0.8, 0.2, 1); }",
    "@keyframes wtb-dock-in { from { opacity: 0; transform: translateY(8px) scale(0.97); } to { opacity: 1; transform: none; } }",
    "#wtbRoot .wtb-bar.wtb-bar-floating { position: fixed; z-index: 3; margin: 0; }",
    "#wtbRoot .wtb-bar.wtb-bar-dragging { cursor: grabbing; box-shadow: 0 36px 80px -16px rgba(0, 0, 0, 0.8), 0 0 0 1px rgba(255, 255, 255, 0.14), inset 0 1px 0 var(--wtb-sheen); }",
    "#wtbRoot.wtb-light .wtb-bar.wtb-bar-dragging { box-shadow: 0 36px 80px -18px rgba(15, 23, 42, 0.36), 0 0 0 1px rgba(15, 23, 42, 0.10), inset 0 1px 0 var(--wtb-sheen); }",
    "",
    "#wtbRoot .wtb-bar-head { display: flex; align-items: center; gap: 5px; padding: 0 0 0 8px; min-height: 24px; user-select: none; -webkit-user-select: none; }",
    "#wtbRoot .wtb-grip { display: inline-flex; align-items: center; justify-content: center; width: 10px; height: 16px; color: var(--wtb-fg-3); }",
    "#wtbRoot .wtb-grip svg { width: 10px; height: 16px; display: block; }",
    "#wtbRoot .wtb-bar-title { display: inline-flex; align-items: center; gap: 5px; margin-left: 4px; font-size: 12px; font-weight: 600; letter-spacing: 0.04em; color: var(--wtb-fg-2); white-space: nowrap; pointer-events: none; }",
    "#wtbRoot .wtb-bar-title svg { width: 13px; height: 13px; display: block; opacity: 0.75; }",
    "#wtbRoot .wtb-bar-hide { margin-left: auto; display: inline-flex; align-items: center; justify-content: center; width: 26px; height: 26px; padding: 0; border-radius: 8px; color: var(--wtb-fg-2); cursor: pointer; transition: background 0.15s ease, color 0.15s ease; }",
    "#wtbRoot .wtb-bar-hide:hover { background: var(--wtb-hover); color: var(--wtb-fg); }",
    "#wtbRoot .wtb-bar-hide svg { width: 13px; height: 13px; display: block; }",
    "#wtbRoot .wtb-bar-pop { margin-left: auto; display: inline-flex; align-items: center; justify-content: center; height: 24px; padding: 0 8px; border-radius: 8px; color: var(--wtb-fg-2); font-size: 11px; font-weight: 600; letter-spacing: -0.01em; line-height: 1; white-space: nowrap; cursor: pointer; transition: background 0.15s ease, color 0.15s ease; }",
    "#wtbRoot .wtb-bar-pop:hover { background: var(--wtb-hover); color: var(--wtb-fg); }",
    "#wtbRoot .wtb-bar-head .wtb-bar-pop + .wtb-bar-hide { margin-left: 0; }",
    "@media (hover: none) and (pointer: coarse) { #wtbRoot .wtb-bar-pop { display: none; } }",
    "",
    "#wtbRoot .wtb-bar-btns { display: flex; align-items: stretch; gap: 2px; }",
    "#wtbRoot .wtb-tool { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; width: 62px; height: 58px; padding: 0 2px; border-radius: 15px; color: var(--wtb-fg-2); font-size: 10.5px; font-weight: 600; letter-spacing: -0.015em; line-height: 1; cursor: pointer; white-space: nowrap; -webkit-tap-highlight-color: transparent; transition: background 0.16s ease, color 0.16s ease, transform 0.16s cubic-bezier(0.2, 0.8, 0.2, 1); }",
    "#wtbRoot .wtb-tool:hover { background: var(--wtb-hover); color: var(--wtb-fg); transform: translateY(-1px); }",
    "#wtbRoot .wtb-tool:active { transform: scale(0.95); background: var(--wtb-press); }",
    "#wtbRoot .wtb-tool-ic { display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 22px; color: var(--wtb-fg-2); transition: color 0.16s ease; }",
    "#wtbRoot .wtb-tool-ic svg { width: 21px; height: 21px; display: block; }",
    "#wtbRoot .wtb-tool:hover .wtb-tool-ic { color: var(--wtb-tool-accent, var(--wtb-fg)); }",
    "#wtbRoot .wtb-tool-url { --wtb-tool-accent: var(--wtb-accent-url); }",
    "#wtbRoot .wtb-tool-idea { --wtb-tool-accent: var(--wtb-accent-idea); }",
    "#wtbRoot .wtb-tool-cap { --wtb-tool-accent: var(--wtb-accent-cap); }",
    "#wtbRoot .wtb-tool-rec { --wtb-tool-accent: var(--wtb-accent-rec); }",
    "#wtbRoot .wtb-tool-live { --wtb-tool-accent: var(--wtb-accent-live); }",
    "#wtbRoot .wtb-tool-label { font-variant-numeric: tabular-nums; }",
    "",
    "#wtbRoot .wtb-sep { width: 1px; align-self: center; height: 28px; background: var(--wtb-line); margin: 0 4px; flex: 0 0 auto; }",
    "",
    "#wtbRoot .wtb-rec-ind { display: none; align-items: center; justify-content: center; width: 22px; height: 22px; }",
    "#wtbRoot .wtb-rec-ind::before { content: \"\"; display: block; width: 10px; height: 10px; border-radius: 3px; background: #FB7185; box-shadow: 0 0 0 3px rgba(251, 113, 133, 0.22); }",
    "#wtbRoot .wtb-tool-rec.is-recording { background: rgba(251, 113, 133, 0.14); color: #FFE4E6; }",
    "#wtbRoot.wtb-light .wtb-tool-rec.is-recording { background: rgba(225, 29, 72, 0.10); color: #BE123C; }",
    "#wtbRoot .wtb-tool-rec.is-recording .wtb-tool-ic { display: none; }",
    "#wtbRoot .wtb-tool-rec.is-recording .wtb-rec-ind { display: inline-flex; }",
    "#wtbRoot .wtb-tool-rec.is-recording .wtb-rec-ind::before { animation: wtb-pulse 1.2s ease-in-out infinite; }",
    "@keyframes wtb-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }",
    "",
    "#wtbRoot .wtb-tool-live.is-on { background: rgba(251, 191, 36, 0.13); color: #FDE68A; box-shadow: inset 0 0 0 1px rgba(251, 191, 36, 0.32); }",
    "#wtbRoot .wtb-tool-live.is-on .wtb-tool-ic { color: #FBBF24; }",
    "#wtbRoot.wtb-light .wtb-tool-live.is-on { background: rgba(245, 158, 11, 0.12); color: #92400E; box-shadow: inset 0 0 0 1px rgba(217, 119, 6, 0.28); }",
    "#wtbRoot.wtb-light .wtb-tool-live.is-on .wtb-tool-ic { color: #B45309; }",
    "",
    "#wtbRoot .wtb-live-bar { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; padding: 6px 8px 6px 10px; border-radius: 15px; background: var(--wtb-glass-2); border: 1px solid var(--wtb-line-2); }",
    "#wtbRoot .wtb-live-colors { display: inline-flex; align-items: center; gap: 6px; }",
    "#wtbRoot .wtb-live-sw { width: 19px; height: 19px; padding: 0; border-radius: 999px; background: var(--c); border: 0; cursor: pointer; flex: 0 0 auto; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.30); transition: transform 0.14s cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 0.14s ease; }",
    "#wtbRoot.wtb-light .wtb-live-sw { box-shadow: inset 0 0 0 1px rgba(15, 23, 42, 0.22); }",
    "#wtbRoot .wtb-live-sw:hover { transform: scale(1.14); }",
    "#wtbRoot .wtb-live-sw.is-on { box-shadow: 0 0 0 2px var(--wtb-ring), 0 0 0 3.5px var(--c); transform: scale(1.05); }",
    "#wtbRoot .wtb-live-actions { display: inline-flex; align-items: center; gap: 1px; margin-left: auto; }",
    "#wtbRoot .wtb-live-act { display: inline-flex; align-items: center; gap: 4px; height: 26px; padding: 0 7px; border-radius: 8px; color: var(--wtb-fg-2); font-size: 11.5px; font-weight: 600; line-height: 1; cursor: pointer; white-space: nowrap; transition: background 0.15s ease, color 0.15s ease; }",
    "#wtbRoot .wtb-live-act:hover { background: var(--wtb-hover); color: var(--wtb-fg); }",
    "#wtbRoot .wtb-live-act svg { width: 12px; height: 12px; display: block; }",
    "#wtbRoot .wtb-live-act.wtb-live-close { color: #FDA4AF; }",
    "#wtbRoot .wtb-live-act.wtb-live-close:hover { background: rgba(251, 113, 133, 0.14); color: #FECDD3; }",
    "#wtbRoot.wtb-light .wtb-live-act.wtb-live-close { color: #BE123C; }",
    "#wtbRoot.wtb-light .wtb-live-act.wtb-live-close:hover { background: rgba(225, 29, 72, 0.08); }",
    "",
    "/* ── 모달 ──────────────────────────────────────────────────────────────── */",
    "#wtbRoot .wtb-modal { position: fixed; inset: 0; z-index: 10; display: flex; align-items: center; justify-content: center; padding: 14px; background: rgba(5, 6, 10, 0.62); -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); pointer-events: auto; }",
    "#wtbRoot.wtb-light .wtb-modal { background: rgba(15, 23, 42, 0.32); }",
    "#wtbRoot .wtb-card { width: 100%; max-width: 560px; max-height: 94vh; display: flex; flex-direction: column; background: var(--wtb-card); color: var(--wtb-fg); border: 1px solid var(--wtb-card-line); border-radius: 22px; padding: 16px; box-shadow: 0 36px 90px -24px rgba(0, 0, 0, 0.72), inset 0 1px 0 var(--wtb-sheen); -webkit-backdrop-filter: blur(28px) saturate(170%); backdrop-filter: blur(28px) saturate(170%); overflow: hidden; }",
    "#wtbRoot.wtb-light .wtb-card { box-shadow: 0 36px 90px -28px rgba(15, 23, 42, 0.36), inset 0 1px 0 var(--wtb-sheen); }",
    "#wtbRoot .wtb-card-wide { max-width: min(96vw, 1100px); }",
    "#wtbRoot .wtb-card-url { max-width: min(96vw, 640px); }",
    "#wtbRoot .wtb-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 12px; flex: 0 0 auto; }",
    "#wtbRoot .wtb-title { font-size: 15px; font-weight: 700; letter-spacing: -0.01em; line-height: 1.3; }",
    "#wtbRoot .wtb-head > .wtb-btn { width: 30px; height: 30px; padding: 0; justify-content: center; border-radius: 9px; }",
    "#wtbRoot .wtb-head > .wtb-btn svg { width: 13px; height: 13px; display: block; }",
    "#wtbRoot .wtb-btn { display: inline-flex; align-items: center; gap: 5px; min-height: 34px; padding: 0 12px; border-radius: 10px; background: var(--wtb-field); border: 1px solid var(--wtb-field-line) !important; color: var(--wtb-fg); font-size: 12.5px; font-weight: 600; line-height: 1.2; white-space: nowrap; cursor: pointer; transition: background 0.15s ease, border-color 0.15s ease, filter 0.15s ease, transform 0.12s ease; }",
    "#wtbRoot .wtb-btn:hover { background: var(--wtb-hover); }",
    "#wtbRoot .wtb-btn:active { transform: scale(0.97); }",
    "#wtbRoot .wtb-btn:disabled, #wtbRoot .wtb-btn[aria-disabled=\"true\"] { opacity: 0.5; cursor: default; }",
    "#wtbRoot .wtb-btn-primary { background: var(--wtb-primary-bg); border-color: transparent !important; color: var(--wtb-primary-fg); font-weight: 700; }",
    "#wtbRoot .wtb-btn-primary:hover { background: var(--wtb-primary-bg); filter: brightness(0.94); }",
    "#wtbRoot .wtb-btn-amber { background: rgba(251, 191, 36, 0.16); border-color: rgba(251, 191, 36, 0.42) !important; color: #FDE68A; }",
    "#wtbRoot.wtb-light .wtb-btn-amber { background: rgba(245, 158, 11, 0.12); border-color: rgba(217, 119, 6, 0.36) !important; color: #92400E; }",
    "#wtbRoot .wtb-btn-booster { background: linear-gradient(135deg, #2563EB 0%, #0EA5E9 55%, #14B8A6 100%); border-color: transparent !important; color: #FFFFFF; font-weight: 700; padding: 0 14px; box-shadow: 0 6px 18px -6px rgba(37, 99, 235, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.22); }",
    "#wtbRoot .wtb-btn-booster:hover { background: linear-gradient(135deg, #2563EB 0%, #0EA5E9 55%, #14B8A6 100%); filter: brightness(1.07); }",
    "#wtbRoot .wtb-btn-booster.is-copied { background: linear-gradient(135deg, #059669 0%, #10B981 100%); box-shadow: 0 6px 18px -6px rgba(16, 185, 129, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.22); }",
    "#wtbRoot .wtb-btn-copy { border-color: rgba(110, 231, 183, 0.38) !important; color: var(--wtb-ok); }",
    "#wtbRoot .wtb-btn-idea { border-color: rgba(196, 181, 253, 0.40) !important; color: var(--wtb-accent-idea); }",
    "#wtbRoot .wtb-btn-url { border-color: rgba(125, 211, 252, 0.40) !important; color: var(--wtb-accent-url); }",
    "#wtbRoot .wtb-btn-undo { border-color: rgba(252, 211, 77, 0.40) !important; color: var(--wtb-warn); }",
    "#wtbRoot .wtb-foot { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; justify-content: flex-end; margin-top: 6px; flex: 0 0 auto; }",
    "#wtbRoot .wtb-spacer { flex: 1 1 auto; }",
    "#wtbRoot .wtb-cap-hint { font-size: 11.5px; font-weight: 600; color: var(--wtb-ok); line-height: 1.35; letter-spacing: -0.01em; }",
    "",
    "#wtbRoot .wtb-cap-stage { position: relative; flex: 1 1 auto; min-height: 120px; max-height: 58vh; overflow: auto; border-radius: 14px; border: 1px solid var(--wtb-card-line); background: rgba(0, 0, 0, 0.35); margin-bottom: 10px; }",
    "#wtbRoot.wtb-light .wtb-cap-stage { background: rgba(15, 23, 42, 0.05); }",
    "#wtbRoot #wtbCapImg { width: 100%; display: block; }",
    "#wtbRoot #wtbCapCanvas { display: block; width: 100%; touch-action: none; cursor: crosshair; }",
    "#wtbRoot .wtb-penbar { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 6px; padding: 6px 8px; border-radius: 13px; background: var(--wtb-glass-2); border: 1px solid var(--wtb-line-2); flex-wrap: wrap; flex: 0 0 auto; }",
    "#wtbRoot .wtb-pen-tools { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }",
    "#wtbRoot .wtb-pen-right { display: flex; align-items: center; gap: 4px; }",
    "#wtbRoot .wtb-penbar .wtb-btn { min-height: 30px; padding: 0 10px; font-size: 12px; border-radius: 9px; }",
    "#wtbRoot .wtb-swatch { width: 24px; height: 24px; padding: 0; border-radius: 999px; background: var(--c); border: 0; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.30); }",
    "#wtbRoot.wtb-light .wtb-swatch { box-shadow: inset 0 0 0 1px rgba(15, 23, 42, 0.22); }",
    "#wtbRoot .wtb-swatch.is-on { box-shadow: 0 0 0 2px var(--wtb-ring), 0 0 0 3.5px var(--c); }",
    "#wtbRoot .wtb-rec-card { height: 94vh; max-height: 760px; }",
    "#wtbRoot .wtb-rec-stage { position: relative; flex: 1 1 0; min-height: 0; overflow: hidden; border-radius: 14px; border: 1px solid var(--wtb-card-line); background: #000; margin-bottom: 8px; display: flex; align-items: center; justify-content: center; }",
    "#wtbRoot #wtbRecVideo, #wtbRoot #wtbPopRecVideo { width: 100%; height: 100%; max-width: 100%; max-height: 100%; min-height: 0; object-fit: contain; object-position: center center; display: block; background: #000; }",
    "#wtbRoot #wtbRecCanvas { position: absolute; inset: 0; width: 100%; height: 100%; touch-action: none; cursor: crosshair; pointer-events: none; }",
    "#wtbRoot .wtb-rec-meta { margin-left: auto; margin-right: 4px; font-size: 11px; font-weight: 600; letter-spacing: 0.01em; color: var(--wtb-fg-2); font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; line-height: 1.2; }",
    "",
    "#wtbRoot .wtb-url-lead { margin: 0 0 12px; font-size: 12.5px; color: var(--wtb-fg-2); line-height: 1.6; flex: 0 0 auto; }",
    "#wtbRoot .wtb-url-input { width: 100%; padding: 12px 13px; border-radius: 12px; border: 1px solid var(--wtb-field-line) !important; background: var(--wtb-field); color: var(--wtb-fg); font-size: 14px; font-family: inherit; outline: none; transition: border-color 0.15s ease, box-shadow 0.15s ease; }",
    "#wtbRoot .wtb-url-input::placeholder { color: var(--wtb-fg-3); }",
    "#wtbRoot .wtb-url-input:focus { border-color: var(--wtb-accent-url) !important; box-shadow: 0 0 0 3px rgba(125, 211, 252, 0.16); }",
    "#wtbRoot .wtb-url-chips { display: flex; flex-wrap: wrap; gap: 5px; margin: 10px 0 10px; flex: 0 0 auto; }",
    "#wtbRoot .wtb-chip { padding: 0 9px; min-height: 26px; border-radius: 999px; border: 1px solid var(--wtb-field-line) !important; background: var(--wtb-field); color: var(--wtb-fg-2); font-size: 11.5px; font-weight: 600; cursor: pointer; transition: border-color 0.15s ease, color 0.15s ease; }",
    "#wtbRoot .wtb-chip:hover { border-color: var(--wtb-accent-url) !important; color: var(--wtb-accent-url); }",
    "#wtbRoot .wtb-url-result { padding: 13px 14px; border-radius: 13px; border: 1px solid var(--wtb-card-line); background: var(--wtb-glass-2); font-size: 13px; line-height: 1.65; color: var(--wtb-fg); margin-bottom: 12px; overflow-wrap: anywhere; overflow-y: auto; flex: 0 1 auto; }",
    "#wtbRoot .wtb-url-result > b:first-child { display: inline-block; }",
    "#wtbRoot .wtb-url-result > b:first-child::before { content: \"\"; display: inline-block; width: 7px; height: 7px; border-radius: 50%; margin-right: 7px; vertical-align: 1px; background: var(--wtb-fg-3); }",
    "#wtbRoot .wtb-url-result[data-state=\"blocked\"] { border-color: rgba(251, 113, 133, 0.45); background: rgba(244, 63, 94, 0.10); }",
    "#wtbRoot .wtb-url-result[data-state=\"blocked\"] > b:first-child { color: var(--wtb-bad); }",
    "#wtbRoot .wtb-url-result[data-state=\"blocked\"] > b:first-child::before { background: var(--wtb-bad); }",
    "#wtbRoot .wtb-url-result[data-state=\"warn\"] { border-color: rgba(252, 211, 77, 0.42); background: rgba(245, 158, 11, 0.10); }",
    "#wtbRoot .wtb-url-result[data-state=\"warn\"] > b:first-child { color: var(--wtb-warn); }",
    "#wtbRoot .wtb-url-result[data-state=\"warn\"] > b:first-child::before { background: var(--wtb-warn); }",
    "#wtbRoot .wtb-url-result[data-state=\"ok\"] { border-color: rgba(110, 231, 183, 0.45); background: rgba(16, 185, 129, 0.10); }",
    "#wtbRoot .wtb-url-result[data-state=\"ok\"] > b:first-child { color: var(--wtb-ok); }",
    "#wtbRoot .wtb-url-result[data-state=\"ok\"] > b:first-child::before { background: var(--wtb-ok); }",
    "#wtbRoot .wtb-url-result code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12.5px; background: var(--wtb-mono); padding: 1px 5px; border-radius: 5px; }",
    "",
    "#wtbRoot .wtb-toast { position: fixed; left: 50%; bottom: calc(90px + env(safe-area-inset-bottom, 0px)); transform: translateX(-50%) translateY(10px); background: var(--wtb-glass); color: var(--wtb-fg); padding: 9px 16px; border-radius: 999px; font-size: 12.5px; font-weight: 600; opacity: 0; pointer-events: none; transition: all 0.2s ease; z-index: 20; white-space: normal; max-width: min(92vw, 440px); text-align: center; border: 1px solid var(--wtb-line); -webkit-backdrop-filter: blur(24px) saturate(180%); backdrop-filter: blur(24px) saturate(180%); box-shadow: var(--wtb-shadow-sm); line-height: 1.45; }",
    "#wtbRoot .wtb-toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }",
    "#wtbRoot .wtb-live { position: fixed; inset: 0; width: 100vw; height: 100vh; z-index: 2; pointer-events: auto; touch-action: none; cursor: crosshair; }",
    "",
    "/* ── 모바일 ─────────────────────────────────────────────────────────────── */",
    "@media (max-width: 460px) {",
    "  #wtbRoot .wtb-dock { right: calc(8px + env(safe-area-inset-right, 0px)); gap: 8px; }",
    "  #wtbRoot .wtb-bar { width: min(calc(100vw - 16px), 360px); padding: 7px; border-radius: 20px; }",
    "  #wtbRoot .wtb-bar-btns { width: 100%; }",
    "  #wtbRoot .wtb-tool { flex: 1 1 0; width: auto; min-width: 0; height: 54px; padding: 0; }",
    "  #wtbRoot .wtb-sep { margin: 0 2px; }",
    "  #wtbRoot .wtb-live-bar { padding: 6px 7px 6px 9px; gap: 4px; }",
    "  #wtbRoot .wtb-live-actions { margin-left: auto; }",
    "  #wtbRoot .wtb-live-act { padding: 0 6px; }",
    "}",
    "@media (prefers-reduced-motion: reduce) {",
    "  #wtbRoot *, #wtbRoot *::before, #wtbRoot *::after { animation: none !important; transition: none !important; }",
    "}"
  ].join('\n');

  /* ── v1.4.1: 핀 번호 격자 · 연결 화살표 (wtb-pin-) ──────────────────── */
  CSS += '\n' + [
    "/* 핀 색 · 타일 */",
    "#wtbRoot { --wtb-accent-pin: #34D399; --wtb-pin-c1: #FBBF24; --wtb-pin-c2: #34D399; --wtb-pin-halo: rgba(8, 9, 12, 0.62); --wtb-pin-glow: rgba(52, 211, 153, 0.55); }",
    "#wtbRoot.wtb-light { --wtb-accent-pin: #047857; --wtb-pin-c1: #D97706; --wtb-pin-c2: #059669; --wtb-pin-halo: rgba(255, 255, 255, 0.92); --wtb-pin-glow: rgba(15, 23, 42, 0.30); }",
    "#wtbRoot .wtb-tool-pin { --wtb-tool-accent: var(--wtb-accent-pin); }",
    "#wtbRoot .wtb-tool-pin.is-on { background: rgba(52, 211, 153, 0.14); color: #A7F3D0; box-shadow: inset 0 0 0 1px rgba(52, 211, 153, 0.36); }",
    "#wtbRoot .wtb-tool-pin.is-on .wtb-tool-ic { color: #34D399; }",
    "#wtbRoot.wtb-light .wtb-tool-pin.is-on { background: rgba(5, 150, 105, 0.11); color: #065F46; box-shadow: inset 0 0 0 1px rgba(5, 150, 105, 0.30); }",
    "#wtbRoot.wtb-light .wtb-tool-pin.is-on .wtb-tool-ic { color: #047857; }",
    "",
    "/* 핀 레이어 */",
    "#wtbRoot .wtb-pin-layer { position: fixed; inset: 0; z-index: 4; pointer-events: none; overflow: clip; }",
    "/* v1.5.1 — 빈 공간을 잡고 드래그: 점·화살표·태그·닫힌 영역이 통째로 함께 움직인다 */",
    "#wtbRoot .wtb-pin-overlay { position: absolute; inset: 0; z-index: 0; pointer-events: auto; cursor: grab; touch-action: none; -webkit-user-select: none; user-select: none; background: transparent; }",
    "#wtbRoot .wtb-pin-overlay.is-dragging { cursor: grabbing; }",
    "#wtbRoot .wtb-pin-svg { position: absolute; inset: 0; z-index: 1; width: 100%; height: 100%; display: block; overflow: visible; pointer-events: none; }",
    "#wtbRoot .wtb-pin-dots, #wtbRoot .wtb-pin-tags { position: absolute; inset: 0; z-index: 2; pointer-events: none; }",
    "#wtbRoot .wtb-pin-halo { fill: none; stroke: var(--wtb-pin-halo); stroke-width: 6.4; stroke-linecap: round; stroke-linejoin: round; }",
    "#wtbRoot .wtb-pin-line { fill: none; stroke-width: 3.2; stroke-linecap: round; stroke-linejoin: round; }",
    "#wtbRoot .wtb-pin-head { stroke: none; }",
    "#wtbRoot .wtb-pin-link { filter: drop-shadow(0 0 5px var(--wtb-pin-glow)); }",
    "#wtbRoot .wtb-pin-preview { fill: none; stroke: var(--wtb-pin-c1); stroke-width: 2; stroke-linecap: round; stroke-dasharray: 1.5 7; opacity: 0.9; }",
    "",
    "/* 번호 점 */",
    "#wtbRoot .wtb-pin-dot { position: absolute; display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; margin: -14px 0 0 -14px; padding: 0; border-radius: 999px; font-size: 11.5px; font-weight: 700; font-variant-numeric: tabular-nums; line-height: 1; letter-spacing: 0; color: rgba(244, 245, 247, 0.94); background: rgba(13, 14, 19, 0.60); border: 1px solid rgba(255, 255, 255, 0.28); box-shadow: 0 2px 10px rgba(0, 0, 0, 0.36), inset 0 1px 0 rgba(255, 255, 255, 0.15); -webkit-backdrop-filter: blur(8px) saturate(150%); backdrop-filter: blur(8px) saturate(150%); pointer-events: auto; cursor: pointer; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; touch-action: manipulation; transition: transform 0.14s cubic-bezier(0.2, 0.8, 0.2, 1), background 0.14s ease, box-shadow 0.14s ease, border-color 0.14s ease, color 0.14s ease, opacity 0.14s ease; }",
    "#wtbRoot.wtb-light .wtb-pin-dot { color: #0F172A; background: rgba(255, 255, 255, 0.88); border-color: rgba(15, 23, 42, 0.30); box-shadow: 0 2px 10px rgba(15, 23, 42, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.95); }",
    "/* v1.4.1 — 커서를 대면 어떤 점이든 2.2x 크게: 번호 판독용 고대비 링 + 글로우 */",
    "#wtbRoot .wtb-pin-dot:hover { transform: scale(2.2); opacity: 1; z-index: 99; border-color: #FBBF24; color: #FFFFFF; background: rgba(13, 14, 19, 0.95); box-shadow: 0 0 0 2.5px #FBBF24, 0 0 22px 5px rgba(251, 191, 36, 0.62), 0 10px 24px rgba(0, 0, 0, 0.55); }",
    "#wtbRoot.wtb-light .wtb-pin-dot:hover { background: #FFFFFF; color: #0F172A; border-color: #D97706; box-shadow: 0 0 0 2.5px #D97706, 0 0 20px 4px rgba(217, 119, 6, 0.50), 0 10px 22px rgba(15, 23, 42, 0.32); }",
    "/* 100 정밀 격자: 작고 엷게, 호버·선택 때만 또렷하게 */",
    "#wtbRoot .wtb-pin-dot.is-tiny { width: 17px; height: 17px; margin: -8.5px 0 0 -8.5px; font-size: 7px; font-weight: 700; color: rgba(244, 245, 247, 0.78); background: rgba(13, 14, 19, 0.46); border-color: rgba(255, 255, 255, 0.18); box-shadow: 0 1px 5px rgba(0, 0, 0, 0.28); opacity: 0.42; -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); }",
    "#wtbRoot.wtb-light .wtb-pin-dot.is-tiny { color: rgba(15, 23, 42, 0.78); background: rgba(255, 255, 255, 0.62); border-color: rgba(15, 23, 42, 0.22); box-shadow: 0 1px 5px rgba(15, 23, 42, 0.16); }",
    "/* 150 초정밀 격자: 15px · 엷게 0.45 — 호버 때만 크게 또렷 */",
    "#wtbRoot .wtb-pin-dot.is-ultra { width: 15px; height: 15px; margin: -7.5px 0 0 -7.5px; font-size: 6px; font-weight: 700; opacity: 0.45; }",
    "#wtbRoot.wtb-light .wtb-pin-dot.is-ultra { opacity: 0.45; }",
    "/* 200 극정밀 격자: 20×10 · 12px · 더 작고 엷게 — 호버 때만 크게 또렷 */",
    "#wtbRoot .wtb-pin-dot.is-micro { width: 12px; height: 12px; margin: -6px 0 0 -6px; font-size: 5px; font-weight: 700; opacity: 0.5; }",
    "#wtbRoot.wtb-light .wtb-pin-dot.is-micro { opacity: 0.5; }",
    "#wtbRoot .wtb-pin-dot.is-tiny:hover { opacity: 1; transform: scale(2.2); z-index: 99; font-size: 9px; background: rgba(13, 14, 19, 0.95); color: #FFFFFF; border-color: #FBBF24; box-shadow: 0 0 0 2.5px #FBBF24, 0 0 22px 5px rgba(251, 191, 36, 0.62), 0 10px 24px rgba(0, 0, 0, 0.55); }",
    "#wtbRoot .wtb-pin-dot.is-tiny.is-ultra:hover { font-size: 8px; }",
    "#wtbRoot .wtb-pin-dot.is-tiny.is-micro:hover { font-size: 8px; }",
    "/* v1.5.3 — 200 극정밀 점: 보이는 점은 12px(모바일 11px) 그대로, ::before 로 보이지 않는 히트 영역을 사방 10px 넓혀 호버·클릭이 중심에서 8px 벗어나도 바로 활성화 */",
    "#wtbRoot .wtb-pin-dot.is-micro::before { content: ''; position: absolute; inset: -10px; border-radius: 999px; background: transparent; pointer-events: auto; }",
    "@media (max-width: 640px) { #wtbRoot .wtb-pin-dot.is-micro::before { inset: calc(-1 * clamp(0px, (100vw - 221px) / 38, 10px)); } /* 모바일 200점 가로 간격(18px) 안에서 이웃 점과 겹치지 않는 만큼만 넓힘 */ }",
    "#wtbRoot .wtb-pin-dot.is-micro:hover, #wtbRoot .wtb-pin-dot.is-tiny.is-micro:hover { opacity: 1 !important; transform: scale(2.4); z-index: 999; font-size: 8.5px; }",
    "#wtbRoot.wtb-light .wtb-pin-dot.is-tiny:hover { background: #FFFFFF; color: #0F172A; border-color: #D97706; box-shadow: 0 0 0 2.5px #D97706, 0 0 20px 4px rgba(217, 119, 6, 0.50), 0 10px 22px rgba(15, 23, 42, 0.32); }",
    "#wtbRoot .wtb-pin-dot.is-tiny.is-sel, #wtbRoot .wtb-pin-dot.is-tiny.is-src, #wtbRoot .wtb-pin-dot.is-tiny.is-dst, #wtbRoot .wtb-pin-dot.is-tiny.is-mark { opacity: 1; transform: scale(1.55); font-size: 8.5px; }",
    "",
    "/* 선택 · 연결 · 표시 상태 */",
    "#wtbRoot .wtb-pin-dot.is-sel { background: rgba(245, 158, 11, 0.30); border-color: #FBBF24; color: #FEF3C7; box-shadow: 0 0 0 3px rgba(251, 191, 36, 0.95), 0 0 22px 6px rgba(251, 191, 36, 0.52); transform: scale(1.14); }",
    "#wtbRoot.wtb-light .wtb-pin-dot.is-sel { background: #F59E0B; border-color: #B45309; color: #1F1302; box-shadow: 0 0 0 3px rgba(217, 119, 6, 0.95), 0 0 18px 4px rgba(245, 158, 11, 0.42); }",
    "#wtbRoot .wtb-pin-dot.is-src { background: rgba(251, 191, 36, 0.24); border-color: #FBBF24; color: #FDE68A; box-shadow: 0 0 0 2px rgba(251, 191, 36, 0.88), 0 0 12px 2px rgba(251, 191, 36, 0.38); }",
    "#wtbRoot.wtb-light .wtb-pin-dot.is-src { background: #FEF3C7; border-color: #D97706; color: #92400E; box-shadow: 0 0 0 2px #D97706, 0 2px 10px rgba(217, 119, 6, 0.35); }",
    "#wtbRoot .wtb-pin-dot.is-dst { background: rgba(52, 211, 153, 0.24); border-color: #34D399; color: #D1FAE5; box-shadow: 0 0 0 2px rgba(52, 211, 153, 0.90), 0 0 12px 2px rgba(52, 211, 153, 0.42); }",
    "#wtbRoot.wtb-light .wtb-pin-dot.is-dst { background: #D1FAE5; border-color: #059669; color: #065F46; box-shadow: 0 0 0 2px #059669, 0 2px 10px rgba(5, 150, 105, 0.32); }",
    "#wtbRoot .wtb-pin-dot.is-mark { background: linear-gradient(160deg, #6EE7B7, #10B981); border-color: #A7F3D0; color: #04251B; box-shadow: 0 0 0 2.5px rgba(52, 211, 153, 0.92), 0 0 18px 4px rgba(16, 185, 129, 0.55); }",
    "#wtbRoot.wtb-light .wtb-pin-dot.is-mark { background: linear-gradient(160deg, #34D399, #059669); border-color: #065F46; color: #FFFFFF; box-shadow: 0 0 0 2.5px #059669, 0 0 16px 3px rgba(5, 150, 105, 0.4); }",
    "",
    "/* 연결 · 표시 태그 */",
    "#wtbRoot .wtb-pin-tag { position: absolute; transform: translate(-50%, -50%); display: inline-flex; align-items: center; gap: 4px; height: 24px; padding: 0 9px; border-radius: 999px; background: rgba(13, 14, 19, 0.88); border: 1px solid rgba(255, 255, 255, 0.18); color: #F8FAFC; font-size: 11.5px; font-weight: 700; line-height: 1; letter-spacing: 0.01em; font-variant-numeric: tabular-nums; white-space: nowrap; pointer-events: auto; cursor: pointer; box-shadow: 0 6px 18px -6px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.12); -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); }",
    "#wtbRoot.wtb-light .wtb-pin-tag { background: rgba(255, 255, 255, 0.95); border-color: rgba(15, 23, 42, 0.14); color: #0F172A; box-shadow: 0 6px 18px -8px rgba(15, 23, 42, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.9); }",
    "#wtbRoot .wtb-pin-tag b { font-weight: 700; }",
    "#wtbRoot .wtb-pin-tag .wtb-pin-tag-a { color: #FCD34D; }",
    "#wtbRoot .wtb-pin-tag .wtb-pin-tag-b { color: #6EE7B7; }",
    "#wtbRoot .wtb-pin-tag i { font-style: normal; color: rgba(255, 255, 255, 0.6); font-size: 11px; }",
    "#wtbRoot.wtb-light .wtb-pin-tag .wtb-pin-tag-a { color: #B45309; }",
    "#wtbRoot.wtb-light .wtb-pin-tag .wtb-pin-tag-b { color: #047857; }",
    "#wtbRoot.wtb-light .wtb-pin-tag i { color: rgba(15, 23, 42, 0.48); }",
    "#wtbRoot .wtb-pin-tag.is-mark { padding: 0 8px; height: 22px; background: linear-gradient(160deg, #10B981, #059669); border-color: rgba(167, 243, 208, 0.55); color: #FFFFFF; }",
    "#wtbRoot.wtb-light .wtb-pin-tag.is-mark { background: linear-gradient(160deg, #10B981, #059669); border-color: #065F46; color: #FFFFFF; }",
    "#wtbRoot .wtb-pin-tag:hover { filter: brightness(1.12); }",
    "/* v1.5.2 — 화살표 거리 라벨 (px · cm) : 번호 태그 반대쪽, 선과 겹치지 않는 자리 */",
    "#wtbRoot .wtb-pin-dist { position: absolute; transform: translate(-50%, -50%); display: inline-flex; align-items: center; height: 18px; padding: 0 7px; border-radius: 999px; background: rgba(13, 14, 19, 0.80); border: 1px solid rgba(255, 255, 255, 0.16); color: #E2E8F0; font-size: 10px; font-weight: 700; line-height: 1; letter-spacing: 0.01em; font-variant-numeric: tabular-nums; white-space: nowrap; pointer-events: none; box-shadow: 0 4px 14px -6px rgba(0, 0, 0, 0.6); -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); }",
    "#wtbRoot.wtb-light .wtb-pin-dist { background: rgba(255, 255, 255, 0.95); border-color: rgba(15, 23, 42, 0.14); color: #0F172A; box-shadow: 0 4px 14px -8px rgba(15, 23, 42, 0.35); }",
    "",
    "/* 하단 플로팅 핀 바 */",
    "#wtbRoot .wtb-pin-bar { position: fixed; left: calc(50% - var(--wtb-pin-shift, 0px)); bottom: calc(18px + env(safe-area-inset-bottom, 0px)); transform: translateX(-50%); z-index: 6; display: flex; align-items: center; gap: 5px; height: 48px; padding: 0 7px 0 10px; max-width: calc(100vw - 16px); border-radius: 999px; background: var(--wtb-glass); border: 1px solid var(--wtb-line); color: var(--wtb-fg); -webkit-backdrop-filter: blur(28px) saturate(180%); backdrop-filter: blur(28px) saturate(180%); box-shadow: var(--wtb-shadow); pointer-events: auto; white-space: nowrap; animation: wtb-dock-in 0.2s cubic-bezier(0.2, 0.8, 0.2, 1); }",
    "/* v1.4.1 — 핀 바를 빈 공간·라벨·구분선에서 잡고 드래그 (버튼은 클릭 그대로) */",
    "#wtbRoot .wtb-pin-bar { cursor: grab; -webkit-user-select: none; user-select: none; touch-action: none; }",
    "#wtbRoot .wtb-pin-bar.is-dragging { cursor: grabbing; box-shadow: 0 16px 40px rgba(0, 0, 0, 0.50); }",
    "#wtbRoot.wtb-light .wtb-pin-bar.is-dragging { box-shadow: 0 16px 36px rgba(15, 23, 42, 0.30); }",
    "#wtbRoot .wtb-pin-bar.is-dragging .wtb-pin-d, #wtbRoot .wtb-pin-bar.is-dragging .wtb-pin-act { cursor: grabbing; }",
    "#wtbRoot .wtb-pin-brand { display: inline-flex; align-items: center; gap: 5px; padding: 0 2px; font-size: 12px; font-weight: 700; letter-spacing: 0.02em; color: var(--wtb-fg); }",
    "#wtbRoot .wtb-pin-brand svg { width: 15px; height: 15px; display: block; color: var(--wtb-accent-pin); }",
    "#wtbRoot .wtb-pin-div { width: 1px; height: 22px; background: var(--wtb-line); flex: 0 0 auto; }",
    "#wtbRoot .wtb-pin-dens { display: inline-flex; align-items: center; gap: 1px; padding: 3px; border-radius: 999px; background: var(--wtb-glass-2); border: 1px solid var(--wtb-line-2); }",
    "#wtbRoot .wtb-pin-d { display: inline-flex; align-items: center; gap: 3px; height: 28px; padding: 0 8px; border-radius: 999px; color: var(--wtb-fg-2); font-size: 11px; font-weight: 600; line-height: 1; cursor: pointer; white-space: nowrap; transition: background 0.14s ease, color 0.14s ease, box-shadow 0.14s ease; }",
    "#wtbRoot .wtb-pin-d:hover { color: var(--wtb-fg); background: var(--wtb-hover); }",
    "#wtbRoot .wtb-pin-d .wtb-pin-d-n { font-variant-numeric: tabular-nums; }",
    "#wtbRoot .wtb-pin-d.is-on { background: rgba(52, 211, 153, 0.16); color: #A7F3D0; box-shadow: inset 0 0 0 1px rgba(52, 211, 153, 0.40); }",
    "#wtbRoot.wtb-light .wtb-pin-d.is-on { background: rgba(5, 150, 105, 0.12); color: #065F46; box-shadow: inset 0 0 0 1px rgba(5, 150, 105, 0.34); }",
    "#wtbRoot .wtb-pin-acts { display: inline-flex; align-items: center; gap: 1px; }",
    "#wtbRoot .wtb-pin-act { display: inline-flex; align-items: center; gap: 4px; height: 30px; padding: 0 8px; border-radius: 999px; color: var(--wtb-fg-2); font-size: 12px; font-weight: 600; line-height: 1; cursor: pointer; white-space: nowrap; transition: background 0.14s ease, color 0.14s ease, filter 0.14s ease; }",
    "#wtbRoot .wtb-pin-act:hover { background: var(--wtb-hover); color: var(--wtb-fg); }",
    "#wtbRoot .wtb-pin-act svg { width: 13px; height: 13px; display: block; }",
    "#wtbRoot .wtb-pin-act[aria-disabled=\"true\"] { opacity: 0.45; }",
    "#wtbRoot .wtb-pin-act.wtb-pin-copy { background: linear-gradient(135deg, #F59E0B 0%, #10B981 100%); color: #04120C; font-weight: 700; padding: 0 12px; box-shadow: 0 4px 14px -4px rgba(16, 185, 129, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.3); }",
    "#wtbRoot .wtb-pin-act.wtb-pin-copy:hover { background: linear-gradient(135deg, #F59E0B 0%, #10B981 100%); color: #04120C; filter: brightness(1.06); }",
    "#wtbRoot .wtb-pin-act.wtb-pin-copy[aria-disabled=\"true\"] { opacity: 0.45; filter: saturate(0.45); }",
    "#wtbRoot .wtb-pin-act.wtb-pin-exit { color: #FDA4AF; }",
    "#wtbRoot .wtb-pin-act.wtb-pin-exit:hover { background: rgba(251, 113, 133, 0.14); color: #FECDD3; }",
    "#wtbRoot.wtb-light .wtb-pin-act.wtb-pin-exit { color: #BE123C; }",
    "#wtbRoot.wtb-light .wtb-pin-act.wtb-pin-exit:hover { background: rgba(225, 29, 72, 0.08); }",
    "/* v1.5.1 — ↺ 핀 격자 원위치 버튼 (격자를 옮겼을 때만 보인다) */",
    "#wtbRoot .wtb-pin-act.wtb-pin-grid-reset { width: 30px; padding: 0; justify-content: center; color: #FCD34D; font-size: 16px; font-weight: 700; letter-spacing: 0; }",
    "#wtbRoot .wtb-pin-act.wtb-pin-grid-reset:hover { background: rgba(251, 191, 36, 0.14); color: #FEF3C7; }",
    "#wtbRoot.wtb-light .wtb-pin-act.wtb-pin-grid-reset { color: #B45309; }",
    "#wtbRoot.wtb-light .wtb-pin-act.wtb-pin-grid-reset:hover { background: rgba(217, 119, 6, 0.10); }",
    "",
    "/* 핀 요약 모달 */",
    "#wtbRoot .wtb-pin-card { max-width: min(94vw, 640px); }",
    "#wtbRoot .wtb-pin-lead { margin: 0 0 10px; font-size: 12px; color: var(--wtb-fg-2); line-height: 1.5; flex: 0 0 auto; }",
    "#wtbRoot .wtb-pin-summary { width: 100%; resize: none; border-radius: 12px; border: 1px solid var(--wtb-field-line); background: var(--wtb-field); color: var(--wtb-fg); font: inherit; font-size: 13px; font-weight: 600; line-height: 1.55; padding: 10px 12px; margin-bottom: 10px; outline: none; flex: 0 0 auto; }",
    "#wtbRoot .wtb-pin-shot { display: block; width: 100%; max-height: 44vh; object-fit: contain; object-position: top center; border-radius: 12px; border: 1px solid var(--wtb-card-line); background: rgba(0, 0, 0, 0.35); margin-bottom: 10px; }",
    "#wtbRoot.wtb-light .wtb-pin-shot { background: rgba(15, 23, 42, 0.06); }",
    "#wtbRoot .wtb-pin-shot-empty { display: flex; align-items: center; justify-content: center; height: 110px; border-radius: 12px; border: 1px dashed var(--wtb-card-line); color: var(--wtb-fg-2); font-size: 12px; margin-bottom: 10px; }",
    "",
    "/* 핀 모바일 (≤640px) */",
    "@media (max-width: 640px) {",
    "  #wtbRoot .wtb-pin-bar { left: 50%; bottom: calc(68px + env(safe-area-inset-bottom, 0px)); height: auto; min-height: 44px; flex-wrap: wrap; justify-content: center; row-gap: 4px; column-gap: 3px; padding: 4px 5px; border-radius: 24px; }",
    "  #wtbRoot .wtb-pin-brand { display: none; }",
    "  #wtbRoot .wtb-pin-brand + .wtb-pin-div, #wtbRoot .wtb-pin-dens + .wtb-pin-div { display: none; }",
    "  #wtbRoot .wtb-pin-dens, #wtbRoot .wtb-pin-acts { flex-wrap: wrap; justify-content: center; }",
    "  #wtbRoot .wtb-pin-d { padding: 0 7px; font-size: 10.5px; }",
    "  #wtbRoot .wtb-pin-d .wtb-pin-d-s { display: none; }",
    "  #wtbRoot .wtb-pin-act { padding: 0 6px; font-size: 11.5px; }",
    "  #wtbRoot .wtb-pin-act.wtb-pin-grid-reset { width: 25px; padding: 0; font-size: 14px; }",
    "  #wtbRoot .wtb-pin-act.wtb-pin-undo .wtb-pin-act-tx { display: none; }",
    "  #wtbRoot .wtb-pin-act.wtb-pin-copy { padding: 0 10px; }",
    "  #wtbRoot .wtb-pin-dot { width: 26px; height: 26px; margin: -13px 0 0 -13px; font-size: 11px; }",
    "  #wtbRoot .wtb-pin-dot.is-tiny { width: 15px; height: 15px; margin: -7.5px 0 0 -7.5px; font-size: 6.5px; }",
    "  #wtbRoot .wtb-pin-dot.is-tiny.is-micro { width: 11px; height: 11px; margin: -5.5px 0 0 -5.5px; font-size: 4.5px; }",
    "  #wtbRoot .wtb-pin-tag { height: 22px; padding: 0 8px; font-size: 11px; }",
    "}",
  /* ── v1.5 미리보기: 닫힌 영역 컬러 미리보기 (wtb-pin-zone · wtb-pcb-) ── */
  "#wtbRoot .wtb-pin-zone { pointer-events: none; stroke-linejoin: round; stroke-linecap: round; }",
  "",
  "/* 핀 바 바로 위에 떠 있는 글래스 컬러 스트립 */",
  "#wtbRoot .wtb-pin-colorbar { position: fixed; left: 0; top: 0; z-index: 7; display: flex; align-items: center; gap: 6px; height: 46px; padding: 0 8px 0 10px; max-width: calc(100vw - 16px); border-radius: 999px; background: var(--wtb-glass); border: 1px solid var(--wtb-line); color: var(--wtb-fg); -webkit-backdrop-filter: blur(28px) saturate(180%); backdrop-filter: blur(28px) saturate(180%); box-shadow: var(--wtb-shadow); pointer-events: auto; white-space: nowrap; animation: wtb-pin-colorbar-in 0.18s cubic-bezier(0.2, 0.8, 0.2, 1); }",
  "@keyframes wtb-pin-colorbar-in { from { opacity: 0; transform: translateY(6px) scale(0.98); } to { opacity: 1; transform: none; } }",
  "#wtbRoot .wtb-pcb-brand { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; font-weight: 700; letter-spacing: 0.02em; color: var(--wtb-fg); }",
  "#wtbRoot .wtb-pcb-brand svg { width: 15px; height: 15px; display: block; color: #FBBF24; }",
  "#wtbRoot.wtb-light .wtb-pcb-brand svg { color: #D97706; }",
  "#wtbRoot .wtb-pcb-zone { display: inline-flex; align-items: center; height: 22px; padding: 0 8px; border-radius: 999px; background: var(--wtb-glass-2); border: 1px solid var(--wtb-line-2); color: var(--wtb-fg-2); font-size: 10.5px; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: 0.01em; }",
  "#wtbRoot .wtb-pcb-swatches { display: inline-flex; align-items: center; gap: 5px; }",
  "#wtbRoot .wtb-pcb-sw { position: relative; width: 21px; height: 21px; padding: 0; border-radius: 999px; background: var(--sw); cursor: pointer; flex: 0 0 auto; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.32), 0 2px 6px rgba(0, 0, 0, 0.32); transition: transform 0.14s cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 0.14s ease; }",
  "#wtbRoot.wtb-light .wtb-pcb-sw { box-shadow: inset 0 0 0 1px rgba(15, 23, 42, 0.22), 0 2px 6px rgba(15, 23, 42, 0.14); }",
  "#wtbRoot .wtb-pcb-sw:hover, #wtbRoot .wtb-pcb-sw.is-hover { transform: scale(1.26); z-index: 2; box-shadow: 0 0 0 2px var(--wtb-ring), 0 0 0 4.2px var(--sw), 0 0 16px 2px var(--sw); }",
  "#wtbRoot .wtb-pcb-sw.is-locked::after { content: ''; position: absolute; inset: -5px; border-radius: 999px; border: 2px solid var(--sw); box-shadow: 0 0 10px 1px var(--sw); pointer-events: none; }",
  "/* 자유 컬러 피커 */",
  "#wtbRoot .wtb-pcb-pick { position: relative; display: inline-flex; align-items: center; justify-content: center; width: 23px; height: 23px; margin-left: 1px; border-radius: 999px; cursor: pointer; flex: 0 0 auto; background: conic-gradient(#FF2A3A, #F59E0B, #C6FF00, #00E59B, #3B82F6, #8B5CF6, #FF2A3A); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.34), 0 2px 6px rgba(0, 0, 0, 0.32); transition: transform 0.14s cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 0.14s ease; }",
  "#wtbRoot .wtb-pcb-pick input { position: absolute; inset: 0; width: 100%; height: 100%; padding: 0; margin: 0; border: 0; opacity: 0; cursor: pointer; }",
  "#wtbRoot .wtb-pcb-pick::after { content: '+'; display: block; width: 14px; height: 14px; border-radius: 999px; background: rgba(13, 14, 19, 0.80); color: #FFFFFF; font-size: 13px; font-weight: 700; line-height: 13px; text-align: center; box-shadow: 0 0 0 1.5px rgba(255, 255, 255, 0.88); pointer-events: none; }",
  "#wtbRoot .wtb-pcb-pick:hover, #wtbRoot .wtb-pcb-pick:focus-within { transform: scale(1.2); z-index: 2; box-shadow: 0 0 0 2px var(--wtb-ring), 0 0 0 4.2px #00E59B, 0 0 16px 2px #00E59B; }",
  "#wtbRoot .wtb-pcb-pick.is-locked::before { content: ''; position: absolute; inset: -5px; border-radius: 999px; border: 2px solid #34D399; box-shadow: 0 0 10px 1px #34D399; pointer-events: none; z-index: 1; }",
  "/* 투명도 슬라이더 */",
  "#wtbRoot .wtb-pcb-op { display: inline-flex; align-items: center; gap: 6px; font-size: 11px; font-weight: 600; color: var(--wtb-fg-2); cursor: pointer; }",
  "#wtbRoot .wtb-pcb-op input[type=range] { -webkit-appearance: none; appearance: none; width: 70px; height: 4px; margin: 0; padding: 0; border-radius: 999px; background: rgba(255, 255, 255, 0.16); outline: none; cursor: pointer; }",
  "#wtbRoot.wtb-light .wtb-pcb-op input[type=range] { background: rgba(15, 23, 42, 0.14); }",
  "#wtbRoot .wtb-pcb-op input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 14px; height: 14px; border-radius: 999px; background: #FFFFFF; border: 0; box-shadow: 0 0 0 2px rgba(52, 211, 153, 0.95), 0 2px 8px rgba(0, 0, 0, 0.45); cursor: grab; }",
  "#wtbRoot .wtb-pcb-op input[type=range]::-moz-range-thumb { width: 14px; height: 14px; border-radius: 999px; background: #FFFFFF; border: 0; box-shadow: 0 0 0 2px rgba(52, 211, 153, 0.95); cursor: grab; }",
  "#wtbRoot .wtb-pcb-op b { min-width: 30px; text-align: right; font-size: 11.5px; font-weight: 700; font-variant-numeric: tabular-nums; color: var(--wtb-fg); }",
  "/* 표시 방식 토글 — 배경 채우기 | 테두리 강조 */",
  "#wtbRoot .wtb-pcb-mode { display: inline-flex; align-items: center; gap: 1px; padding: 3px; border-radius: 999px; background: var(--wtb-glass-2); border: 1px solid var(--wtb-line-2); }",
  "#wtbRoot .wtb-pcb-m { display: inline-flex; align-items: center; height: 26px; padding: 0 8px; border-radius: 999px; color: var(--wtb-fg-2); font-size: 11px; font-weight: 600; line-height: 1; cursor: pointer; white-space: nowrap; transition: background 0.14s ease, color 0.14s ease, box-shadow 0.14s ease; }",
  "#wtbRoot .wtb-pcb-m:hover { color: var(--wtb-fg); background: var(--wtb-hover); }",
  "#wtbRoot .wtb-pcb-m.is-on { background: rgba(52, 211, 153, 0.16); color: #A7F3D0; box-shadow: inset 0 0 0 1px rgba(52, 211, 153, 0.40); }",
  "#wtbRoot.wtb-light .wtb-pcb-m.is-on { background: rgba(5, 150, 105, 0.12); color: #065F46; box-shadow: inset 0 0 0 1px rgba(5, 150, 105, 0.34); }",
  "",
  "/* 컬러 스트립 모바일 (≤640px) */",
  "@media (max-width: 640px) {",
  "  #wtbRoot .wtb-pin-colorbar { height: auto; min-height: 44px; flex-wrap: wrap; justify-content: center; row-gap: 4px; border-radius: 22px; padding: 6px 8px; white-space: normal; }",
  "  #wtbRoot .wtb-pcb-brand { display: none; }",
  "  #wtbRoot .wtb-pcb-zone { height: 20px; font-size: 10px; }",
  "  #wtbRoot .wtb-pcb-op input[type=range] { width: 54px; }",
  "}"
  ].join('\n');

  /* ════════════════════════════════════════════════════════════════════════
   * 2) DOM 템플릿
   * ════════════════════════════════════════════════════════════════════════ */
  var TOOLBOX_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7.5" width="18" height="12.5" rx="3"/><path d="M8.5 7.5V6a1.5 1.5 0 0 1 1.5-1.5h4A1.5 1.5 0 0 1 15.5 6v1.5"/><path d="M3 12.5h18"/><path d="M11 12.5v1.3"/></svg>';
  var ICON = {
    tool: TOOLBOX_SVG,
    grip: '<svg viewBox="0 0 10 16" fill="currentColor" aria-hidden="true"><circle cx="2.5" cy="2.5" r="1.35"/><circle cx="7.5" cy="2.5" r="1.35"/><circle cx="2.5" cy="8" r="1.35"/><circle cx="7.5" cy="8" r="1.35"/><circle cx="2.5" cy="13.5" r="1.35"/><circle cx="7.5" cy="13.5" r="1.35"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>',
    chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.2 13.8a4.6 4.6 0 0 0 6.5 0l2.6-2.6a4.6 4.6 0 0 0-6.5-6.5l-1.2 1.2"/><path d="M13.8 10.2a4.6 4.6 0 0 0-6.5 0l-2.6 2.6a4.6 4.6 0 0 0 6.5 6.5l1.2-1.2"/></svg>',
    bulb: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.2 17.5h5.6"/><path d="M10.3 20.5h3.4"/><path d="M12 3.5a5.8 5.8 0 0 0-3.6 10.4c.7.6 1.1 1.3 1.1 2.1v1.5h5v-1.5c0-.8.4-1.5 1.1-2.1A5.8 5.8 0 0 0 12 3.5Z"/></svg>',
    capture: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8.5V6.5A2.5 2.5 0 0 1 6.5 4h2"/><path d="M15.5 4h2A2.5 2.5 0 0 1 20 6.5v2"/><path d="M20 15.5v2a2.5 2.5 0 0 1-2.5 2.5h-2"/><path d="M8.5 20h-2A2.5 2.5 0 0 1 4 17.5v-2"/><circle cx="12" cy="12" r="2.6"/></svg>',
    video: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="6" width="13.5" height="12" rx="3"/><path d="M16 10.4l4.6-2.8a.6.6 0 0 1 .9.5v7.8a.6.6 0 0 1-.9.5L16 13.6"/></svg>',
    pen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16.8 3.4a2.3 2.3 0 0 1 3.3 3.3L7.6 19.2 3.5 20.5l1.3-4.1Z"/><path d="M14.5 5.7l3.8 3.8"/></svg>',
    undo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14L4.5 9.5 9 5"/><path d="M4.5 9.5h9.5a5 5 0 0 1 0 10h-3"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="6.4"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><path d="M12 2.6v3.2M12 18.2v3.2M2.6 12h3.2M18.2 12h3.2"/></svg>',
    palette: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.2a8.8 8.8 0 1 0 0 17.6c1.4 0 2.3-.9 2.3-2 0-.7-.3-1.2-.7-1.7-.4-.5-.6-.9-.6-1.5 0-1 .8-1.7 1.9-1.7h2.1a4.8 4.8 0 0 0 4.8-4.8C21.8 6.3 17.4 3.2 12 3.2Z"/><circle cx="7.6" cy="11.4" r="1.1" fill="currentColor" stroke="none"/><circle cx="10.2" cy="7.6" r="1.1" fill="currentColor" stroke="none"/><circle cx="14.6" cy="7.2" r="1.1" fill="currentColor" stroke="none"/><circle cx="17.2" cy="10.6" r="1.1" fill="currentColor" stroke="none"/></svg>'
  };

  function buildHtml() {
    var chips = URL_EXAMPLES.map(function (ex) {
      return '<button type="button" class="wtb-chip" data-wtb-example="' + esc(ex) + '">' + esc(ex) + '</button>';
    }).join('');

    var liveColors = [
      ['#EF4444', '빨강', true], ['#FACC15', '노랑', false], ['#3B82F6', '파랑', false],
      ['#22C55E', '초록', false], ['#FFFFFF', '흰색', false], ['#111827', '검정', false]
    ].map(function (c) {
      return '<button type="button" class="wtb-live-sw' + (c[2] ? ' is-on' : '') + '" data-wtb-live-color="' + c[0] + '" style="--c:' + c[0] + '" aria-label="' + c[1] + '" aria-pressed="' + (c[2] ? 'true' : 'false') + '" title="' + c[1] + '"></button>';
    }).join('');

    var pinSwatches = PIN_SWATCHES.map(function (s) {
      return '<button type="button" class="wtb-pcb-sw" data-wtb-pcb-hex="' + s.hex + '" style="--sw:' + s.hex + '" title="' + s.name + ' ' + s.hex + '" aria-label="' + s.name + ' ' + s.hex + '" aria-pressed="false"></button>';
    }).join('');

    function penTools(kind) {
      var attr = kind === 'rec' ? 'data-wtb-rec' : 'data-wtb-cap';
      return [
        '      <div class="wtb-pen-tools">',
        '        <button type="button" class="wtb-btn wtb-btn-primary" ' + attr + '-tool="free">선</button>',
        '        <button type="button" class="wtb-btn" ' + attr + '-tool="box">박스</button>',
        '        <button type="button" class="wtb-btn" ' + attr + '-tool="line">밑줄</button>',
        '        <button type="button" class="wtb-swatch is-on" ' + attr + '-color="#EF4444" style="--c:#EF4444" aria-label="빨강" title="빨강"></button>',
        '        <button type="button" class="wtb-swatch" ' + attr + '-color="#F59E0B" style="--c:#F59E0B" aria-label="주황" title="주황"></button>',
        '        <button type="button" class="wtb-swatch" ' + attr + '-color="#0D9488" style="--c:#0D9488" aria-label="청록" title="청록"></button>',
        '      </div>'
      ].join('\n');
    }

    return [
      '<style id="wtbStyle">' + CSS + '</style>',

      // 녹화 중 화면 위에 바로 그리는 펜 캔버스
      '<canvas id="wtbLiveCanvas" class="wtb-live" hidden aria-hidden="true"></canvas>',

      // ── 도크 (오른쪽 아래) — 플로팅 글래스 명령 도크 ───────────────────
      '<div class="wtb-dock" id="wtbDock">',
      '  <div class="wtb-bar" id="wtbBar" role="region" aria-label="내 도구 박스" hidden>',
      '    <div class="wtb-bar-head" id="wtbBarHead" title="잡고 끌어서 화면 어디든 옮기기">',
      '      <span class="wtb-grip" aria-hidden="true">' + ICON.grip + '</span>',
      '      <span class="wtb-bar-title">' + ICON.tool + '도구</span>',
      '      <button type="button" class="wtb-bar-pop" id="wtbPopBtn" aria-label="별도 창으로 분리" title="별도 팝업 창으로 분리 — 새로고침해도 안 닫힘">↗ 창 분리</button>',
      '      <button type="button" class="wtb-bar-hide" id="wtbHideBtn" aria-label="도구 박스 닫기" title="닫기">' + ICON.close + '</button>',
      '    </div>',
      '    <div class="wtb-bar-btns">',
      '      <button type="button" class="wtb-tool wtb-tool-url" id="wtbUrlBtn" title="URL 생성" aria-label="URL 생성"><span class="wtb-tool-ic">' + ICON.link + '</span><span class="wtb-tool-label" data-wtb-label>URL</span></button>',
      '      <button type="button" class="wtb-tool wtb-tool-idea" id="wtbIdeaBtn" title="아이디어 찬스 — 표시하고 제안" aria-label="아이디어 찬스"><span class="wtb-tool-ic">' + ICON.bulb + '</span><span class="wtb-tool-label" data-wtb-label>아이디어</span></button>',
      '      <button type="button" class="wtb-tool wtb-tool-cap" id="wtbCapBtn" title="화면 캡처" aria-label="화면 캡처"><span class="wtb-tool-ic">' + ICON.capture + '</span><span class="wtb-tool-label" data-wtb-label>캡처</span></button>',
      '      <button type="button" class="wtb-tool wtb-tool-rec" id="wtbRecBtn" title="영상 수정 — 화면 녹화" aria-label="영상 수정"><span class="wtb-tool-ic">' + ICON.video + '</span><span class="wtb-rec-ind" aria-hidden="true"></span><span class="wtb-tool-label" data-wtb-label>영상 수정</span></button>',
      '      <span class="wtb-sep" aria-hidden="true"></span>',
      '      <button type="button" class="wtb-tool wtb-tool-live" id="wtbLivePenBtn" aria-pressed="false" title="화면에 바로 그리기" aria-label="펜"><span class="wtb-tool-ic">' + ICON.pen + '</span><span class="wtb-tool-label" data-wtb-label>펜</span></button>',
      '      <button type="button" class="wtb-tool wtb-tool-pin" id="wtbPinBtn" aria-pressed="false" title="핀 — 번호 점으로 가리키고 화살표로 연결" aria-label="핀"><span class="wtb-tool-ic">' + ICON.pin + '</span><span class="wtb-tool-label" data-wtb-label>핀</span></button>',
      '    </div>',
      '    <div class="wtb-live-bar" id="wtbLiveBar" role="group" aria-label="펜 색상" hidden>',
      '      <div class="wtb-live-colors">' + liveColors + '</div>',
      '      <div class="wtb-live-actions">',
      '        <button type="button" class="wtb-live-act" id="wtbLiveUndoBtn" aria-label="되돌리기" title="되돌리기" aria-disabled="true">' + ICON.undo + '되돌리기</button>',
      '        <button type="button" class="wtb-live-act" id="wtbLiveClearBtn" aria-label="지우기" title="지우기">지우기</button>',
      '        <button type="button" class="wtb-live-act wtb-live-close" id="wtbLiveCloseBtn" aria-label="펜 종료" title="종료">종료</button>',
      '      </div>',
      '    </div>',
      '  </div>',
      '  <button type="button" class="wtb-pill" id="wtbPill" aria-expanded="false" aria-controls="wtbBar" aria-label="내 도구 박스 열기" title="내 도구 박스"><span class="wtb-pill-ic">' + ICON.tool + '</span><span class="wtb-pill-tx">도구</span>' + ICON.chev + '</button>',
      '</div>',

      // ── 핀(번호 점 격자 · 연결 화살표) 레이어 + 하단 플로팅 바 ─────────
      '<div class="wtb-pin-layer" id="wtbPinLayer" hidden>',
      '  <div class="wtb-pin-overlay" id="wtbPinOverlay" aria-hidden="true"></div>',
      '  <svg class="wtb-pin-svg" id="wtbPinSvg" aria-hidden="true"></svg>',
      '  <div class="wtb-pin-dots" id="wtbPinDots"></div>',
      '</div>',
      '<div class="wtb-pin-bar" id="wtbPinBar" role="group" aria-label="핀 도구" hidden>',
      '  <span class="wtb-pin-brand">' + ICON.pin + '핀</span>',
      '  <span class="wtb-pin-div" aria-hidden="true"></span>',
      '  <div class="wtb-pin-dens" role="group" aria-label="점 밀도">',
      '    <button type="button" class="wtb-pin-d" data-wtb-pin-density="12" title="4×3 — 12개 점"><span class="wtb-pin-d-s">4×3</span><span class="wtb-pin-d-n">(12)</span></button>',
      '    <button type="button" class="wtb-pin-d" data-wtb-pin-density="24" title="6×4 — 24개 점"><span class="wtb-pin-d-s">6×4</span><span class="wtb-pin-d-n">(24)</span></button>',
      '    <button type="button" class="wtb-pin-d" data-wtb-pin-density="40" title="8×5 — 40개 점"><span class="wtb-pin-d-s">8×5</span><span class="wtb-pin-d-n">(40)</span></button>',
      '    <button type="button" class="wtb-pin-d" data-wtb-pin-density="100" title="10×10 — 100개 정밀 점"><span class="wtb-pin-d-s">10×10</span><span class="wtb-pin-d-n">(100)</span></button>',
      '    <button type="button" class="wtb-pin-d" data-wtb-pin-density="150" title="15×10 — 150개 초정밀 점"><span class="wtb-pin-d-s">15×10</span><span class="wtb-pin-d-n">(150)</span></button>',
      '    <button type="button" class="wtb-pin-d" data-wtb-pin-density="200" title="20×10 — 200개 극정밀 점"><span class="wtb-pin-d-s">20×10</span><span class="wtb-pin-d-n">(200)</span></button>',
      '  </div>',
      '  <span class="wtb-pin-div" aria-hidden="true"></span>',
      '  <div class="wtb-pin-acts">',
      '    <button type="button" class="wtb-pin-act wtb-pin-grid-reset" id="wtbPinGridResetBtn" data-wtb-pin-grid-reset="1" title="핀 격자 원위치 (0, 0)" aria-label="핀 격자 원위치" aria-disabled="true" hidden>↺</button>',
      '    <button type="button" class="wtb-pin-act wtb-pin-undo" id="wtbPinUndoBtn" aria-disabled="true" title="되돌리기">' + ICON.undo + '<span class="wtb-pin-act-tx">되돌리기</span></button>',
      '    <button type="button" class="wtb-pin-act wtb-pin-clear" id="wtbPinClearBtn" title="지우기">지우기</button>',
      '    <button type="button" class="wtb-pin-act wtb-pin-copy" id="wtbPinCopyBtn" aria-disabled="true" title="문구 + PNG 복사">복사</button>',
      '    <button type="button" class="wtb-pin-act wtb-pin-exit" id="wtbPinCloseBtn" title="핀 종료">종료</button>',
      '  </div>',
      '</div>',

      // ── v1.5 미리보기: 닫힌 영역 컬러 스트립 (핀 바 바로 위에 떠 있음) ──
      '<div class="wtb-pin-colorbar" id="wtbPinColorBar" role="group" aria-label="영역 컬러 미리보기" hidden>',
      '  <span class="wtb-pcb-brand">' + ICON.palette + '컬러</span>',
      '  <span class="wtb-pcb-zone" id="wtbPinZoneLabel" title="닫힌 영역">영역</span>',
      '  <span class="wtb-pin-div" aria-hidden="true"></span>',
      '  <div class="wtb-pcb-swatches" role="group" aria-label="색상">' + pinSwatches,
      '    <label class="wtb-pcb-pick" id="wtbPinColorPickWrap" title="자유 컬러"><input type="color" id="wtbPinColorPick" value="#00E59B" aria-label="자유 컬러" /></label>',
      '  </div>',
      '  <span class="wtb-pin-div" aria-hidden="true"></span>',
      '  <label class="wtb-pcb-op" title="투명도"><span class="wtb-pcb-op-tx">투명도</span><input type="range" id="wtbPinColorOpacity" min="10" max="100" step="5" value="35" aria-label="투명도" /><b id="wtbPinColorOpacityVal">35%</b></label>',
      '  <span class="wtb-pin-div" aria-hidden="true"></span>',
      '  <div class="wtb-pcb-mode" role="group" aria-label="표시 방식">',
      '    <button type="button" class="wtb-pcb-m is-on" data-wtb-pcb-mode="fill" aria-pressed="true" title="영역 안을 색으로 채우기">배경 채우기</button>',
      '    <button type="button" class="wtb-pcb-m" data-wtb-pcb-mode="stroke" aria-pressed="false" title="영역 테두리를 색으로 강조">테두리 강조</button>',
      '    <button type="button" class="wtb-pcb-m" data-wtb-pcb-mode="text" aria-pressed="false" title="영역 안 글자의 색을 선택한 색으로">글자 색</button>',
      '    <button type="button" class="wtb-pcb-m" data-wtb-pcb-mode="all" aria-pressed="false" title="영역 안 글자·버튼 배경·테두리·가로선·아이콘 색을 한꺼번에">모두 선택</button>',
      '  </div>',
      '</div>',

      // ── URL 생성 모달 ──────────────────────────────────────────────────
      '<div class="wtb-modal" id="wtbUrlModal" role="dialog" aria-modal="true" aria-labelledby="wtbUrlTitle" hidden>',
      '  <div class="wtb-card wtb-card-url">',
      '    <div class="wtb-head">',
      '      <div class="wtb-title" id="wtbUrlTitle">URL 생성</div>',
      '      <button type="button" class="wtb-btn" data-wtb-close="url" aria-label="닫기">' + ICON.close + '</button>',
      '    </div>',
      '    <p class="wtb-url-lead">만들고 싶은 웹 주소를 직접 입력해 보세요. <b>바로 만들 수 있는지</b>와 <b>안 된다면 왜 안 되는지</b> 실시간으로 알려 드립니다.</p>',
      '    <input id="wtbUrlInput" class="wtb-url-input" type="text" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="예: wonilpro.com/no1 또는 enterpath1.github.io/no1" aria-label="만들고 싶은 웹 주소" />',
      '    <div class="wtb-url-chips" id="wtbUrlChips">' + chips + '</div>',
      '    <div class="wtb-url-result" id="wtbUrlResult" data-state="idle" role="status" aria-live="polite">위 입력창에 원하시는 주소를 입력하면 가능 여부와 이유를 바로 보여 드립니다.</div>',
      '    <div class="wtb-foot">',
      '      <span class="wtb-spacer"></span>',
      '      <button type="button" class="wtb-btn" data-wtb-close="url">닫기</button>',
      '      <button type="button" class="wtb-btn wtb-btn-url" id="wtbUrlSubmit" hidden>이 URL 생성 요청</button>',
      '    </div>',
      '  </div>',
      '</div>',

      // ── 화면 캡처 / 아이디어 찬스 모달 ─────────────────────────────────
      '<div class="wtb-modal" id="wtbCapModal" role="dialog" aria-modal="true" aria-labelledby="wtbCapTitle" hidden>',
      '  <div class="wtb-card wtb-card-wide">',
      '    <div class="wtb-head">',
      '      <div class="wtb-title" id="wtbCapTitle">화면 캡처</div>',
      '      <button type="button" class="wtb-btn" data-wtb-close="cap" aria-label="닫기">' + ICON.close + '</button>',
      '    </div>',
      '    <div class="wtb-cap-stage" id="wtbCapStage">',
      '      <img id="wtbCapImg" alt="화면 캡처 미리보기" />',
      '      <canvas id="wtbCapCanvas" hidden></canvas>',
      '    </div>',
      '    <div class="wtb-penbar" id="wtbCapPenBar" hidden>',
      penTools('cap'),
      '      <div class="wtb-pen-right">',
      '        <button type="button" class="wtb-btn" id="wtbCapUndoBar">되돌리기</button>',
      '        <button type="button" class="wtb-btn" id="wtbCapClear">지우기</button>',
      '      </div>',
      '    </div>',
      '    <div class="wtb-foot">',
      '      <button type="button" class="wtb-btn" id="wtbCapPenBtn">펜</button>',
      '      <button type="button" class="wtb-btn wtb-btn-undo" id="wtbCapUndo" hidden>되돌리기 (0)</button>',
      '      <span class="wtb-spacer"></span>',
      '      <span class="wtb-cap-hint" id="wtbCapHint" role="status" aria-live="polite" hidden></span>',
      '      <button type="button" class="wtb-btn" data-wtb-close="cap">저장하지 않음</button>',
      '      <button type="button" class="wtb-btn wtb-btn-copy" id="wtbCapCopy">요청 문구 복사</button>',
      '      <button type="button" class="wtb-btn wtb-btn-primary" id="wtbCapDl">PNG 저장</button>',
      '      <button type="button" class="wtb-btn wtb-btn-primary wtb-btn-booster" id="wtbCapSendBooster">부스터에게 보내기</button>',
      '    </div>',
      '  </div>',
      '</div>',

      // ── 영상 수정(녹화) 모달 ──────────────────────────────────────────
      '<div class="wtb-modal" id="wtbRecModal" role="dialog" aria-modal="true" aria-labelledby="wtbRecTitle" hidden>',
      '  <div class="wtb-card wtb-card-wide wtb-rec-card">',
      '    <div class="wtb-head">',
      '      <div class="wtb-title" id="wtbRecTitle">영상 수정</div>',
      '      <span class="wtb-rec-meta" id="wtbRecMeta"></span>',
      '      <button type="button" class="wtb-btn" data-wtb-close="rec" aria-label="닫기">' + ICON.close + '</button>',
      '    </div>',
      '    <div class="wtb-rec-stage">',
      '      <video id="wtbRecVideo" controls playsinline preload="metadata"></video>',
      '      <canvas id="wtbRecCanvas"></canvas>',
      '    </div>',
      '    <div class="wtb-penbar" id="wtbRecPenBar" hidden>',
      penTools('rec'),
      '      <div class="wtb-pen-right">',
      '        <button type="button" class="wtb-btn" id="wtbRecUndoBar">되돌리기</button>',
      '        <button type="button" class="wtb-btn" id="wtbRecClear">지우기</button>',
      '      </div>',
      '    </div>',
      '    <div class="wtb-foot">',
      '      <button type="button" class="wtb-btn" id="wtbRecPenBtn">펜</button>',
      '      <button type="button" class="wtb-btn wtb-btn-undo" id="wtbRecUndo" hidden>되돌리기 (0)</button>',
      '      <span class="wtb-spacer"></span>',
      '      <button type="button" class="wtb-btn" data-wtb-close="rec">저장하지 않음</button>',
      '      <button type="button" class="wtb-btn wtb-btn-copy" id="wtbRecCopy">요청 문구 복사</button>',
      '      <button type="button" class="wtb-btn wtb-btn-primary" id="wtbRecDl">영상 저장</button>',
      '    </div>',
      '  </div>',
      '</div>',

      // ── 핀 요약(문구 + PNG) 모달 ───────────────────────────────────────
      '<div class="wtb-modal" id="wtbPinModal" role="dialog" aria-modal="true" aria-labelledby="wtbPinModalTitle" hidden>',
      '  <div class="wtb-card wtb-pin-card">',
      '    <div class="wtb-head">',
      '      <div class="wtb-title" id="wtbPinModalTitle">핀 요약 — 문구 + PNG</div>',
      '      <button type="button" class="wtb-btn" data-wtb-close="pin" aria-label="닫기">' + ICON.close + '</button>',
      '    </div>',
      '    <p class="wtb-pin-lead">요약 문구와 화살표를 그린 화면 캡처가 함께 복사됩니다. 피클 채팅에 붙여넣어 주세요.</p>',
      '    <textarea class="wtb-pin-summary" id="wtbPinSummary" rows="2" readonly aria-label="핀 요약 문구"></textarea>',
      '    <img class="wtb-pin-shot" id="wtbPinShot" alt="핀 화살표가 표시된 화면 미리보기" hidden />',
      '    <div class="wtb-pin-shot-empty" id="wtbPinShotEmpty" hidden>화면 캡처를 만들 수 없어 문구만 복사했습니다.</div>',
      '    <div class="wtb-foot">',
      '      <span class="wtb-spacer"></span>',
      '      <button type="button" class="wtb-btn" id="wtbPinCopyTextBtn">문구 복사</button>',
      '      <button type="button" class="wtb-btn wtb-btn-primary" id="wtbPinCopyImgBtn" hidden>이미지 복사</button>',
      '      <button type="button" class="wtb-btn" id="wtbPinSaveImgBtn" hidden>PNG 저장</button>',
      '      <button type="button" class="wtb-btn" data-wtb-close="pin">닫기</button>',
      '    </div>',
      '  </div>',
      '</div>',
      '',
      '<div class="wtb-toast" id="wtbToast" role="status" aria-live="polite"></div>'
    ].join('\n');
  }

  /* ════════════════════════════════════════════════════════════════════════
   * 3) 공통 UI 도우미
   * ════════════════════════════════════════════════════════════════════════ */
  function showToast(msg, ms) {
    var el = $('wtbToast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, ms || 2400);
  }

  function applyCfgVars() {
    var root = $(ROOT_ID);
    if (!root) return;
    root.style.zIndex = String(cfg.zIndex || 20000);
    /* offsetRight > 12 인 사이트(wonilpro.com 84px): 데스크톱 핀 바를 그 차이(72px)만큼 왼쪽으로 — 도크와 17px 간격 유지 (≤640px 모바일은 left:50% 고정) */
    root.style.setProperty('--wtb-pin-shift', Math.max(0, (Number(cfg.offsetRight) || 0) - 12) + 'px');
    var dock = $('wtbDock');
    if (dock) {
      dock.style.setProperty('--wtb-right', (Number(cfg.offsetRight) || 0) + 'px');
      dock.style.setProperty('--wtb-bottom', (Number(cfg.offsetBottom) || 0) + 'px');
    }
  }

  /* v1.4.1 — 데스크톱 핀 바 위치: offsetRight 차이만큼 왼쪽 + 도크가 열려 겹치면 도크 왼쪽과 17px 간격이 될 때까지 더 왼쪽 (모바일은 CSS left:50%) */
  function positionPinBar() {
    var root = $(ROOT_ID), bar = $('wtbPinBar'), dock = $('wtbBar');
    if (!root) return;
    var shift = 0;
    if (!pinIsCompact()) {
      shift = Math.max(0, (Number(cfg.offsetRight) || 0) - 12);
      if (boxOpen && dock && !dock.hidden && bar && !bar.hidden) {
        var vw = global.innerWidth || 1440;
        var barW = bar.offsetWidth || 0;
        var dLeft = dock.getBoundingClientRect().left;
        var rightEdge = vw / 2 - shift + barW / 2;
        if (rightEdge + 17 > dLeft) {
          var want = rightEdge + 17 - dLeft;
          var maxShift = Math.max(0, vw / 2 - barW / 2 - 8);
          /* 아주 좁은 PC 창: 핀 바가 화면 왼쪽 밖으로 나가야 하면 도크를 알약으로 접어 자리를 비운다 */
          if (shift + want > maxShift) { closeBox(); return; }
          shift += want;
        }
      }
    }
    root.style.setProperty('--wtb-pin-shift', Math.round(shift) + 'px');
    if (pin.on) positionPinColorBar();
  }

  /* v1.4.1 — 핀 바 끌어서 옮기기: 버튼이 아닌 빈 공간·라벨·구분선을 잡고 드래그 · 화면 안 clamp · 위치 기억 */
  var pinBarPos = null;
  var pinBarDrag = { active: false, id: null, dx: 0, dy: 0, moved: false };
  function loadPinBarPos() {
    try {
      var raw = global.localStorage && localStorage.getItem(PIN_BAR_POS_KEY);
      if (!raw) return null;
      var p = JSON.parse(raw);
      if (p && typeof p.x === 'number' && typeof p.y === 'number') return { x: p.x, y: p.y };
    } catch (e) {}
    return null;
  }
  function clampPinBarPos(x, y) {
    var bar = $('wtbPinBar');
    if (!bar) return { x: 8, y: 8 };
    var vw = global.innerWidth || 1440, vh = global.innerHeight || 900;
    var bw = bar.offsetWidth || 0, bh = bar.offsetHeight || 0;
    return { x: Math.max(8, Math.min(x, Math.max(8, vw - bw - 8))), y: Math.max(8, Math.min(y, Math.max(8, vh - bh - 8))) };
  }
  function applyPinBarPos() {
    var bar = $('wtbPinBar');
    if (!bar || !pinBarPos) return;
    var c = clampPinBarPos(pinBarPos.x, pinBarPos.y);
    pinBarPos = c;
    bar.style.left = '0px';
    bar.style.top = '0px';
    bar.style.bottom = 'auto';
    bar.style.transform = 'translate(' + c.x + 'px,' + c.y + 'px)';
    if (pin.on) positionPinColorBar();
  }

  /* ── 박스 드래그 (노란 박스 전체를 잡고 화면 어디든 · mousedown/touchstart) ── */
  var drag = { active: false, offX: 0, offY: 0, startX: 0, startY: 0, lastTouch: 0 };
  var docDragBound = false;

  function clampBoxPos(left, top) {
    var bar = $('wtbBar');
    var pad = 8;
    var vw = global.innerWidth || document.documentElement.clientWidth || 360;
    var vh = global.innerHeight || document.documentElement.clientHeight || 640;
    var r = bar ? bar.getBoundingClientRect() : { width: 320, height: 90 };
    var w = Math.min(r.width || 320, vw - pad * 2);
    var h = Math.min(r.height || 90, vh - pad * 2);
    var maxL = Math.max(pad, vw - w - pad);
    var maxT = Math.max(pad, vh - h - pad);
    return {
      left: Math.round(Math.min(Math.max(pad, left), maxL)),
      top: Math.round(Math.min(Math.max(pad, top), maxT))
    };
  }

  function placeBarAt(left, top) {
    var bar = $('wtbBar');
    if (!bar) return;
    bar.classList.add('wtb-bar-floating');
    var p = clampBoxPos(left, top);
    bar.style.left = p.left + 'px';
    bar.style.top = p.top + 'px';
    bar.style.right = 'auto';
    bar.style.bottom = 'auto';
    return p;
  }

  function readSavedBoxPos() {
    var raw = safeLSGet(BOX_POS_KEY);
    if (!raw) return null;
    try {
      var o = JSON.parse(raw);
      if (o && isFinite(o.left) && isFinite(o.top)) return { left: Number(o.left), top: Number(o.top) };
    } catch (e) {}
    return null;
  }

  function saveBoxPos() {
    var bar = $('wtbBar');
    if (!bar || !bar.classList.contains('wtb-bar-floating')) return;
    var r = bar.getBoundingClientRect();
    safeLSSet(BOX_POS_KEY, JSON.stringify({ left: Math.round(r.left), top: Math.round(r.top) }));
  }

  function applySavedBoxPos() {
    var bar = $('wtbBar');
    if (!bar) return;
    var saved = readSavedBoxPos();
    if (saved) placeBarAt(saved.left, saved.top);
  }

  function resetBoxPosition() {
    try { if (global.localStorage) global.localStorage.removeItem(BOX_POS_KEY); } catch (e) {}
    var bar = $('wtbBar');
    if (!bar) return;
    bar.classList.remove('wtb-bar-floating', 'wtb-bar-dragging');
    bar.style.left = '';
    bar.style.top = '';
    bar.style.right = '';
    bar.style.bottom = '';
  }

  function isInteractiveTarget(t) {
    return !!(t && t.closest && t.closest('button, a, input, textarea, select, label'));
  }

  function startDrag(clientX, clientY) {
    var bar = $('wtbBar');
    if (!bar) return;
    var r = bar.getBoundingClientRect();
    // 잡는 순간 화면 좌표로 고정해 화면 어디든 자유롭게 이동
    bar.classList.add('wtb-bar-floating');
    bar.style.left = r.left + 'px';
    bar.style.top = r.top + 'px';
    bar.style.right = 'auto';
    bar.style.bottom = 'auto';
    drag.active = true;
    drag.offX = clientX - r.left;
    drag.offY = clientY - r.top;
    drag.startX = clientX;
    drag.startY = clientY;
    bar.classList.add('wtb-bar-dragging');
  }

  function moveDrag(clientX, clientY) {
    if (!drag.active) return;
    placeBarAt(clientX - drag.offX, clientY - drag.offY);
  }

  function endDrag() {
    if (!drag.active) return;
    drag.active = false;
    var bar = $('wtbBar');
    if (bar) bar.classList.remove('wtb-bar-dragging');
    saveBoxPos();
  }

  function bindBoxDrag() {
    var bar = $('wtbBar');
    if (!bar) return;

    // 문서 레벨 마우스 이동/해제는 한 번만 등록 (마운트/언마운트 반복에도 누적되지 않게)
    if (!docDragBound) {
      docDragBound = true;
      document.addEventListener('mousemove', function (ev) {
        if (!drag.active) return;
        moveDrag(ev.clientX, ev.clientY);
        ev.preventDefault();
      });
      document.addEventListener('mouseup', function () { endDrag(); });
      global.addEventListener('blur', function () { endDrag(); });
      // 창 크기 변경 시 화면 밖으로 나가지 않게 다시 clamp
      global.addEventListener('resize', function () {
        if (!mounted) return;
        var b = $('wtbBar');
        if (b && !b.hidden && b.classList.contains('wtb-bar-floating')) {
          var r = b.getBoundingClientRect();
          placeBarAt(r.left, r.top);
          saveBoxPos();
        }
      });
    }

    // 노란 박스 전체(헤더·빈칸 포함)를 잡고 끌 수 있다 — 버튼·링크·입력칸 위에서는 드래그하지 않는다
    bar.addEventListener('mousedown', function (ev) {
      if (ev.button !== 0) return;
      if (isInteractiveTarget(ev.target)) return;
      if (Date.now() - drag.lastTouch < 600) return; // 터치 뒤 따라오는 가짜 마우스 이벤트 무시
      startDrag(ev.clientX, ev.clientY);
      ev.preventDefault();
    });

    bar.addEventListener('touchstart', function (ev) {
      if (!ev.touches || !ev.touches.length) return;
      if (isInteractiveTarget(ev.target)) return;
      drag.lastTouch = Date.now();
      var t = ev.touches[0];
      startDrag(t.clientX, t.clientY);
      ev.preventDefault();
    }, { passive: false });

    bar.addEventListener('touchmove', function (ev) {
      if (!drag.active || !ev.touches || !ev.touches.length) return;
      drag.lastTouch = Date.now();
      var t = ev.touches[0];
      moveDrag(t.clientX, t.clientY);
      ev.preventDefault();
    }, { passive: false });

    bar.addEventListener('touchend', function () { drag.lastTouch = Date.now(); endDrag(); }, { passive: true });
    bar.addEventListener('touchcancel', function () { drag.lastTouch = Date.now(); endDrag(); }, { passive: true });
  }

  /* ════════════════════════════════════════════════════════════════════════
   * 4) URL 판독기
   * ════════════════════════════════════════════════════════════════════════ */
  function validateUrl(rawIn) {
    var raw = String(rawIn == null ? '' : rawIn).trim();
    if (!raw) {
      return {
        state: 'idle', host: '', path: '', url: '',
        message: '위 입력창에 원하시는 주소를 입력하면 가능 여부와 이유를 바로 보여 드립니다.'
      };
    }
    if (raw.indexOf('@') >= 0) {
      var idPart = raw.split('@')[0].replace(/[^a-zA-Z0-9._-]/g, '') || 'enterpath1';
      var pathPart = raw.indexOf('/') >= 0 ? raw.slice(raw.indexOf('/')).replace(/\s+/g, '') : '/no1';
      return {
        state: 'blocked', host: '', path: pathPart, url: '',
        title: '생성할 수 없는 주소예요 (이메일 주소 포함)',
        message: '인터넷 규칙상 <b>@</b>가 들어간 이메일 주소 뒤에는 웹페이지를 붙일 수 없어서 브라우저로 열리지 않습니다.<br/>대신 앞 아이디로 <b><code>' +
          esc(idPart) + '.github.io' + esc(pathPart) + '</code></b> 또는 보유하신 도메인(예: <b>wonilpro.com' + esc(pathPart) + '</b>)을 써 보세요!'
      };
    }
    if (/\s/.test(raw)) {
      return {
        state: 'blocked', host: '', path: '', url: '',
        title: '주소에 공백(띄어쓰기)이 들어 있어요',
        message: '웹 주소에는 띄어쓰기를 넣을 수 없습니다. 공백을 빼거나 <code>-</code>로 이어서 입력해 주세요.'
      };
    }
    var clean = raw.replace(/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//, '').replace(/\/+$/, '');
    var slashIdx = clean.indexOf('/');
    var host = (slashIdx >= 0 ? clean.slice(0, slashIdx) : clean).toLowerCase().replace(/^www\./, '');
    var path = slashIdx >= 0 ? clean.slice(slashIdx) : '/';
    var hostOk = /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/.test(host);
    if (!hostOk) {
      return {
        state: 'blocked', host: host, path: path, url: '',
        title: '웹 주소 형식이 맞지 않아요',
        message: '영문·숫자·점(<code>.</code>)·슬래시(<code>/</code>)로 된 주소로 입력해 주세요.<br/>예: <code>wonilpro.com/no1</code> 또는 <code>enterpath1.github.io/no1</code>'
      };
    }
    if (/[^a-zA-Z0-9\-._~/%]/.test(path)) {
      return {
        state: 'warn', host: host, path: path, url: 'https://' + host + (path === '/' ? '' : path),
        title: '경로에 영문 외 문자가 있어요',
        message: '경로(<code>/</code> 뒤)는 영문·숫자·<code>-</code>로 적는 것이 안전하고 공유할 때도 깨지지 않습니다. (예: <code>' + esc(host) + '/no1</code>)',
        canSend: true, sendLabel: '확인 후 생성 요청'
      };
    }
    var blocked = null;
    for (var i = 0; i < BLOCKED_HOSTS.length; i++) {
      var bh = BLOCKED_HOSTS[i][0];
      if (host === bh || host.slice(-(bh.length + 1)) === '.' + bh) { blocked = BLOCKED_HOSTS[i]; break; }
    }
    if (blocked) {
      return {
        state: 'blocked', host: host, path: path, url: '',
        title: '생성할 수 없는 주소예요 (' + blocked[1] + ' 소유 도메인)',
        message: '<b>' + esc(host) + '</b>는 다른 회사가 소유한 도메인이라 그 아래에 페이지를 만들 권한이 없습니다.<br/>대신 본인 도메인(<code>wonilpro.com</code>, <code>boosteron.kr</code>, <code>wonilspace.com</code>, <code>redmaai.com</code>)이나 무료 <code>enterpath1.github.io</code> 뒤에 붙여 주세요!'
      };
    }
    var isOwned = false;
    for (var j = 0; j < OWNED_HOSTS.length; j++) {
      var oh = OWNED_HOSTS[j];
      if (host === oh || host.slice(-(oh.length + 1)) === '.' + oh) { isOwned = true; break; }
    }
    if (isOwned) {
      var fullUrl = 'https://' + host + (path === '/' ? '' : path);
      return {
        state: 'ok', host: host, path: path, url: fullUrl,
        title: '바로 생성할 수 있는 주소예요',
        message: '예정 주소: <b><code>' + esc(fullUrl) + '</code></b><br/>보유하신 도메인(또는 GitHub Pages)이라 새 페이지를 바로 만들어 연결할 수 있습니다.',
        canSend: true, sendLabel: '이 URL 생성 요청'
      };
    }
    return {
      state: 'warn', host: host, path: path, url: 'https://' + host + (path === '/' ? '' : path),
      title: '소유 여부 확인이 필요한 도메인이에요',
      message: '<b>' + esc(host) + '</b>가 아직 이 계정에 연결돼 있지 않습니다.<br/>이미 구매하신 도메인이면 연결 설정 후, 아직 없으면 도메인 구매부터 함께 도와드릴 수 있어요!',
      canSend: true, sendLabel: '연결·생성 문의하기'
    };
  }

  function renderUrlResult(r) {
    var res = $('wtbUrlResult');
    var btn = $('wtbUrlSubmit');
    if (!res) return;
    res.setAttribute('data-state', r.state);
    if (r.state === 'idle') {
      res.innerHTML = r.message;
      if (btn) btn.hidden = true;
      return;
    }
    var html = '<b>' + r.title + '</b><br/>' + r.message;
    res.innerHTML = html;
    if (btn) {
      btn.hidden = !r.canSend;
      btn.textContent = r.sendLabel || '이 URL 생성 요청';
    }
  }

  function checkUrl() {
    var inp = $('wtbUrlInput');
    if (!inp) return;
    renderUrlResult(validateUrl(inp.value));
  }

  function openUrlModal() {
    var m = $('wtbUrlModal');
    if (!m) return;
    var inp = $('wtbUrlInput');
    if (inp) {
      if (!inp.value) {
        var saved = safeLSGet(URL_REQ_KEY) || '';
        if (saved) inp.value = saved;
      }
      setTimeout(function () { try { inp.focus(); } catch (e) {} }, 60);
    }
    m.hidden = false;
    checkUrl();
  }

  function closeUrlModal() {
    var m = $('wtbUrlModal');
    if (m) m.hidden = true;
  }

  function sendUrlRequest() {
    var inp = $('wtbUrlInput');
    if (!inp) return;
    var raw = String(inp.value || '').trim();
    var r = validateUrl(raw);
    if (!r.canSend) return;
    safeLSSet(URL_REQ_KEY, raw);
    var text = '[' + contextLabel() + '] URL 생성 요청: ' + (r.url || raw) + '  (요청 페이지: ' + location.href + ')';
    copyText(text).then(function (ok) {
      showToast(ok
        ? '요청 문구를 복사했어요. 피클 앱 채팅에 붙여넣어 주세요.'
        : '복사가 안 돼요. 주소를 길게 눌러 직접 복사해 주세요: ' + (r.url || raw), 3200);
    });
    setTimeout(closeUrlModal, 500);
  }

  /* ════════════════════════════════════════════════════════════════════════
   * 5) 화면 캡처 (DOM → PNG)
   * ════════════════════════════════════════════════════════════════════════ */
  function findCaptureRoot() {
    if (cfg.captureRoot) {
      if (typeof cfg.captureRoot === 'string') {
        try { var sel = document.querySelector(cfg.captureRoot); if (sel) return sel; } catch (e) {}
      } else if (cfg.captureRoot.nodeType === 1) return cfg.captureRoot;
    }
    return document.body || document.documentElement;
  }

  function loadImage(url) {
    return new Promise(function (resolve) {
      var im = new Image();
      im.onload = function () { resolve(im); };
      im.onerror = function () { resolve(null); };
      im.src = url;
    });
  }

  function captureDomToPng(rootEl, opts) {
    opts = opts || {};
    return new Promise(function (resolve, reject) {
      try {
        var rootRect = rootEl.getBoundingClientRect();
        var docEl = document.documentElement;
        /* v1.6.0 — 가로 overflow(공지 티커 등 화면 밖으로 뻗은 요소) 때문에 캔버스 폭이 늘어나 찌그러지지 않게
           화면 보이는 폭(documentElement.clientWidth)을 넘지 않도록 자른다. 화면 밖 부분은 캔버스 밖으로 자동 클립된다. */
        var vpW = Math.max(320, Math.round((docEl && docEl.clientWidth) || global.innerWidth || 360));
        var w = Math.max(320, Math.min(Math.round(rootRect.width || vpW), vpW));
        var fullH = Math.max(
          rootEl.scrollHeight || 0,
          document.body ? document.body.scrollHeight : 0,
          docEl ? docEl.scrollHeight : 0,
          global.innerHeight || 0
        );
        var maxH = opts.maxHeight || 5200;
        var h = Math.max(400, Math.min(Math.round(fullH), maxH));
        var dpr = (h > 2600 || opts.dpr) ? 1 : Math.min(2, global.devicePixelRatio || 1);

        var out = document.createElement('canvas');
        out.width = Math.max(1, Math.round(w * dpr));
        out.height = Math.max(1, Math.round(h * dpr));
        var ctx = out.getContext('2d');
        if (!ctx) { reject(new Error('canvas 2d unavailable')); return; }
        ctx.scale(dpr, dpr);

        var bg = '#ffffff';
        try {
          var bcs = getComputedStyle(document.body);
          if (bcs && bcs.backgroundColor && bcs.backgroundColor !== 'rgba(0, 0, 0, 0)' && bcs.backgroundColor !== 'transparent') bg = bcs.backgroundColor;
        } catch (e) {}
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        var offsetX = rootRect.left;
        var offsetY = rootRect.top;
        var svgTasks = [];
        var budget = 16000;
        var px = function (v) { var n = parseFloat(v); return isNaN(n) ? 0 : n; };
        var sameOrigin = function (u) {
          try {
            var a = new URL(u, location.href);
            return a.origin === location.origin || /^(data:|blob:)/.test(a.href);
          } catch (e) { return false; }
        };

        function drawImageFit(img, x, y, rw, rh, fit) {
          try {
            var nw = img.naturalWidth || img.videoWidth || 0;
            var nh = img.naturalHeight || img.videoHeight || 0;
            if (!nw || !nh) return;
            if (fit === 'cover') {
              var s = Math.max(rw / nw, rh / nh);
              var sw = rw / s, sh = rh / s;
              ctx.drawImage(img, (nw - sw) / 2, (nh - sh) / 2, sw, sh, x, y, rw, rh);
            } else if (fit === 'contain') {
              var s2 = Math.min(rw / nw, rh / nh);
              var dw = nw * s2, dh = nh * s2;
              ctx.drawImage(img, x + (rw - dw) / 2, y + (rh - dh) / 2, dw, dh);
            } else {
              ctx.drawImage(img, x, y, rw, rh);
            }
          } catch (e) {}
        }

        function drawText(node, ps) {
          var txt = node.textContent;
          if (!txt || !txt.trim()) return;
          var range = document.createRange();
          range.selectNodeContents(node);
          var rects = range.getClientRects();
          if (!rects.length) return;
          ctx.fillStyle = ps.color || '#0F172A';
          ctx.font = (ps.fontWeight || '400') + ' ' + (ps.fontSize || '14px') + ' ' + (ps.fontFamily || 'sans-serif');
          ctx.textBaseline = 'top';
          ctx.textAlign = 'left';

          if (rects.length === 1) {
            var r0 = rects[0];
            ctx.fillText(txt.replace(/\s+/g, ' ').trim(), r0.left - offsetX, r0.top - offsetY);
            return;
          }
          // 여러 줄 텍스트: 글자별 줄 위치를 짧게는 정확히, 길면 부모 폭 기준 줄바꿈으로 그린다
          if (txt.length <= 220) {
            var lines = [], curTxt = '', curTop = null, curLeft = 0;
            for (var i = 0; i < txt.length; i++) {
              var ch = txt.charAt(i);
              if (ch === '\n') {
                if (curTxt) lines.push({ top: curTop, left: curLeft, text: curTxt });
                curTxt = ''; curTop = null; continue;
              }
              var rr = document.createRange();
              rr.setStart(node, i);
              rr.setEnd(node, i + 1);
              var cr = rr.getClientRects()[0];
              if (!cr) continue;
              if (curTop === null || Math.abs(cr.top - curTop) > 2) {
                if (curTxt) lines.push({ top: curTop, left: curLeft, text: curTxt });
                curTop = cr.top; curLeft = cr.left; curTxt = ch;
              } else {
                curTxt += ch;
              }
            }
            if (curTxt) lines.push({ top: curTop, left: curLeft, text: curTxt });
            for (var li = 0; li < lines.length; li++) {
              var lt = lines[li].text.replace(/\s+/g, ' ').trim();
              if (lt) ctx.fillText(lt, lines[li].left - offsetX, lines[li].top - offsetY);
            }
            return;
          }
          var words = txt.trim().split(/\s+/);
          var maxW = (node.parentElement.getBoundingClientRect().width || w);
          var lh = px(ps.lineHeight) || px(ps.fontSize) * 1.4;
          var line = '', cy = rects[0].top - offsetY, cx = rects[0].left - offsetX;
          for (var wi = 0; wi < words.length; wi++) {
            var test = line ? line + ' ' + words[wi] : words[wi];
            if (ctx.measureText(test).width > maxW && line) {
              ctx.fillText(line, cx, cy);
              line = words[wi]; cy += lh;
            } else {
              line = test;
            }
          }
          if (line) ctx.fillText(line, cx, cy);
        }

        function walk(node) {
          if (budget-- <= 0) return;
          if (node.nodeType === 3) {
            var parent = node.parentElement;
            if (!parent) return;
            if (parent.closest && parent.closest('#' + ROOT_ID)) return;
            var ps;
            try { ps = getComputedStyle(parent); } catch (e) { return; }
            if (!ps || ps.display === 'none' || ps.visibility === 'hidden' || ps.opacity === '0') return;
            drawText(node, ps);
            return;
          }
          if (node.nodeType !== 1) return;
          var el = node;
          var tag = el.tagName;
          if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'LINK' || tag === 'META' || tag === 'NOSCRIPT' || tag === 'TEMPLATE' || tag === 'HEAD' || tag === 'TITLE') return;
          if (el.id === ROOT_ID) return;
          if (el.closest && el.closest('#' + ROOT_ID)) return;
          var cs;
          try { cs = getComputedStyle(el); } catch (e) { return; }
          if (!cs || cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return;
          var r = el.getBoundingClientRect();
          if (r.width <= 0 || r.height <= 0) return;
          var x = r.left - offsetX, y = r.top - offsetY;
          if (y > h || y + r.height < 0) return;

          var bw = px(cs.borderTopWidth);
          var br = px(cs.borderTopLeftRadius);
          var rad = Math.min(br, r.width / 2, r.height / 2);
          var hasBg = cs.backgroundColor && cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent';
          var hasBorder = bw > 0 && cs.borderTopColor && cs.borderTopColor !== 'rgba(0, 0, 0, 0)' && cs.borderTopStyle !== 'none';
          if (hasBg || hasBorder) {
            ctx.beginPath();
            if (ctx.roundRect) ctx.roundRect(x, y, r.width, r.height, rad);
            else ctx.rect(x, y, r.width, r.height);
            if (hasBg) { ctx.fillStyle = cs.backgroundColor; ctx.fill(); }
            if (hasBorder) { ctx.strokeStyle = cs.borderTopColor; ctx.lineWidth = bw; ctx.stroke(); }
          }

          if (tag === 'CANVAS') { try { ctx.drawImage(el, x, y, r.width, r.height); } catch (e) {} return; }
          if (tag === 'IMG') {
            if (el.complete && el.naturalWidth > 0 && sameOrigin(el.currentSrc || el.src)) {
              drawImageFit(el, x, y, r.width, r.height, cs.objectFit);
            }
            return;
          }
          if (tag === 'VIDEO') {
            try { if (el.readyState >= 2) drawImageFit(el, x, y, r.width, r.height, cs.objectFit); } catch (e) {}
            return;
          }
          if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
            if (tag === 'INPUT') {
              var itype = (el.type || 'text').toLowerCase();
              if (itype === 'checkbox' || itype === 'radio' || itype === 'file' || itype === 'hidden' || itype === 'range' || itype === 'color') return;
            }
            var val = '';
            if (tag === 'SELECT') val = (el.selectedOptions && el.selectedOptions[0] && el.selectedOptions[0].textContent) || '';
            else val = el.value || '';
            var shown = val || el.placeholder || '';
            if (shown) {
              ctx.fillStyle = val ? (cs.color || '#0F172A') : '#94A3B8';
              ctx.font = (cs.fontWeight || '600') + ' ' + (cs.fontSize || '14px') + ' ' + (cs.fontFamily || 'sans-serif');
              ctx.textBaseline = 'middle';
              ctx.textAlign = 'left';
              ctx.fillText(String(shown).slice(0, 200), x + px(cs.paddingLeft) + 2, y + r.height / 2);
            }
            return;
          }
          if (tag === 'svg' || tag === 'SVG') {
            try {
              var sc = el.cloneNode(true);
              sc.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
              if (!sc.getAttribute('width')) sc.setAttribute('width', String(Math.round(r.width)));
              if (!sc.getAttribute('height')) sc.setAttribute('height', String(Math.round(r.height)));
              svgTasks.push({
                src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(sc)),
                x: x, y: y, w: r.width, h: r.height
              });
            } catch (e) {}
            return;
          }
          var kids = el.childNodes;
          for (var k = 0; k < kids.length; k++) walk(kids[k]);
        }

        walk(rootEl);

        var idx = 0;
        function nextSvg() {
          if (idx >= svgTasks.length) {
            try {
              var dataUrl = out.toDataURL('image/png');
              resolve(dataUrl);
            } catch (e) {
              reject(new Error('이 페이지의 외부 이미지 때문에 캡처를 저장할 수 없어요.'));
            }
            return;
          }
          var t = svgTasks[idx++];
          var im = new Image();
          im.onload = function () { try { ctx.drawImage(im, t.x, t.y, t.w, t.h); } catch (e) {} nextSvg(); };
          im.onerror = function () { nextSvg(); };
          im.src = t.src;
        }
        nextSvg();
      } catch (err) {
        reject(err);
      }
    });
  }

  /* ── 펜 그리기 ─────────────────────────────────────────────────────────── */
  function drawStrokes(ctx, w, strokes, cur) {
    var sw = Math.max(4, Math.round(w / 140));
    var all = cur ? strokes.concat([cur]) : strokes;
    for (var i = 0; i < all.length; i++) {
      var s = all[i];
      if (!s.pts.length) continue;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = Math.max(sw, 3);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (s.tool === 'box' && s.pts.length >= 2) {
        var p0 = s.pts[0], p1 = s.pts[s.pts.length - 1];
        ctx.strokeRect(Math.min(p0.x, p1.x), Math.min(p0.y, p1.y), Math.abs(p1.x - p0.x), Math.abs(p1.y - p0.y));
      } else if (s.tool === 'line' && s.pts.length >= 2) {
        var q0 = s.pts[0], q1 = s.pts[s.pts.length - 1];
        ctx.beginPath();
        ctx.moveTo(q0.x, q0.y);
        ctx.lineTo(q1.x, q0.y);
        ctx.stroke();
      } else {
        ctx.beginPath();
        for (var j = 0; j < s.pts.length; j++) {
          if (j === 0) ctx.moveTo(s.pts[j].x, s.pts[j].y);
          else ctx.lineTo(s.pts[j].x, s.pts[j].y);
        }
        ctx.stroke();
      }
    }
  }

  function bindDraw(canvasId, getState, onRedraw) {
    var dc = $(canvasId);
    if (!dc) return;
    var pt = function (ev) {
      var r = dc.getBoundingClientRect();
      return { x: ((ev.clientX - r.left) / (r.width || 1)) * dc.width, y: ((ev.clientY - r.top) / (r.height || 1)) * dc.height };
    };
    dc.addEventListener('pointerdown', function (ev) {
      var st = getState();
      if (!st.active) return;
      try { dc.setPointerCapture(ev.pointerId); } catch (e) {}
      st.setCur({ color: st.color, tool: st.tool, pts: [pt(ev)] });
      onRedraw();
      ev.preventDefault();
    });
    dc.addEventListener('pointermove', function (ev) {
      var st = getState();
      if (!st.cur) return;
      var p = pt(ev);
      if (st.cur.tool === 'free') st.cur.pts.push(p);
      else st.cur.pts = [st.cur.pts[0], p];
      onRedraw();
      ev.preventDefault();
    });
    var end = function () {
      var st = getState();
      if (!st.cur) return;
      st.push(st.cur);
      st.setCur(null);
      onRedraw();
    };
    dc.addEventListener('pointerup', end);
    dc.addEventListener('pointercancel', end);
  }

  /* ── 캡처 모달 ─────────────────────────────────────────────────────────── */
  function syncCapUndoUI() {
    var n = cap.strokes.length;
    var ub = $('wtbCapUndo');
    var ubb = $('wtbCapUndoBar');
    if (ub) {
      ub.hidden = n <= 0;
      ub.textContent = '되돌리기 (' + n + ')';
    }
    if (ubb) {
      ubb.textContent = n > 0 ? '되돌리기 (' + n + ')' : '되돌리기';
      ubb.style.opacity = n > 0 ? '1' : '0.55';
    }
  }

  function redrawCap() {
    var dc = $('wtbCapCanvas'), img = $('wtbCapImg');
    if (!dc || !img || !img.naturalWidth) return;
    if (dc.width !== img.naturalWidth || dc.height !== img.naturalHeight) {
      dc.width = img.naturalWidth;
      dc.height = img.naturalHeight;
    }
    var ctx = dc.getContext('2d');
    ctx.clearRect(0, 0, dc.width, dc.height);
    ctx.drawImage(img, 0, 0, dc.width, dc.height);
    drawStrokes(ctx, dc.width, cap.strokes, cap.cur);
  }

  function setCapPen(on) {
    cap.penOn = !!on;
    var img = $('wtbCapImg'), dc = $('wtbCapCanvas'), bar = $('wtbCapPenBar'), btn = $('wtbCapPenBtn');
    if (img) img.hidden = cap.penOn;
    if (dc) dc.hidden = !cap.penOn;
    if (bar) bar.hidden = !cap.penOn;
    if (btn) {
      btn.classList.toggle('wtb-btn-amber', cap.penOn);
      btn.textContent = cap.penOn ? '펜 사용 중' : '펜';
    }
    if (cap.penOn) redrawCap();
  }

  function closeCapModal() {
    var m = $('wtbCapModal');
    if (m) m.hidden = true;
    cap.penOn = false;
    cap.cur = null;
    resetCapSendUI();
  }

  function openCapture(mode) {
    var isIdea = mode === 'idea';
    var root = findCaptureRoot();
    showToast('화면을 캡처하는 중…', 1500);
    return captureDomToPng(root).then(function (dataUrl) {
      cap.baseUrl = dataUrl;
      cap.strokes = [];
      cap.cur = null;
      cap.mode = isIdea ? 'idea' : 'capture';
      var title = $('wtbCapTitle');
      var copyBtn = $('wtbCapCopy');
      var dlBtn = $('wtbCapDl');
      var img = $('wtbCapImg');
      if (title) title.textContent = isIdea ? '아이디어 찬스' : '화면 캡처';
      if (copyBtn) copyBtn.textContent = isIdea ? '아이디어 문구 복사' : '요청 문구 복사';
      if (dlBtn) dlBtn.textContent = 'PNG 저장';
      resetCapSendUI();
      cap.penOn = false;
      setCapPen(false);
      syncCapUndoUI();
      if (img) img.src = dataUrl;
      $('wtbCapModal').hidden = false;
      if (isIdea) {
        if (img && img.complete && img.naturalWidth > 0) setCapPen(true);
        else if (img) img.onload = function () { if (cap.mode === 'idea' && !cap.penOn) setCapPen(true); };
      }
      showToast('전체 화면을 캡처했어요', 1800);
      return dataUrl;
    }).catch(function (err) {
      console.warn('[WonilToolbox] capture failed:', err);
      showToast('화면 캡처에 실패했어요: ' + ((err && err.message) || '오류'), 3000);
    });
  }

  function capStamp() {
    var d = new Date();
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes());
  }

  function triggerDownload(href, filename) {
    try {
      var a = document.createElement('a');
      a.href = href;
      a.download = filename;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { try { a.parentNode.removeChild(a); } catch (e) {} }, 400);
    } catch (e) {}
  }

  function capOutputUrl() {
    var dc = $('wtbCapCanvas');
    if (cap.strokes.length > 0 && dc && dc.width > 0) {
      redrawCap();
      try { return dc.toDataURL('image/png'); } catch (e) {}
    }
    return cap.baseUrl;
  }

  function capCopyRequest() {
    var isIdea = cap.mode === 'idea';
    var text = isIdea
      ? '[' + contextLabel() + '] 아이디어 찬스! 표시한 부분 어떻게 수정하면 좋을지 제안해 줘: ' + location.href
      : '[' + contextLabel() + '] 화면 캡처에 표시한 부분 확인해 줘: ' + location.href;
    copyText(text).then(function (ok) {
      showToast(ok
        ? '요청 문구를 복사했어요. 피클 앱 채팅에 붙여넣고, 그림은 PNG 저장으로 함께 보내 주세요.'
        : '복사가 안 돼요. 화면의 요청 문구를 길게 눌러 직접 복사해 주세요.', 3600);
    });
  }

  function capDownload() {
    var url = capOutputUrl();
    if (!url) return;
    triggerDownload(url, (cap.mode === 'idea' ? '아이디어찬스_' : '화면캡처_') + capStamp() + '.png');
    showToast('PNG 파일로 저장했어요', 1800);
  }

  /* ── 📨 부스터에게 보내기 (v1.2.0) ────────────────────────────────────── */
  var capSendTimer = null;
  var capHintTimer = null;
  var capSendLock = 0;

  function isTouchDevice() {
    try {
      if (global.matchMedia && global.matchMedia('(pointer: coarse)').matches) return true;
      return (navigator.maxTouchPoints || 0) > 0 && (global.innerWidth || 0) <= 900;
    } catch (e) { return false; }
  }

  function resetCapSendUI() {
    clearTimeout(capSendTimer);
    clearTimeout(capHintTimer);
    var sb = $('wtbCapSendBooster');
    if (sb) {
      sb.textContent = '부스터에게 보내기';
      sb.classList.remove('is-copied');
      sb.removeAttribute('aria-disabled');
    }
    var hint = $('wtbCapHint');
    if (hint) { hint.hidden = true; hint.textContent = ''; }
  }

  function dataUrlToBlob(dataUrl) {
    try {
      var parts = String(dataUrl || '').split(',');
      if (parts.length < 2) return null;
      var mime = (parts[0].match(/:(.*?);/) || [null, 'image/png'])[1] || 'image/png';
      var bin = atob(parts[1]);
      var len = bin.length;
      var arr = new Uint8Array(len);
      for (var i = 0; i < len; i++) arr[i] = bin.charCodeAt(i);
      return new Blob([arr], { type: mime });
    } catch (e) { return null; }
  }

  function capSendFeedback(ok) {
    var isTouch = isTouchDevice();
    var sb = $('wtbCapSendBooster');
    var hint = $('wtbCapHint');
    clearTimeout(capSendTimer);
    clearTimeout(capHintTimer);
    if (!sb) return;
    if (!ok) {
      sb.textContent = '부스터에게 보내기';
      sb.classList.remove('is-copied');
      if (hint) { hint.hidden = true; hint.textContent = ''; }
      return;
    }
    sb.textContent = isTouch ? '복사됨 · 붙여넣기' : '복사됨 · Ctrl+V';
    sb.classList.add('is-copied');
    if (hint) {
      hint.textContent = isTouch ? '복사됨 · 피클 채팅에 붙여넣기' : '복사됨 · 피클 채팅에 Ctrl+V';
      hint.hidden = false;
      capHintTimer = setTimeout(function () {
        var h = $('wtbCapHint');
        if (h) { h.hidden = true; h.textContent = ''; }
      }, 4500);
    }
    capSendTimer = setTimeout(function () {
      var b = $('wtbCapSendBooster');
      if (b) { b.textContent = '부스터에게 보내기'; b.classList.remove('is-copied'); }
    }, 2500);
  }

  function capSendFallback(dataUrl) {
    var url = dataUrl || capOutputUrl();
    if (url) triggerDownload(url, (cap.mode === 'idea' ? '아이디어찬스_' : '화면캡처_') + capStamp() + '.png');
    var text = '[' + contextLabel() + '] ' + (cap.mode === 'idea' ? '아이디어 찬스' : '화면 캡처') + ' · ' + location.href;
    try { copyText(text); } catch (e) {}
    capSendFeedback(false);
    showToast('이미지 복사가 막혀 PNG로 저장했어요. 피클 채팅에 첨부해 주세요!', 4500);
  }

  function sendCapToBooster() {
    var now = Date.now();
    if (now - capSendLock < 600) return;
    capSendLock = now;
    var sb = $('wtbCapSendBooster');
    if (sb) sb.setAttribute('aria-disabled', 'true');
    // 💾 PNG 저장 과 완전히 같은 캔버스(기본 화면 + 펜 선/박스/밑줄)를 동기로 내보낸다
    var dataUrl = capOutputUrl();
    var blob = dataUrlToBlob(dataUrl);
    var done = function () { if (sb) sb.removeAttribute('aria-disabled'); };
    var okPath = function () {
      var isTouch = isTouchDevice();
      showToast(isTouch
        ? '캡처 이미지 복사 완료! 피클 채팅에 붙여넣기 해 주세요.'
        : '캡처 이미지 복사 완료! 피클 채팅에 Ctrl+V만 누르세요.', 4500);
      capSendFeedback(true);
      done();
    };
    var failPath = function () {
      capSendFallback(dataUrl);
      done();
    };
    var canWrite = !!(blob && typeof global.ClipboardItem === 'function' && global.navigator
      && navigator.clipboard && typeof navigator.clipboard.write === 'function');
    if (!canWrite) { failPath(); return; }
    var writePromise;
    try {
      // 사용자 클릭 안에서 바로 ClipboardItem 을 만들어야 Safari 등에서도 허용된다
      writePromise = navigator.clipboard.write([new global.ClipboardItem({ 'image/png': blob })]);
    } catch (e) {
      writePromise = Promise.reject(e);
    }
    Promise.resolve(writePromise).then(function () { okPath(); }, function () { failPath(); });
  }

  /* ── 영상 수정(녹화) ───────────────────────────────────────────────────── */
  function syncRecUndoUI() {
    var n = rec.strokes.length;
    var ub = $('wtbRecUndo');
    var ubb = $('wtbRecUndoBar');
    if (ub) {
      ub.hidden = n <= 0;
      ub.textContent = '되돌리기 (' + n + ')';
    }
    if (ubb) {
      ubb.textContent = n > 0 ? '되돌리기 (' + n + ')' : '되돌리기';
      ubb.style.opacity = n > 0 ? '1' : '0.55';
    }
  }

  function syncLiveUndoUI() {
    var lb = $('wtbLiveUndoBtn');
    if (!lb) return;
    var n = live.strokes.length;
    lb.style.opacity = n > 0 ? '1' : '0.55';
    lb.setAttribute('aria-disabled', n > 0 ? 'false' : 'true');
  }

  function setLiveColor(color) {
    live.color = color || '#EF4444';
    var bar = $('wtbLiveBar');
    if (!bar) { postState(); return; }
    var sws = bar.querySelectorAll('[data-wtb-live-color]');
    for (var i = 0; i < sws.length; i++) {
      var on = sws[i].getAttribute('data-wtb-live-color') === live.color;
      sws[i].classList.toggle('is-on', on);
      sws[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    postState();
  }

  function clearLiveInk() {
    live.strokes = [];
    live.cur = null;
    redrawLive();
    syncLiveUndoUI();
    postState();
  }

  function redrawRecOverlay() {
    var dc = $('wtbRecCanvas');
    if (!dc) return;
    var r = dc.getBoundingClientRect();
    if (r.width && r.height && (dc.width !== Math.round(r.width * 2) || dc.height !== Math.round(r.height * 2))) {
      dc.width = Math.round(r.width * 2);
      dc.height = Math.round(r.height * 2);
    }
    var ctx = dc.getContext('2d');
    ctx.clearRect(0, 0, dc.width, dc.height);
    drawStrokes(ctx, dc.width, rec.strokes, rec.cur);
  }

  function redrawLive() {
    var lc = $('wtbLiveCanvas');
    if (!lc) return;
    var tw = Math.round(global.innerWidth * 2), th = Math.round(global.innerHeight * 2);
    if (lc.width !== tw || lc.height !== th) { lc.width = tw; lc.height = th; }
    var ctx = lc.getContext('2d');
    ctx.clearRect(0, 0, lc.width, lc.height);
    drawStrokes(ctx, lc.width, live.strokes, live.cur);
  }

  function setRecPen(on) {
    rec.penOn = !!on;
    var dc = $('wtbRecCanvas'), bar = $('wtbRecPenBar'), btn = $('wtbRecPenBtn');
    if (dc) dc.style.pointerEvents = rec.penOn ? 'auto' : 'none';
    if (bar) bar.hidden = !rec.penOn;
    if (btn) {
      btn.classList.toggle('wtb-btn-amber', rec.penOn);
      btn.textContent = rec.penOn ? '펜 사용 중' : '펜';
    }
    if (rec.penOn) redrawRecOverlay();
  }

  function setLivePen(on) {
    if (on && pin.on) setPinMode(false);
    live.on = !!on;
    var lc = $('wtbLiveCanvas');
    var lb = $('wtbLivePenBtn');
    var bar = $('wtbLiveBar');
    if (lc) {
      lc.hidden = !live.on;
      lc.style.pointerEvents = live.on ? 'auto' : 'none';
      if (live.on) redrawLive();
    }
    if (bar) bar.hidden = !live.on;
    if (lb) {
      lb.hidden = false;
      lb.classList.toggle('is-on', live.on);
      lb.setAttribute('aria-pressed', live.on ? 'true' : 'false');
    }
    if (live.on) syncLiveUndoUI();
    postState();
  }

  function closeRecModal() {
    var v = $('wtbRecVideo');
    if (v) {
      try { v.pause(); } catch (e) {}
      try { v.removeAttribute('src'); v.load(); } catch (e) {}
    }
    if (rec.url) { try { URL.revokeObjectURL(rec.url); } catch (e) {} rec.url = ''; }
    var m = $('wtbRecModal');
    if (m) m.hidden = true;
    rec.penOn = false;
    rec.strokes = [];
    rec.cur = null;
    syncRecUndoUI();
  }

  /* v1.6.0 — 🔴 영상 수정은 실제 브라우저 화면 캡처(getDisplayMedia)가 우선.
     · 화면에 보이는 <video>·애니메이션·스크롤 그대로 녹화된다 (DOM 스냅샷은 <video> 픽셀을 못 그려 빈 박스가 되고, 가로 overflow 티커에 폭이 늘어나 찌그러졌다)
     · getDisplayMedia 를 지원하지 않는 환경(모바일 일부)에서만 예전 DOM 캔버스 녹화로 폴백 + 안내 */
  function hasDisplayCapture() {
    try {
      return !!(navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === 'function'
        && typeof MediaRecorder !== 'undefined');
    } catch (e) { return false; }
  }

  function recMimePick() {
    var mime = '';
    var cands = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
    for (var i = 0; i < cands.length; i++) {
      try { if (MediaRecorder.isTypeSupported(cands[i])) { mime = cands[i]; break; } } catch (e) {}
    }
    return mime || 'video/webm';
  }

  function stopRecTracks() {
    try {
      if (rec.stream && rec.stream.getTracks) {
        var ts = rec.stream.getTracks();
        for (var i = 0; i < ts.length; i++) { try { ts[i].stop(); } catch (e) {} }
      }
    } catch (e) {}
    rec.stream = null;
  }

  function recTick() {
    if (!rec.on) return;
    var btn = $('wtbRecBtn');
    var sec = Math.floor((Date.now() - rec.start) / 1000);
    if (btn) {
      var rl = btn.querySelector('[data-wtb-label]');
      if (rl) rl.textContent = (sec < 10 ? '0' : '') + Math.floor(sec / 60) + ':' + (sec % 60 < 10 ? '0' : '') + (sec % 60);
    }
  }

  function recDurText(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    var t = Math.round(sec);
    return (Math.floor(t / 60) < 10 ? '0' : '') + Math.floor(t / 60) + ':' + (t % 60 < 10 ? '0' : '') + (t % 60);
  }

  function recSizeText(bytes) {
    if (!(bytes > 0)) return '';
    if (bytes >= 1048576) return (bytes / 1048576).toFixed(1) + 'MB';
    if (bytes >= 1024) return Math.max(1, Math.round(bytes / 1024)) + 'KB';
    return bytes + 'B';
  }

  /* v1.6.3 — 헤더 옆 작은 정보: 길이(00:08) · 해상도(1280×720) · 용량(1.2MB) */
  function updateRecMeta(elId, video, bytes, fallbackSecs) {
    var el = $(elId);
    if (!el) return;
    var parts = [];
    var sec = 0;
    if (video) { try { if (isFinite(video.duration) && video.duration > 0) sec = video.duration; } catch (e) {} }
    if (!sec && fallbackSecs > 0) sec = fallbackSecs;
    if (sec > 0) parts.push(recDurText(sec));
    if (video && video.videoWidth > 0) parts.push(video.videoWidth + '×' + video.videoHeight);
    var sz = recSizeText(bytes);
    if (sz) parts.push(sz);
    el.textContent = parts.join(' · ');
  }

  function recFinish() {
    stopRecTracks();
    var type = rec.mime || 'video/webm';
    if (rec.url) { try { URL.revokeObjectURL(rec.url); } catch (e) {} }
    var blob = new Blob(rec.chunks, { type: type });
    rec.url = URL.createObjectURL(blob);
    rec.bytes = blob.size;
    rec.durSecs = rec.start ? Math.max(0, (Date.now() - rec.start) / 1000) : 0;
    if (rec.silent) { rec.silent = false; return; }
    var v = $('wtbRecVideo');
    if (v) {
      try { v.controls = true; v.playsInline = true; } catch (e) {}
      v.src = rec.url;
      var onMeta = function () { updateRecMeta('wtbRecMeta', v, rec.bytes, rec.durSecs); };
      v.onloadedmetadata = onMeta;
      v.onloadeddata = function () { onMeta(); try { if (v.currentTime === 0) v.currentTime = 0.1; } catch (e) {} };
      try { v.currentTime = 0.1; } catch (e) {}
      onMeta();
    }
    rec.strokes = []; rec.cur = null; rec.penOn = false;
    setRecPen(false);
    syncRecUndoUI();
    var m = $('wtbRecModal');
    if (m) m.hidden = false;
    showToast('녹화를 마쳤어요', 1800);
  }

  function stopRecording(silent) {
    if (!rec.on && !rec.mr) return;
    rec.on = false;
    if (silent) rec.silent = true;
    clearInterval(rec.timer);
    clearInterval(rec.frameTimer);
    rec.timer = null;
    rec.frameTimer = null;
    var lc = $('wtbLiveCanvas');
    var lb = $('wtbLivePenBtn');
    var lbar = $('wtbLiveBar');
    var rbtn = $('wtbRecBtn');
    if (lc) {
      lc.hidden = true;
      lc.style.pointerEvents = 'none';
      try { lc.getContext('2d').clearRect(0, 0, lc.width, lc.height); } catch (e) {}
    }
    live.on = false; live.strokes = []; live.cur = null;
    if (lb) { lb.hidden = false; lb.classList.remove('is-on'); lb.setAttribute('aria-pressed', 'false'); }
    if (lbar) lbar.hidden = true;
    syncLiveUndoUI();
    if (rbtn) { rbtn.classList.remove('is-recording'); var rlbl = rbtn.querySelector('[data-wtb-label]'); if (rlbl) rlbl.textContent = '영상 수정'; }
    var stopped = false;
    try {
      if (rec.mr && rec.mr.state !== 'inactive') { rec.mr.stop(); stopped = true; }
    } catch (e) { stopped = false; }
    if (!stopped) {
      if (rec.silent) { rec.silent = false; stopRecTracks(); }
      else recFinish();
    }
  }

  function toggleRecord() {
    var btn = $('wtbRecBtn');
    if (rec.on) { stopRecording(false); return; }
    if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function' || typeof MediaRecorder === 'undefined') {
      showToast('이 브라우저에서는 영상 녹화가 지원되지 않아요 (Chrome·Edge 최신 버전)', 2800);
      return;
    }
    if (hasDisplayCapture()) { startDisplayRec(); return; }
    startDomRec();
  }

  /* v1.6.2 — 공유 선택 창 옵션: 지금 보고 있는 이 탭을 기본 선택(preferCurrentTab) + 탭·창 전환 허용 */
  function displayCaptureOpts() {
    return {
      video: { frameRate: { ideal: 30, max: 30 } },
      audio: false,
      preferCurrentTab: true,
      selfBrowserSurface: 'include',
      surfaceSwitching: 'include'
    };
  }

  /* 실제 화면 캡처(getDisplayMedia) 녹화 — 화면에 보이는 그대로 (동영상·애니메이션 포함) */
  function startDisplayRec() {
    var btn = $('wtbRecBtn');
    var p;
    try { p = navigator.mediaDevices.getDisplayMedia(displayCaptureOpts()); }
    catch (e) { showToast('화면 녹화를 시작할 수 없어요', 2400); return; }
    Promise.resolve(p).then(function (stream) {
      try {
        var mime = recMimePick();
        rec.chunks = [];
        rec.silent = false;
        rec.stream = stream;
        rec.mime = mime;
        rec.mode = 'display';
        rec.vpW = 0; rec.vpH = 0; rec.ctx = null;
        rec.mr = new MediaRecorder(stream, { mimeType: mime });
        rec.mr.ondataavailable = function (e) { if (e.data && e.data.size > 0) rec.chunks.push(e.data); };
        rec.mr.onstop = recFinish;
        var vt = stream.getVideoTracks ? stream.getVideoTracks()[0] : null;
        if (vt) vt.addEventListener('ended', function () { if (rec.on) stopRecording(false); });
        rec.on = true;
        rec.start = Date.now();
        rec.strokes = []; rec.cur = null;
        syncLiveUndoUI();
        if (btn) { btn.classList.add('is-recording'); var rl0 = btn.querySelector('[data-wtb-label]'); if (rl0) rl0.textContent = '00:00'; }
        rec.mr.start(250);
        rec.timer = setInterval(recTick, 400);
        showToast('화면을 실제 그대로 녹화해요 — 펜으로 표시할 수 있어요', 2400);
      } catch (e) {
        rec.on = false;
        stopRecTracks();
        if (btn) { btn.classList.remove('is-recording'); var rl1 = btn.querySelector('[data-wtb-label]'); if (rl1) rl1.textContent = '영상 수정'; }
        showToast('녹화를 시작할 수 없어요', 2400);
      }
    }, function () { showToast('화면 공유를 취소했어요', 2200); });
  }

  /* 폴백 — getDisplayMedia 가 없는 환경에서만: DOM 스냅샷을 캔버스에 그려 녹화 (동영상 픽셀은 비어 보일 수 있음) */
  function startDomRec() {
    var btn = $('wtbRecBtn');
    var rc = document.createElement('canvas');
    var probe = document.createElement('canvas');
    if (typeof probe.captureStream !== 'function') {
      showToast('이 브라우저에서는 영상 녹화가 지원되지 않아요 (Chrome·Edge 최신 버전)', 2800);
      return;
    }
    var vw = global.innerWidth || 390, vh = global.innerHeight || 844;
    var vpW = Math.round(Math.min(720, Math.max(360, vw)));
    var vpH = Math.round(vpW * (vh / Math.max(1, vw)));
    if (vpH > 900) { vpH = 900; vpW = Math.round(vpH * (vw / Math.max(1, vh))); }
    rc.width = vpW; rc.height = vpH;
    var rctx = rc.getContext('2d');

    var mime = recMimePick();
    try {
      rec.chunks = [];
      rec.silent = false;
      rec.stream = null;
      rec.mime = mime;
      rec.mode = 'dom';
      rec.vpW = vpW; rec.vpH = vpH; rec.ctx = rctx;
      var stream = rc.captureStream ? rc.captureStream(8) : probe.captureStream(8);
      rec.mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      rec.mr.ondataavailable = function (e) { if (e.data && e.data.size > 0) rec.chunks.push(e.data); };
      rec.mr.onstop = recFinish;

      var drawFrame = function () {
        if (!rec.on || rec.drawing) return;
        rec.drawing = true;
        var root = findCaptureRoot();
        captureDomToPng(root, { maxHeight: 2400, dpr: 1 }).then(function (url) {
          return loadImage(url);
        }).then(function (im) {
          if (!im || !rec.on) return;
          var rw = root.getBoundingClientRect().width || vpW;
          var sc = rec.vpW / rw;
          var sy = Math.max(0, global.scrollY || 0);
          rctx.fillStyle = '#0f172a';
          rctx.fillRect(0, 0, rec.vpW, rec.vpH);
          try { rctx.drawImage(im, 0, -sy * sc, rec.vpW, (im.naturalHeight / (im.naturalWidth || 1)) * rec.vpW); } catch (e) {}
          var lc = $('wtbLiveCanvas');
          if (lc && (live.strokes.length > 0 || live.cur)) { try { rctx.drawImage(lc, 0, 0, rec.vpW, rec.vpH); } catch (e) {} }
        }).catch(function () {}).then(function () { rec.drawing = false; });
      };

      rec.on = true;
      rec.start = Date.now();
      rec.strokes = []; rec.cur = null;
      // 상시 펜 상태(live.on·색·획)는 녹화 시작으로 초기화하지 않고 그대로 이어서 같은 캔버스에 그린다
      var lcEl = $('wtbLiveCanvas');
      if (lcEl) {
        lcEl.hidden = !live.on;
        lcEl.style.pointerEvents = live.on ? 'auto' : 'none';
        redrawLive();
      }
      syncLiveUndoUI();
      if (btn) { btn.classList.add('is-recording'); var rlbl0 = btn.querySelector('[data-wtb-label]'); if (rlbl0) rlbl0.textContent = '00:00'; }
      drawFrame();
      rec.mr.start(250);
      rec.frameTimer = setInterval(drawFrame, 450);
      rec.timer = setInterval(recTick, 400);
      showToast('화면 공유 녹화를 지원하지 않아 페이지 캡처 방식으로 녹화해요 — 동영상 영역은 비어 보일 수 있어요', 3600);
    } catch (e) {
      rec.on = false;
      showToast('녹화를 시작할 수 없어요', 2400);
    }
  }

  function recCopyRequest() {
    var text = '[' + contextLabel() + '] 영상에서 표시한 부분 확인해 줘: ' + location.href;
    copyText(text).then(function (ok) {
      showToast(ok
        ? '요청 문구를 복사했어요. 피클 앱 채팅에 붙여넣고, 영상은 영상 저장으로 함께 보내 주세요.'
        : '복사가 안 돼요. 화면의 요청 문구를 길게 눌러 직접 복사해 주세요.', 3600);
    });
  }

  function recDownload() {
    var v = $('wtbRecVideo');
    var href = rec.url || (v && v.src) || '';
    if (!href) return;
    var isMp4 = /mp4/.test(href);
    triggerDownload(href, '화면녹화_' + capStamp() + (isMp4 ? '.mp4' : '.webm'));
    showToast('영상 파일로 저장했어요', 1800);
  }

  /* ════════════════════════════════════════════════════════════════════════
   * 6) 마운트 / 언마운트
   * ════════════════════════════════════════════════════════════════════════ */
  /* ════════════════════════════════════════════════════════════════════════
   * 핀 — 번호 점 격자 + 클릭 연결 화살표 (v1.4.1)
   * ════════════════════════════════════════════════════════════════════════ */
  var PIN_DIMS = { 12: [4, 3], 24: [6, 4], 40: [8, 5], 100: [10, 10], 150: [15, 10], 200: [20, 10] };

  function pinIsCompact() { return (global.innerWidth || 1024) <= 640; }
  function pinDensity() {
    var d = Number(pin.density) || 0;
    if (d && PIN_DIMS[d]) return d;
    return pinIsCompact() ? 12 : 24;
  }
  function pinDims() { return PIN_DIMS[pinDensity()] || PIN_DIMS[24]; }
  function pinCount() { var d = pinDims(); return d[0] * d[1]; }
  function pinIsTiny() { return pinDensity() === 100 || pinDensity() === 150 || pinDensity() === 200; }
  function pinIsUltra() { return pinDensity() === 150 || pinDensity() === 200; }
  function pinIsMicro() { return pinDensity() === 200; }

  function pinGridRect() {
    var vw = global.innerWidth || 1440, vh = global.innerHeight || 900;
    var compact = pinIsCompact();
    /* v1.4.1 — 점을 화면 끝까지: PC 상단 24 · 하단 28 · 좌우 34 (헤더 위·화면 아래 끝까지) */
    var padX = compact ? 20 : 34;
    var top = compact ? 28 : 24;
    /* 모바일 하단: 핀 바(top = vh - 112) 위 5px 여유 → 마지막 점 중심 = vh - 131 (84면 하단 행이 핀 바에 가려짐)
       v1.5.2 — 모바일 핀 바가 6개 밀도 버튼으로 두 줄이 되면 그 실제 높이만큼 격자 아래를 더 올린다 */
    var bottom;
    if (compact) {
      var bar = $('wtbPinBar');
      var barH = (bar && !bar.hidden && bar.offsetHeight) ? bar.offsetHeight : 44;
      var barTop = vh - 68 - barH;
      bottom = Math.max(top + 60, Math.min(vh - 131, barTop - 19));
    } else {
      bottom = Math.max(top + 100, vh - 28);
    }
    return { l: padX, r: vw - padX, t: top, b: bottom };
  }

  /* v1.5.1 — 전체 핀 격자 통째 드래그: 화면 반폭·반높이까지 이동 (모든 점을 화면 어디든 올릴 수 있게) */
  function pinGridLimits() {
    var vw = global.innerWidth || 1440, vh = global.innerHeight || 900;
    return { x: Math.max(0, Math.round(vw / 2)), y: Math.max(0, Math.round(vh / 2)) };
  }
  function clampPinGridOffset(x, y) {
    var lim = pinGridLimits();
    return {
      x: Math.round(Math.max(-lim.x, Math.min(lim.x, Number(x) || 0))),
      y: Math.round(Math.max(-lim.y, Math.min(lim.y, Number(y) || 0)))
    };
  }
  function pinGridMoved() { return pin.gridX !== 0 || pin.gridY !== 0; }
  function clearPinGridDragTransform() {
    var dd = $('wtbPinDots'), ss = $('wtbPinSvg'), tt = $('wtbPinTags');
    if (dd) dd.style.transform = '';
    if (ss) ss.style.transform = '';
    if (tt) tt.style.transform = '';
  }
  /* 드래그 중에는 150점을 다시 그리지 않고 컨테이너 3개를 transform 으로만 60fps 이동 */
  function applyPinGridDragTransform() {
    var t = 'translate(' + (pin.gridX - pin.renderedGX) + 'px,' + (pin.gridY - pin.renderedGY) + 'px)';
    var dd = $('wtbPinDots'), ss = $('wtbPinSvg'), tt = $('wtbPinTags');
    if (dd) dd.style.transform = t;
    if (ss) ss.style.transform = t;
    if (tt) tt.style.transform = t;
  }
  function resetPinGridOffset(notify) {
    pin.gridX = 0; pin.gridY = 0;
    clearPinGridDragTransform();
    if (pin.on) renderPinLayer();
    if (notify) showToast('핀 격자를 원래 자리 (0, 0)로 돌렸어요.', 1800);
  }

  function pinPos(n) {
    var d = pinDims(), cols = d[0], rows = d[1];
    var i = Math.max(0, n - 1), c = i % cols, r = Math.floor(i / cols);
    var g = pinGridRect();
    var x = cols <= 1 ? (g.l + g.r) / 2 : g.l + (g.r - g.l) * c / (cols - 1);
    var y = rows <= 1 ? (g.t + g.b) / 2 : g.t + (g.b - g.t) * r / (rows - 1);
    x += pin.gridX; y += pin.gridY;
    return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
  }

  function pinArrow(a, b) {
    var A = pinPos(a), B = pinPos(b);
    var tiny = pinIsTiny(), ultra = pinIsUltra();
    var rad = ultra ? (pinIsCompact() ? 6.5 : 7.5) : tiny ? (pinIsCompact() ? 8 : 8.5) : 14;
    var r0 = rad + (ultra ? 5 : tiny ? 6 : 8);
    var r1 = rad + (ultra ? 9 : tiny ? 11 : 14);
    var head = ultra ? 7.5 : tiny ? 8.5 : 11, hw = ultra ? 4 : tiny ? 4.6 : 5.6;
    var dx = B.x - A.x, dy = B.y - A.y;
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    var ux = dx / len, uy = dy / len;
    var px = uy, py = -ux;
    var straight = Math.abs(dy) < 2 || Math.abs(dx) < 2;
    var sx, sy, ex, ey, cx = 0, cy = 0, d, mx, my, dirx, diry;
    if (straight) {
      sx = A.x + ux * r0; sy = A.y + uy * r0;
      ex = B.x - ux * r1; ey = B.y - uy * r1;
      d = 'M' + sx.toFixed(1) + ' ' + sy.toFixed(1) + ' L' + ex.toFixed(1) + ' ' + ey.toFixed(1);
      mx = (sx + ex) / 2; my = (sy + ey) / 2;
      dirx = ux; diry = uy;
    } else {
      var bend = Math.min(74, len * 0.15) + 10;
      cx = (A.x + B.x) / 2 + px * bend; cy = (A.y + B.y) / 2 + py * bend;
      var t0 = Math.atan2(cy - A.y, cx - A.x);
      sx = A.x + Math.cos(t0) * r0; sy = A.y + Math.sin(t0) * r0;
      var t1 = Math.atan2(cy - B.y, cx - B.x);
      ex = B.x + Math.cos(t1) * r1; ey = B.y + Math.sin(t1) * r1;
      d = 'M' + sx.toFixed(1) + ' ' + sy.toFixed(1) + ' Q' + cx.toFixed(1) + ' ' + cy.toFixed(1) + ' ' + ex.toFixed(1) + ' ' + ey.toFixed(1);
      mx = 0.25 * sx + 0.5 * cx + 0.25 * ex; my = 0.25 * sy + 0.5 * cy + 0.25 * ey;
      var tdx = ex - cx, tdy = ey - cy, tl = Math.sqrt(tdx * tdx + tdy * tdy) || 1;
      dirx = tdx / tl; diry = tdy / tl;
    }
    var tipx = ex + dirx * head, tipy = ey + diry * head;
    var bx = ex - dirx * 2, by = ey - diry * 2;
    var nxp = -diry, nyp = dirx;
    var pts = tipx.toFixed(1) + ',' + tipy.toFixed(1) + ' '
      + (bx + nxp * hw).toFixed(1) + ',' + (by + nyp * hw).toFixed(1) + ' '
      + (bx - nxp * hw).toFixed(1) + ',' + (by - nyp * hw).toFixed(1);
    var tagX = mx + px * (straight ? 20 : 12), tagY = my + py * (straight ? 20 : 12);
    return { d: d, x1: sx, y1: sy, x2: ex, y2: ey, pts: pts, tagX: tagX, tagY: tagY, straight: straight };
  }

  /* v1.5.2 — 화살표 거리 라벨: 선 길이(px) · cm(96dpi 기준 37.7953px = 1cm) — 번호 태그 반대쪽에 겹치지 않게 */
  var PIN_TAG_FONT = '700 11.5px "Pretendard Variable", Pretendard, -apple-system, sans-serif';
  var PIN_DIST_FONT = '700 10px "Pretendard Variable", Pretendard, -apple-system, sans-serif';
  var pinMeasureCtx = null;
  function pinTextW(text, font) {
    try {
      if (!pinMeasureCtx) { var mcv = document.createElement('canvas'); pinMeasureCtx = mcv.getContext('2d'); }
      if (!pinMeasureCtx) throw 0;
      pinMeasureCtx.font = font;
      return pinMeasureCtx.measureText(String(text)).width;
    } catch (e) { return String(text).length * 6.2; }
  }
  function pinLinkDist(g) {
    var dx = g.x2 - g.x1, dy = g.y2 - g.y1;
    var distPx = Math.sqrt(dx * dx + dy * dy);
    var distCm = distPx / 37.79527559;
    return { px: distPx, cm: distCm, text: Math.round(distPx) + 'px · ' + distCm.toFixed(1) + 'cm' };
  }
  function pinDistLayout(a, b, g) {
    var dx = g.x2 - g.x1, dy = g.y2 - g.y1;
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    var ux = dx / len, uy = dy / len;
    var px = uy, py = -ux;
    var tOff = g.straight ? 20 : 12; /* pinArrow 의 태그 오프셋과 동일 */
    var mx = g.tagX - px * tOff, my = g.tagY - py * tOff;
    var info = pinLinkDist(g);
    var tagW = pinTextW(a + ' → ' + b, PIN_TAG_FONT) + 32;
    var distW = pinTextW(info.text, PIN_DIST_FONT) + 16;
    /* 태그 반높이 12 + 거리 반높이 9 + 여백 4 = 25 — 직각 방향으로 이만큼 떨어져야 안 겹침 */
    var needY = 25, needX = tagW / 2 + distW / 2 + 4;
    var sMin = Infinity;
    if (Math.abs(py) > 0.001) sMin = Math.min(sMin, needY / Math.abs(py));
    if (Math.abs(px) > 0.001) sMin = Math.min(sMin, needX / Math.abs(px));
    var d = isFinite(sMin) ? Math.max(16, sMin - tOff) : 16;
    return { text: info.text, x: mx - px * d, y: my - py * d };
  }

  function pinStateMaps() {
    var map = {};
    for (var i = 0; i < pin.items.length; i++) {
      var it = pin.items[i];
      if (it.type === 'link') {
        var sa = map[it.a] || (map[it.a] = {});
        sa.src = true;
        var sb = map[it.b] || (map[it.b] = {});
        sb.dst = true;
      } else if (it.type === 'mark') {
        var sm = map[it.n] || (map[it.n] = {});
        sm.mark = true;
      }
    }
    return map;
  }

  function updatePinPreview(x, y) {
    var pv = $('wtbPinPreview');
    if (!pv || pin.sel == null) return;
    var a = pinPos(pin.sel);
    var dx = x - a.x, dy = y - a.y, len = Math.sqrt(dx * dx + dy * dy);
    if (len < 22) { pv.setAttribute('visibility', 'hidden'); return; }
    var ux = dx / len, uy = dy / len;
    pv.setAttribute('visibility', 'visible');
    pv.setAttribute('d', 'M' + (a.x + ux * 17).toFixed(1) + ' ' + (a.y + uy * 17).toFixed(1) + ' L' + x.toFixed(1) + ' ' + y.toFixed(1));
  }

  function syncPinBar() {
    var n = pin.items.length;
    var ub = $('wtbPinUndoBtn'), cb = $('wtbPinCopyBtn');
    if (ub) ub.setAttribute('aria-disabled', n > 0 ? 'false' : 'true');
    if (cb) cb.setAttribute('aria-disabled', n > 0 ? 'false' : 'true');
    var dens = pinDensity();
    var btns = document.querySelectorAll('#wtbPinBar [data-wtb-pin-density]');
    for (var i = 0; i < btns.length; i++) {
      var on = Number(btns[i].getAttribute('data-wtb-pin-density')) === dens;
      btns[i].classList.toggle('is-on', on);
      btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    var gr = $('wtbPinGridResetBtn');
    if (gr) {
      var gm = pinGridMoved();
      gr.hidden = !gm;
      gr.setAttribute('aria-disabled', gm ? 'false' : 'true');
    }
  }

  /* ════════════════════════════════════════════════════════════════════════
   * v1.5 미리보기 — 닫힌 화살표 고리 = 컬러 미리보기 존 + 실시간 호버 색
   * ════════════════════════════════════════════════════════════════════════ */
  function pinHexRgb(hex) {
    var h = String(hex == null ? '' : hex).replace('#', '');
    if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
    if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
    var n = parseInt(h, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }
  function pinHexRgba(hex, a) {
    var c = pinHexRgb(hex);
    if (!c) return 'rgba(0,0,0,0)';
    return 'rgba(' + c.r + ',' + c.g + ',' + c.b + ',' + Math.max(0, Math.min(1, a)).toFixed(3) + ')';
  }
  function pinHexUp(hex) { return String(hex == null ? '' : hex).toUpperCase(); }

  /* 닫힌 영역 찾기 — 화살표 방향과 무관하게 선으로 이어진 점들이 닫힌 다각형(3점 이상)을 이루면 감지.
     연결 a→b 를 양방향(무방향)으로 이어 붙이고, 같은 두 점을 잇는 쌍 {min,max} 은 한 번만 센다.
     여러 개면 가장 최근에 만든 연결(마지막 링크)이 들어 있는 영역, 다음은 면적이 큰 영역. */
  function pinFindZone() {
    var adj = {}, nodes = [], edges = [], pairAt = {}, i;
    for (i = 0; i < pin.items.length; i++) {
      var it = pin.items[i];
      if (it.type !== 'link') continue;
      var lo = Math.min(it.a, it.b), hi = Math.max(it.a, it.b);
      if (lo === hi) continue;
      var pkey = lo + '-' + hi;
      if (pairAt[pkey] != null) { edges[pairAt[pkey]].idx = i; continue; }
      pairAt[pkey] = edges.length;
      edges.push({ a: lo, b: hi, idx: i });
    }
    for (i = 0; i < edges.length; i++) {
      var edge = edges[i];
      if (!adj[edge.a]) { adj[edge.a] = []; nodes.push(edge.a); }
      if (!adj[edge.b]) { adj[edge.b] = []; nodes.push(edge.b); }
      adj[edge.a].push({ to: edge.b, idx: edge.idx });
      adj[edge.b].push({ to: edge.a, idx: edge.idx });
    }
    nodes.sort(function (a, b) { return a - b; });
    var best = null, guard = 0;
    function polyArea(ns) {
      var a = 0;
      for (var k = 0; k < ns.length; k++) {
        var p = pinPos(ns[k]), q = pinPos(ns[(k + 1) % ns.length]);
        a += p.x * q.y - q.x * p.y;
      }
      return Math.abs(a) / 2;
    }
    function dfs(start, cur, path, inPath, lastIdx) {
      if (guard++ > 30000) return;
      var outs = adj[cur] || [];
      for (var k = 0; k < outs.length; k++) {
        var e = outs[k];
        if (e.to === start && path.length >= 3) {
          var ar = polyArea(path);
          if (ar < 9) continue;
          var li = Math.max(lastIdx, e.idx);
          /* 같은 영역을 반대 방향으로 돌 때의 부동소수점 오차(1ulp)로 뒤집히지 않도록 0.01 여유를 둔다 */
          if (!best || li > best.lastIdx || (li === best.lastIdx && ar > best.areaRaw + 0.01)) {
            best = { nodes: path.slice(), lastIdx: li, area: Math.round(ar), areaRaw: ar };
          }
        } else if (e.to > start && !inPath[e.to]) {
          inPath[e.to] = true;
          path.push(e.to);
          dfs(start, e.to, path, inPath, Math.max(lastIdx, e.idx));
          path.pop();
          inPath[e.to] = false;
        }
      }
    }
    for (var si = 0; si < nodes.length; si++) {
      var s = nodes[si], inP = {};
      inP[s] = true;
      dfs(s, s, [s], inP, -1);
    }
    if (best) delete best.areaRaw;
    return best;
  }

  function pinZoneColor() { return pinColor.hover || pinColor.locked || null; }

  /* v1.5.2 — 글자 색 모드: 닫힌 영역 안쪽에 글자를 가진 실제 페이지 요소만 선택해 색을 바꾸고,
     끄너면 저장해 둔 원래 인라인 color 로 정확히 되돌린다. (0 영구 흔적) */
  var pinTextSaved = new Map();
  function pinPointInPoly(x, y, pts) {
    var inside = false;
    for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      var xi = pts[i].x, yi = pts[i].y, xj = pts[j].x, yj = pts[j].y;
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
    }
    return inside;
  }
  function pinHasDirectText(el) {
    for (var n = el.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3 && n.nodeValue && n.nodeValue.replace(/\s+/g, '') !== '') return true;
    }
    return false;
  }
  function pinTextRect(el) {
    var cs = global.getComputedStyle ? getComputedStyle(el) : null;
    if (cs && (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0)) return null;
    var r = el.getBoundingClientRect();
    if (!r || r.width < 1 || r.height < 1) return null;
    return r;
  }
  function pinCollectTextTargets(zone) {
    var pts = [];
    for (var i = 0; i < zone.nodes.length; i++) pts.push(pinPos(zone.nodes[i]));
    var out = [];
    var root = document.body;
    if (!root) return out;
    var skip = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEMPLATE: 1, TITLE: 1, META: 1, LINK: 1, HEAD: 1, BR: 1, WBR: 1, OPTION: 1, OPTGROUP: 1, DATALIST: 1 };
    function walk(el) {
      if (!el || el.nodeType !== 1) return;
      if (el.id === ROOT_ID) return; /* 도구 박스·핀 오버레이 제외 */
      if (el.namespaceURI && el.namespaceURI.indexOf('svg') !== -1) return;
      var tag = el.tagName ? String(el.tagName).toUpperCase() : '';
      if (skip[tag]) return;
      if (pinHasDirectText(el)) {
        var r = pinTextRect(el);
        if (r) {
          var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
          if (pinPointInPoly(cx, cy, pts)) out.push(el);
        }
      }
      var ch = el.children;
      for (var k = 0; k < ch.length; k++) walk(ch[k]);
    }
    walk(root);
    return out;
  }
  function pinTextRestoreAll() {
    pinTextSaved.forEach(function (orig, el) {
      try {
        if (orig.value) el.style.setProperty('color', orig.value, orig.priority);
        else el.style.removeProperty('color');
        if (!orig.had && el.style.length === 0) {
          el.getAttribute('style');
          el.removeAttribute('style');
          if (el.hasAttribute('style') && el.style.length === 0) el.removeAttribute('style');
        }
      } catch (e) {}
    });
    pinTextSaved.clear();
  }
  function pinTextApply(col) {
    pinTextRestoreAll();
    if (!pin.on || !pin.zone || pinColor.mode !== 'text' || !col) return 0;
    var targets = pinCollectTextTargets(pin.zone);
    for (var i = 0; i < targets.length; i++) {
      var el = targets[i];
      pinTextSaved.set(el, { value: el.style.getPropertyValue('color'), priority: el.style.getPropertyPriority('color'), had: el.hasAttribute('style') });
      el.style.setProperty('color', col, 'important');
    }
    return targets.length;
  }

  /* v1.6.4 — 모두 선택 모드: 닫힌 영역 안의 글자 · 테두리/가로선 · 작은 포인트 배경 · 인라인 SVG 색을
     고른 색으로 한꺼번에 바꿔 전체 색감을 미리 본다. 바꾼 인라인 속성은 전부 저장해 두었다가
     색을 풀거나 지우기/종료하면 원래대로 100% 되돌린다. <img>·<video>·로고 이미지는 건드리지 않는다. */
  var pinAllSaved = new Map();
  function pinLuma(rgb) {
    if (!rgb) return 0.5;
    var f = function (v) { v = v / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(rgb.r) + 0.7152 * f(rgb.g) + 0.0722 * f(rgb.b);
  }
  function pinParseCssColor(s) {
    if (!s) return null;
    var m = String(s).match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s\/]+([\d.]+))?\s*\)/i);
    if (!m) return null;
    return { r: Math.round(Number(m[1])), g: Math.round(Number(m[2])), b: Math.round(Number(m[3])), a: m[4] == null ? 1 : Number(m[4]) };
  }
  function pinCssRgba(rgb, a) {
    return 'rgba(' + rgb.r + ',' + rgb.g + ',' + rgb.b + ',' + Math.max(0, Math.min(1, a)).toFixed(3) + ')';
  }
  function pinAllSaveProp(el, prop) {
    var rec = pinAllSaved.get(el);
    if (!rec) { rec = { __had: el.hasAttribute('style') }; pinAllSaved.set(el, rec); }
    if (!Object.prototype.hasOwnProperty.call(rec, prop)) rec[prop] = { v: el.style.getPropertyValue(prop), p: el.style.getPropertyPriority(prop) };
  }
  function pinAllSet(el, prop, val) {
    try {
      pinAllSaveProp(el, prop);
      el.style.setProperty(prop, val, 'important');
    } catch (e) {}
  }
  function pinAllRestoreAll() {
    if (!pinAllSaved.size) return;
    pinAllSaved.forEach(function (rec, el) {
      for (var prop in rec) {
        if (prop === '__had') continue;
        try {
          if (rec[prop].v) el.style.setProperty(prop, rec[prop].v, rec[prop].p);
          else el.style.removeProperty(prop);
        } catch (e) {}
      }
      try {
        if (!rec.__had && el.style.length === 0) {
          /* Blink: CSSOM 변경을 style 속성에 먼저 동기화시킨 뒤 지워야 빈 style="" 속성이 남지 않는다 */
          el.getAttribute('style');
          el.removeAttribute('style');
          if (el.hasAttribute('style') && el.style.length === 0) el.removeAttribute('style');
        }
      } catch (e) {}
    });
    pinAllSaved.clear();
  }
  function pinAllContrastTarget(bgRgb) {
    return pinLuma(bgRgb) > 0.46 ? '#0B0D0E' : '#FFFFFF';
  }
  function pinAllApply(col) {
    pinAllRestoreAll();
    if (!pin.on || !pin.zone || pinColor.mode !== 'all' || !col) return 0;
    var zone = pin.zone, pts = [], i;
    for (i = 0; i < zone.nodes.length; i++) pts.push(pinPos(zone.nodes[i]));
    var polyArea = 0;
    for (i = 0; i < pts.length; i++) {
      var pa = pts[i], pb = pts[(i + 1) % pts.length];
      polyArea += pa.x * pb.y - pb.x * pa.y;
    }
    polyArea = Math.abs(polyArea) / 2;
    var maxBgArea = Math.max(3000, Math.min(28000, polyArea * 0.18));
    var chosenRgb = pinHexRgb(col) || { r: 0, g: 0, b: 0 };
    var chosenSolid = pinHexRgba(col, 1);
    var chosenContrast = pinAllContrastTarget(chosenRgb);
    var root = document.body;
    if (!root) return 0;
    var op = Math.max(0.1, Math.min(1, Number(pinColor.opacity) || 0.35));
    var skip = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEMPLATE: 1, TITLE: 1, META: 1, LINK: 1, HEAD: 1, BR: 1, WBR: 1, OPTION: 1, OPTGROUP: 1, DATALIST: 1, IMG: 1, VIDEO: 1, AUDIO: 1, CANVAS: 1, IFRAME: 1, OBJECT: 1, EMBED: 1, PICTURE: 1, SOURCE: 1, TRACK: 1, MAP: 1, AREA: 1 };
    var textEls = [], zoneEls = [], svgRoots = [];
    function inZone(r) {
      if (!r || r.width < 1 || r.height < 1) return false;
      return pinPointInPoly(r.left + r.width / 2, r.top + r.height / 2, pts);
    }
    function visibleCs(el) {
      var cs = getComputedStyle(el);
      if (!cs) return null;
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.visibility === 'collapse' || Number(cs.opacity) === 0) return null;
      return cs;
    }
    function walk(el) {
      if (!el || el.nodeType !== 1) return;
      if (el.id === ROOT_ID) return;
      var tag = el.tagName ? String(el.tagName).toUpperCase() : '';
      if (el.namespaceURI && el.namespaceURI.indexOf('svg') !== -1) {
        if (visibleCs(el) && inZone(el.getBoundingClientRect())) svgRoots.push(el);
        return;
      }
      if (skip[tag]) return;
      var cs = visibleCs(el);
      if (!cs) return;
      var r = el.getBoundingClientRect();
      if (inZone(r)) {
        zoneEls.push({ el: el, r: r, cs: cs, tag: tag });
        if (pinHasDirectText(el)) textEls.push(el);
      }
      var ch = el.children;
      for (var k = 0; k < ch.length; k++) walk(ch[k]);
    }
    walk(root);

    var bgContrast = new Map(); /* 배경을 바꾼 요소 → 그 위에서 읽기 좋은 대비 글자색 */
    var count = 0;
    var sides = ['Top', 'Right', 'Bottom', 'Left'];
    /* ① 작은 포인트 배경(버튼·배지·칩·알약·강조 바) · ② 테두리/가로선/아웃라인 */
    for (i = 0; i < zoneEls.length; i++) {
      var z = zoneEls[i], el = z.el, rr = z.r, ccs = z.cs, ztag = z.tag;
      var area = rr.width * rr.height;
      var bg = pinParseCssColor(ccs.backgroundColor);
      var bgi = ccs.backgroundImage;
      var bgiUrl = !!bgi && bgi !== 'none' && bgi.indexOf('url(') !== -1;
      if (bg && bg.a >= 0.15 && ztag !== 'HTML' && ztag !== 'BODY' && !bgiUrl) {
        var thin = Math.min(rr.width, rr.height) <= 14;
        if (area <= maxBgArea || (thin && area <= polyArea * 0.25)) {
          var solid = bg.a >= 0.55;
          if (solid) {
            pinAllSet(el, 'background-color', chosenSolid);
            pinAllSet(el, 'color', chosenContrast);
            bgContrast.set(el, chosenContrast);
          } else {
            pinAllSet(el, 'background-color', pinCssRgba(chosenRgb, Math.max(bg.a, op)));
          }
          /* 네온 라임 버튼·강조 바의 입체 그라데이션(background-image)을 끄어야 바뀐 배경색이 그대로 보인다 */
          if (bgi && bgi !== 'none') pinAllSet(el, 'background-image', 'none');
          count++;
        }
      }
      for (var si = 0; si < sides.length; si++) {
        var sw = parseFloat(ccs['border' + sides[si] + 'Width']) || 0;
        var st = ccs['border' + sides[si] + 'Style'];
        if (sw > 0 && st && st !== 'none' && st !== 'hidden') {
          var bc = pinParseCssColor(ccs['border' + sides[si] + 'Color']);
          if (bc && bc.a >= 0.06) {
            pinAllSet(el, 'border-' + sides[si].toLowerCase() + '-color', pinCssRgba(chosenRgb, bc.a));
            count++;
          }
        }
      }
      if ((parseFloat(ccs.outlineWidth) || 0) > 0 && ccs.outlineStyle && ccs.outlineStyle !== 'none') {
        var oc = pinParseCssColor(ccs.outlineColor);
        if (oc && oc.a >= 0.06) { pinAllSet(el, 'outline-color', pinCssRgba(chosenRgb, oc.a)); count++; }
      }
    }

    function contrastFor(node) {
      var n = node;
      while (n && n.nodeType === 1 && n.id !== ROOT_ID) {
        if (bgContrast.has(n)) return bgContrast.get(n);
        n = n.parentElement;
      }
      return null;
    }
    /* ③ 글자 색 — 안쪽 포인트 배경(버튼) 위 글자는 읽기 좋은 대비 색으로 */
    for (i = 0; i < textEls.length; i++) {
      var tel = textEls[i];
      var ct = contrastFor(tel);
      pinAllSet(tel, 'color', ct || chosenSolid);
      count++;
    }

    /* ④ 인라인 SVG fill·stroke — <img>·.png/.webp 로고는 walk 에서 이미 제외 */
    var shapeSel = 'path,circle,ellipse,line,polyline,polygon,rect,text,tspan,use';
    for (i = 0; i < svgRoots.length; i++) {
      var sroot = svgRoots[i];
      var sct = contrastFor(sroot) || chosenSolid;
      var sRgb = (String(sct).charAt(0) === '#' ? pinHexRgb(sct) : pinParseCssColor(sct)) || chosenRgb;
      var nodes = [sroot];
      var q = sroot.querySelectorAll ? sroot.querySelectorAll(shapeSel) : [];
      for (var qi = 0; qi < q.length; qi++) nodes.push(q[qi]);
      for (var ni = 0; ni < nodes.length; ni++) {
        var nd = nodes[ni];
        var ncs = getComputedStyle(nd);
        if (!ncs) continue;
        var nf = pinParseCssColor(ncs.fill);
        if (nf && nf.a > 0.02) { pinAllSet(nd, 'fill', pinCssRgba(sRgb, nf.a)); count++; }
        var ns = pinParseCssColor(ncs.stroke);
        if (ns && ns.a > 0.02) { pinAllSet(nd, 'stroke', pinCssRgba(sRgb, ns.a)); count++; }
      }
    }
    return count;
  }

  function pinZoneSummary() {
    var z = pin.zone;
    if (!z || !pin.on) return '';
    var s = '영역 [' + z.nodes.join('→') + ']';
    if (pinColor.locked) {
      if (pinColor.mode === 'text') {
        s += ' 글자 색: ' + pinHexUp(pinColor.locked);
      } else if (pinColor.mode === 'all') {
        s += ' 모두 색: ' + pinHexUp(pinColor.locked);
      } else {
        s += ' 색상: ' + pinHexUp(pinColor.locked) + ' (' + Math.round(pinColor.opacity * 100) + '%)';
        if (pinColor.mode === 'stroke') s += ' 테두리 강조';
      }
    }
    return s;
  }

  /* 컬러 스트립은 핀 바 바로 위에 떠서 핀 바를 따라다닌다 (핀 바 드래그·리사이즈 포함) */
  function positionPinColorBar() {
    var bar = $('wtbPinColorBar'), pinBar = $('wtbPinBar');
    if (!bar || !pinBar || bar.hidden) return;
    var vw = global.innerWidth || 1440, vh = global.innerHeight || 900;
    var br = pinBar.getBoundingClientRect();
    var cw = bar.offsetWidth || 0, ch = bar.offsetHeight || 46;
    var x = br.left + (br.width - cw) / 2;
    var y = br.top - ch - 10;
    if (y < 8) y = Math.min(vh - ch - 8, br.bottom + 10);
    x = Math.max(8, Math.min(x, Math.max(8, vw - cw - 8)));
    bar.style.left = Math.round(x) + 'px';
    bar.style.top = Math.round(y) + 'px';
  }

  /* 영역 폴리곤 색 · 스와치 상태 · 슬라이더 · 모드 · 스트립 표시/위치를 한 번에 맞춘다 */
  function syncPinColorUI() {
    var bar = $('wtbPinColorBar'), poly = $('wtbPinZone');
    var z = pin.on ? pin.zone : null;
    if (!z) pinColor.hover = null;
    if (bar) bar.hidden = !z;
    if (!z) { pinTextRestoreAll(); pinAllRestoreAll(); return; }
    if (bar) {
      var zl = $('wtbPinZoneLabel');
      if (zl) zl.textContent = '영역 ' + z.nodes.join('→');
    }
    var op = Math.max(0.1, Math.min(1, Number(pinColor.opacity) || 0.35));
    var col = pinZoneColor();
    if (pinColor.mode === 'all') { pinTextRestoreAll(); pinAllApply(col); }
    else {
      pinAllRestoreAll();
      if (pinColor.mode === 'text') pinTextApply(col);
      else pinTextRestoreAll();
    }
    if (poly) {
      if (!col) {
        poly.setAttribute('fill', 'none');
        poly.setAttribute('stroke', 'none');
        poly.removeAttribute('fill-opacity');
        poly.removeAttribute('stroke-opacity');
        poly.style.filter = '';
        poly.classList.remove('is-fill', 'is-stroke', 'is-text', 'is-all', 'is-hover');
      } else if (pinColor.mode === 'text') {
        /* 글자 색 모드: 영역 안을 칠하지 않고 테두리만 — 안쪽 글자 색 변화가 그대로 보이게 */
        poly.setAttribute('fill', 'none');
        poly.removeAttribute('fill-opacity');
        poly.setAttribute('stroke', col);
        poly.setAttribute('stroke-opacity', '0.95');
        poly.setAttribute('stroke-width', '3');
        poly.style.filter = 'drop-shadow(0 0 8px ' + pinHexRgba(col, 0.55) + ')';
        poly.classList.add('is-text'); poly.classList.remove('is-fill', 'is-stroke', 'is-all');
        poly.classList.toggle('is-hover', !!pinColor.hover);
      } else if (pinColor.mode === 'all') {
        /* 모두 선택 모드: 영역 안 요소는 그대로 바꾸고 테두리만 — 투명도는 선택 영역 테두리 세기에 반영 */
        poly.setAttribute('fill', 'none');
        poly.removeAttribute('fill-opacity');
        poly.setAttribute('stroke', col);
        poly.setAttribute('stroke-opacity', Math.min(1, 0.30 + op * 0.65).toFixed(3));
        poly.setAttribute('stroke-width', '3');
        poly.style.filter = 'drop-shadow(0 0 8px ' + pinHexRgba(col, 0.55) + ')';
        poly.classList.add('is-all'); poly.classList.remove('is-fill', 'is-stroke', 'is-text');
        poly.classList.toggle('is-hover', !!pinColor.hover);
      } else if (pinColor.mode === 'stroke') {
        poly.setAttribute('fill', col);
        poly.setAttribute('fill-opacity', (op * 0.10).toFixed(3));
        poly.setAttribute('stroke', col);
        poly.setAttribute('stroke-opacity', Math.min(1, op * 2).toFixed(3));
        poly.setAttribute('stroke-width', '4');
        poly.style.filter = 'drop-shadow(0 0 10px ' + pinHexRgba(col, Math.min(0.85, op * 1.6)) + ')';
        poly.classList.add('is-stroke'); poly.classList.remove('is-fill', 'is-all');
        poly.classList.toggle('is-hover', !!pinColor.hover);
      } else {
        poly.setAttribute('fill', col);
        poly.setAttribute('fill-opacity', op.toFixed(3));
        poly.setAttribute('stroke', col);
        poly.setAttribute('stroke-opacity', Math.min(1, op + 0.3).toFixed(3));
        poly.setAttribute('stroke-width', '1.5');
        poly.style.filter = '';
        poly.classList.add('is-fill'); poly.classList.remove('is-stroke', 'is-all');
        poly.classList.toggle('is-hover', !!pinColor.hover);
      }
    }
    var sws = document.querySelectorAll('#wtbPinColorBar [data-wtb-pcb-hex]');
    var lockedUp = pinColor.locked ? pinHexUp(pinColor.locked) : '';
    var hoverUp = pinColor.hover ? pinHexUp(pinColor.hover) : '';
    var inSwatches = false;
    for (var i = 0; i < sws.length; i++) {
      var h = pinHexUp(sws[i].getAttribute('data-wtb-pcb-hex'));
      var isLocked = !!lockedUp && lockedUp === h;
      if (isLocked) inSwatches = true;
      sws[i].classList.toggle('is-locked', isLocked);
      sws[i].classList.toggle('is-hover', !!hoverUp && hoverUp === h);
      sws[i].setAttribute('aria-pressed', isLocked ? 'true' : 'false');
    }
    var pickWrap = $('wtbPinColorPickWrap');
    if (pickWrap) pickWrap.classList.toggle('is-locked', !!lockedUp && !inSwatches);
    var opEl = $('wtbPinColorOpacity'), opVal = $('wtbPinColorOpacityVal');
    var pct = Math.round(op * 100);
    if (opEl) {
      if (String(opEl.value) !== String(pct)) opEl.value = String(pct);
      var rootEl = $(ROOT_ID);
      var light = !!(rootEl && rootEl.classList.contains('wtb-light'));
      var fill = light ? '#059669' : '#34D399';
      var rest = light ? 'rgba(15,23,42,0.14)' : 'rgba(255,255,255,0.16)';
      opEl.style.background = 'linear-gradient(90deg, ' + fill + ' 0%, ' + fill + ' ' + pct + '%, ' + rest + ' ' + pct + '%, ' + rest + ' 100%)';
    }
    if (opVal) opVal.textContent = pct + '%';
    var mbs = document.querySelectorAll('#wtbPinColorBar [data-wtb-pcb-mode]');
    for (var j = 0; j < mbs.length; j++) {
      var on = mbs[j].getAttribute('data-wtb-pcb-mode') === pinColor.mode;
      mbs[j].classList.toggle('is-on', on);
      mbs[j].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    if (bar && !bar.hidden) positionPinColorBar();
  }

  function pinColorHover(hex) {
    if (!pin.zone) return;
    var h = hex ? pinHexUp(hex) : null;
    if (pinColor.hover === h) return;
    pinColor.hover = h;
    syncPinColorUI();
  }

  function pinColorLockName() {
    return pinColor.mode === 'text' ? '글자 색' : (pinColor.mode === 'all' ? '모두 색' : '영역 색');
  }
  function pinColorRestoreMsg() {
    return (pinColor.mode === 'text' || pinColor.mode === 'all') ? pinColorLockName() + ' 잠금을 풀었어요 — 원래 색으로 돌아왔어요.' : '영역 색 잠금을 풀었어요 — 다시 투명 상태예요.';
  }
  function pinColorToggleLock(hex) {
    if (!pin.zone) return;
    var h = pinHexUp(hex);
    var plain = pinColor.mode === 'text' || pinColor.mode === 'all';
    if (pinColor.locked === h) {
      pinColor.locked = null;
      showToast(pinColorRestoreMsg(), 2000);
    } else {
      pinColor.locked = h;
      showToast(pinColorLockName() + ' 잠금: ' + h + (plain ? '' : ' (' + Math.round(pinColor.opacity * 100) + '%)'), 2200);
    }
    pinColor.hover = null;
    syncPinColorUI();
  }

  function pinColorSetOpacity(pct) {
    pinColor.opacity = Math.max(10, Math.min(100, Math.round(Number(pct) || 35))) / 100;
    syncPinColorUI();
  }

  function pinColorSetMode(mode) {
    pinColor.mode = (mode === 'stroke' || mode === 'text' || mode === 'all') ? mode : 'fill';
    syncPinColorUI();
  }

  function pinColorReset() {
    pinTextRestoreAll();
    pinAllRestoreAll();
    pinColor.locked = null; pinColor.hover = null;
    pinColor.opacity = 0.35; pinColor.mode = 'fill'; pinColor.picker = '#00E59B';
  }

  function renderPinLayer() {
    if (!pin.on) return;
    var layer = $('wtbPinLayer'), svg = $('wtbPinSvg'), dots = $('wtbPinDots');
    if (!layer || !svg || !dots) return;
    pin.renderedGX = pin.gridX; pin.renderedGY = pin.gridY;
    clearPinGridDragTransform();
    var count = pinCount();

    // 밀도가 줄면 새 격자에 없는 번호의 표시는 정리
    var kept = [], j;
    for (j = 0; j < pin.items.length; j++) {
      var kj = pin.items[j];
      if (kj.type === 'link') { if (kj.a <= count && kj.b <= count) kept.push(kj); }
      else if (kj.type === 'mark' && kj.n <= count) kept.push(kj);
    }
    pin.items = kept;
    if (pin.sel != null && pin.sel > count) pin.sel = null;

    // v1.5 미리보기 — 화살표가 닫힌 고리를 이루면 그 안이 컬러 미리보기 존
    var prevZoneSig = pin.zone ? pin.zone.nodes.join('-') : '';
    pin.zone = pinFindZone();
    var zoneSig = pin.zone ? pin.zone.nodes.join('-') : '';
    if (!zoneSig) pinColor.hover = null;
    if (zoneSig && zoneSig !== prevZoneSig && !pinColor.locked) {
      showToast('닫힌 영역 [' + pin.zone.nodes.join('→') + '] 감지 — 위 컬러 스트립에서 색을 대 보세요.', 2600);
    }

    var tiny = pinIsTiny(), ultra = pinIsUltra(), micro = pinIsMicro();
    var map = pinStateMaps();
    var html = '', i;
    for (i = 0; i < count; i++) {
      var n = i + 1, p = pinPos(n), st = map[n] || {};
      var cls = 'wtb-pin-dot' + (tiny ? ' is-tiny' : '') + (ultra ? ' is-ultra' : '') + (micro ? ' is-micro' : '');
      if (pin.sel === n) cls += ' is-sel';
      if (st.dst) cls += ' is-dst';
      if (st.src) cls += ' is-src';
      if (st.mark) cls += ' is-mark';
      html += '<button type="button" class="' + cls + '" data-wtb-pin="' + n + '" style="left:' + p.x + 'px;top:' + p.y + 'px" aria-label="점 ' + n + '" aria-pressed="' + (pin.sel === n ? 'true' : 'false') + '">' + n + '</button>';
    }

    var defs = '', body = '', tags = '';
    for (i = 0; i < pin.items.length; i++) {
      var item = pin.items[i];
      if (item.type === 'link') {
        var g = pinArrow(item.a, item.b);
        var gid = 'wtbPinGrad' + i;
        defs += '<linearGradient id="' + gid + '" gradientUnits="userSpaceOnUse" x1="' + g.x1.toFixed(1) + '" y1="' + g.y1.toFixed(1) + '" x2="' + g.x2.toFixed(1) + '" y2="' + g.y2.toFixed(1) + '"><stop offset="0" stop-color="var(--wtb-pin-c1)"/><stop offset="1" stop-color="var(--wtb-pin-c2)"/></linearGradient>';
        body += '<g class="wtb-pin-link" data-wtb-pin-link="' + i + '">'
          + '<path class="wtb-pin-halo" d="' + g.d + '"/>'
          + '<path class="wtb-pin-line" d="' + g.d + '" stroke="url(#' + gid + ')"/>'
          + '<polygon class="wtb-pin-head" points="' + g.pts + '" fill="var(--wtb-pin-c2)"/>'
          + '</g>';
        tags += '<button type="button" class="wtb-pin-tag" data-wtb-pin-rm="' + i + '" style="left:' + g.tagX.toFixed(1) + 'px;top:' + g.tagY.toFixed(1) + 'px" title="눌러서 이 연결 지우기"><b class="wtb-pin-tag-a">' + item.a + '</b><i>→</i><b class="wtb-pin-tag-b">' + item.b + '</b></button>';
        var dl = pinDistLayout(item.a, item.b, g);
        tags += '<span class="wtb-pin-dist" style="left:' + dl.x.toFixed(1) + 'px;top:' + dl.y.toFixed(1) + 'px" aria-hidden="true">' + dl.text + '</span>';
      } else if (item.type === 'mark') {
        var mp = pinPos(item.n);
        var mox = ultra ? 16 : tiny ? 20 : 27, moy = ultra ? -14 : tiny ? -17 : -23;
        tags += '<button type="button" class="wtb-pin-tag is-mark" data-wtb-pin-rm="' + i + '" style="left:' + (mp.x + mox).toFixed(1) + 'px;top:' + (mp.y + moy).toFixed(1) + 'px" title="눌러서 이 표시 지우기"><b>[' + item.n + ']</b></button>';
      }
    }

    var zonePts = '';
    if (pin.zone) {
      zonePts = pin.zone.nodes.map(function (zn) { var zp = pinPos(zn); return zp.x.toFixed(1) + ',' + zp.y.toFixed(1); }).join(' ');
    }
    svg.innerHTML = '<defs>' + defs + '</defs>'
      + (zonePts ? '<polygon class="wtb-pin-zone" id="wtbPinZone" points="' + zonePts + '" fill="none" stroke="none"/>' : '')
      + body + '<path class="wtb-pin-preview" id="wtbPinPreview" d="" visibility="hidden"/>';
    dots.innerHTML = html;
    var tagBox = $('wtbPinTags');
    if (!tagBox) {
      tagBox = document.createElement('div');
      tagBox.id = 'wtbPinTags';
      tagBox.className = 'wtb-pin-tags';
      layer.appendChild(tagBox);
    }
    tagBox.innerHTML = tags;
    if (pin.sel != null && pin.move) updatePinPreview(pin.move.x, pin.move.y);
    syncPinBar();
    syncPinColorUI();
  }

  function setPinMode(on) {
    on = !!on;
    if (on === pin.on) return;
    if (on && live.on) setLivePen(false);
    pin.on = on;
    pin.move = null;
    if (!on) {
      pin.sel = null;
      pin.gridX = 0; pin.gridY = 0;
      pinGridDrag.active = false; pinGridDrag.id = null; pinGridDrag.moved = false;
      var pov = $('wtbPinOverlay'); if (pov) pov.classList.remove('is-dragging');
      clearPinGridDragTransform();
    }
    var layer = $('wtbPinLayer'), bar = $('wtbPinBar'), btn = $('wtbPinBtn');
    if (layer) layer.hidden = !on;
    if (bar) bar.hidden = !on;
    if (btn) {
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    postState();
    if (!on) {
      var dd = $('wtbPinDots'), ss = $('wtbPinSvg'), tt = $('wtbPinTags');
      if (dd) dd.innerHTML = '';
      if (ss) ss.innerHTML = '';
      if (tt) tt.innerHTML = '';
      pin.zone = null;
      pinColor.hover = null;
      pinTextRestoreAll();
      pinAllRestoreAll();
      var cbar = $('wtbPinColorBar');
      if (cbar) cbar.hidden = true;
      closePinModal();
      return;
    }
    // 모바일에서는 핀 바 자리를 내주려고 도크를 알약으로 접는다
    if (pinIsCompact() && boxOpen) closeBox();
    renderPinLayer();
    positionPinBar();
    if (!pinBarPos) pinBarPos = loadPinBarPos();
    applyPinBarPos();
    showToast('점을 눌러 시작 → 도착 순서로 연결하세요. 같은 점을 두 번 누르면 한 점 표시.', 3200);
    postState();
  }

  function addPinLink(a, b) {
    if (!a || !b || a === b) return;
    var cnt = pinCount();
    if (a > cnt || b > cnt) return;
    pin.items.push({ type: 'link', a: a, b: b });
  }

  function togglePinMark(n) {
    var idx = -1;
    for (var i = 0; i < pin.items.length; i++) {
      if (pin.items[i].type === 'mark' && pin.items[i].n === n) { idx = i; break; }
    }
    if (idx >= 0) pin.items.splice(idx, 1);
    else pin.items.push({ type: 'mark', n: n });
  }

  function onPinDotClick(n) {
    if (!pin.on || !n) return;
    if (pin.sel == null) {
      pin.sel = n;
    } else if (pin.sel === n) {
      pin.sel = null;
      togglePinMark(n);
    } else {
      addPinLink(pin.sel, n);
      pin.sel = null;
    }
    renderPinLayer();
  }

  function removePinItem(idx) {
    if (idx < 0 || idx >= pin.items.length) return;
    pin.items.splice(idx, 1);
    renderPinLayer();
  }

  function pinUndo() {
    if (!pin.items.length) return;
    pin.items.pop();
    pin.sel = null;
    renderPinLayer();
  }

  function pinClear() {
    pin.items = [];
    pin.sel = null;
    pin.zone = null;
    pinColor.locked = null;
    pinColor.hover = null;
    pin.gridX = 0; pin.gridY = 0;
    clearPinGridDragTransform();
    renderPinLayer();
  }

  function pinSummary() {
    var parts = [];
    for (var i = 0; i < pin.items.length; i++) {
      var it = pin.items[i];
      if (it.type === 'link') parts.push(it.a + ' → ' + it.b + ' (' + pinLinkDist(pinArrow(it.a, it.b)).text + ')');
      else if (it.type === 'mark') parts.push('[' + it.n + ']');
    }
    var zs = pinZoneSummary();
    return '수정 핀: ' + parts.join(', ') + (zs ? ' · ' + zs : '');
  }

  function pinFullText() {
    return '[' + contextLabel() + '] ' + pinSummary() + '\n' + location.href;
  }

  function copyImageFromDataUrl(url) {
    return new Promise(function (resolve) {
      try {
        if (!global.navigator || !navigator.clipboard || typeof global.ClipboardItem === 'undefined' || !navigator.clipboard.write) { resolve(false); return; }
        var blob = dataUrlToBlob(url);
        if (!blob) { resolve(false); return; }
        var item = new global.ClipboardItem({ 'image/png': blob });
        navigator.clipboard.write([item]).then(function () { resolve(true); }, function () { resolve(false); });
      } catch (e) { resolve(false); }
    });
  }

  function drawPinAnnotations(ctx, s) {
    var root = $(ROOT_ID);
    var light = !!(root && root.classList.contains('wtb-light'));
    var tiny = pinIsTiny(), ultra = pinIsUltra();
    var c1 = light ? '#D97706' : '#FBBF24';
    var c2 = light ? '#059669' : '#34D399';
    var rad = ultra ? (pinIsCompact() ? 6 : 7) : tiny ? (pinIsCompact() ? 7.5 : 8.5) : 14;
    var i;
    ctx.save();
    ctx.scale(s, s);

    // v1.5 — 닫힌 영역 색 미리보기(잠금 색 또는 현재 호버 색)
    if (pin.on && pin.zone) {
      var zc = pinZoneColor();
      if (zc) {
        var zop = Math.max(0.1, Math.min(1, Number(pinColor.opacity) || 0.35));
        ctx.save();
        ctx.beginPath();
        for (var zi = 0; zi < pin.zone.nodes.length; zi++) {
          var zpt = pinPos(pin.zone.nodes[zi]);
          if (zi === 0) ctx.moveTo(zpt.x, zpt.y); else ctx.lineTo(zpt.x, zpt.y);
        }
        ctx.closePath();
        ctx.lineJoin = 'round';
        if (pinColor.mode === 'text' || pinColor.mode === 'all') {
          ctx.strokeStyle = pinHexRgba(zc, 0.95); ctx.lineWidth = 3; ctx.stroke();
        } else if (pinColor.mode === 'stroke') {
          ctx.fillStyle = pinHexRgba(zc, zop * 0.10); ctx.fill();
          ctx.strokeStyle = pinHexRgba(zc, Math.min(1, zop * 2)); ctx.lineWidth = 4; ctx.stroke();
        } else {
          ctx.fillStyle = pinHexRgba(zc, zop); ctx.fill();
          ctx.strokeStyle = pinHexRgba(zc, Math.min(1, zop + 0.3)); ctx.lineWidth = 1.5; ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 화살표
    for (i = 0; i < pin.items.length; i++) {
      var it = pin.items[i];
      if (it.type !== 'link') continue;
      var g = pinArrow(it.a, it.b);
      var p2d = new Path2D(g.d);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = light ? 'rgba(255,255,255,0.92)' : 'rgba(8,9,12,0.62)';
      ctx.lineWidth = 6.4;
      ctx.stroke(p2d);
      var grd = ctx.createLinearGradient(g.x1, g.y1, g.x2, g.y2);
      grd.addColorStop(0, c1); grd.addColorStop(1, c2);
      ctx.strokeStyle = grd; ctx.lineWidth = 3.2;
      ctx.stroke(p2d);
      var pts = g.pts.split(' ');
      ctx.fillStyle = c2;
      ctx.beginPath();
      for (var pi = 0; pi < pts.length; pi++) {
        var xy = pts[pi].split(',');
        if (pi === 0) ctx.moveTo(Number(xy[0]), Number(xy[1]));
        else ctx.lineTo(Number(xy[0]), Number(xy[1]));
      }
      ctx.closePath(); ctx.fill();
    }

    // 점
    var map = pinStateMaps();
    for (var n = 1; n <= pinCount(); n++) {
      var p = pinPos(n), st = map[n] || {};
      var r = rad * ((tiny && (pin.sel === n || st.src || st.dst || st.mark)) ? 1.5 : 1);
      var fill, stroke, txt;
      if (st.mark) { fill = light ? '#059669' : '#10B981'; stroke = light ? '#065F46' : '#A7F3D0'; txt = light ? '#FFFFFF' : '#04251B'; }
      else if (pin.sel === n) { fill = light ? '#F59E0B' : 'rgba(245,158,11,0.34)'; stroke = light ? '#B45309' : '#FBBF24'; txt = light ? '#1F1302' : '#FEF3C7'; }
      else if (st.dst) { fill = light ? '#D1FAE5' : 'rgba(52,211,153,0.26)'; stroke = light ? '#059669' : '#34D399'; txt = light ? '#065F46' : '#D1FAE5'; }
      else if (st.src) { fill = light ? '#FEF3C7' : 'rgba(251,191,36,0.26)'; stroke = light ? '#D97706' : '#FBBF24'; txt = light ? '#92400E' : '#FDE68A'; }
      else if (light) { fill = tiny ? 'rgba(255,255,255,0.62)' : 'rgba(255,255,255,0.88)'; stroke = tiny ? 'rgba(15,23,42,0.22)' : 'rgba(15,23,42,0.30)'; txt = light ? '#0F172A' : '#0F172A'; }
      else { fill = tiny ? 'rgba(13,14,19,0.46)' : 'rgba(13,14,19,0.60)'; stroke = tiny ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.28)'; txt = tiny ? 'rgba(244,245,247,0.78)' : 'rgba(244,245,247,0.94)'; }
      if (tiny && !(pin.sel === n || st.src || st.dst || st.mark)) ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = fill; ctx.fill();
      ctx.lineWidth = (pin.sel === n || st.src || st.dst || st.mark) ? 2.2 : 1;
      ctx.strokeStyle = stroke; ctx.stroke();
      ctx.fillStyle = txt;
      ctx.font = '700 ' + (ultra ? 6 : (tiny ? (r > 9 ? 8.5 : 7) : 11.5)) + 'px "Pretendard Variable", Pretendard, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(n), p.x, p.y + 0.5);
      ctx.globalAlpha = 1;
    }

    // 태그
    for (i = 0; i < pin.items.length; i++) {
      var tg = pin.items[i];
      var tx, ty, label, mark = false;
      if (tg.type === 'link') {
        var ag = pinArrow(tg.a, tg.b);
        tx = ag.tagX; ty = ag.tagY; label = tg.a + ' → ' + tg.b;
        /* v1.5.2 — 화살표 거리 라벨도 PNG 에 그대로 */
        var dlc = pinDistLayout(tg.a, tg.b, ag);
        ctx.font = '700 10px "Pretendard Variable", Pretendard, -apple-system, sans-serif';
        var dtw = ctx.measureText(dlc.text).width;
        var dpw = dtw + 16, dph = 18;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(dlc.x - dpw / 2, dlc.y - dph / 2, dpw, dph, dph / 2); else ctx.rect(dlc.x - dpw / 2, dlc.y - dph / 2, dpw, dph);
        ctx.fillStyle = light ? 'rgba(255, 255, 255, 0.95)' : 'rgba(13, 14, 19, 0.80)';
        ctx.fill();
        ctx.strokeStyle = light ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255, 255, 255, 0.16)';
        ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = light ? '#0F172A' : '#E2E8F0';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(dlc.text, dlc.x, dlc.y + 0.5);
      } else if (tg.type === 'mark') {
        var mp = pinPos(tg.n);
        tx = mp.x + (ultra ? 16 : tiny ? 20 : 27); ty = mp.y + (ultra ? -14 : tiny ? -17 : -23); label = '[' + tg.n + ']'; mark = true;
      } else continue;
      ctx.font = '700 11.5px "Pretendard Variable", Pretendard, -apple-system, sans-serif';
      var tw = ctx.measureText(label).width;
      var pw = tw + 18, ph = mark ? 22 : 24;
      var rx = tx - pw / 2, ry = ty - ph / 2;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(rx, ry, pw, ph, ph / 2); else ctx.rect(rx, ry, pw, ph);
      if (mark) { ctx.fillStyle = '#059669'; ctx.fill(); ctx.strokeStyle = light ? '#065F46' : 'rgba(167,243,208,0.55)'; }
      else { ctx.fillStyle = light ? 'rgba(255,255,255,0.95)' : 'rgba(13,14,19,0.88)'; ctx.fill(); ctx.strokeStyle = light ? 'rgba(15,23,42,0.14)' : 'rgba(255,255,255,0.18)'; }
      ctx.lineWidth = 1; ctx.stroke();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (mark) ctx.fillStyle = '#FFFFFF';
      else ctx.fillStyle = light ? '#0F172A' : '#F8FAFC';
      ctx.fillText(label, tx, ty + 0.5);
    }
    ctx.restore();
  }

  function buildPinAnnotated() {
    return new Promise(function (resolve, reject) {
      var rootEl = document.body || document.documentElement;
      captureDomToPng(rootEl, { maxHeight: 5200 }).then(function (dataUrl) {
        loadImage(dataUrl).then(function (im) {
          if (!im) { resolve(null); return; }
          try {
            var vw = global.innerWidth || 1440, vh = global.innerHeight || 900;
            var scale = im.width / Math.max(1, Math.round(rootEl.getBoundingClientRect().width || vw));
            var sy = Math.round((global.pageYOffset || global.scrollY || 0) * scale);
            var sh = Math.min(im.height - sy, Math.round(vh * scale));
            if (sh <= 0) { resolve(dataUrl); return; }
            var out = document.createElement('canvas');
            out.width = im.width; out.height = sh;
            var ctx = out.getContext('2d');
            ctx.drawImage(im, 0, sy, im.width, sh, 0, 0, im.width, sh);
            drawPinAnnotations(ctx, scale);
            resolve(out.toDataURL('image/png'));
          } catch (e) { resolve(dataUrl); }
        });
      }).catch(reject);
    });
  }

  function closePinModal() {
    var m = $('wtbPinModal');
    if (m) m.hidden = true;
    pin.modal = false;
  }

  function pinCopy() {
    if (!pin.items.length) { showToast('먼저 점을 눌러 연결하거나 표시해 주세요', 2200); return; }
    var text = pinFullText();
    var ta = $('wtbPinSummary'), img = $('wtbPinShot'), empty = $('wtbPinShotEmpty');
    var cb = $('wtbPinCopyImgBtn'), sb = $('wtbPinSaveImgBtn');
    if (ta) ta.value = text;
    if (img) { img.hidden = true; img.removeAttribute('src'); }
    if (empty) empty.hidden = true;
    if (cb) cb.hidden = true;
    if (sb) sb.hidden = true;
    pin.lastPng = '';
    var modal = $('wtbPinModal');
    if (modal) modal.hidden = false;
    pin.modal = true;

    copyText(text).then(function (ok) {
      showToast(ok ? '핀 요약 문구를 복사했어요' : '복사가 안 돼요. 아래 문구를 직접 복사해 주세요.', 2400);
    });

    buildPinAnnotated().then(function (url) {
      if (!url) { if (empty) empty.hidden = false; return; }
      if (img) { img.src = url; img.hidden = false; }
      if (cb) cb.hidden = false;
      if (sb) sb.hidden = false;
      pin.lastPng = url;
      copyImageFromDataUrl(url).then(function (ok) {
        if (ok) showToast('문구 + PNG 복사 완료! 피클 채팅에 붙여넣어 주세요.', 3200);
      });
    }).catch(function () { if (empty) empty.hidden = false; });
  }

  function pinCopyText() {
    var ta = $('wtbPinSummary');
    var text = ta ? ta.value : pinFullText();
    copyText(text).then(function (ok) { showToast(ok ? '요약 문구를 복사했어요' : '문구 복사에 실패했어요', 2000); });
  }

  function pinCopyImg() {
    if (!pin.lastPng) return;
    copyImageFromDataUrl(pin.lastPng).then(function (ok) {
      showToast(ok ? 'PNG 이미지를 복사했어요' : '이 브라우저에서는 이미지 복사를 지원하지 않아요. PNG 저장을 눌러 주세요.', 2600);
    });
  }

  function pinSaveImg() {
    if (!pin.lastPng) return;
    triggerDownload(pin.lastPng, '수정핀_' + capStamp() + '.png');
    showToast('PNG 파일로 저장했어요', 1800);
  }

  function bindEvents() {
    var pill = $('wtbPill');
    var hideBtn = $('wtbHideBtn');
    if (pill) pill.addEventListener('click', onPillClick);
    if (hideBtn) hideBtn.addEventListener('click', closeBox);
    var popBtn = $('wtbPopBtn');
    if (popBtn) popBtn.addEventListener('click', function () {
      if (isPopupCapable() && tryOpenPopup()) { closeBox(); return; }
      showToast('팝업이 차단되어 이 화면 안에서 열었어요', 2600);
    });

    var urlBtn = $('wtbUrlBtn');
    var ideaBtn = $('wtbIdeaBtn');
    var capBtn = $('wtbCapBtn');
    var recBtn = $('wtbRecBtn');
    var livePenBtn = $('wtbLivePenBtn');
    var liveUndoBtn = $('wtbLiveUndoBtn');
    var liveClearBtn = $('wtbLiveClearBtn');
    var liveCloseBtn = $('wtbLiveCloseBtn');
    var liveBar = $('wtbLiveBar');
    if (urlBtn) urlBtn.addEventListener('click', openUrlModal);
    if (ideaBtn) ideaBtn.addEventListener('click', function () { openCapture('idea'); });
    if (capBtn) capBtn.addEventListener('click', function () { openCapture('capture'); });
    if (recBtn) recBtn.addEventListener('click', toggleRecord);
    if (livePenBtn) livePenBtn.addEventListener('click', function () { setLivePen(!live.on); });

    // 핀 (v1.4.1)
    var pinBtn = $('wtbPinBtn');
    if (pinBtn) pinBtn.addEventListener('click', function () { setPinMode(!pin.on); });
    var pinLayerEl = $('wtbPinLayer');
    if (pinLayerEl) pinLayerEl.addEventListener('click', function (ev) {
      var rm = ev.target && ev.target.closest ? ev.target.closest('[data-wtb-pin-rm]') : null;
      if (rm) { removePinItem(Number(rm.getAttribute('data-wtb-pin-rm'))); return; }
      var d = ev.target && ev.target.closest ? ev.target.closest('[data-wtb-pin]') : null;
      if (d) onPinDotClick(Number(d.getAttribute('data-wtb-pin')));
    });
    var pinBarEl = $('wtbPinBar');
    if (pinBarEl) pinBarEl.addEventListener('click', function (ev) {
      var db = ev.target && ev.target.closest ? ev.target.closest('[data-wtb-pin-density]') : null;
      if (!db) return;
      var dv = Number(db.getAttribute('data-wtb-pin-density')) || 24;
      if (dv === pinDensity()) return;
      pin.density = dv;
      pin.items = [];
      pin.sel = null;
      pin.zone = null;
      pinColor.locked = null;
      pinColor.hover = null;
      renderPinLayer();
      showToast('점 밀도 ' + dv + '개 — 번호가 새로 매겨져 표시를 지웠어요.', 2200);
    });
    if (pinBarEl) {
      pinBarEl.addEventListener('pointerdown', function (ev) {
        if (ev.button != null && ev.button !== 0) return;
        var t = ev.target;
        if (t && t.closest && t.closest('button')) return; /* 버튼 클릭은 그대로 */
        var r = pinBarEl.getBoundingClientRect();
        pinBarDrag.active = true; pinBarDrag.id = ev.pointerId; pinBarDrag.moved = false;
        pinBarDrag.dx = ev.clientX - r.left; pinBarDrag.dy = ev.clientY - r.top;
        pinBarPos = { x: r.left, y: r.top };
        try { pinBarEl.setPointerCapture(ev.pointerId); } catch (e) {}
        pinBarEl.classList.add('is-dragging');
        ev.preventDefault();
      });
      pinBarEl.addEventListener('pointermove', function (ev) {
        if (!pinBarDrag.active || ev.pointerId !== pinBarDrag.id) return;
        pinBarDrag.moved = true;
        pinBarPos = clampPinBarPos(ev.clientX - pinBarDrag.dx, ev.clientY - pinBarDrag.dy);
        applyPinBarPos();
      });
      var endPinBarDrag = function (ev) {
        if (!pinBarDrag.active || (ev && ev.pointerId !== pinBarDrag.id)) return;
        pinBarDrag.active = false; pinBarDrag.id = null;
        pinBarEl.classList.remove('is-dragging');
        if (pinBarDrag.moved && pinBarPos) {
          try { if (global.localStorage) localStorage.setItem(PIN_BAR_POS_KEY, JSON.stringify(pinBarPos)); } catch (e) {}
        }
      };
      pinBarEl.addEventListener('pointerup', endPinBarDrag);
      pinBarEl.addEventListener('pointercancel', endPinBarDrag);
      pinBarEl.addEventListener('lostpointercapture', endPinBarDrag);
    }
    // v1.5.1 — 전체 핀 격자 통째 드래그: 점이 아닌 빈 공간(오버레이)을 잡고 끌면 모든 점·화살표·태그·영역이 함께 이동
    var pinOverlayEl = $('wtbPinOverlay');
    if (pinOverlayEl) {
      pinOverlayEl.addEventListener('pointerdown', function (ev) {
        if (!pin.on) return;
        if (ev.button != null && ev.button !== 0) return;
        var t = ev.target;
        if (t && t.closest && t.closest('.wtb-pin-dot, #wtbPinBar, #wtbPinColorBar, [data-wtb-pin-rm]')) return;
        pinGridDrag.active = true; pinGridDrag.id = ev.pointerId; pinGridDrag.moved = false;
        pinGridDrag.sx = ev.clientX; pinGridDrag.sy = ev.clientY;
        pinGridDrag.startGx = pin.gridX; pinGridDrag.startGy = pin.gridY;
        try { pinOverlayEl.setPointerCapture(ev.pointerId); } catch (e) {}
        ev.preventDefault();
      });
      pinOverlayEl.addEventListener('pointermove', function (ev) {
        if (!pinGridDrag.active || ev.pointerId !== pinGridDrag.id) return;
        var dx = ev.clientX - pinGridDrag.sx, dy = ev.clientY - pinGridDrag.sy;
        if (!pinGridDrag.moved) {
          if (Math.sqrt(dx * dx + dy * dy) < 4) return; /* 4px 미만은 클릭 — 격자를 움직이지 않는다 */
          pinGridDrag.moved = true;
          pinOverlayEl.classList.add('is-dragging');
        }
        var gc = clampPinGridOffset(pinGridDrag.startGx + dx, pinGridDrag.startGy + dy);
        pin.gridX = gc.x; pin.gridY = gc.y;
        applyPinGridDragTransform();
        syncPinBar();
      });
      var endPinGridDrag = function (ev) {
        if (!pinGridDrag.active || (ev && ev.pointerId !== pinGridDrag.id)) return;
        pinGridDrag.active = false; pinGridDrag.id = null;
        pinOverlayEl.classList.remove('is-dragging');
        if (pinGridDrag.moved) {
          pinGridDrag.moved = false;
          renderPinLayer();
          if (pinGridMoved()) showToast('핀 격자 이동 (' + pin.gridX + ', ' + pin.gridY + ')px — ↺ 로 원위치', 1900);
        }
      };
      pinOverlayEl.addEventListener('pointerup', endPinGridDrag);
      pinOverlayEl.addEventListener('pointercancel', endPinGridDrag);
      pinOverlayEl.addEventListener('lostpointercapture', endPinGridDrag);
    }
    var pinGridResetBtn = $('wtbPinGridResetBtn');
    if (pinGridResetBtn) pinGridResetBtn.addEventListener('click', function () {
      if (!pinGridMoved()) return;
      resetPinGridOffset(true);
    });
    // v1.5 미리보기 — 닫힌 영역 컬러 스트립 (호버 = 실시간 미리보기 · 클릭 = 색 잠금)
    var pinColorBar = $('wtbPinColorBar');
    if (pinColorBar) {
      var swEls = pinColorBar.querySelectorAll('[data-wtb-pcb-hex]');
      for (var sci = 0; sci < swEls.length; sci++) {
        (function (el) {
          var hx = el.getAttribute('data-wtb-pcb-hex');
          el.addEventListener('pointerenter', function (ev) { if (ev.pointerType === 'touch') return; pinColorHover(hx); });
          el.addEventListener('pointerleave', function () { pinColorHover(null); });
          el.addEventListener('focus', function () { pinColorHover(hx); });
          el.addEventListener('blur', function () { pinColorHover(null); });
          el.addEventListener('click', function () { pinColorToggleLock(hx); });
        })(swEls[sci]);
      }
      pinColorBar.addEventListener('click', function (ev) {
        var mb = ev.target && ev.target.closest ? ev.target.closest('[data-wtb-pcb-mode]') : null;
        if (mb) pinColorSetMode(mb.getAttribute('data-wtb-pcb-mode'));
      });
      var opSlider = $('wtbPinColorOpacity');
      if (opSlider) opSlider.addEventListener('input', function () { pinColorSetOpacity(opSlider.value); });
      var picker = $('wtbPinColorPick');
      if (picker) {
        picker.addEventListener('input', function () { pinColor.picker = pinHexUp(picker.value); pinColor.hover = pinColor.picker; syncPinColorUI(); });
        picker.addEventListener('change', function () {
          pinColor.picker = pinHexUp(picker.value);
          pinColor.locked = pinColor.picker;
          pinColor.hover = null;
          syncPinColorUI();
          var plain = pinColor.mode === 'text' || pinColor.mode === 'all';
          showToast(pinColorLockName() + ' 잠금: ' + pinColor.locked + (plain ? '' : ' (' + Math.round(pinColor.opacity * 100) + '%)'), 2200);
        });
      }
    }
    var pinUndoBtn = $('wtbPinUndoBtn');
    if (pinUndoBtn) pinUndoBtn.addEventListener('click', pinUndo);
    var pinClearBtn = $('wtbPinClearBtn');
    if (pinClearBtn) pinClearBtn.addEventListener('click', pinClear);
    var pinCopyBtn = $('wtbPinCopyBtn');
    if (pinCopyBtn) pinCopyBtn.addEventListener('click', pinCopy);
    var pinCloseBtn = $('wtbPinCloseBtn');
    if (pinCloseBtn) pinCloseBtn.addEventListener('click', function () { setPinMode(false); });
    var pinCopyTextBtn = $('wtbPinCopyTextBtn');
    if (pinCopyTextBtn) pinCopyTextBtn.addEventListener('click', pinCopyText);
    var pinCopyImgBtn = $('wtbPinCopyImgBtn');
    if (pinCopyImgBtn) pinCopyImgBtn.addEventListener('click', pinCopyImg);
    var pinSaveImgBtn = $('wtbPinSaveImgBtn');
    if (pinSaveImgBtn) pinSaveImgBtn.addEventListener('click', pinSaveImg);
    var pinModalEl = $('wtbPinModal');
    if (pinModalEl) pinModalEl.addEventListener('click', function (ev) {
      if (ev.target === pinModalEl) closePinModal();
    });
    if (!pinDocBound) {
      pinDocBound = true;
      document.addEventListener('pointermove', function (ev) {
        if (!pin.on || pin.sel == null) return;
        if (pinGridDrag.active) return;
        pin.move = { x: ev.clientX, y: ev.clientY };
        updatePinPreview(ev.clientX, ev.clientY);
      });
      global.addEventListener('resize', function () {
        if (pin.on) {
          var gc = clampPinGridOffset(pin.gridX, pin.gridY);
          pin.gridX = gc.x; pin.gridY = gc.y;
          renderPinLayer(); positionPinBar(); applyPinBarPos();
        }
      });
      document.addEventListener('keydown', function (ev) {
        if (ev.key !== 'Escape' || !pin.on) return;
        var pm = $('wtbPinModal');
        if (pm && !pm.hidden) { closePinModal(); return; }
        if (pin.sel != null) { pin.sel = null; pin.move = null; renderPinLayer(); }
      });
    }
    if (liveUndoBtn) liveUndoBtn.addEventListener('click', function () {
      if (!live.strokes.length) return;
      live.strokes.pop();
      redrawLive();
      syncLiveUndoUI();
      postState();
    });
    if (liveClearBtn) liveClearBtn.addEventListener('click', clearLiveInk);
    if (liveCloseBtn) liveCloseBtn.addEventListener('click', function () { setLivePen(false); });
    if (liveBar) liveBar.addEventListener('click', function (ev) {
      var sw = ev.target && ev.target.closest ? ev.target.closest('[data-wtb-live-color]') : null;
      if (sw) setLiveColor(sw.getAttribute('data-wtb-live-color'));
    });

    // URL 모달
    var urlInput = $('wtbUrlInput');
    if (urlInput) urlInput.addEventListener('input', checkUrl);
    var urlSubmit = $('wtbUrlSubmit');
    if (urlSubmit) urlSubmit.addEventListener('click', sendUrlRequest);
    var chips = $('wtbUrlChips');
    if (chips) chips.addEventListener('click', function (ev) {
      var b = ev.target && ev.target.closest ? ev.target.closest('[data-wtb-example]') : null;
      if (!b) return;
      var inp = $('wtbUrlInput');
      if (inp) inp.value = b.getAttribute('data-wtb-example') || '';
      checkUrl();
    });

    // 캡처 모달
    var capPenBtn = $('wtbCapPenBtn');
    if (capPenBtn) capPenBtn.addEventListener('click', function () { setCapPen(!cap.penOn); });
    var capUndo = $('wtbCapUndo');
    if (capUndo) capUndo.addEventListener('click', function () {
      if (!cap.strokes.length) return;
      cap.strokes.pop();
      redrawCap();
      syncCapUndoUI();
    });
    var capUndoBar = $('wtbCapUndoBar');
    if (capUndoBar) capUndoBar.addEventListener('click', function () {
      if (!cap.strokes.length) return;
      cap.strokes.pop();
      redrawCap();
      syncCapUndoUI();
    });
    var capClear = $('wtbCapClear');
    if (capClear) capClear.addEventListener('click', function () { cap.strokes = []; redrawCap(); syncCapUndoUI(); });
    var capCopy = $('wtbCapCopy');
    if (capCopy) capCopy.addEventListener('click', capCopyRequest);
    var capDl = $('wtbCapDl');
    if (capDl) capDl.addEventListener('click', capDownload);
    var capSend = $('wtbCapSendBooster');
    if (capSend) capSend.addEventListener('click', sendCapToBooster);
    var capModal = $('wtbCapModal');
    if (capModal) capModal.addEventListener('click', function (ev) {
      if (ev.target === capModal) closeCapModal();
      var tb = ev.target && ev.target.closest ? ev.target.closest('[data-wtb-cap-tool]') : null;
      if (tb) {
        cap.tool = tb.getAttribute('data-wtb-cap-tool') || 'free';
        var all = capModal.querySelectorAll('[data-wtb-cap-tool]');
        for (var i = 0; i < all.length; i++) all[i].classList.toggle('wtb-btn-primary', all[i] === tb);
      }
      var sw = ev.target && ev.target.closest ? ev.target.closest('[data-wtb-cap-color]') : null;
      if (sw) {
        cap.color = sw.getAttribute('data-wtb-cap-color') || '#EF4444';
        var allS = capModal.querySelectorAll('[data-wtb-cap-color]');
        for (var j = 0; j < allS.length; j++) allS[j].classList.toggle('is-on', allS[j] === sw);
      }
    });

    // 녹화 모달
    var recPenBtn = $('wtbRecPenBtn');
    if (recPenBtn) recPenBtn.addEventListener('click', function () { setRecPen(!rec.penOn); });
    var recUndo = $('wtbRecUndo');
    if (recUndo) recUndo.addEventListener('click', function () {
      if (!rec.strokes.length) return;
      rec.strokes.pop();
      redrawRecOverlay();
      syncRecUndoUI();
    });
    var recUndoBar = $('wtbRecUndoBar');
    if (recUndoBar) recUndoBar.addEventListener('click', function () {
      if (!rec.strokes.length) return;
      rec.strokes.pop();
      redrawRecOverlay();
      syncRecUndoUI();
    });
    var recClear = $('wtbRecClear');
    if (recClear) recClear.addEventListener('click', function () { rec.strokes = []; redrawRecOverlay(); syncRecUndoUI(); });
    var recCopy = $('wtbRecCopy');
    if (recCopy) recCopy.addEventListener('click', recCopyRequest);
    var recDl = $('wtbRecDl');
    if (recDl) recDl.addEventListener('click', recDownload);
    var recModal = $('wtbRecModal');
    if (recModal) recModal.addEventListener('click', function (ev) {
      if (ev.target === recModal) closeRecModal();
      var tb = ev.target && ev.target.closest ? ev.target.closest('[data-wtb-rec-tool]') : null;
      if (tb) {
        rec.tool = tb.getAttribute('data-wtb-rec-tool') || 'free';
        var all = recModal.querySelectorAll('[data-wtb-rec-tool]');
        for (var i = 0; i < all.length; i++) all[i].classList.toggle('wtb-btn-primary', all[i] === tb);
      }
      var sw = ev.target && ev.target.closest ? ev.target.closest('[data-wtb-rec-color]') : null;
      if (sw) {
        rec.color = sw.getAttribute('data-wtb-rec-color') || '#EF4444';
        var allS = recModal.querySelectorAll('[data-wtb-rec-color]');
        for (var j = 0; j < allS.length; j++) allS[j].classList.toggle('is-on', allS[j] === sw);
      }
    });

    // 공용 닫기 버튼 + 바깥 클릭 + ESC
    var root = $(ROOT_ID);
    if (root) root.addEventListener('click', function (ev) {
      var c = ev.target && ev.target.closest ? ev.target.closest('[data-wtb-close]') : null;
      if (!c) return;
      var kind = c.getAttribute('data-wtb-close');
      if (kind === 'url') closeUrlModal();
      else if (kind === 'cap') closeCapModal();
      else if (kind === 'rec') closeRecModal();
      else if (kind === 'pin') closePinModal();
      else if (kind === 'box') closeBox();
    });
    if (root) root.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') {
        var capM = $('wtbCapModal'), recM = $('wtbRecModal'), urlM = $('wtbUrlModal');
        if (recM && !recM.hidden) { closeRecModal(); ev.stopPropagation(); }
        else if (capM && !capM.hidden) { closeCapModal(); ev.stopPropagation(); }
        else if (urlM && !urlM.hidden) { closeUrlModal(); ev.stopPropagation(); }
        else if (live.on) { setLivePen(false); ev.stopPropagation(); }
      }
    });

    // 펜 캔버스 바인딩
    bindDraw('wtbCapCanvas', function () {
      return {
        active: cap.penOn, color: cap.color, tool: cap.tool,
        cur: cap.cur, setCur: function (v) { cap.cur = v; },
        push: function (v) { cap.strokes.push(v); syncCapUndoUI(); }
      };
    }, redrawCap);

    bindDraw('wtbRecCanvas', function () {
      return {
        active: rec.penOn, color: rec.color, tool: rec.tool,
        cur: rec.cur, setCur: function (v) { rec.cur = v; },
        push: function (v) { rec.strokes.push(v); syncRecUndoUI(); }
      };
    }, redrawRecOverlay);

    bindDraw('wtbLiveCanvas', function () {
      return {
        active: live.on, color: live.color, tool: 'free',
        cur: live.cur, setCur: function (v) { live.cur = v; },
        push: function (v) { live.strokes.push(v); syncLiveUndoUI(); postState(); }
      };
    }, redrawLive);

    bindBoxDrag();
  }

  /* ── 테마(다크/라이트) 동기화 ─────────────────────────────────────────── */
  var themeObs = null;

  function detectLightTheme() {
    try {
      var de = document.documentElement, b = document.body;
      var t = (de.getAttribute('data-theme') || '').toLowerCase();
      if (t === 'light') return true;
      if (t === 'dark') return false;
      if (de.classList.contains('light-mode') || de.classList.contains('theme-light') || de.classList.contains('light')) return true;
      if (de.classList.contains('dark-mode') || de.classList.contains('theme-dark') || de.classList.contains('dark')) return false;
      if (b && (b.classList.contains('light-mode') || b.classList.contains('theme-light'))) return true;
      if (b && (b.classList.contains('dark-mode') || b.classList.contains('theme-dark'))) return false;
      if (cfg.site === 'redmaai' || cfg.site === 'boosteron') return false;
      if (cfg.site === 'wonilpro' || cfg.site === 'wonilspace') return true;
      return !!(global.matchMedia && global.matchMedia('(prefers-color-scheme: light)').matches);
    } catch (e) { return false; }
  }

  function syncTheme() {
    var root = $(ROOT_ID);
    if (!root) return;
    root.classList.toggle('wtb-light', detectLightTheme());
  }

  function bindThemeWatch() {
    syncTheme();
    if (themeObs || typeof MutationObserver === 'undefined') return;
    themeObs = new MutationObserver(syncTheme);
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
    if (document.body) themeObs.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    try {
      var mq = global.matchMedia && global.matchMedia('(prefers-color-scheme: light)');
      if (mq && mq.addEventListener) mq.addEventListener('change', syncTheme);
    } catch (e) {}
  }

  /* ════════════════════════════════════════════════════════════════════════
   * v1.6.0 — 별도 팝업 창 분리 (새로고침·이동에도 도구 창·녹화 유지)
   *   · pc 에서 🧰 도구 열기(또는 독 안 '↗ 창 분리') → window.open('', 'wonil_toolbox_win')
   *     같은 origin about:blank 창에 CSS·HTML·런타임을 그대로 주입 (추가 HTML 파일 없음)
   *   · 팝업 ↔ 메인 양방향은 BroadcastChannel('wonil-toolbox-sync')
   *   · 🔴 영상 수정은 팝업 창 안에서 getDisplayMedia 로 녹화 → 메인을 F5 해도 안 끊긴다
   *   · 팝업 차단·모바일 → 기존 인라인 독 + localStorage 열림 상태 복원
   * ════════════════════════════════════════════════════════════════════════ */
  function isPopupCapable() {
    if (isTouchDevice()) return false;
    return (global.innerWidth || 0) > 640;
  }

  function setPopupAlive(on) {
    popupAlive = !!on;
  }

  function onPillClick() {
    if (!mounted) return;
    if (isPopupCapable()) {
      if (popupAlive) { focusPopup(); return; }
      if (tryOpenPopup()) return;
      safeLSSet(POPUP_BLOCKED_KEY, '1');
      showToast('팝업이 차단되어 이 화면 안에서 열었어요', 2600);
      openBox();
      return;
    }
    openBox();
  }

  function focusPopup() {
    var w = popupWin;
    try { if (w && w.closed) w = null; } catch (e) { w = null; }
    if (w) { try { w.focus(); } catch (e) {} return; }
    if (!popupAlive) return;
    var w2 = null;
    try { w2 = global.open('', POPUP_NAME); } catch (e) { w2 = null; }
    if (!w2) return;
    try {
      var okDoc = false;
      try { okDoc = !!(w2.WTB_POPUP && w2.WTB_POPUP.tab === tabId); } catch (e) { okDoc = false; }
      if (!okDoc) {
        w2.document.open();
        w2.document.write(buildPopupDoc());
        w2.document.close();
      }
      popupWin = w2;
      if (w2.WTB_POPUP && typeof w2.WTB_POPUP.kick === 'function') w2.WTB_POPUP.kick();
      w2.focus();
    } catch (e) {}
  }

  function startPopupWatch() {
    if (popupWatch) return;
    popupWatch = setInterval(function () {
      if (!mounted) return;
      if (popupWin) {
        var closed = false;
        try { closed = popupWin.closed; } catch (e) { closed = true; }
        if (closed) { popupWin = null; lastPopupSeen = 0; setPopupAlive(false); }
      }
      if (popupAlive && lastPopupSeen && Date.now() - lastPopupSeen > 4500) setPopupAlive(false);
    }, 1000);
  }

  function initSync() {
    if (syncCh || typeof BroadcastChannel === 'undefined') return;
    try {
      syncCh = new BroadcastChannel(SYNC_CHANNEL);
      syncCh.onmessage = function (ev) {
        var d = ev.data || {};
        if (!d || d.from !== 'popup') return;
        if (d.tab && d.tab !== tabId) return;   /* 다른 탭이 연 팝업은 무시 */
        lastPopupSeen = Date.now();
        if (!popupAlive) setPopupAlive(true);
        startPopupWatch();
        if (d.type === 'ping') {
          postState();
        } else if (d.type === 'cmd') {
          runPopupCmd(d);
          postState();
        } else if (d.type === 'popup-closing') {
          setPopupAlive(false);
          popupWin = null;
        }
      };
    } catch (e) { syncCh = null; }
  }

  function closeSync(deny) {
    var wasAlive = popupAlive || !!popupWin;
    if (syncCh) {
      try { if (deny) syncCh.postMessage({ from: 'main', type: 'denied', tab: tabId }); } catch (e) {}
      try { syncCh.close(); } catch (e) {}
      syncCh = null;
    }
    setPopupAlive(false);
    if (deny && wasAlive) {
      /* 팝업에도 denied 가 가지만, 메인을 새로고침한 뒤라 메인 핸들이 없어도 이름으로 찾아 직접 닫는다 */
      var w = popupWin;
      try { if (w && w.closed) w = null; } catch (e) { w = null; }
      if (!w) { try { w = global.open('', POPUP_NAME); } catch (e) { w = null; } }
      if (w) {
        try { if (w.WTB_POPUP && w.WTB_POPUP.tab === tabId && !w.closed) w.close(); } catch (e) {}
      }
    }
    if (popupWin) {
      try { if (!popupWin.closed) popupWin.close(); } catch (e) {}
      popupWin = null;
    }
    if (popupWatch) { clearInterval(popupWatch); popupWatch = null; }
  }

  function popupStatePayload() {
    return {
      pin: !!pin.on,
      live: !!live.on,
      liveColor: live.color || '#EF4444',
      liveStrokes: live.strokes ? live.strokes.length : 0,
      light: detectLightTheme(),
      url: String(global.location ? location.href : ''),
      label: contextLabel()
    };
  }

  function postState() {
    if (!syncCh) return;
    try { syncCh.postMessage({ from: 'main', type: 'state', tab: tabId, state: popupStatePayload() }); } catch (e) {}
  }

  function runPopupCmd(d) {
    if (!mounted || !allowed) return;
    var c = d && d.cmd;
    if (c === 'url') openUrlModal();
    else if (c === 'idea') openCapture('idea');
    else if (c === 'capture') openCapture('capture');
    else if (c === 'pin') setPinMode(!pin.on);
    else if (c === 'pen') setLivePen(!live.on);
    else if (c === 'live-color') setLiveColor(d.hex);
    else if (c === 'live-undo') {
      if (live.strokes.length) { live.strokes.pop(); redrawLive(); syncLiveUndoUI(); }
    }
    else if (c === 'live-clear') clearLiveInk();
    else if (c === 'live-off') setLivePen(false);
    if (c === 'url' || c === 'idea' || c === 'capture' || c === 'pin') {
      try { global.focus(); } catch (e) {}
    }
  }

  function tryOpenPopup() {
    if (!mounted || !allowed) return false;
    if (!isPopupCapable()) return false;
    var w = null;
    try {
      var sw = (global.screen && global.screen.availWidth) || 1440;
      var sh = (global.screen && global.screen.availHeight) || 900;
      var left = Math.max(0, Math.round((sw - POPUP_W) / 2));
      var top = Math.max(0, Math.round((sh - POPUP_H) / 2));
      w = global.open('', POPUP_NAME, 'popup=yes,width=' + POPUP_W + ',height=' + POPUP_H + ',left=' + left + ',top=' + top);
    } catch (e) { w = null; }
    if (!w) return false;   /* 팝업 차단 → 호출한 곳에서 인라인 폴백 */
    popupWin = w;
    try {
      var sameTab = false;
      try { sameTab = !!(w.WTB_POPUP && w.WTB_POPUP.tab === tabId); } catch (e) {}
      if (!sameTab) {
        w.document.open();
        w.document.write(buildPopupDoc());
        w.document.close();
      }
      if (w.WTB_POPUP && typeof w.WTB_POPUP.kick === 'function') w.WTB_POPUP.kick();
    } catch (e) {
      try { w.close(); } catch (e2) {}
      popupWin = null;
      return false;
    }
    lastPopupSeen = Date.now();
    safeLSSet(POPUP_BLOCKED_KEY, '0');
    setPopupAlive(true);
    startPopupWatch();
    try { w.focus(); } catch (e) {}
    return true;
  }

  /* 팝업 창 안에서 실행되는 자기완결 런타임 — toString() 으로 팝업 문서에 주입한다.
     바깥 스코프 변수를 쓰지 않는다 (cfg 인자만 받는다). */
  function popupRuntime(cfg) {
    'use strict';
    var ch = null;
    try { ch = new BroadcastChannel(cfg.channel); } catch (e) { ch = null; }
    var $ = function (id) { return document.getElementById(id); };
    var root = $('wtbRoot'), body = document.body;
    var lastMain = 0, lastState = {}, toastTimer = null;
    var rec = { on: false, mr: null, stream: null, chunks: [], timer: null, start: 0, url: '', mime: '', busy: false };

    function toast(msg, ms) {
      var el = $('wtbToast'); if (!el) return;
      el.textContent = msg; el.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { el.classList.remove('show'); }, ms || 2400);
    }
    function post(o) { o = o || {}; o.from = 'popup'; o.tab = cfg.tab; if (ch) { try { ch.postMessage(o); } catch (e) {} } }
    function setConn(on) { var el = $('wtbConn'); if (el) el.setAttribute('data-state', on ? 'on' : 'off'); }
    function p2(n) { return (n < 10 ? '0' : '') + n; }
    function stamp() { var d = new Date(); return d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + '-' + p2(d.getHours()) + p2(d.getMinutes()) + p2(d.getSeconds()); }

    function fit() {
      var bar = $('wtbBar'); if (!bar) return;
      var modal = $('wtbPopRecModal');
      if (modal && !modal.hidden) { bar.style.transform = ''; return; }
      bar.style.transform = 'none';
      var r = bar.getBoundingClientRect();
      var s = Math.min(1, (window.innerWidth - 12) / Math.max(1, r.width), (window.innerHeight - 12) / Math.max(1, r.height));
      bar.style.transform = s < 0.995 ? 'scale(' + s.toFixed(4) + ')' : '';
    }

    function applyState(st) {
      st = st || {};
      lastState = st;
      var pen = $('wtbPopPen'), pin = $('wtbPopPin'), bar = $('wtbLiveBar');
      if (pen) { pen.classList.toggle('is-on', !!st.live); pen.setAttribute('aria-pressed', st.live ? 'true' : 'false'); }
      if (pin) { pin.classList.toggle('is-on', !!st.pin); pin.setAttribute('aria-pressed', st.pin ? 'true' : 'false'); }
      if (bar) bar.hidden = !st.live;
      if (st.live) {
        var sws = document.querySelectorAll('#wtbLiveBar [data-wtb-live-color]');
        for (var i = 0; i < sws.length; i++) {
          var on = sws[i].getAttribute('data-wtb-live-color') === (st.liveColor || '#EF4444');
          sws[i].classList.toggle('is-on', on);
          sws[i].setAttribute('aria-pressed', on ? 'true' : 'false');
        }
        var ub = $('wtbPopLiveUndo');
        if (ub) { var n = st.liveStrokes || 0; ub.style.opacity = n > 0 ? '1' : '0.55'; ub.setAttribute('aria-disabled', n > 0 ? 'false' : 'true'); }
      }
      var light = !!st.light;
      if (root) root.classList.toggle('wtb-light', light);
      body.classList.toggle('wtb-light', light);
      fit();
    }

    if (ch) {
      ch.onmessage = function (ev) {
        var d = ev.data || {};
        if (!d || d.from !== 'main') return;
        if (d.tab && d.tab !== cfg.tab) return;
        lastMain = Date.now();
        setConn(true);
        if (d.type === 'state' && d.state) applyState(d.state);
        else if (d.type === 'denied') { try { window.close(); } catch (e) {} }
      };
    }

    window.WTB_POPUP = {
      version: cfg.version,
      tab: cfg.tab,
      kick: function () { post({ type: 'ping' }); }
    };

    setInterval(function () {
      post({ type: 'ping' });
      if (!lastMain || Date.now() - lastMain > 3200) setConn(false);
    }, 1000);
    post({ type: 'ping' });

    window.addEventListener('resize', fit);
    window.addEventListener('pagehide', function () {
      if (rec.timer) { clearInterval(rec.timer); rec.timer = null; }
      try { if (rec.mr && rec.mr.state !== 'inactive') rec.mr.stop(); } catch (e) {}
      stopTracks();
      post({ type: 'popup-closing' });
    });

    function cmd(c, extra) {
      var o = { type: 'cmd', cmd: c };
      if (extra) for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) o[k] = extra[k];
      post(o);
    }
    function bind(id, fn) { var el = $(id); if (el) el.addEventListener('click', fn); }

    bind('wtbPopUrl', function () { cmd('url'); });
    bind('wtbPopIdea', function () { cmd('idea'); });
    bind('wtbPopCap', function () { cmd('capture'); });
    bind('wtbPopPen', function () { cmd('pen'); });
    bind('wtbPopPin', function () { cmd('pin'); });
    bind('wtbPopLiveUndo', function () { cmd('live-undo'); });
    bind('wtbPopLiveClear', function () { cmd('live-clear'); });
    bind('wtbPopLiveClose', function () { cmd('live-off'); });
    bind('wtbHideBtn', function () { post({ type: 'popup-closing' }); try { window.close(); } catch (e) {} });
    bind('wtbPopRec', function () { if (rec.on) stopRec(); else startRec(); });

    var liveBar = $('wtbLiveBar');
    if (liveBar) liveBar.addEventListener('click', function (ev) {
      var sw = ev.target && ev.target.closest ? ev.target.closest('[data-wtb-live-color]') : null;
      if (sw) cmd('live-color', { hex: sw.getAttribute('data-wtb-live-color') });
    });

    /* ── 🔴 영상 수정 — v1.6.2: 공유 선택 창은 원래 큰 창(opener)에서 띄운다 ──
       Chrome 은 getDisplayMedia() 를 호출한 창 크기에 맞춰 공유 선택 창을 그리므로 슬림 팝업(452×190)에서
       부르면 목록이 찌그러지고 '공유' 버튼이 막혔다 → opener 가 살아 있으면 window.opener.focus() 후
       opener.navigator.mediaDevices.getDisplayMedia(...) 를 직접 호출해 큰 창 중앙에 정상 크기로 띄운다.
       실패·권한 오류 시에만 팝업을 임시로 키워(720×560) 이 창에서 다시 시도하고 끝나면 원래 크기로 복원한다.
       stream·MediaRecorder·chunks 는 계속 이 팝업 창이 쥐므로 메인 새로고침에도 녹화가 이어진다.
       (opener 문서가 리로드되어 트랙이 ended 되면 기존 stopRec→finishRec 미리보기로 안전 종료·보관) ── */
    function recLabel(t) { var l = $('wtbPopRecLbl'); if (l) l.textContent = t; }
    function setRecUi(on) {
      var b = $('wtbPopRec');
      if (!b) return;
      b.classList.toggle('is-recording', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    function stopTracks() {
      try { if (rec.stream) rec.stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} }); } catch (e) {}
      rec.stream = null;
    }
    function displayOpts() {
      return {
        video: { frameRate: { ideal: 30, max: 30 } },
        audio: false,
        preferCurrentTab: true,
        selfBrowserSurface: 'include',
        surfaceSwitching: 'include'
      };
    }
    function isCancelErr(e) {
      if (!e) return false;
      return e.name === 'NotAllowedError' && !/activat|gesture/i.test(String(e.message || ''));
    }
    function openerGetDisplay() {
      try {
        if (!window.opener || window.opener.closed) return null;
        var md = window.opener.navigator && window.opener.navigator.mediaDevices;
        if (!md || typeof md.getDisplayMedia !== 'function') return null;
        return function () {
          try { window.opener.focus(); } catch (e) {}
          return md.getDisplayMedia(displayOpts());
        };
      } catch (e) { return null; }
    }
    function localSupported() {
      return !!(navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === 'function' && typeof MediaRecorder !== 'undefined');
    }
    function startRec() {
      if (rec.busy) return;
      var fromOpener = openerGetDisplay();
      if (!fromOpener && !localSupported()) {
        toast('이 브라우저에서는 화면 녹화를 지원하지 않아요 (Chrome·Edge 최신 버전)', 2800); return;
      }
      rec.busy = true;
      if (fromOpener) {
        var p = null;
        try { p = fromOpener(); } catch (e) { p = null; }
        if (p && typeof p.then === 'function') {
          Promise.resolve(p).then(function (stream) {
            rec.busy = false;
            beginRec(stream);
          }, function (err) {
            if (isCancelErr(err)) { rec.busy = false; toast('화면 공유를 취소했어요', 2000); return; }
            startLocalRec();
          });
          return;
        }
      }
      startLocalRec();
    }
    function startLocalRec() {
      if (!localSupported()) { rec.busy = false; toast('이 브라우저에서는 화면 녹화를 지원하지 않아요 (Chrome·Edge 최신 버전)', 2800); return; }
      var resized = false;
      try {
        var w0 = window.outerWidth || cfg.winW, h0 = window.outerHeight || cfg.winH;
        var w1 = Math.max(w0, cfg.minW || 720), h1 = Math.max(h0, cfg.minH || 560);
        if (w1 > w0 || h1 > h0) { window.resizeTo(w1, h1); resized = true; }
      } catch (e) {}
      var restore = function () {
        if (!resized) return;
        try { window.resizeTo(cfg.winW, cfg.winH); } catch (e) {}
        setTimeout(fit, 80);
      };
      var p;
      try { p = navigator.mediaDevices.getDisplayMedia(displayOpts()); }
      catch (e) { rec.busy = false; restore(); toast('화면 녹화를 시작할 수 없어요', 2400); return; }
      Promise.resolve(p).then(function (stream) {
        restore();
        rec.busy = false;
        beginRec(stream);
      }, function (err) {
        restore();
        rec.busy = false;
        toast(isCancelErr(err) ? '화면 공유를 취소했어요' : '화면 공유를 시작할 수 없어요', 2000);
      });
    }
    function beginRec(stream) {
      rec.stream = stream;
      var mime = '';
      var cands = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
      for (var i = 0; i < cands.length; i++) {
        try { if (MediaRecorder.isTypeSupported(cands[i])) { mime = cands[i]; break; } } catch (e) {}
      }
      rec.mime = mime || 'video/webm';
      rec.chunks = [];
      try { rec.mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream); }
      catch (e) { stopTracks(); toast('녹화를 시작할 수 없어요', 2400); return; }
      rec.mr.ondataavailable = function (e) { if (e.data && e.data.size > 0) rec.chunks.push(e.data); };
      rec.mr.onstop = finishRec;
      var vt = stream.getVideoTracks ? stream.getVideoTracks()[0] : null;
      if (vt) vt.addEventListener('ended', function () {
        if (rec.on) { stopRec(); toast('화면 공유가 끝나 녹화를 마쳤어요 — 영상 저장으로 보관하세요', 3000); }
      });
      rec.on = true; rec.start = Date.now();
      setRecUi(true); recLabel('00:00');
      try { rec.mr.start(250); }
      catch (e) { rec.on = false; setRecUi(false); recLabel('영상 수정'); stopTracks(); toast('녹화를 시작할 수 없어요', 2400); return; }
      rec.timer = setInterval(function () {
        if (!rec.on) return;
        var sec = Math.floor((Date.now() - rec.start) / 1000);
        recLabel(p2(Math.floor(sec / 60)) + ':' + p2(sec % 60));
      }, 400);
      toast('화면 녹화를 시작했어요 — 메인을 새로고침해도 계속 녹화돼요', 2600);
    }
    function stopRec() {
      if (!rec.on) return;
      rec.on = false;
      clearInterval(rec.timer); rec.timer = null;
      setRecUi(false); recLabel('영상 수정');
      try { if (rec.mr && rec.mr.state !== 'inactive') rec.mr.stop(); } catch (e) { finishRec(); }
      stopTracks();
    }
    function recDurText(sec) { if (!isFinite(sec) || sec < 0) sec = 0; var t = Math.round(sec); return p2(Math.floor(t / 60)) + ':' + p2(t % 60); }
    function recSizeText(bytes) { if (!(bytes > 0)) return ''; if (bytes >= 1048576) return (bytes / 1048576).toFixed(1) + 'MB'; if (bytes >= 1024) return Math.max(1, Math.round(bytes / 1024)) + 'KB'; return bytes + 'B'; }
    /* v1.6.3 — 헤더 옆 작은 정보: 길이(00:08) · 해상도(1280×720) · 용량(1.2MB) */
    function updateRecMeta() {
      var el = $('wtbPopRecMeta'); if (!el) return;
      var v = $('wtbPopRecVideo');
      var parts = [];
      var sec = 0;
      if (v) { try { if (isFinite(v.duration) && v.duration > 0) sec = v.duration; } catch (e) {} }
      if (!sec && rec.durSecs > 0) sec = rec.durSecs;
      if (sec > 0) parts.push(recDurText(sec));
      if (v && v.videoWidth > 0) parts.push(v.videoWidth + '×' + v.videoHeight);
      var sz = recSizeText(rec.bytes);
      if (sz) parts.push(sz);
      el.textContent = parts.join(' · ');
    }
    /* v1.6.3 — 미리보기 열면 창을 최소 860×620 로 키운다 (screen.avail 안으로 clamp) */
    function resizePreview() {
      try {
        var sw = (window.screen && window.screen.availWidth) || 0;
        var sh = (window.screen && window.screen.availHeight) || 0;
        var w = Math.max(window.outerWidth || cfg.winW || 0, cfg.bigW || 860);
        var h = Math.max(window.outerHeight || cfg.winH || 0, cfg.bigH || 620);
        if (sw > 0) w = Math.min(w, sw);
        if (sh > 0) h = Math.min(h, sh);
        window.resizeTo(w, h);
      } catch (e) {}
    }
    function finishRec() {
      /* MediaRecorder 가 스스로 멈춘 경우(트랙 ended 등)에도 UI·타이머를 반드시 정리하고 미리보기로 보관한다 */
      var autoStopped = rec.on;
      if (rec.on) {
        rec.on = false;
        clearInterval(rec.timer); rec.timer = null;
        setRecUi(false); recLabel('영상 수정');
      }
      stopTracks();
      if (!rec.chunks.length) { toast('녹화된 영상이 없어요', 2000); return; }
      if (rec.url) { try { URL.revokeObjectURL(rec.url); } catch (e) {} }
      var type = rec.mime || 'video/webm';
      var blob = new Blob(rec.chunks, { type: type });
      rec.url = URL.createObjectURL(blob);
      rec.bytes = blob.size;
      rec.durSecs = rec.start ? Math.max(0, (Date.now() - rec.start) / 1000) : 0;
      var v = $('wtbPopRecVideo');
      if (v) {
        try { v.controls = true; v.playsInline = true; } catch (e) {}
        v.src = rec.url;
        v.onloadedmetadata = updateRecMeta;
        v.onloadeddata = function () { updateRecMeta(); try { if (v.currentTime === 0) v.currentTime = 0.1; } catch (e) {} };
        try { v.currentTime = 0.1; } catch (e) {}
      }
      updateRecMeta();
      var m = $('wtbPopRecModal'); if (m) m.hidden = false;
      resizePreview();
      setTimeout(fit, 120);
      if (autoStopped) toast('화면 공유가 끝나 녹화를 마쳤어요 — 영상 저장으로 보관하세요', 3000);
    }
    function closeRecPreview() {
      var v = $('wtbPopRecVideo');
      if (v) { try { v.pause(); } catch (e) {} }
      var m = $('wtbPopRecModal'); if (m) m.hidden = true;
      try { window.resizeTo(cfg.winW, cfg.winH); } catch (e) {}
      setTimeout(fit, 120);
    }
    window.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' || ev.key === 'Esc' || ev.keyCode === 27) {
        var m = $('wtbPopRecModal');
        if (m && !m.hidden) { try { ev.preventDefault(); } catch (e) {} closeRecPreview(); }
      }
    });
    bind('wtbPopRecClose', closeRecPreview);
    bind('wtbPopRecX', closeRecPreview);
    bind('wtbPopRecDl', function () {
      if (!rec.url) return;
      var a = document.createElement('a');
      a.href = rec.url;
      a.download = '화면녹화_' + stamp() + (rec.mime.indexOf('mp4') >= 0 ? '.mp4' : '.webm');
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      toast('영상 파일로 저장했어요', 1800);
    });
    bind('wtbPopRecCopy', function () {
      var text = '[' + (lastState.label || cfg.label || '') + '] 영상에서 표시한 부분 확인해 줘: ' + (lastState.url || '');
      var done = function () { toast('요청 문구를 복사했어요. 피클 채팅에 붙여넣으세요.', 2600); };
      var fallback = function () {
        var ok = false;
        try {
          var ta = document.createElement('textarea');
          ta.value = text; ta.setAttribute('readonly', '');
          ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
          document.body.appendChild(ta); ta.focus(); ta.select();
          ok = document.execCommand('copy');
          document.body.removeChild(ta);
        } catch (e) { ok = false; }
        if (ok) done(); else toast('복사가 안 돼요', 2000);
      };
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback);
        else fallback();
      } catch (e) { fallback(); }
    });

    setTimeout(fit, 60);
    setTimeout(fit, 400);
  }

  function buildPopupDoc() {
    var light = detectLightTheme();
    var cfgJson = JSON.stringify({
      site: cfg.site || '', label: contextLabel(), light: !!light, version: VERSION, tab: tabId,
      channel: SYNC_CHANNEL, winW: POPUP_W, winH: POPUP_H, bigW: POPUP_BIG_W, bigH: POPUP_BIG_H, minW: POPUP_MIN_W, minH: POPUP_MIN_H
    }).replace(/</g, '\\u003c');

    var liveColors = [
      ['#EF4444', '빨강', true], ['#FACC15', '노랑', false], ['#3B82F6', '파랑', false],
      ['#22C55E', '초록', false], ['#FFFFFF', '흰색', false], ['#111827', '검정', false]
    ].map(function (c) {
      return '<button type="button" class="wtb-live-sw' + (c[2] ? ' is-on' : '') + '" data-wtb-live-color="' + c[0] + '" style="--c:' + c[0] + '" aria-label="' + c[1] + '" aria-pressed="' + (c[2] ? 'true' : 'false') + '" title="' + c[1] + '"></button>';
    }).join('');

    var popCss = [
      'html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #0C0D12; }',
      'body.wtb-light { background: #EEF0F4; }',
      '#wtbRoot.wtb-pop-doc .wtb-dock { left: 50%; top: 50%; right: auto; bottom: auto; transform: translate(-50%, -50%); align-items: center; max-width: none; gap: 8px; }',
      '#wtbRoot.wtb-pop-doc .wtb-bar { width: max-content; min-width: 0; max-width: none; cursor: default; animation: none; transform-origin: center center; }',
      '#wtbRoot.wtb-pop-doc .wtb-bar-btns { width: auto; }',
      '#wtbRoot.wtb-pop-doc .wtb-tool { flex: 0 0 auto; width: 62px; height: 58px; padding: 0 2px; }',
      '#wtbRoot.wtb-pop-doc .wtb-bar-head { padding-left: 4px; }',
      '#wtbRoot.wtb-pop-doc .wtb-bar-head .wtb-bar-hide { margin-left: 0; }',
      '#wtbRoot .wtb-conn { display: inline-flex; align-items: center; gap: 5px; margin-left: 4px; font-size: 11px; font-weight: 600; letter-spacing: 0.02em; color: var(--wtb-fg-2); white-space: nowrap; pointer-events: none; }',
      '#wtbRoot .wtb-conn i { display: block; width: 7px; height: 7px; border-radius: 50%; background: #34D399; box-shadow: 0 0 0 2px rgba(52, 211, 153, 0.22); }',
      '#wtbRoot .wtb-conn[data-state="off"] i { background: #F59E0B; box-shadow: 0 0 0 2px rgba(245, 158, 11, 0.22); }',
      '#wtbRoot.wtb-pop-doc .wtb-modal { z-index: 30; }'
    ].join('\n');

    return [
      '<!doctype html>',
      '<html lang="ko"><head><meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width, initial-scale=1">',
      '<title>' + esc('내 도구 박스 · ' + contextLabel()) + '</title>',
      '<style id="wtbStyle">' + CSS + '\n' + popCss + '</style>',
      '</head>',
      '<body' + (light ? ' class="wtb-light"' : '') + '>',
      '<div id="wtbRoot" class="wtb-root wtb-pop-doc' + (light ? ' wtb-light' : '') + '" data-wtb-site="' + esc(cfg.site || '') + '">',
      '<div class="wtb-dock" id="wtbDock">',
      '  <div class="wtb-bar" id="wtbBar">',
      '    <div class="wtb-bar-head">',
      '      <span class="wtb-grip" aria-hidden="true">' + ICON.grip + '</span>',
      '      <span class="wtb-bar-title">' + ICON.tool + '도구</span>',
      '      <span class="wtb-conn" id="wtbConn" data-state="off"><i></i>연결됨</span>',
      '      <button type="button" class="wtb-bar-hide" id="wtbHideBtn" aria-label="도구 창 닫기" title="닫기">' + ICON.close + '</button>',
      '    </div>',
      '    <div class="wtb-bar-btns">',
      '      <button type="button" class="wtb-tool wtb-tool-url" id="wtbPopUrl" title="URL 생성" aria-label="URL 생성"><span class="wtb-tool-ic">' + ICON.link + '</span><span class="wtb-tool-label">URL</span></button>',
      '      <button type="button" class="wtb-tool wtb-tool-idea" id="wtbPopIdea" title="아이디어 찬스 — 표시하고 제안" aria-label="아이디어 찬스"><span class="wtb-tool-ic">' + ICON.bulb + '</span><span class="wtb-tool-label">아이디어</span></button>',
      '      <button type="button" class="wtb-tool wtb-tool-cap" id="wtbPopCap" title="화면 캡처" aria-label="화면 캡처"><span class="wtb-tool-ic">' + ICON.capture + '</span><span class="wtb-tool-label">캡처</span></button>',
      '      <button type="button" class="wtb-tool wtb-tool-rec" id="wtbPopRec" title="영상 수정 — 화면 녹화 (이 창에서 실행 · 새로고침과 무관)" aria-label="영상 수정"><span class="wtb-tool-ic">' + ICON.video + '</span><span class="wtb-rec-ind" aria-hidden="true"></span><span class="wtb-tool-label" id="wtbPopRecLbl">영상 수정</span></button>',
      '      <span class="wtb-sep" aria-hidden="true"></span>',
      '      <button type="button" class="wtb-tool wtb-tool-live" id="wtbPopPen" aria-pressed="false" title="화면에 바로 그리기" aria-label="펜"><span class="wtb-tool-ic">' + ICON.pen + '</span><span class="wtb-tool-label">펜</span></button>',
      '      <button type="button" class="wtb-tool wtb-tool-pin" id="wtbPopPin" aria-pressed="false" title="핀 — 번호 점으로 가리키고 화살표로 연결" aria-label="핀"><span class="wtb-tool-ic">' + ICON.pin + '</span><span class="wtb-tool-label">핀</span></button>',
      '    </div>',
      '    <div class="wtb-live-bar" id="wtbLiveBar" role="group" aria-label="펜 색상" hidden>',
      '      <div class="wtb-live-colors">' + liveColors + '</div>',
      '      <div class="wtb-live-actions">',
      '        <button type="button" class="wtb-live-act" id="wtbPopLiveUndo" aria-label="되돌리기" title="되돌리기" aria-disabled="true">' + ICON.undo + '되돌리기</button>',
      '        <button type="button" class="wtb-live-act" id="wtbPopLiveClear" aria-label="지우기" title="지우기">지우기</button>',
      '        <button type="button" class="wtb-live-act wtb-live-close" id="wtbPopLiveClose" aria-label="펜 종료" title="종료">종료</button>',
      '      </div>',
      '    </div>',
      '  </div>',
      '</div>',
      '<div class="wtb-modal" id="wtbPopRecModal" role="dialog" aria-modal="true" aria-labelledby="wtbPopRecTitle" hidden>',
      '  <div class="wtb-card wtb-card-wide wtb-rec-card">',
      '    <div class="wtb-head">',
      '      <div class="wtb-title" id="wtbPopRecTitle">영상 수정</div>',
      '      <span class="wtb-rec-meta" id="wtbPopRecMeta"></span>',
      '      <button type="button" class="wtb-btn" id="wtbPopRecX" aria-label="닫기">' + ICON.close + '</button>',
      '    </div>',
      '    <div class="wtb-rec-stage"><video id="wtbPopRecVideo" controls playsinline preload="metadata"></video></div>',
      '    <div class="wtb-foot">',
      '      <span class="wtb-spacer"></span>',
      '      <button type="button" class="wtb-btn wtb-btn-copy" id="wtbPopRecCopy">요청 문구 복사</button>',
      '      <button type="button" class="wtb-btn wtb-btn-primary" id="wtbPopRecDl">영상 저장</button>',
      '      <button type="button" class="wtb-btn" id="wtbPopRecClose">닫기</button>',
      '    </div>',
      '  </div>',
      '</div>',
      '<div class="wtb-toast" id="wtbToast" role="status" aria-live="polite"></div>',
      '</div>',
      '<script>(' + popupRuntime.toString() + ')(' + cfgJson + ');<\/script>',
      '</body></html>'
    ].join('\n');
  }

  function restoreBoxState() {
    try {
      if (safeLSGet(BOX_OPEN_KEY) !== '1') return;
      if (isTouchDevice() || safeLSGet(POPUP_BLOCKED_KEY) === '1') openBox();
    } catch (e) {}
  }

  function mount() {
    if (mounted) return true;
    if (!document.body) return false;
    var root = document.createElement('div');
    root.id = ROOT_ID;
    root.className = 'wtb-root';
    root.setAttribute('data-wtb-site', cfg.site || '');
    root.innerHTML = buildHtml();
    document.body.appendChild(root);
    mounted = true;
    applyCfgVars();
    syncTheme();
    bindEvents();
    bindThemeWatch();
    initSync();
    restoreBoxState();
    return true;
  }

  function unmount() {
    if (!mounted) return;
    closeSync(true);
    // 녹화 중이면 조용히 정리
    if (rec.on || rec.mr) {
      rec.silent = true;
      try { clearInterval(rec.timer); clearInterval(rec.frameTimer); } catch (e) {}
      try { if (rec.mr && rec.mr.state !== 'inactive') rec.mr.stop(); } catch (e) {}
      stopRecTracks();
      rec.on = false; rec.mr = null;
      if (rec.url) { try { URL.revokeObjectURL(rec.url); } catch (e) {} rec.url = ''; }
    }
    if (rec.url) { try { URL.revokeObjectURL(rec.url); } catch (e) {} rec.url = ''; }
    clearTimeout(toastTimer);
    clearTimeout(capSendTimer);
    clearTimeout(capHintTimer);
    if (themeObs) { themeObs.disconnect(); themeObs = null; }
    var root = $(ROOT_ID);
    if (root && root.parentNode) root.parentNode.removeChild(root);
    mounted = false;
    boxOpen = false;
    drag.active = false;
    cap = { baseUrl: '', penOn: false, color: '#EF4444', tool: 'free', strokes: [], cur: null, mode: 'capture' };
    rec.penOn = false; rec.strokes = []; rec.cur = null; rec.tool = 'free'; rec.color = '#EF4444';
    live = { on: false, color: '#EF4444', strokes: [], cur: null };
    pin.on = false; pin.density = 0; pin.sel = null; pin.items = []; pin.move = null; pin.modal = false; pin.lastPng = ''; pin.zone = null;
    pinColorReset();
  }

  function openBox() {
    if (!mounted) return;
    var bar = $('wtbBar'), pill = $('wtbPill');
    if (!bar) return;
    boxOpen = true;
    var boxRoot = $(ROOT_ID);
    if (boxRoot) boxRoot.classList.add('wtb-box-open');
    if (pin.on && pinIsCompact()) setPinMode(false);
    bar.hidden = false;
    if (pill) { pill.hidden = true; pill.setAttribute('aria-expanded', 'true'); }
    applySavedBoxPos();
    if (pin.on) positionPinBar();
    safeLSSet(BOX_OPEN_KEY, '1');
  }

  function closeBox() {
    if (live.on) setLivePen(false);
    var bar = $('wtbBar'), pill = $('wtbPill');
    if (bar) bar.hidden = true;
    if (pill) { pill.hidden = false; pill.setAttribute('aria-expanded', 'false'); }
    boxOpen = false;
    var boxRoot = $(ROOT_ID);
    if (boxRoot) boxRoot.classList.remove('wtb-box-open');
    if (pin.on) positionPinBar();
    safeLSSet(BOX_OPEN_KEY, '0');
  }

  function toggleBox() {
    if (boxOpen) closeBox();
    else openBox();
  }

  function setAllowed(flag) {
    allowed = !!flag;
    if (allowed) {
      if (!document.body) {
        if (!bootPending) {
          bootPending = true;
          document.addEventListener('DOMContentLoaded', function () {
            bootPending = false;
            if (allowed) mount();
          });
        }
      } else if (!mounted) {
        mount();
      }
    } else if (mounted) {
      unmount();
    }
  }

  function configure(opts) {
    if (!opts || typeof opts !== 'object') return;
    for (var k in opts) {
      if (Object.prototype.hasOwnProperty.call(opts, k) && k in cfg) cfg[k] = opts[k];
    }
    if (mounted) {
      applyCfgVars();
      var root = $(ROOT_ID);
      if (root) root.setAttribute('data-wtb-site', cfg.site || '');
    }
  }

  function destroy() {
    allowed = false;
    unmount();
  }

  global.WonilToolbox = {
    __isWonilToolbox: true,
    version: VERSION,
    configure: configure,
    getConfig: function () { return { site: cfg.site, label: cfg.label, offsetRight: cfg.offsetRight, offsetBottom: cfg.offsetBottom, zIndex: cfg.zIndex }; },
    setAllowed: setAllowed,
    /* 소유자 이메일일 때만 허용 — 로그인 계정의 email 을 그대로 넘긴다 */
    setAllowedForEmail: function (email) { var ok = isOwnerEmail(email); setAllowed(ok); return ok; },
    isOwnerEmail: isOwnerEmail,
    ownerEmails: OWNER_EMAILS.slice(),
    isAllowed: function () { return allowed; },
    isMounted: function () { return mounted; },
    isBoxOpen: function () { return boxOpen; },
    open: openBox,
    close: closeBox,
    toggle: toggleBox,
    openUrlModal: openUrlModal,
    closeUrlModal: closeUrlModal,
    validateUrl: validateUrl,
    openCapture: function () { return openCapture('capture'); },
    openIdea: function () { return openCapture('idea'); },
    toggleRecord: toggleRecord,
    openPopup: tryOpenPopup,
    isPopupAlive: function () { return popupAlive; },
    togglePin: function () { setPinMode(!pin.on); },
    setPinMode: setPinMode,
    getPinState: function () { return { on: pin.on, density: pinDensity(), count: pinCount(), sel: pin.sel, items: pin.items.slice(), zone: pin.zone ? { nodes: pin.zone.nodes.slice(), area: pin.zone.area } : null, grid: { x: pin.gridX, y: pin.gridY }, color: { locked: pinColor.locked, hover: pinColor.hover, opacity: pinColor.opacity, mode: pinColor.mode, picker: pinColor.picker } }; },
    resetPinGrid: function () { resetPinGridOffset(false); },
    pinSummary: pinSummary,
    pinZoneSummary: pinZoneSummary,
    resetBoxPosition: resetBoxPosition,
    destroy: destroy
  };
})(typeof window !== 'undefined' ? window : this);
