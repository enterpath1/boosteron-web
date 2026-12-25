/* ==========================================================================
   boosteron.kr/erp — 웹판 어댑터 (로컬 미리보기 + Supabase 연동)
   --------------------------------------------------------------------------
   이 파일은 미니앱 원본 페이지(orig_index.html)를 거의 그대로 살리기 위한 얇은 층입니다.
     1) localStorage → 메모리 저장소 shim
        · 미리보기(PREVIEW) : data/snapshot.js 의 추출 스냅샷을 메모리에 올려 두고,
          바꾼 값은 메모리에만 남습니다(저장 안 됨).
        · 실서버(CLOUD)    : 로그인 성공 뒤 Supabase erp_kv 테이블에서 읽어오고,
          바꾼 키는 하나씩 erp_kv 로 upsert / delete 합니다.
     2) 6자리 PIN 스플래시 → 이메일(아이디) + 비밀번호 로그인 게이트
     3) fetch("api/...") → Supabase(erp_kv · Storage 버킷 erp-media) 로 라우팅
     4) 이미지 src="api/media/..." → 서명 URL(실서버) 또는 스냅샷 data URL(미리보기)로 치환
   ※ 이 파일에는 어떤 장부·레시피 데이터도 들어 있지 않습니다. 데이터는 로그인 뒤에만 읽습니다.
   ========================================================================== */
