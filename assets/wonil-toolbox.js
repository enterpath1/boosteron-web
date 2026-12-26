/*!
 * wonil-toolbox.js — WONIL 공통 🧰 내 도구 박스 (관리자·직원 전용)
 * v1.2.0 · zero dependency · namespaced wtb-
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
 *   resetBoxPosition()   드래그한 박스 위치 초기화
 *   destroy()            완전 정리
 */
(function (global) {
  'use strict';

  if (global.WonilToolbox && global.WonilToolbox.__isWonilToolbox) return;

  var VERSION = '1.2.0';
  var ROOT_ID = 'wtbRoot';
  var BOX_POS_KEY = 'wtb_box_pos_v1';
  var URL_REQ_KEY = 'wtb_last_url_request';

  /* 소유자 전용 — 이 이메일(소문자·앞뒤 공백 제거 후 정확히 일치)로 로그인했을 때만 박스를 켠다.
     직원·관리자·파트너·구독자·공개 방문자는 모두 제외된다. */
  var OWNER_EMAILS = [
    'enterpath1@gmail.com',
    'enterpath@boosteron.kr',
    'enterpath@wonilpro.com',
    'admin@redmaai.com'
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

  // 화면 캡처 / 아이디어 찬스 상태
  var cap = { baseUrl: '', penOn: false, color: '#EF4444', tool: 'free', strokes: [], cur: null, mode: 'capture' };

  // 영상 수정(녹화) 상태
  var rec = {
    on: false, mr: null, chunks: [], timer: null, frameTimer: null, start: 0, url: '',
    penOn: false, color: '#EF4444', tool: 'free', strokes: [], cur: null,
    vpW: 480, vpH: 720, ctx: null, drawing: false, silent: false
  };

  // 녹화 중 화면 위에 바로 그리는 펜
  var live = { on: false, strokes: [], cur: null };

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
    '#wtbRoot, #wtbRoot * { box-sizing: border-box; }',
    '#wtbRoot { position: fixed; inset: 0; pointer-events: none; font-family: "Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans KR", "Malgun Gothic", sans-serif; font-size: 13px; line-height: 1.4; color: #0F172A; text-align: left; -webkit-font-smoothing: antialiased; }',
    '#wtbRoot [hidden] { display: none !important; }',
    '#wtbRoot button { font-family: inherit; margin: 0; border: 0; background: none; text-transform: none; letter-spacing: normal; -webkit-appearance: none; appearance: none; }',
    '#wtbRoot .wtb-dock { position: fixed; z-index: 5; right: calc(var(--wtb-right, 12px) + env(safe-area-inset-right, 0px)); bottom: calc(var(--wtb-bottom, 14px) + env(safe-area-inset-bottom, 0px)); display: flex; flex-direction: column; align-items: flex-end; gap: 8px; max-width: calc(100vw - 16px); pointer-events: none; }',
    '#wtbRoot .wtb-pill { pointer-events: auto; display: inline-flex; align-items: center; justify-content: center; gap: 5px; height: 42px; padding: 0 16px; border-radius: 999px; border: 2px solid #FACC15; background: #FEF9C3; color: #0F172A; font-size: 13.5px; font-weight: 800; line-height: 1; cursor: pointer; white-space: nowrap; letter-spacing: -0.02em; box-shadow: 0 6px 18px rgba(0, 0, 0, 0.28), 0 1px 3px rgba(0, 0, 0, 0.2); transition: transform 0.12s ease, filter 0.12s ease; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }',
    '#wtbRoot .wtb-pill:hover { filter: brightness(0.97); transform: translateY(-1px); }',
    '#wtbRoot .wtb-pill:active { transform: scale(0.97); }',
    '#wtbRoot .wtb-bar { pointer-events: auto; display: flex; flex-direction: column; gap: 7px; padding: 8px 10px 9px; border-radius: 14px; background: #FEF9C3; border: 2px solid #FACC15; color: #0F172A; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.32); width: max-content; max-width: min(calc(100vw - 16px), 580px); cursor: grab; touch-action: none; }',
    '#wtbRoot .wtb-bar.wtb-bar-floating { position: fixed; z-index: 3; margin: 0; }',
    '#wtbRoot .wtb-bar.wtb-bar-dragging { box-shadow: 0 14px 34px rgba(0, 0, 0, 0.42); cursor: grabbing; }',
    '#wtbRoot .wtb-bar-head { display: flex; align-items: center; gap: 6px; user-select: none; -webkit-user-select: none; padding: 0 0 1px; min-height: 24px; }',
    '#wtbRoot .wtb-bar-title { display: inline-flex; align-items: center; gap: 5px; font-size: 13.5px; font-weight: 800; white-space: nowrap; letter-spacing: -0.02em; padding-left: 2px; pointer-events: none; }',
    '#wtbRoot .wtb-grip { font-size: 15px; line-height: 1; color: #92400E; opacity: 0.8; letter-spacing: -2px; margin-right: -2px; }',
    '#wtbRoot .wtb-bar-hide { margin-left: auto; border: 1px solid #CA8A04 !important; background: #FEF08A; color: #0F172A; border-radius: 6px; padding: 2px 8px; font-size: 11px; font-weight: 800; cursor: pointer; line-height: 1.5; }',
    '#wtbRoot .wtb-bar-btns { display: flex; flex-wrap: wrap; gap: 5px; }',
    '#wtbRoot .wtb-tool { display: inline-flex; align-items: center; gap: 4px; padding: 6px 9px; border-radius: 8px; background: #1E293B; border: 1.5px solid transparent; font-size: 12px; font-weight: 800; cursor: pointer; white-space: nowrap; line-height: 1.3; }',
    '#wtbRoot .wtb-tool-url { color: #60A5FA; border-color: #60A5FA; }',
    '#wtbRoot .wtb-tool-idea { color: #C084FC; border-color: #C084FC; }',
    '#wtbRoot .wtb-tool-cap { color: #FBBF24; border-color: #FBBF24; }',
    '#wtbRoot .wtb-tool-rec { color: #F87171; border-color: #F87171; }',
    '#wtbRoot .wtb-tool-live { color: #FBBF24; border-color: #FBBF24; }',
    '#wtbRoot .wtb-tool-undo { color: #F8FAFC; border-color: #94A3B8; }',
    '#wtbRoot .wtb-bar-note { font-size: 11px; line-height: 1.45; color: #78350F; opacity: 0.9; letter-spacing: -0.01em; }',
    '#wtbRoot .wtb-modal { position: fixed; inset: 0; z-index: 10; display: flex; align-items: center; justify-content: center; padding: 10px; background: rgba(15, 23, 42, 0.6); pointer-events: auto; }',
    '#wtbRoot .wtb-card { width: 100%; max-width: 560px; max-height: 94vh; display: flex; flex-direction: column; background: #111827; color: #F8FAFC; border: 1px solid #334155; border-radius: 16px; padding: 12px; box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45); overflow: hidden; }',
    '#wtbRoot .wtb-card-wide { max-width: min(96vw, 1100px); }',
    '#wtbRoot .wtb-card-url { max-width: min(96vw, 640px); }',
    '#wtbRoot .wtb-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; flex: 0 0 auto; }',
    '#wtbRoot .wtb-title { font-size: 15px; font-weight: 800; line-height: 1.3; }',
    '#wtbRoot .wtb-btn { border: 1px solid #475569 !important; background: #1E293B; color: #F8FAFC; font-size: 12px; font-weight: 700; padding: 7px 10px; border-radius: 8px; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; line-height: 1.2; white-space: nowrap; }',
    '#wtbRoot .wtb-btn:hover { filter: brightness(1.12); }',
    '#wtbRoot .wtb-btn:disabled, #wtbRoot .wtb-btn[aria-disabled="true"] { opacity: 0.5; cursor: default; }',
    '#wtbRoot .wtb-btn-primary { background: #0D9488; border-color: #0D9488 !important; color: #fff; }',
    '#wtbRoot .wtb-btn-booster { background: linear-gradient(135deg, #2563EB 0%, #0EA5E9 55%, #14B8A6 100%); border-color: #60A5FA !important; color: #fff; font-weight: 800; padding: 8px 12px; box-shadow: 0 4px 14px rgba(37, 99, 235, 0.45); }',
    '#wtbRoot .wtb-btn-booster:hover { filter: brightness(1.08); }',
    '#wtbRoot .wtb-btn-booster.is-copied { background: linear-gradient(135deg, #059669 0%, #10B981 100%); border-color: #34D399 !important; box-shadow: 0 4px 14px rgba(16, 185, 129, 0.45); }',
    '#wtbRoot .wtb-cap-hint { font-size: 11.5px; font-weight: 700; color: #86EFAC; line-height: 1.35; letter-spacing: -0.01em; }',
    '#wtbRoot .wtb-btn-amber { background: #D97706; border-color: #D97706 !important; color: #fff; }',
    '#wtbRoot .wtb-btn-copy { border-color: #00E5C3 !important; color: #00E5C3; }',
    '#wtbRoot .wtb-btn-idea { border-color: #C084FC !important; color: #C084FC; }',
    '#wtbRoot .wtb-btn-url { border-color: #60A5FA !important; color: #60A5FA; }',
    '#wtbRoot .wtb-btn-undo { border-color: #FACC15 !important; color: #FEF08A; }',
    '#wtbRoot .wtb-foot { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; justify-content: flex-end; margin-top: 2px; flex: 0 0 auto; }',
    '#wtbRoot .wtb-spacer { flex: 1 1 auto; }',
    '#wtbRoot .wtb-cap-stage { position: relative; flex: 1 1 auto; min-height: 120px; max-height: 58vh; overflow: auto; border-radius: 12px; border: 1px solid #334155; background: #0F172A; margin-bottom: 10px; }',
    '#wtbRoot #wtbCapImg { width: 100%; display: block; }',
    '#wtbRoot #wtbCapCanvas { display: block; width: 100%; touch-action: none; cursor: crosshair; }',
    '#wtbRoot .wtb-penbar { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 8px; padding: 6px 8px; border-radius: 10px; background: #1E293B; border: 1px solid #334155; flex-wrap: wrap; flex: 0 0 auto; }',
    '#wtbRoot .wtb-pen-tools { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }',
    '#wtbRoot .wtb-pen-right { display: flex; align-items: center; gap: 4px; }',
    '#wtbRoot .wtb-swatch { width: 26px; height: 26px; padding: 0; border-radius: 999px; background: transparent; border: 1.5px solid var(--c); color: var(--c); font-size: 12px; line-height: 1; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }',
    '#wtbRoot .wtb-swatch.is-on { box-shadow: inset 0 0 0 2px #111827, 0 0 0 2px var(--c); }',
    '#wtbRoot .wtb-rec-stage { position: relative; flex: 1 1 auto; min-height: 160px; max-height: 66vh; overflow: hidden; border-radius: 12px; border: 1px solid #334155; background: #000; margin-bottom: 8px; display: flex; align-items: center; justify-content: center; }',
    '#wtbRoot #wtbRecVideo { width: 100%; height: 100%; max-height: 64vh; object-fit: contain; display: block; background: #000; }',
    '#wtbRoot #wtbRecCanvas { position: absolute; inset: 0; width: 100%; height: 100%; touch-action: none; cursor: crosshair; pointer-events: none; }',
    '#wtbRoot .wtb-url-lead { margin: 0 0 10px; font-size: 12.5px; color: #CBD5E1; line-height: 1.55; flex: 0 0 auto; }',
    '#wtbRoot .wtb-url-input { width: 100%; padding: 11px 12px; border-radius: 10px; border: 1.5px solid #475569 !important; background: #0F172A; color: #F8FAFC; font-size: 14px; font-family: inherit; outline: none; }',
    '#wtbRoot .wtb-url-input:focus { border-color: #60A5FA !important; }',
    '#wtbRoot .wtb-url-chips { display: flex; flex-wrap: wrap; gap: 5px; margin: 9px 0 10px; flex: 0 0 auto; }',
    '#wtbRoot .wtb-chip { border: 1px solid #475569 !important; background: #1E293B; color: #CBD5E1; font-size: 11.5px; font-weight: 700; padding: 4px 8px; border-radius: 8px; cursor: pointer; }',
    '#wtbRoot .wtb-chip:hover { border-color: #60A5FA !important; color: #93C5FD; }',
    '#wtbRoot .wtb-url-result { padding: 12px 13px; border-radius: 10px; border: 1px solid #334155; background: #0F172A; font-size: 13px; line-height: 1.6; color: #E2E8F0; margin-bottom: 12px; overflow-wrap: anywhere; overflow-y: auto; flex: 0 1 auto; }',
    '#wtbRoot .wtb-url-result[data-state="blocked"] { border-color: #EF4444; background: rgba(127, 29, 29, 0.28); }',
    '#wtbRoot .wtb-url-result[data-state="warn"] { border-color: #F59E0B; background: rgba(120, 53, 15, 0.28); }',
    '#wtbRoot .wtb-url-result[data-state="ok"] { border-color: #10B981; background: rgba(6, 78, 59, 0.32); }',
    '#wtbRoot .wtb-url-result code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12.5px; background: rgba(255, 255, 255, 0.08); padding: 1px 5px; border-radius: 4px; }',
    '#wtbRoot .wtb-toast { position: fixed; left: 50%; bottom: calc(90px + env(safe-area-inset-bottom, 0px)); transform: translateX(-50%) translateY(10px); background: #0F172A; color: #fff; padding: 8px 14px; border-radius: 999px; font-size: 12.5px; font-weight: 700; opacity: 0; pointer-events: none; transition: all 0.2s ease; z-index: 20; white-space: normal; max-width: min(92vw, 440px); text-align: center; border: 1px solid #334155; line-height: 1.45; }',
    '#wtbRoot .wtb-toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }',
    '#wtbRoot .wtb-live { position: fixed; inset: 0; width: 100vw; height: 100vh; z-index: 2; pointer-events: auto; touch-action: none; cursor: crosshair; }'
  ].join('\n');

  /* ════════════════════════════════════════════════════════════════════════
   * 2) DOM 템플릿
   * ════════════════════════════════════════════════════════════════════════ */
  var TOOLBOX_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" style="flex-shrink:0"><path d="M9 6V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V6" stroke="#FDE047" stroke-width="2" stroke-linecap="round"/><rect x="3" y="6" width="18" height="14" rx="3" fill="#0D9488" stroke="#FDE047" stroke-width="1.8"/><path d="M3 11.5h18" stroke="#FDE047" stroke-width="1.8"/><rect x="10.2" y="10" width="3.6" height="3" rx="0.8" fill="#FDE047"/></svg>';

  function buildHtml() {
    var chips = URL_EXAMPLES.map(function (ex) {
      return '<button type="button" class="wtb-chip" data-wtb-example="' + esc(ex) + '">' + esc(ex) + '</button>';
    }).join('');

    return [
      '<style id="wtbStyle">' + CSS + '</style>',

      // 녹화 중 화면 위에 바로 그리는 펜 캔버스
      '<canvas id="wtbLiveCanvas" class="wtb-live" hidden aria-hidden="true"></canvas>',

      // ── 도크 (오른쪽 아래) ──────────────────────────────────────────────
      '<div class="wtb-dock" id="wtbDock">',
      '  <div class="wtb-bar" id="wtbBar" role="region" aria-label="내 도구 박스" hidden>',
      '    <div class="wtb-bar-head" id="wtbBarHead" title="박스를 잡고 끌어서 화면 어디든 옮길 수 있어요">',
      '      <span class="wtb-bar-title"><span class="wtb-grip" aria-hidden="true">⠿</span>' + TOOLBOX_SVG + ' 내 도구 박스</span>',
      '      <button type="button" class="wtb-bar-hide" id="wtbHideBtn" aria-label="도구 박스 닫기">숨김</button>',
      '    </div>',
      '    <div class="wtb-bar-btns">',
      '      <button type="button" class="wtb-tool wtb-tool-live" id="wtbLivePenBtn" hidden>✏️ 펜</button>',
      '      <button type="button" class="wtb-tool wtb-tool-undo" id="wtbLiveUndoBtn" hidden>↩ 되돌리기</button>',
      '      <button type="button" class="wtb-tool wtb-tool-url" id="wtbUrlBtn">🔗 URL 생성</button>',
      '      <button type="button" class="wtb-tool wtb-tool-idea" id="wtbIdeaBtn">💡 아이디어 찬스</button>',
      '      <button type="button" class="wtb-tool wtb-tool-cap" id="wtbCapBtn">📸 화면 캡처</button>',
      '      <button type="button" class="wtb-tool wtb-tool-rec" id="wtbRecBtn">🔴 영상 수정</button>',
      '    </div>',
      '    <div class="wtb-bar-note">💬 바로 대화·전화는 <b>피클 앱</b> 안에서 돼요. 이 웹페이지에서는 <b>문구 복사 · PNG 저장</b>으로 전달해요.</div>',
      '  </div>',
      '  <button type="button" class="wtb-pill" id="wtbPill" aria-expanded="false" aria-controls="wtbBar">🧰 도구 열기</button>',
      '</div>',

      // ── URL 생성 모달 ──────────────────────────────────────────────────
      '<div class="wtb-modal" id="wtbUrlModal" role="dialog" aria-modal="true" aria-labelledby="wtbUrlTitle" hidden>',
      '  <div class="wtb-card wtb-card-url">',
      '    <div class="wtb-head">',
      '      <div class="wtb-title" id="wtbUrlTitle">🔗 URL 생성하기</div>',
      '      <button type="button" class="wtb-btn" data-wtb-close="url" aria-label="닫기">✕</button>',
      '    </div>',
      '    <p class="wtb-url-lead">만들고 싶은 웹 주소를 직접 입력해 보세요. <b>바로 만들 수 있는지</b>와 <b>안 된다면 왜 안 되는지</b> 실시간으로 알려 드립니다.</p>',
      '    <input id="wtbUrlInput" class="wtb-url-input" type="text" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="예: wonilpro.com/no1 또는 enterpath1.github.io/no1" aria-label="만들고 싶은 웹 주소" />',
      '    <div class="wtb-url-chips" id="wtbUrlChips">' + chips + '</div>',
      '    <div class="wtb-url-result" id="wtbUrlResult" data-state="idle" role="status" aria-live="polite">위 입력창에 원하시는 주소를 입력하면 가능 여부와 이유를 바로 보여 드립니다.</div>',
      '    <div class="wtb-foot">',
      '      <span class="wtb-spacer"></span>',
      '      <button type="button" class="wtb-btn" data-wtb-close="url">닫기</button>',
      '      <button type="button" class="wtb-btn wtb-btn-url" id="wtbUrlSubmit" hidden>📤 이 URL 생성 요청</button>',
      '    </div>',
      '  </div>',
      '</div>',

      // ── 화면 캡처 / 아이디어 찬스 모달 ─────────────────────────────────
      '<div class="wtb-modal" id="wtbCapModal" role="dialog" aria-modal="true" aria-labelledby="wtbCapTitle" hidden>',
      '  <div class="wtb-card wtb-card-wide">',
      '    <div class="wtb-head">',
      '      <div class="wtb-title" id="wtbCapTitle">📸 화면 캡처 완료</div>',
      '      <button type="button" class="wtb-btn" data-wtb-close="cap" aria-label="닫기">✕</button>',
      '    </div>',
      '    <div class="wtb-cap-stage" id="wtbCapStage">',
      '      <img id="wtbCapImg" alt="화면 캡처 미리보기" />',
      '      <canvas id="wtbCapCanvas" hidden></canvas>',
      '    </div>',
      '    <div class="wtb-penbar" id="wtbCapPenBar" hidden>',
      '      <div class="wtb-pen-tools">',
      '        <button type="button" class="wtb-btn wtb-btn-primary" data-wtb-cap-tool="free">✏️ 선</button>',
      '        <button type="button" class="wtb-btn" data-wtb-cap-tool="box">⬜ 박스</button>',
      '        <button type="button" class="wtb-btn" data-wtb-cap-tool="line">➖ 밑줄</button>',
      '        <button type="button" class="wtb-swatch is-on" data-wtb-cap-color="#EF4444" style="--c:#EF4444" aria-label="빨강">●</button>',
      '        <button type="button" class="wtb-swatch" data-wtb-cap-color="#F59E0B" style="--c:#F59E0B" aria-label="주황">●</button>',
      '        <button type="button" class="wtb-swatch" data-wtb-cap-color="#0D9488" style="--c:#0D9488" aria-label="청록">●</button>',
      '      </div>',
      '      <div class="wtb-pen-right">',
      '        <button type="button" class="wtb-btn" id="wtbCapUndoBar">↩ 되돌리기</button>',
      '        <button type="button" class="wtb-btn" id="wtbCapClear">지우기</button>',
      '      </div>',
      '    </div>',
      '    <div class="wtb-foot">',
      '      <button type="button" class="wtb-btn" id="wtbCapPenBtn">✏️ 펜 사용하기</button>',
      '      <button type="button" class="wtb-btn wtb-btn-undo" id="wtbCapUndo" hidden>↩ 되돌리기 (0)</button>',
      '      <span class="wtb-spacer"></span>',
      '      <span class="wtb-cap-hint" id="wtbCapHint" role="status" aria-live="polite" hidden></span>',
      '      <button type="button" class="wtb-btn" data-wtb-close="cap">저장하지 않음</button>',
      '      <button type="button" class="wtb-btn wtb-btn-copy" id="wtbCapCopy">📋 요청 문구 복사</button>',
      '      <button type="button" class="wtb-btn wtb-btn-primary" id="wtbCapDl">💾 PNG 저장</button>',
      '      <button type="button" class="wtb-btn wtb-btn-primary wtb-btn-booster" id="wtbCapSendBooster">📨 부스터에게 보내기</button>',
      '    </div>',
      '  </div>',
      '</div>',

      // ── 영상 수정(녹화) 모달 ──────────────────────────────────────────
      '<div class="wtb-modal" id="wtbRecModal" role="dialog" aria-modal="true" aria-labelledby="wtbRecTitle" hidden>',
      '  <div class="wtb-card wtb-card-wide">',
      '    <div class="wtb-head">',
      '      <div class="wtb-title" id="wtbRecTitle">🎬 화면 녹화 완료</div>',
      '      <button type="button" class="wtb-btn" data-wtb-close="rec" aria-label="닫기">✕</button>',
      '    </div>',
      '    <div class="wtb-rec-stage">',
      '      <video id="wtbRecVideo" controls playsinline></video>',
      '      <canvas id="wtbRecCanvas"></canvas>',
      '    </div>',
      '    <div class="wtb-penbar" id="wtbRecPenBar" hidden>',
      '      <div class="wtb-pen-tools">',
      '        <button type="button" class="wtb-btn wtb-btn-primary" data-wtb-rec-tool="free">✏️ 선</button>',
      '        <button type="button" class="wtb-btn" data-wtb-rec-tool="box">⬜ 박스</button>',
      '        <button type="button" class="wtb-btn" data-wtb-rec-tool="line">➖ 밑줄</button>',
      '        <button type="button" class="wtb-swatch is-on" data-wtb-rec-color="#EF4444" style="--c:#EF4444" aria-label="빨강">●</button>',
      '        <button type="button" class="wtb-swatch" data-wtb-rec-color="#F59E0B" style="--c:#F59E0B" aria-label="주황">●</button>',
      '        <button type="button" class="wtb-swatch" data-wtb-rec-color="#0D9488" style="--c:#0D9488" aria-label="청록">●</button>',
      '      </div>',
      '      <div class="wtb-pen-right">',
      '        <button type="button" class="wtb-btn" id="wtbRecUndoBar">↩ 되돌리기</button>',
      '        <button type="button" class="wtb-btn" id="wtbRecClear">지우기</button>',
      '      </div>',
      '    </div>',
      '    <div class="wtb-foot">',
      '      <button type="button" class="wtb-btn" id="wtbRecPenBtn">✏️ 펜 사용하기</button>',
      '      <button type="button" class="wtb-btn wtb-btn-undo" id="wtbRecUndo" hidden>↩ 되돌리기 (0)</button>',
      '      <span class="wtb-spacer"></span>',
      '      <button type="button" class="wtb-btn" data-wtb-close="rec">저장하지 않음</button>',
      '      <button type="button" class="wtb-btn wtb-btn-copy" id="wtbRecCopy">📋 요청 문구 복사</button>',
      '      <button type="button" class="wtb-btn wtb-btn-primary" id="wtbRecDl">💾 영상 저장</button>',
      '    </div>',
      '  </div>',
      '</div>',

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
    var dock = $('wtbDock');
    if (dock) {
      dock.style.setProperty('--wtb-right', (Number(cfg.offsetRight) || 0) + 'px');
      dock.style.setProperty('--wtb-bottom', (Number(cfg.offsetBottom) || 0) + 'px');
    }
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
        title: '❌ 생성할 수 없는 주소예요 (이메일 주소 포함)',
        message: '인터넷 규칙상 <b>@</b>가 들어간 이메일 주소 뒤에는 웹페이지를 붙일 수 없어서 브라우저로 열리지 않습니다.<br/>대신 앞 아이디로 <b><code>' +
          esc(idPart) + '.github.io' + esc(pathPart) + '</code></b> 또는 보유하신 도메인(예: <b>wonilpro.com' + esc(pathPart) + '</b>)을 써 보세요!'
      };
    }
    if (/\s/.test(raw)) {
      return {
        state: 'blocked', host: '', path: '', url: '',
        title: '❌ 주소에 공백(띄어쓰기)이 들어 있어요',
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
        title: '❌ 웹 주소 형식이 맞지 않아요',
        message: '영문·숫자·점(<code>.</code>)·슬래시(<code>/</code>)로 된 주소로 입력해 주세요.<br/>예: <code>wonilpro.com/no1</code> 또는 <code>enterpath1.github.io/no1</code>'
      };
    }
    if (/[^a-zA-Z0-9\-._~/%]/.test(path)) {
      return {
        state: 'warn', host: host, path: path, url: 'https://' + host + (path === '/' ? '' : path),
        title: '⚠️ 경로에 영문 외 문자가 있어요',
        message: '경로(<code>/</code> 뒤)는 영문·숫자·<code>-</code>로 적는 것이 안전하고 공유할 때도 깨지지 않습니다. (예: <code>' + esc(host) + '/no1</code>)',
        canSend: true, sendLabel: '📤 확인 후 생성 요청'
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
        title: '❌ 생성할 수 없는 주소예요 (' + blocked[1] + ' 소유 도메인)',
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
        title: '✅ 바로 생성할 수 있는 주소예요!',
        message: '예정 주소: <b><code>' + esc(fullUrl) + '</code></b><br/>보유하신 도메인(또는 GitHub Pages)이라 새 페이지를 바로 만들어 연결할 수 있습니다.',
        canSend: true, sendLabel: '📤 이 URL 생성 요청'
      };
    }
    return {
      state: 'warn', host: host, path: path, url: 'https://' + host + (path === '/' ? '' : path),
      title: '⚠️ 소유 여부 확인이 필요한 도메인이에요',
      message: '<b>' + esc(host) + '</b>가 아직 이 계정에 연결돼 있지 않습니다.<br/>이미 구매하신 도메인이면 연결 설정 후, 아직 없으면 도메인 구매부터 함께 도와드릴 수 있어요!',
      canSend: true, sendLabel: '📤 연결·생성 문의하기'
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
      btn.textContent = r.sendLabel || '📤 이 URL 생성 요청';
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
        var w = Math.max(320, Math.round(rootRect.width || global.innerWidth || 360));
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
      ub.textContent = '↩ 되돌리기 (' + n + ')';
    }
    if (ubb) {
      ubb.textContent = n > 0 ? '↩ 되돌리기 (' + n + ')' : '↩ 되돌리기';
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
      btn.textContent = cap.penOn ? '✏️ 펜 사용 중' : '✏️ 펜 사용하기';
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
      if (title) title.textContent = isIdea ? '💡 아이디어 찬스 (밑줄/박스 표시 후 제안)' : '📸 화면 캡처 완료';
      if (copyBtn) copyBtn.textContent = isIdea ? '💡 아이디어 문구 복사' : '📋 요청 문구 복사';
      if (dlBtn) dlBtn.textContent = isIdea ? '💾 PNG 저장' : '💾 PNG 저장';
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
        ? '요청 문구를 복사했어요. 피클 앱 채팅에 붙여넣고, 그림은 💾 PNG 저장으로 함께 보내 주세요.'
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
      sb.textContent = '📨 부스터에게 보내기';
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
      sb.textContent = '📨 부스터에게 보내기';
      sb.classList.remove('is-copied');
      if (hint) { hint.hidden = true; hint.textContent = ''; }
      return;
    }
    sb.textContent = isTouch ? '✅ 복사됨 (붙여넣기)' : '✅ 복사됨 (Ctrl+V)';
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
      if (b) { b.textContent = '📨 부스터에게 보내기'; b.classList.remove('is-copied'); }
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
        ? '✅ 캡처 이미지 복사 완료! 피클 채팅에 붙여넣기 해 주세요.'
        : '✅ 캡처 이미지 복사 완료! 피클 채팅에 Ctrl+V만 누르세요.', 4500);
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
      ub.textContent = '↩ 되돌리기 (' + n + ')';
    }
    if (ubb) {
      ubb.textContent = n > 0 ? '↩ 되돌리기 (' + n + ')' : '↩ 되돌리기';
      ubb.style.opacity = n > 0 ? '1' : '0.55';
    }
  }

  function syncLiveUndoUI() {
    var lb = $('wtbLiveUndoBtn');
    if (!lb) return;
    var n = live.strokes.length;
    lb.textContent = n > 0 ? '↩ 되돌리기 (' + n + ')' : '↩ 되돌리기';
    lb.style.opacity = n > 0 ? '1' : '0.55';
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
      btn.textContent = rec.penOn ? '✏️ 펜 사용 중' : '✏️ 펜 사용하기';
    }
    if (rec.penOn) redrawRecOverlay();
  }

  function setLivePen(on) {
    live.on = !!on;
    var lc = $('wtbLiveCanvas');
    var lb = $('wtbLivePenBtn');
    if (lc) lc.style.pointerEvents = live.on ? 'auto' : 'none';
    if (lb) {
      lb.style.background = live.on ? '#F59E0B' : '';
      lb.style.color = live.on ? '#111827' : '';
      lb.textContent = live.on ? '✏️ 그리는 중' : '✏️ 펜';
    }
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
    var lub = $('wtbLiveUndoBtn');
    var rbtn = $('wtbRecBtn');
    if (lc) {
      lc.hidden = true;
      lc.style.pointerEvents = 'none';
      try { lc.getContext('2d').clearRect(0, 0, lc.width, lc.height); } catch (e) {}
    }
    live.on = false; live.strokes = []; live.cur = null;
    if (lb) { lb.hidden = true; lb.textContent = '✏️ 펜'; lb.style.background = ''; lb.style.color = ''; }
    if (lub) { lub.hidden = true; lub.textContent = '↩ 되돌리기'; }
    if (rbtn) { rbtn.textContent = '🔴 영상 수정'; rbtn.style.background = ''; rbtn.style.color = ''; }
    try {
      if (rec.mr && rec.mr.state !== 'inactive') rec.mr.stop();
    } catch (e) {}
  }

  function toggleRecord() {
    var btn = $('wtbRecBtn');
    if (rec.on) { stopRecording(false); return; }
    if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function' || typeof MediaRecorder === 'undefined') {
      showToast('이 브라우저에서는 영상 녹화가 지원되지 않아요 (Chrome·Edge 최신 버전)', 2800);
      return;
    }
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

    var mime = '';
    var cands = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
    for (var i = 0; i < cands.length; i++) {
      try { if (MediaRecorder.isTypeSupported(cands[i])) { mime = cands[i]; break; } } catch (e) {}
    }
    try {
      rec.chunks = [];
      rec.silent = false;
      rec.vpW = vpW; rec.vpH = vpH; rec.ctx = rctx;
      var stream = rc.captureStream ? rc.captureStream(8) : probe.captureStream(8);
      rec.mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      rec.mr.ondataavailable = function (e) { if (e.data && e.data.size > 0) rec.chunks.push(e.data); };
      rec.mr.onstop = function () {
        var type = mime || 'video/webm';
        var ext = type.indexOf('mp4') >= 0 ? 'mp4' : 'webm';
        if (rec.url) { try { URL.revokeObjectURL(rec.url); } catch (e) {} }
        var blob = new Blob(rec.chunks, { type: type });
        rec.url = URL.createObjectURL(blob);
        if (rec.silent) { rec.silent = false; return; }
        var v = $('wtbRecVideo');
        if (v) {
          v.src = rec.url;
          v.onloadeddata = function () { try { if (v.currentTime === 0) v.currentTime = 0.1; } catch (e) {} };
        }
        rec.strokes = []; rec.cur = null; rec.penOn = false;
        setRecPen(false);
        syncRecUndoUI();
        var m = $('wtbRecModal');
        if (m) m.hidden = false;
        showToast('녹화를 마쳤어요', 1800);
      };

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
      live.on = false; live.strokes = []; live.cur = null;
      var lcEl = $('wtbLiveCanvas');
      if (lcEl) { lcEl.hidden = false; lcEl.style.pointerEvents = 'none'; redrawLive(); }
      var lbEl = $('wtbLivePenBtn'), lubEl = $('wtbLiveUndoBtn');
      if (lbEl) lbEl.hidden = false;
      if (lubEl) { lubEl.hidden = false; syncLiveUndoUI(); }
      if (btn) { btn.textContent = '⏹ 00:00'; btn.style.background = '#DC2626'; btn.style.color = '#fff'; }
      drawFrame();
      rec.mr.start(250);
      rec.frameTimer = setInterval(drawFrame, 450);
      rec.timer = setInterval(function () {
        if (!rec.on) return;
        var sec = Math.floor((Date.now() - rec.start) / 1000);
        if (btn) btn.textContent = '⏹ ' + (sec < 10 ? '0' : '') + Math.floor(sec / 60) + ':' + (sec % 60 < 10 ? '0' : '') + (sec % 60);
      }, 400);
      showToast('화면 녹화를 시작했어요. 펜으로 표시할 수 있어요', 2400);
    } catch (e) {
      rec.on = false;
      showToast('녹화를 시작할 수 없어요', 2400);
    }
  }

  function recCopyRequest() {
    var text = '[' + contextLabel() + '] 영상에서 표시한 부분 확인해 줘: ' + location.href;
    copyText(text).then(function (ok) {
      showToast(ok
        ? '요청 문구를 복사했어요. 피클 앱 채팅에 붙여넣고, 영상은 💾 영상 저장으로 함께 보내 주세요.'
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
  function bindEvents() {
    var pill = $('wtbPill');
    var hideBtn = $('wtbHideBtn');
    if (pill) pill.addEventListener('click', openBox);
    if (hideBtn) hideBtn.addEventListener('click', closeBox);

    var urlBtn = $('wtbUrlBtn');
    var ideaBtn = $('wtbIdeaBtn');
    var capBtn = $('wtbCapBtn');
    var recBtn = $('wtbRecBtn');
    var livePenBtn = $('wtbLivePenBtn');
    var liveUndoBtn = $('wtbLiveUndoBtn');
    if (urlBtn) urlBtn.addEventListener('click', openUrlModal);
    if (ideaBtn) ideaBtn.addEventListener('click', function () { openCapture('idea'); });
    if (capBtn) capBtn.addEventListener('click', function () { openCapture('capture'); });
    if (recBtn) recBtn.addEventListener('click', toggleRecord);
    if (livePenBtn) livePenBtn.addEventListener('click', function () { setLivePen(!live.on); });
    if (liveUndoBtn) liveUndoBtn.addEventListener('click', function () {
      if (!live.strokes.length) return;
      live.strokes.pop();
      redrawLive();
      syncLiveUndoUI();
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
      else if (kind === 'box') closeBox();
    });
    if (root) root.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') {
        var capM = $('wtbCapModal'), recM = $('wtbRecModal'), urlM = $('wtbUrlModal');
        if (recM && !recM.hidden) { closeRecModal(); ev.stopPropagation(); }
        else if (capM && !capM.hidden) { closeCapModal(); ev.stopPropagation(); }
        else if (urlM && !urlM.hidden) { closeUrlModal(); ev.stopPropagation(); }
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
        active: live.on, color: '#EF4444', tool: 'free',
        cur: live.cur, setCur: function (v) { live.cur = v; },
        push: function (v) { live.strokes.push(v); syncLiveUndoUI(); }
      };
    }, redrawLive);

    bindBoxDrag();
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
    bindEvents();
    return true;
  }

  function unmount() {
    if (!mounted) return;
    // 녹화 중이면 조용히 정리
    if (rec.on || rec.mr) {
      rec.silent = true;
      try { clearInterval(rec.timer); clearInterval(rec.frameTimer); } catch (e) {}
      try { if (rec.mr && rec.mr.state !== 'inactive') rec.mr.stop(); } catch (e) {}
      rec.on = false; rec.mr = null;
      if (rec.url) { try { URL.revokeObjectURL(rec.url); } catch (e) {} rec.url = ''; }
    }
    if (rec.url) { try { URL.revokeObjectURL(rec.url); } catch (e) {} rec.url = ''; }
    clearTimeout(toastTimer);
    clearTimeout(capSendTimer);
    clearTimeout(capHintTimer);
    var root = $(ROOT_ID);
    if (root && root.parentNode) root.parentNode.removeChild(root);
    mounted = false;
    boxOpen = false;
    drag.active = false;
    cap = { baseUrl: '', penOn: false, color: '#EF4444', tool: 'free', strokes: [], cur: null, mode: 'capture' };
    rec.penOn = false; rec.strokes = []; rec.cur = null; rec.tool = 'free'; rec.color = '#EF4444';
    live = { on: false, strokes: [], cur: null };
  }

  function openBox() {
    if (!mounted) return;
    var bar = $('wtbBar'), pill = $('wtbPill');
    if (!bar) return;
    boxOpen = true;
    bar.hidden = false;
    if (pill) { pill.hidden = true; pill.setAttribute('aria-expanded', 'true'); }
    applySavedBoxPos();
  }

  function closeBox() {
    var bar = $('wtbBar'), pill = $('wtbPill');
    if (bar) bar.hidden = true;
    if (pill) { pill.hidden = false; pill.setAttribute('aria-expanded', 'false'); }
    boxOpen = false;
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
    resetBoxPosition: resetBoxPosition,
    destroy: destroy
  };
})(typeof window !== 'undefined' ? window : this);