(function () {
  "use strict";

  var cfg = Object.assign(
    { supabaseUrl: "", supabaseAnonKey: "", bucket: "erp-media" },
    window.ERP_CONFIG || {}
  );
  var PREVIEW = !cfg.supabaseUrl || !cfg.supabaseAnonKey;
  var EXCLUDED_KEYS = { "wonil_erp_pin_v1": 1, "tb_last_capture_note": 1 };
  function isExcludedKey(k) {
    k = String(k);
    if (EXCLUDED_KEYS[k]) return true;
    // Supabase 세션 키(sb-<ref>-auth-token)는 원본 localStorage 에만 두고 erp_kv 로는 절대 올리지 않는다.
    if (k.indexOf("sb-") === 0 && k.indexOf("-auth-token") >= 0) return true;
    return false;
  }
  var BUCKET = cfg.bucket || "erp-media";

  var auth = { accessToken: null, userId: null, email: "", displayName: "", role: "admin" }; // role: admin | member
  var nativeFetch = window.fetch ? window.fetch.bind(window) : null;
  var nativeWinAdd = window.addEventListener.bind(window);
  var nativeDocAdd = document.addEventListener.bind(document);
  // localStorage shim 을 덮어쓰기 전에 브라우저 원본 localStorage 를 붙잡아 둔다 (boosteron.kr 메인 세션 공유용)
  var nativeLS = null;
  try { nativeLS = window.localStorage; } catch (e) {}
  function projectRefFromUrl(u) {
    try { return new URL(u).hostname.split(".")[0] || ""; } catch (e) { return ""; }
  }
  // boosteron.kr 메인 페이지의 Supabase JS SDK(v2) 가 세션을 저장하는 키
  var SB_AUTH_KEY = cfg.supabaseUrl ? "sb-" + projectRefFromUrl(cfg.supabaseUrl) + "-auth-token" : "";

  /* ------------------------------------------------------------------ *
   * 1) localStorage shim
   * ------------------------------------------------------------------ */
  var store = new Map();
  var mode = "locked"; // locked | preview | cloud
  var dirtyKeys = new Set();
  var deletedKeys = new Set();
  var syncTimer = null;

  function clearSyncState() {
    dirtyKeys.clear();
    deletedKeys.clear();
    if (syncTimer) { clearTimeout(syncTimer); syncTimer = null; }
  }

  var shim = {
    get length() { return store.size; },
    key: function (i) {
      var n = Number(i);
      if (!isFinite(n) || n < 0) return null;
      var keys = Array.from(store.keys());
      return n < keys.length ? keys[n] : null;
    },
    getItem: function (k) {
      k = String(k);
      return store.has(k) ? store.get(k) : null;
    },
    setItem: function (k, v) {
      k = String(k);
      v = String(v);
      store.set(k, v);
      if (mode === "cloud" && !isExcludedKey(k)) {
        deletedKeys.delete(k);
        dirtyKeys.add(k);
        scheduleSync();
      }
    },
    removeItem: function (k) {
      k = String(k);
      if (!store.has(k)) return;
      store.delete(k);
      if (mode === "cloud" && !isExcludedKey(k)) {
        dirtyKeys.delete(k);
        deletedKeys.add(k);
        scheduleSync();
      }
    },
    clear: function () {
      var keys = Array.from(store.keys());
      store.clear();
      if (mode === "cloud") {
        keys.forEach(function (k) {
          if (isExcludedKey(k)) return;
          dirtyKeys.delete(k);
          deletedKeys.add(k);
        });
        scheduleSync();
      }
    }
  };
  try {
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      enumerable: true,
      value: shim
    });
  } catch (e) {
    try { window.localStorage = shim; } catch (e2) {}
  }
  store.set("__erp_shim_check__", "1");
  var shimOk = shim.getItem("__erp_shim_check__") === "1";
  store.delete("__erp_shim_check__");

  /* ------------------------------------------------------------------ *
   * 1-B) 같은 도메인 세션 공유 (boosteron.kr 메인 ADMIN ↔ /erp)
   *   · 메인 페이지의 Supabase JS SDK 는 로그인 세션을 원본 localStorage 의
   *     "sb-<projectRef>-auth-token" 키에 JSON 으로 저장한다.
   *   · 앱 데이터용 shim 은 메모리 저장소(erp_kv)이므로, 세션만 nativeLS 에서 읽고 쓴다.
   *     (sb-…-auth-token 키는 isExcludedKey 로 erp_kv 동기화에서도 제외)
   * ------------------------------------------------------------------ */
  function buildSupabaseSession(j) {
    var expiresIn = Number(j && j.expires_in) || 3600;
    return {
      access_token: j.access_token,
      token_type: j.token_type || "bearer",
      expires_in: expiresIn,
      expires_at: Number(j.expires_at) || (Math.floor(Date.now() / 1000) + expiresIn),
      refresh_token: j.refresh_token || "",
      user: j.user || null
    };
  }

  function readSharedSession() {
    if (!SB_AUTH_KEY || !nativeLS) return null;
    var raw = null;
    try { raw = nativeLS.getItem(SB_AUTH_KEY); } catch (e) {}
    if (!raw) {
      // supabase-js 가 큰 세션을 조각내어 저장한 경우(key.0, key.1 …)도 이어 붙인다
      var parts = [], i = 0, chunk = null;
      try {
        while (i < 20 && (chunk = nativeLS.getItem(SB_AUTH_KEY + "." + i)) != null) { parts.push(chunk); i++; }
      } catch (e) {}
      if (parts.length) raw = parts.join("");
    }
    if (!raw) return null;
    try {
      var s = JSON.parse(raw);
      return s && typeof s === "object" ? s : null;
    } catch (e) { return null; }
  }

  function writeSharedSession(sess) {
    if (!SB_AUTH_KEY || !nativeLS || !sess) return;
    try {
      for (var i = 0; i < 20; i++) {
        if (nativeLS.getItem(SB_AUTH_KEY + "." + i) == null) break;
        nativeLS.removeItem(SB_AUTH_KEY + "." + i);
      }
      nativeLS.setItem(SB_AUTH_KEY, JSON.stringify(sess));
    } catch (e) {}
  }

  function clearSharedSession() {
    if (!SB_AUTH_KEY || !nativeLS) return;
    try {
      nativeLS.removeItem(SB_AUTH_KEY);
      for (var i = 0; i < 20; i++) {
        if (nativeLS.getItem(SB_AUTH_KEY + "." + i) == null) break;
        nativeLS.removeItem(SB_AUTH_KEY + "." + i);
      }
    } catch (e) {}
  }

  /* ------------------------------------------------------------------ *
   * 2) 앱 부팅(DOMContentLoaded)을 로그인 성공까지 붙잡아 둔다
   * ------------------------------------------------------------------ */
  var bootQueue = [];
  var booting = false;
  var bootDone = false;

  window.addEventListener = function (type, fn, opts) {
    if (type === "DOMContentLoaded" && typeof fn === "function" && !bootDone && !booting) {
      bootQueue.push(fn);
      return;
    }
    return nativeWinAdd(type, fn, opts);
  };
  document.addEventListener = function (type, fn, opts) {
    if (type === "DOMContentLoaded" && typeof fn === "function" && !bootDone && !booting) {
      bootQueue.push(fn);
      return;
    }
    return nativeDocAdd(type, fn, opts);
  };

  function runBoot() {
    booting = true;
    var q = bootQueue.slice();
    bootQueue = [];
    q.forEach(function (fn) {
      try { fn(new Event("DOMContentLoaded")); }
      catch (e) { console.error("[ERP] 부팅 오류:", e); }
    });
    booting = false;
    bootDone = true;
  }

  /* ------------------------------------------------------------------ *
   * 3) 스플래시 로딩 → 로그인 폼
   * ------------------------------------------------------------------ */
  function startSplashProgress() {
    var fill = document.getElementById("splashBarFill");
    var pct = document.getElementById("splashPct");
    var loading = document.getElementById("splashLoading");
    if (!loading) { showLogin(); return; }
    var v = 0;
    var timer = setInterval(function () {
      v = Math.min(100, v + Math.round(8 + Math.random() * 16));
      if (fill) fill.style.width = v + "%";
      if (pct) pct.textContent = v + "%";
      if (v >= 100) {
        clearInterval(timer);
        setTimeout(function () {
          loading.classList.add("done");
          if (!PREVIEW) {
            // 먼저 같은 도메인(boosteron.kr)에 이미 로그인된 세션이 있는지 확인한다
            trySharedSession().then(function (state) {
              if (state === "ok") {
                return cloudPrepare().then(function () {
                  clearSyncState();
                  mode = "cloud";
                  finishSplash();
                  runBoot();
                });
              }
              if (state === "not_member") {
                showLogin("현재 boosteron.kr에 로그인된 계정은 원일 ERP에 등록되어 있지 않습니다. ERP에 등록된 계정으로 로그인해 주세요.");
              } else {
                showLogin();
              }
            }).catch(function (e) {
              console.warn("[ERP] 세션 이어쓰기 실패:", e);
              auth.accessToken = null; auth.userId = null;
              showLogin();
            });
            return;
          }
          showLogin();
        }, 200);
      }
    }, 80);
  }

  function showLogin(noteText) {
    var form = document.getElementById("erpLoginForm");
    if (!form) return;
    form.classList.add("show");
    var note = document.getElementById("erpLoginNote");
    if (note) {
      note.textContent = PREVIEW
        ? "미리보기 모드 — 추출한 실제 데이터로 화면만 보여 드립니다. 이메일·비밀번호는 아무 값이나 넣으시면 됩니다. (변경 내용은 저장되지 않습니다)"
        : (noteText || "부스터온 계정(boosteron.kr ADMIN과 같은 계정)으로 로그인해 주세요.");
    }
  }

  function setLoginError(msg) {
    var el = document.getElementById("erpLoginError");
    if (el) el.textContent = msg || "";
  }

  function finishSplash() {
    var splash = document.getElementById("erpSplash");
    if (!splash) return;
    splash.classList.add("hide");
    setTimeout(function () { splash.style.display = "none"; }, 500);
  }

  function showPreviewBadge() {
    var badge = document.getElementById("erpPreviewBadge");
    if (!badge) {
      badge = document.createElement("div");
      badge.id = "erpPreviewBadge";
      badge.className = "erp-preview-badge";
      badge.textContent = "🧪 미리보기 모드 · 메모리 저장 (새로고침 시 초기화)";
      document.body.appendChild(badge);
    }
    badge.classList.add("show");
  }

  /* ------------------------------------------------------------------ *
   * 4) 로그인 / 데이터 적재
   * ------------------------------------------------------------------ */
  function normalizeEmail(input) {
    var s = String(input || "").trim();
    if (s && s.indexOf("@") < 0) s = s + "@boosteron.kr";
    return s;
  }

  async function cloudSignIn(email, password) {
    var res = await nativeFetch(cfg.supabaseUrl + "/auth/v1/token?grant_type=password", {
      method: "POST",
      headers: { "apikey": cfg.supabaseAnonKey, "Content-Type": "application/json" },
      body: JSON.stringify({ email: email, password: password })
    });
    var j = await res.json().catch(function () { return {}; });
    if (!res.ok || !j.access_token) {
      var msg = String((j && (j.error_description || j.msg || j.error)) || "");
      if (res.status === 400 || /invalid|not confirmed/i.test(msg)) {
        throw new Error("이메일(아이디) 또는 비밀번호가 맞지 않습니다.");
      }
      throw new Error("로그인에 실패했습니다. 잠시 후 다시 시도해 주세요. (" + res.status + ")");
    }
    auth.accessToken = j.access_token;
    auth.userId = (j.user && j.user.id) || null;
    var sess = buildSupabaseSession(j);

    // erp_profiles 에 등록된 계정만 허용
    var pres = await authedFetch("/rest/v1/erp_profiles?select=user_id,email,display_name,role&user_id=eq." + encodeURIComponent(auth.userId));
    var rows = await pres.json().catch(function () { return []; });
    if (!pres.ok) throw new Error("프로필을 확인하지 못했습니다. (" + pres.status + ")");
    if (!Array.isArray(rows) || rows.length === 0) {
      await signOutCloud();
      throw new Error("이 앱(원일 ERP)에 등록되지 않은 계정입니다. 대표님께 계정 등록을 요청해 주세요.");
    }
    var p = rows[0];
    auth.email = p.email || email;
    auth.displayName = p.display_name || "태승";
    auth.role = p.role === "member" ? "member" : "admin";
    // 메인 사이트 ADMIN 과 같은 도메인 세션 공유 — sb-<ref>-auth-token 에도 저장한다
    if (!sess.user) sess.user = { id: auth.userId, email: email };
    writeSharedSession(sess);
  }

  // 메인 사이트 ADMIN 로그인 세션(sb-<ref>-auth-token)이 있으면 별도 로그인 없이 그대로 이어서 진입한다.
  //   반환: "ok" | "none" | "not_member" | "expired"
  async function trySharedSession() {
    var sess = readSharedSession();
    if (!sess || !sess.access_token) return "none";
    var now = Math.floor(Date.now() / 1000);
    var exp = Number(sess.expires_at) || 0;
    if (!exp || exp <= now + 60) {
      // 토큰이 만료됐으면 refresh_token 으로 갱신하고, 갱신된 세션을 같은 키에 되쳐둔다
      if (!sess.refresh_token) return "expired";
      try {
        var rr = await nativeFetch(cfg.supabaseUrl + "/auth/v1/token?grant_type=refresh_token", {
          method: "POST",
          headers: { apikey: cfg.supabaseAnonKey, "Content-Type": "application/json" },
          body: JSON.stringify({ refresh_token: sess.refresh_token })
        });
        var rj = await rr.json().catch(function () { return {}; });
        if (!rr.ok || !rj.access_token) return "expired";
        var oldUser = sess.user || null;
        sess = buildSupabaseSession(rj);
        if (!sess.user && oldUser) sess.user = oldUser;
        writeSharedSession(sess);
      } catch (e) { return "expired"; }
    }
    var uid = (sess.user && sess.user.id) || null;
    if (!uid) return "none";
    auth.accessToken = sess.access_token;
    auth.userId = uid;
    try {
      var pres = await authedFetch("/rest/v1/erp_profiles?select=user_id,email,display_name,role&user_id=eq." + encodeURIComponent(uid));
      var rows = await pres.json().catch(function () { return []; });
      if (!pres.ok || !Array.isArray(rows) || rows.length === 0) {
        // ERP 미등록 계정: 메인 사이트 세션은 건드리지 않고 로그인 화면만 보여 준다
        auth.accessToken = null; auth.userId = null;
        return "not_member";
      }
      var p = rows[0];
      auth.email = p.email || (sess.user && sess.user.email) || "";
      auth.displayName = p.display_name || "태승";
      auth.role = p.role === "member" ? "member" : "admin";
      return "ok";
    } catch (e) {
      auth.accessToken = null; auth.userId = null;
      return "none";
    }
  }

  async function signOutCloud() {
    try {
      if (auth.accessToken) {
        // scope=local — 이 세션만 끊고 다른 기기의 로그인은 유지한다
        await nativeFetch(cfg.supabaseUrl + "/auth/v1/logout?scope=local", {
          method: "POST",
          headers: { apikey: cfg.supabaseAnonKey, Authorization: "Bearer " + auth.accessToken }
        });
      }
    } catch (e) {}
    // 같은 도메인에 공유된 세션 키도 함께 정리한다 (boosteron.kr ADMIN 로그아웃)
    clearSharedSession();
    auth.accessToken = null; auth.userId = null; auth.email = ""; auth.displayName = ""; auth.role = "admin";
  }

  function authedFetch(path, opts) {
    opts = opts || {};
    var headers = Object.assign({}, opts.headers || {}, {
      apikey: cfg.supabaseAnonKey,
      Authorization: "Bearer " + auth.accessToken
    });
    return nativeFetch(cfg.supabaseUrl + path, Object.assign({}, opts, { headers: headers }));
  }

  async function cloudLoadKv() {
    var from = 0;
    var pageSize = 1000;
    var total = 0;
    while (true) {
      var res = await authedFetch("/rest/v1/erp_kv?select=key,value&order=key.asc&limit=" + pageSize + "&offset=" + from);
      if (!res.ok) throw new Error("데이터를 불러오지 못했습니다. (" + res.status + ")");
      var rows = await res.json();
      if (!Array.isArray(rows) || rows.length === 0) break;
      rows.forEach(function (r) {
        if (!r || !r.key || isExcludedKey(r.key)) return;
        store.set(String(r.key), r.value == null ? "" : String(r.value));
      });
      total += rows.length;
      if (rows.length < pageSize) break;
      from += pageSize;
    }
    return total;
  }

  /* ------------------------------------------------------------------ *
   * 3-B) Storage(erp-media) 파일 목록 미리 확인 + 사진 주소 미리 해석
   *   · 미니앱 백엔드에서 옮기지 못한 기존 사진(Storage 에 파일이 아직 없음)은
   *     서명 URL 을 요청하지 않고 바로 기기 저장소(data URL) 사본 또는 자리표시 이미지로 보여 준다.
   * ------------------------------------------------------------------ */
  var storageObjects = null; // { media: { 'media/<id>': 1 }, files: { 'files/<id>': 1 } }
  async function cloudListBucket() {
    if (!auth.accessToken) return;
    var out = { media: {}, files: {} };
    var prefixes = ["media", "files"];
    for (var i = 0; i < prefixes.length; i++) {
      var prefix = prefixes[i];
      try {
        var res = await nativeFetch(cfg.supabaseUrl + "/storage/v1/object/list/" + BUCKET, {
          method: "POST",
          headers: { apikey: cfg.supabaseAnonKey, Authorization: "Bearer " + auth.accessToken, "Content-Type": "application/json" },
          body: JSON.stringify({ prefix: prefix, limit: 1000, offset: 0 })
        });
        if (!res.ok) return;
        var arr = await res.json().catch(function () { return null; });
        if (!Array.isArray(arr)) return;
        arr.forEach(function (o) {
          if (o && o.name) out[prefix][prefix + "/" + o.name] = 1;
        });
      } catch (e) { return; }
    }
    storageObjects = out;
  }

  // 로그인 직후 : 저장소 목록 → erp_kv 적재 → 사진 주소 미리 풀기
  async function cloudPrepare() {
    await cloudListBucket();
    var n = await cloudLoadKv();
    await warmMediaCache();
    return n;
  }

  // erp_kv 값 안의 api/media/… · api/file/… 주소를 미리 해석해 mediaSrcCache 에 넣어 둔다.
  //   → 앱이 화면을 그리는 순간 <img> 가 곷바로 바뀌고, 'api/media/…' 상대 주소로 404 요청이 나가지 않는다.
  async function warmMediaCache() {
    var urls = {};
    store.forEach(function (v) {
      if (typeof v !== "string" || v.indexOf("api/") < 0) return;
      var m = v.match(/api\/(?:media|file)\/[A-Za-z0-9_-]+(?:\?v=[0-9]+)?/g);
      if (m) m.forEach(function (u) { urls[u] = 1; });
    });
    var list = Object.keys(urls);
    for (var i = 0; i < list.length; i++) {
      try { await resolveMediaSrc(list[i]); } catch (e) {}
    }
  }

  function previewLoadSnapshot() {
    var snap = window.__ERP_PREVIEW_SNAPSHOT__;
    if (!snap || typeof snap !== "object") {
      throw new Error("미리보기 스냅샷(data/snapshot.js)을 찾지 못했습니다.");
    }
    Object.keys(snap).forEach(function (k) {
      if (isExcludedKey(k)) return;
      var v = snap[k];
      if (v == null) return;
      store.set(String(k), typeof v === "string" ? v : JSON.stringify(v));
    });

    // --- 미리보기 전용: 'api/media/...' 사진 주소를 실제로 열 수 있는 값으로 바꿔 끼운다 ---
    //  · 서버(백엔드)에만 있는 사진은 미리보기에서 내려받을 수 없으니 자리표시 이미지로 보여 준다.
    //  · 기기 사본(data URL)이 스냅샷에 함께 들어 있는 영수증 사진은 그 사본을 쓴다.
    store.forEach(function (v, k) {
      if (v.indexOf("api/media/") !== 0) return;
      if (k.indexOf("fb_arc_img_") === 0 || k.indexOf("tax_exp_img_") === 0) {
        store.set(k, MISSING_MEDIA_IMG);
      }
    });
    var finRaw = store.get("wonil_erp_finance_entries_v1");
    if (finRaw && finRaw.indexOf("api/media/") >= 0) {
      finRaw = finRaw.replace(/api\/media\/fin_fin_([A-Za-z0-9_]+)(\?v=[0-9]+)?/g, function (m, suffix) {
        var du = store.get("wonil_fin_img_fin_" + suffix) || "";
        return du.indexOf("data:") === 0 ? du : MISSING_MEDIA_IMG;
      });
      store.set("wonil_erp_finance_entries_v1", finRaw);
    }
  }

  function scheduleSync(delay) {
    if (mode !== "cloud") return;
    if (syncTimer) return;
    syncTimer = setTimeout(function () {
      syncTimer = null;
      flushSync();
    }, typeof delay === "number" ? delay : 350);
  }

  var syncChain = Promise.resolve();
  function flushSync() {
    if (mode !== "cloud" || !auth.accessToken) return;
    var ups = Array.from(dirtyKeys);
    var dels = Array.from(deletedKeys);
    dirtyKeys.clear();
    deletedKeys.clear();
    if (!ups.length && !dels.length) return;

    syncChain = syncChain.then(async function () {
      if (ups.length) {
        var rows = ups.filter(function (k) { return store.has(k); }).map(function (k) {
          return { key: k, value: String(store.get(k)), updated_by: auth.userId };
        });
        if (rows.length) {
          try {
            var r = await authedFetch("/rest/v1/erp_kv?on_conflict=key", {
              method: "POST",
              headers: { "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
              body: JSON.stringify(rows)
            });
            if (!r.ok) throw new Error("HTTP " + r.status);
          } catch (e) {
            rows.forEach(function (row) { dirtyKeys.add(row.key); });
            console.warn("[ERP] erp_kv 저장 실패 — 다시 시도합니다:", e);
            scheduleSync(3000);
          }
        }
      }
      for (var i = 0; i < dels.length; i++) {
        try {
          var dr = await authedFetch("/rest/v1/erp_kv?key=eq." + encodeURIComponent(dels[i]), { method: "DELETE" });
          if (!dr.ok) throw new Error("HTTP " + dr.status);
        } catch (e) {
          deletedKeys.add(dels[i]);
          console.warn("[ERP] erp_kv 삭제 실패 — 다시 시도합니다:", e);
          scheduleSync(3000);
        }
      }
    }).catch(function (e) { console.warn("[ERP] sync error", e); });
  }

  var loginBusy = false;
  async function handleLoginSubmit(ev) {
    if (ev) ev.preventDefault();
    if (loginBusy) return;
    var emailEl = document.getElementById("erpLoginEmail");
    var pwEl = document.getElementById("erpLoginPassword");
    var btn = document.getElementById("erpLoginSubmit");
    var emailRaw = emailEl ? emailEl.value.trim() : "";
    var pw = pwEl ? pwEl.value : "";
    if (!emailRaw) { setLoginError("이메일(아이디)을 입력해 주세요."); if (emailEl) emailEl.focus(); return; }
    if (!pw) { setLoginError("비밀번호를 입력해 주세요."); if (pwEl) pwEl.focus(); return; }

    loginBusy = true;
    setLoginError("");
    if (btn) { btn.disabled = true; btn.textContent = "로그인 중..."; }

    try {
      if (PREVIEW) {
        await new Promise(function (r) { setTimeout(r, 120); });
        auth.userId = "preview-user";
        auth.email = emailRaw;
        auth.displayName = "태승";
        auth.role = "admin";
        clearSyncState();
        store.clear();
        previewLoadSnapshot();
        mode = "preview";
      } else {
        await cloudSignIn(normalizeEmail(emailRaw), pw);
        clearSyncState();
        store.clear();
        await cloudPrepare();
        mode = "cloud";
      }
      finishSplash();
      runBoot();
      if (PREVIEW) showPreviewBadge();
    } catch (e) {
      console.error("[ERP] 로그인 실패:", e);
      setLoginError((e && e.message) || "로그인에 실패했습니다.");
      if (btn) { btn.disabled = false; btn.textContent = "로그인"; }
      var pe = document.getElementById("erpLoginPassword");
      if (pe) pe.value = "";
    } finally {
      loginBusy = false;
    }
  }

  /* ------------------------------------------------------------------ *
   * 5) api/... 라우팅 (미니앱 백엔드 app.py 대체)
   * ------------------------------------------------------------------ */
  var previewMedia = {};   // id -> dataURL (미리보기에서 새로 올린 사진)
  var previewFiles = {};   // fid -> { blob, name, type }
  var previewFileParts = {}; // fid -> { meta, chunks: Uint8Array[] }
  var mediaSrcCache = {};  // 'api/media/..' -> 해석된 URL/dataURL

  function jsonResponse(obj, status) {
    return new Response(JSON.stringify(obj), {
      status: status || 200,
      headers: { "Content-Type": "application/json" }
    });
  }

  function dataUrlToBlob(dataUrl) {
    var i = String(dataUrl || "").indexOf(",");
    if (i < 0) throw new Error("bad data url");
    var head = dataUrl.slice(0, i);
    var body = dataUrl.slice(i + 1);
    var m = head.match(/data:([^;]+)/);
    var mime = (m && m[1]) || "application/octet-stream";
    var bin = atob(body);
    var arr = new Uint8Array(bin.length);
    for (var j = 0; j < bin.length; j++) arr[j] = bin.charCodeAt(j);
    return new Blob([arr], { type: mime });
  }

  function b64ToBytes(b64) {
    var bin = atob(b64);
    var arr = new Uint8Array(bin.length);
    for (var j = 0; j < bin.length; j++) arr[j] = bin.charCodeAt(j);
    return arr;
  }

  async function cloudUploadObject(path, blob) {
    var res = await nativeFetch(cfg.supabaseUrl + "/storage/v1/object/" + BUCKET + "/" + path, {
      method: "POST",
      headers: {
        apikey: cfg.supabaseAnonKey,
        Authorization: "Bearer " + auth.accessToken,
        "Content-Type": blob.type || "application/octet-stream",
        "x-upsert": "true",
        "cache-control": "3600"
      },
      body: blob
    });
    if (!res.ok) {
      var t = await res.text().catch(function () { return ""; });
      throw new Error("storage upload failed " + res.status + " " + t.slice(0, 160));
    }
    return path;
  }

  async function cloudDeleteObject(path) {
    try {
      await nativeFetch(cfg.supabaseUrl + "/storage/v1/object/" + BUCKET + "/" + path, {
        method: "DELETE",
        headers: { apikey: cfg.supabaseAnonKey, Authorization: "Bearer " + auth.accessToken }
      });
    } catch (e) {}
  }

  var signedCache = {}; // path -> {url, exp}
  async function cloudSignedUrl(path) {
    var c = signedCache[path];
    if (c && c.exp > Date.now() + 60000) return c.url;
    var res = await nativeFetch(cfg.supabaseUrl + "/storage/v1/object/sign/" + BUCKET + "/" + path, {
      method: "POST",
      headers: {
        apikey: cfg.supabaseAnonKey,
        Authorization: "Bearer " + auth.accessToken,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ expiresIn: 3600 })
    });
    if (!res.ok) { signedCache[path] = { url: "", exp: Date.now() + 120000 }; return ""; }
    var j = await res.json().catch(function () { return {}; });
    if (!j.signedURL) { signedCache[path] = { url: "", exp: Date.now() + 120000 }; return ""; }
    var url = j.signedURL.indexOf("http") === 0 ? j.signedURL : (cfg.supabaseUrl + "/storage/v1" + j.signedURL);
    signedCache[path] = { url: url, exp: Date.now() + 3500000 };
    return url;
  }

  var MISSING_MEDIA_IMG =
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200" viewBox="0 0 320 200">' +
      '<rect width="320" height="200" fill="#1F2937"/>' +
      '<text x="160" y="96" text-anchor="middle" fill="#9CA3AF" font-family="sans-serif" font-size="15">미니앱 서버 보관 사진</text>' +
      '<text x="160" y="122" text-anchor="middle" fill="#6B7280" font-family="sans-serif" font-size="12">아직 이관되지 않은 사진입니다</text>' +
      "</svg>"
    );

  // 'api/media/<id>?v=...' → 미리보기 스냅샷에 data URL 사본이 있으면 그것
  function previewMediaFallback(apiUrl) {
    var id = String(apiUrl || "").replace(/^api\/media\//, "").split("?")[0];
    if (previewMedia[id]) return previewMedia[id];
    var key = "";
    if (id.indexOf("fin_") === 0) key = "wonil_fin_img_" + id.slice(4);
    else if (id.indexOf("arc_") === 0) key = "fb_arc_img_" + id.slice(4);
    else if (id.indexOf("tax_exp_") === 0) key = "tax_exp_img_" + id.slice(8);
    if (key) {
      var v = store.get(key) || "";
      if (v.indexOf("data:") === 0) return v;
    }
    return "";
  }

  function mediaStoragePath(apiUrl) {
    var s = String(apiUrl || "");
    if (s.indexOf("api/media/") === 0) return "media/" + s.slice(10).split("?")[0];
    if (s.indexOf("api/file/") === 0) return "files/" + s.slice(9).split("?")[0];
    return "";
  }

  // <img src="api/media/..."> 를 실제로 열 수 있는 주소로 바꾼다
  function resolveMediaSrc(apiUrl) {
    if (mediaSrcCache[apiUrl]) return Promise.resolve(mediaSrcCache[apiUrl]);
    if (PREVIEW) {
      var fb = previewMediaFallback(apiUrl);
      var out = fb || MISSING_MEDIA_IMG;
      mediaSrcCache[apiUrl] = out;
      return Promise.resolve(out);
    }
    var path = mediaStoragePath(apiUrl);
    if (!path) return Promise.resolve("");
    // Storage 목록을 받아 두었고 그 안에 파일이 없으면 → 서명 URL 요청 없이 바로 대체 이미지
    if (storageObjects) {
      var folder = path.split("/")[0];
      if (!storageObjects[folder] || !storageObjects[folder][path]) {
        var fb2 = previewMediaFallback(apiUrl);
        var out2 = fb2 || MISSING_MEDIA_IMG;
        mediaSrcCache[apiUrl] = out2;
        return Promise.resolve(out2);
      }
    }
    return cloudSignedUrl(path).then(function (url) {
      if (url) { mediaSrcCache[apiUrl] = url; return url; }
      var fb3 = previewMediaFallback(apiUrl);
      var out3 = fb3 || MISSING_MEDIA_IMG;
      mediaSrcCache[apiUrl] = out3;
      return out3;
    }).catch(function () { return ""; });
  }

  function rewriteImgSrc(img) {
    if (!img || img.nodeType !== 1 || img.tagName !== "IMG") return;
    var src = img.getAttribute("src") || "";
    if (src.indexOf("api/media/") !== 0 && src.indexOf("api/file/") !== 0) return;
    resolveMediaSrc(src).then(function (url) {
      if (!url) return;
      if (img.getAttribute("src") === src) img.setAttribute("src", url);
    });
  }

  function scanMediaImgs(root) {
    if (!root || root.nodeType !== 1) return;
    if (root.tagName === "IMG") { rewriteImgSrc(root); return; }
    var list = root.querySelectorAll ? root.querySelectorAll('img[src^="api/"]') : [];
    for (var i = 0; i < list.length; i++) rewriteImgSrc(list[i]);
  }

  function startMediaObserver() {
    scanMediaImgs(document.body);
    try {
      var mo = new MutationObserver(function (muts) {
        for (var i = 0; i < muts.length; i++) {
          var m = muts[i];
          if (m.type === "attributes") {
            if (m.target && m.target.tagName === "IMG") rewriteImgSrc(m.target);
          } else if (m.addedNodes && m.addedNodes.length) {
            for (var j = 0; j < m.addedNodes.length; j++) scanMediaImgs(m.addedNodes[j]);
          }
        }
      });
      mo.observe(document.body || document.documentElement, {
        subtree: true, childList: true, attributes: true, attributeFilter: ["src"]
      });
    } catch (e) {}
  }

  async function handleApi(url, init) {
    var method = String((init && init.method) || "GET").toUpperCase();
    var body = null;
    if (init && typeof init.body === "string" && init.body) {
      try { body = JSON.parse(init.body); } catch (e) { body = null; }
    }
    var path = url.split("?")[0];

    // --- 신원 ---
    if (path === "api/whoami") {
      return jsonResponse({
        ok: true,
        user: auth.userId || "",
        role: auth.role === "member" ? "member" : "owner",
        registered: true,
        name: auth.displayName || "태승",
        lock_others: false
      });
    }
    if (path === "api/settings") {
      return jsonResponse({ ok: true });
    }
    if (path === "api/register-name") {
      return jsonResponse({ ok: true, name: auth.displayName || "태승" });
    }

    // --- 사진(api/media) ---
    if (path === "api/media" && method === "POST") {
      var id = String((body && body.id) || "");
      var dataUrl = String((body && body.data_url) || "");
      if (!/^[A-Za-z0-9_-]{1,120}$/.test(id) || dataUrl.indexOf("data:image/") !== 0) {
        return jsonResponse({ ok: false, error: "invalid_media" }, 400);
      }
      try {
        if (PREVIEW) {
          previewMedia[id] = dataUrl;
          return jsonResponse({ ok: true, id: id, url: "api/media/" + id, size: dataUrl.length });
        }
        var blob = dataUrlToBlob(dataUrl);
        await cloudUploadObject("media/" + id, blob);
        if (storageObjects) storageObjects.media["media/" + id] = 1;
        delete mediaSrcCache["api/media/" + id];
        signedCache["media/" + id] = null;
        return jsonResponse({ ok: true, id: id, url: "api/media/" + id, size: blob.size });
      } catch (e) {
        console.warn("[ERP] media upload error", e);
        return jsonResponse({ ok: false, error: "upload_failed" }, 500);
      }
    }
    if (path.indexOf("api/media/") === 0) {
      var mid = path.slice(10);
      if (method === "DELETE") {
        if (PREVIEW) { delete previewMedia[mid]; }
        else { await cloudDeleteObject("media/" + mid); if (storageObjects) delete storageObjects.media["media/" + mid]; }
        delete mediaSrcCache["api/media/" + mid];
        delete signedCache["media/" + mid];
        return jsonResponse({ ok: true });
      }
      if (PREVIEW) {
        var du = previewMediaFallback("api/media/" + mid);
        if (du) return nativeFetch(du);
        return new Response("", { status: 404 });
      }
      var su = await cloudSignedUrl("media/" + mid);
      if (!su) return new Response("", { status: 404 });
      return nativeFetch(su);
    }

    // --- 자료실 파일(api/file) ---
    if (path === "api/file/init" && method === "POST") {
      var fid = String((body && body.id) || "");
      var name = String((body && body.name) || "").slice(0, 160);
      var ctype = String((body && body.type) || "application/octet-stream");
      if (!/^[A-Za-z0-9_-]{1,120}$/.test(fid) || !name) {
        return jsonResponse({ ok: false, error: "invalid" }, 400);
      }
      previewFileParts[fid] = { meta: { id: fid, name: name, type: ctype, size: Number(body && body.size) || 0 }, chunks: [] };
      return jsonResponse({ ok: true, id: fid, max: 20 * 1024 * 1024 });
    }
    if (path === "api/file/chunk" && method === "POST") {
      var cfid = String((body && body.id) || "");
      var slot = previewFileParts[cfid];
      if (!slot) return jsonResponse({ ok: false, error: "no_upload" }, 404);
      slot.chunks.push(b64ToBytes(String((body && body.data) || "")));
      return jsonResponse({ ok: true });
    }
    if (path === "api/file/finish" && method === "POST") {
      var ffid = String((body && body.id) || "");
      var s2 = previewFileParts[ffid];
      if (!s2) return jsonResponse({ ok: false, error: "no_upload" }, 404);
      var total = s2.chunks.reduce(function (n, c) { return n + c.length; }, 0);
      var merged = new Uint8Array(total);
      var off = 0;
      s2.chunks.forEach(function (c) { merged.set(c, off); off += c.length; });
      var fblob = new Blob([merged], { type: s2.meta.type || "application/octet-stream" });
      delete previewFileParts[ffid];
      try {
        if (!PREVIEW) {
          await cloudUploadObject("files/" + ffid, fblob);
          if (storageObjects) storageObjects.files["files/" + ffid] = 1;
        } else {
          previewFiles[ffid] = { blob: fblob, name: s2.meta.name, type: s2.meta.type };
        }
        return jsonResponse({ ok: true, id: ffid, url: "api/file/" + ffid, size: total, name: s2.meta.name, type: s2.meta.type });
      } catch (e) {
        console.warn("[ERP] file upload error", e);
        return jsonResponse({ ok: false, error: "upload_failed" }, 500);
      }
    }
    if (path.indexOf("api/file/") === 0) {
      var idf = path.slice(9);
      if (method === "DELETE") {
        if (PREVIEW) { delete previewFiles[idf]; }
        else { await cloudDeleteObject("files/" + idf); if (storageObjects) delete storageObjects.files["files/" + idf]; }
        delete mediaSrcCache["api/file/" + idf];
        delete signedCache["files/" + idf];
        return jsonResponse({ ok: true });
      }
      if (PREVIEW) {
        var pf = previewFiles[idf];
        if (!pf) return new Response("", { status: 404 });
        return new Response(pf.blob, { status: 200, headers: { "Content-Type": pf.type || "application/octet-stream" } });
      }
      var fu = await cloudSignedUrl("files/" + idf);
      if (!fu) return new Response("", { status: 404 });
      return nativeFetch(fu);
    }

    console.warn("[ERP] 알 수 없는 api 경로:", url);
    return jsonResponse({ ok: false, error: "not_supported" }, 404);
  }

  window.fetch = function (input, init) {
    try {
      var url = typeof input === "string" ? input : (input && input.url) || "";
      if (url.indexOf("api/") === 0) return handleApi(url, init || {});
    } catch (e) {
      console.error("[ERP] fetch 어댑터 오류:", e);
    }
    return nativeFetch(input, init);
  };

  /* ------------------------------------------------------------------ *
   * 6) DOM 준비 → 로딩 → 로그인 게이트
   * ------------------------------------------------------------------ */
  function onNativeReady() {
    // 미니앱 전용 'prompt:' 링크는 웹에서 동작하지 않으므로 숨긴다.
    try {
      document.querySelectorAll('a[href^="prompt:"]').forEach(function (a) { a.style.display = "none"; });
    } catch (e) {}

    var form = document.getElementById("erpLoginForm");
    if (form) form.addEventListener("submit", handleLoginSubmit);

    if (!shimOk) {
      // 혹시 브라우저가 localStorage 덮어쓰기를 막은 경우: 최소한 미리보기는 동작하게
      console.warn("[ERP] localStorage shim 을 설치하지 못했습니다.");
    }
    startSplashProgress();
  }

  // 로그인 전에도 브라우저가 스플래시를 보여 주므로, DOM 준비되자마자 로딩 → 로그인 폼
  nativeWinAdd("DOMContentLoaded", onNativeReady);

  // 로그인 후 헤더의 백업 버튼 줄 맨 끝에 '로그아웃' 버튼을 붙인다 (원본 HTML 은 그대로 둠)
  //  · ERP 작업 화면(#erpBackupGroup)과 랩 화면(#labBackupGroup) 헤더 양쪽에 붙인다.
  function makeLogoutButton(id) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.id = id;
    btn.className = "btn btn-sm erp-logout-btn";
    btn.title = "로그아웃 (boosteron.kr ADMIN 세션도 함께 정리됩니다)";
    btn.textContent = "🔒 로그아웃";
    btn.addEventListener("click", function () {
      if (btn.disabled) return;
      btn.disabled = true;
      btn.textContent = "로그아웃 중...";
      signOutCloud().then(function () {
        try { location.reload(); } catch (e) {}
      });
    });
    return btn;
  }

  function injectLogoutUi() {
    if (PREVIEW) return;
    var targets = [
      { id: "erpBackupGroup", btnId: "erpLogoutBtn" },
      { id: "labBackupGroup", btnId: "erpLogoutBtnLab" }
    ];
    targets.forEach(function (t) {
      var group = document.getElementById(t.id);
      if (!group || document.getElementById(t.btnId)) return;
      group.appendChild(makeLogoutButton(t.btnId));
    });
  }

  /* 앱(원본 페이지 스크립트)이 부팅 끝에 startErpSplash() 를 부르므로 여기서 마무리한다 */
  window.ERPWeb = {
    preview: PREVIEW,
    auth: auth,
    afterBoot: function () {
      try { if (typeof window.wtbSyncErp === "function") window.wtbSyncErp(); } catch (e) {}
      // 다크/라이트 설정은 스크립트가 읽히는 시점에 한 번 적용되는데, 그때는 아직 저장값이 없으므로
      // 로그인으로 값을 불러온 뒤 원래 페이지의 applyDarkMode 를 다시 불러 준다.
      try {
        if (typeof applyDarkMode === "function") {
          applyDarkMode(localStorage.getItem("wonil_dark_mode_v1") === "1");
        }
      } catch (e) {}
      startMediaObserver();
      if (PREVIEW) showPreviewBadge();
      else injectLogoutUi();
    },
    resolveMediaSrc: resolveMediaSrc,
    signOut: signOutCloud,
    trySharedSession: trySharedSession,
    readSharedSession: readSharedSession,
    writeSharedSession: writeSharedSession,
    clearSharedSession: clearSharedSession,
    sBAuthKey: SB_AUTH_KEY,
    __shim: shim
  };
})();
