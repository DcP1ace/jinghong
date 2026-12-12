/*
 * Demo backend.
 *
 * The GitHub Pages build is the real console with this file standing in for the FastAPI
 * server. It answers every endpoint the console calls with fixture data, and replays a
 * scripted agent run as the same WebSocket event stream the live app produces — so the
 * whole UI, including every button, is driven exactly as it is in a real install.
 *
 * Deliberately no network access and no persistence beyond localStorage keys the console
 * already owns: a demo must never be able to reach a real sandbox, proxy, mailbox or model.
 */
(function () {
  "use strict";

  const NOW = Date.now() / 1000;
  const LOCAL_KEY = "perch.demo.v1";

  /* ------------------------------------------------------------------ fixtures */

  const providers = [
    {
      id: "prov_demo_anthropic",
      name: "Anthropic",
      protocol: "anthropic_messages",
      base_url: "https://api.anthropic.com",
      model: "claude-sonnet-5-5",
      masked_api_key: "sk-ant-••••••••••••4f2a",
      is_default: true,
      proxy_url: "",
    },
    {
      id: "prov_demo_openai",
      name: "OpenAI 兼容",
      protocol: "openai_chat",
      base_url: "https://api.example.com/v1",
      model: "gpt-compatible-large",
      masked_api_key: "sk-••••••••••••9c11",
      is_default: false,
      proxy_url: "socks5h://127.0.0.1:19003",
    },
    {
      id: "prov_demo_gemini",
      name: "Gemini",
      protocol: "gemini_native",
      base_url: "https://generativelanguage.googleapis.com",
      model: "gemini-2.5-pro",
      masked_api_key: "AIza••••••••••••7b30",
      is_default: false,
      proxy_url: "",
    },
  ];

  const proxies = [
    {
      id: "px_01",
      label: "新加坡 · 住宅",
      masked_value: "socks5h://user:demo-pass@sg1.example.net:1080",
      protocol: "socks5h",
      status: "active",
      last_exit_ip: "203.0.113.24",
      last_country: "SG",
      last_latency_ms: 182,
    },
    {
      id: "px_02",
      label: "东京 · 机房",
      masked_value: "http://user:demo-pass@jp2.example.net:8080",
      protocol: "http",
      status: "active",
      last_exit_ip: "198.51.100.7",
      last_country: "JP",
      last_latency_ms: 96,
    },
    {
      id: "px_03",
      label: "法兰克福 · 住宅",
      masked_value: "socks5://user:demo-pass@de4.example.net:1080",
      protocol: "socks5",
      status: "pending",
      last_exit_ip: "",
      last_country: "",
      last_latency_ms: 0,
    },
    {
      id: "px_04",
      label: "洛杉矶 · 机房",
      masked_value: "https://user:demo-pass@us9.example.net:443",
      protocol: "https",
      status: "error",
      last_exit_ip: "",
      last_country: "",
      last_latency_ms: 0,
      last_error: "CONNECT 超时（10s）",
    },
  ];

  const folders = [
    { id: "folder_register", name: "页面验收", created_at: NOW - 86400 * 3 },
    { id: "folder_research", name: "项目资料", created_at: NOW - 86400 * 9 },
  ];

  const runs = [
    {
      id: "run_demo_regflow",
      title: "首页移动端检查",
      status: "completed",
      folder_id: "folder_register",
      is_pinned: false,
      is_archived: false,
      created_at: NOW - 5400,
      updated_at: NOW - 300,
      provider_id: providers[0].id,
      usage: { prompt_tokens: 184320, completion_tokens: 24180, cached_tokens: 96000, calls: 61 },
    },
    {
      id: "run_demo_sign",
      title: "本周任务简报",
      status: "completed",
      folder_id: "folder_research",
      is_pinned: true,
      is_archived: false,
      created_at: NOW - 86400 * 2,
      updated_at: NOW - 86400,
      provider_id: providers[2].id,
      usage: { prompt_tokens: 96210, completion_tokens: 13240, cached_tokens: 0, calls: 34 },
    },
    {
      id: "run_demo_mailbox",
      title: "素材文件分类",
      status: "stopped",
      folder_id: "",
      is_pinned: false,
      is_archived: false,
      created_at: NOW - 86400 * 4,
      updated_at: NOW - 86400 * 3,
      provider_id: providers[1].id,
      usage: { prompt_tokens: 42880, completion_tokens: 6180, cached_tokens: 0, calls: 15 },
    },
    {
      id: "run_demo_archived",
      title: "上月验收记录",
      status: "completed",
      folder_id: "",
      is_pinned: false,
      is_archived: true,
      created_at: NOW - 86400 * 12,
      updated_at: NOW - 86400 * 11,
      provider_id: providers[0].id,
      usage: { prompt_tokens: 208400, completion_tokens: 39210, cached_tokens: 0, calls: 88 },
    },
  ];

  const mailAccounts = [
    { email: "scraps-ploys4q@icloud.com", kind: "icloud", label: "注册链路 A", status: "active", last_error: "", last_checked_at: NOW - 180 },
    { email: "batch.qa.0142@outlook.com", kind: "microsoft", label: "MS 池 01", status: "active", last_error: "", last_checked_at: NOW - 420 },
    { email: "batch.qa.0143@outlook.com", kind: "microsoft", label: "MS 池 02", status: "active", last_error: "", last_checked_at: NOW - 900 },
    { email: "hide-8f2c91@icloud.com", kind: "icloud", label: "隐藏邮箱", status: "active", last_error: "", last_checked_at: NOW - 1500 },
    { email: "batch.qa.0099@outlook.com", kind: "microsoft", label: "MS 池 00", status: "invalid", last_error: "refresh_token 已失效", last_checked_at: NOW - 7200 },
  ];

  const mailMessages = [
    {
      folder: "inbox",
      from: "Acme Verify <no-reply@acme-example.com>",
      subject: "Your verification code is 481920",
      received_at: "今天 14:02",
      primary_code: "481920",
      primary_link: "",
      sanitized_body:
        "Hi,\n\nUse the code below to finish signing in. It expires in 10 minutes.\n\n    481920\n\nIf you did not request this, ignore this email.\n\n— Acme",
    },
    {
      folder: "inbox",
      from: "Acme Accounts <accounts@acme-example.com>",
      subject: "Confirm your email address",
      received_at: "今天 14:01",
      primary_code: "",
      primary_link: "https://acme-example.com/verify?token=demo-verify-token",
      sanitized_body:
        "Welcome!\n\nConfirm your address to activate the account:\n\nhttps://acme-example.com/verify?token=demo-verify-token\n\nThis link expires in 24 hours.",
    },
    {
      folder: "junkemail",
      from: "Acme Verify <no-reply@acme-example.com>",
      subject: "Sign-in code: 736104",
      received_at: "今天 13:58",
      primary_code: "736104",
      primary_link: "",
      sanitized_body: "Your sign-in code is 736104. Do not share it with anyone.",
    },
  ];

  const sessions = [
    {
      id: "a91f3c7e2b04d5a8",
      ip: "192.168.1.24",
      ua: "Chrome 141 · Windows · desktop",
      last_seen_at: NOW - 12,
      created_at: NOW - 3600,
    },
    {
      id: "5d20b8c4f1e97a36",
      ip: "192.168.1.77",
      ua: "Safari 18 · iOS · mobile",
      last_seen_at: NOW - 640,
      created_at: NOW - 86400,
    },
    {
      id: "c7034ae9b15d82f0",
      ip: "192.168.1.31",
      ua: "Firefox 133 · macOS · desktop",
      last_seen_at: NOW - 7200,
      created_at: NOW - 172800,
    },
  ];

  const changelogEntries = [
    { version: "v1.4.0", date: "2026-12-12", headline: "栖云 · Perch",
      body: "更新工作台入口、主题和应用图标，提供页面验收、文件整理与简报三个交互示例。" },
    { version: "v1.3.0", date: "2026-12-12", headline: "结果确认与步数管理",
      body: "模型回复后由用户确认结果，跨会话重启保留主模型用量。" },
  ];

  const workspaceTree = {
    "": [
      { name: "scripts", is_dir: true, size: 0 },
      { name: "artifacts", is_dir: true, size: 0 },
      { name: "results.json", is_dir: false, size: 4821 },
      { name: "notes.md", is_dir: false, size: 1240 },
    ],
    scripts: [
      { name: "case_flow.py", is_dir: false, size: 6120 },
      { name: "extract_sign.py", is_dir: false, size: 3480 },
    ],
    artifacts: [
      { name: "network.har", is_dir: false, size: 812400 },
      { name: "web_bundle", is_dir: true, size: 0 },
      { name: "case2_sign.json", is_dir: false, size: 980 },
    ],
    "artifacts/web_bundle": [{ name: "app.4f2c.js", is_dir: false, size: 214880 }],
  };

  /* ------------------------------------------------------------- state helpers */

  function loadPersisted() {
    try {
      return JSON.parse(localStorage.getItem(LOCAL_KEY) || "{}");
    } catch (_) {
      return {};
    }
  }

  function savePersisted(patch) {
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify({ ...loadPersisted(), ...patch }));
    } catch (_) {
      /* private mode — the demo still works, it just forgets */
    }
  }

  const rtState = {
    app: {
      name: "perch",
      current_version: "1.4.0",
      image_version: "1.4.0",
      runtime_mode: "image",
      active_release_id: "",
      active_code_root: "/app",
      repo: "DcP1ace/jinghong",
      repo_url: "https://github.com/DcP1ace/jinghong",
      releases_url: "https://github.com/DcP1ace/jinghong/releases",
      latest_version: "",
      latest_tag: "",
      release_name: "",
      release_url: "",
      release_notes: "",
      update_available: false,
      can_hot_update: false,
      can_rollback: false,
      rollback_target_version: "",
      docker_rebuild_required: false,
      changed_docker_files: [],
      reload_supervisor_ready: true,
      runtime_mode_label: "镜像内置",
      last_checked_at: NOW - 120,
      check_error: "",
      running: false,
      phase: "",
      progress: 0,
      message: "",
      docker_rebuild_command: "git pull && docker compose up -d --build",
    },
    camoufox: {
      installed: true,
      version: "144.0",
      latest_version: "144.0",
      update_available: false,
      running: false,
      phase: "ready",
      progress: 100,
      message: "已就绪",
      size_bytes: 1181116006,
      installed_at: NOW - 86400 * 6,
      last_checked_at: NOW - 200,
      mode: "",
    },
    rea: {
      installed: true,
      version: "2.4.1",
      latest_version: "2.4.1",
      update_available: false,
      running: false,
      phase: "ready",
      progress: 100,
      message: "已就绪",
      size_bytes: 268435456,
      installed_at: NOW - 86400 * 6,
      last_checked_at: NOW - 200,
      mode: "",
    },
  };

  const runtimeLog = [
    "本演示不会真正初始化运行时：Camoufox 与 REA 显示为已就绪仅为界面演示。",
    "Camoufox 144.0 · REA 2.4.1",
  ];

  /* ------------------------------------------------------------------- helpers */

  const clone = (v) => JSON.parse(JSON.stringify(v));

  function jsonResponse(data, status) {
    const body = JSON.stringify(data === undefined ? {} : data);
    return new Response(body, {
      status: status || 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }

  function notFound(path) {
    return jsonResponse({ detail: `demo: endpoint not mocked — ${path}` }, 404);
  }

  function splitPath(raw) {
    const clean = String(raw || "").split("?")[0];
    return clean.split("/").filter(Boolean);
  }

  function randomId(prefix) {
    return prefix + Math.random().toString(16).slice(2, 12);
  }

  /* --------------------------------------------------------- agent run replay */

  // The scripted trajectory. Each entry is one event the live server would emit; the
  // `delay` field is how long to wait before pushing it, so the replay has real pacing.
  function buildTrajectory(runId, prompt) {
    const events = [];
    const push = (delay, kind, payload) => events.push({ delay, kind, payload });
    const msg_id = randomId("msg_");
    const fileMode = /文件|工作空间/.test(prompt);
    const briefMode = /简报|周报/.test(prompt);
    const callId = randomId("read_");
    push(0, "user_message", { content: prompt });
    push(180, "thinking", { step: 1, model: "Perch · 演示", msg_id });
    push(480, "tool_start", { step: 1, tool_call_id: callId, tool: "sandbox_fs", arguments: { action: "list", path: "/workspace" } });
    push(880, "tool_end", { step: 1, tool_call_id: callId, tool: "sandbox_fs", duration_ms: 400,
      result_preview: JSON.stringify(workspaceTree[""]) });
    const content = fileMode
      ? "### 文件分类建议\n\n- 文档：notes.md\n- 结构化数据：results.json\n- 脚本与运行产物：scripts、artifacts\n\n本次只读取了演示目录，没有移动或删除文件。"
      : briefMode
        ? "### 本周任务简报\n\n**已完成**　首页内容检查、样例文件归类。\n\n**待确认**　移动端导航在小屏幕下能否完整显示。\n\n**下一步**　补充小屏截图，再做最终验收。\n\n以上内容来自本地演示数据。"
        : "### 页面验收清单\n\n1. **内容**　标题与正文一致，图片有替代文本。\n2. **导航**　主导航和返回操作能抵达预期页面。\n3. **移动端**　窄屏无横向溢出，主要操作在可见区域内。\n4. **键盘**　焦点可见，能按顺序访问所有操作。\n\n这是示例清单，尚未检查真实网站。";
    push(1200, "thinking", { step: 2, model: "Perch · 演示", msg_id });
    push(1450, "assistant_message", { step: 2, msg_id, content });
    push(1600, "usage", { step: 2, reported: true, turn: { prompt_tokens: 840, completion_tokens: 216, cached_tokens: 0 } });
    push(1770, "status_change", {
      status: "awaiting_review", review_id: randomId("review_"), note: "演示回放已结束，请核对结果。",
    });
    return events;
  }

  /* ------------------------------------------------------------------- routing */

  const demo = {
    providers: clone(providers),
    proxies: clone(proxies),
    runs: clone(runs),
    folders: clone(folders),
    mailAccounts: clone(mailAccounts),
    sessions: clone(sessions),
    settings: {
      icloud_prime_url: "http://127.0.0.1:8081",
      proxy_rotation_strategy: "round_robin",
      allow_direct_egress_fallback: false,
      block_heavy_media_default: true,
    },
    currentRunId: "",
    eventSubscribers: [],
  };

  for (const run of demo.runs) {
    const prompt = run.title;
    run.events = buildTrajectory(run.id, prompt)
      .filter(item => item.kind !== "usage" && item.kind !== "status_change")
      .map(item => ({ ...item.payload, run_id: run.id, kind: item.kind, ts: run.updated_at - 2 + item.delay / 1000 }));
    run.events.push({ kind: "status_change", run_id: run.id, ts: run.updated_at, status: run.status });
  }

  function statusPayload() {
    return {
      workbench: "perch",
      app: clone(rtState.app),
      docker: {
        online: true,
        sandbox_reachable: true,
        sandbox: { browser_sessions: {}, cpu_percent: 6.2, mem_used_mb: 812 },
        gateway: { online: true, slots_active: 1 },
      },
      mail_counts: { total: demo.mailAccounts.length, microsoft: 3, icloud: 2 },
      maildesk_cached_accounts: demo.mailAccounts.length,
      providers_count: demo.providers.length,
      proxies_count: demo.proxies.length,
      runtimes: { ready_count: 2, total_count: 2, updates_count: 0, camoufox_installed: true, rea_installed: true },
      settings: clone(demo.settings),
    };
  }

  function runsPayload(archived) {
    const list = demo.runs.filter((r) => Boolean(r.is_archived) === Boolean(archived));
    return {
      runs: clone(list),
      counts: {
        active: demo.runs.filter((r) => !r.is_archived).length,
        archived: demo.runs.filter((r) => r.is_archived).length,
        pinned: demo.runs.filter((r) => r.is_pinned).length,
      },
      folders: clone(demo.folders),
    };
  }

  function fsListing(relPath) {
    const key = (relPath || "").replace(/^\/+|\/+$/g, "");
    const entries = workspaceTree[key];
    if (!entries) return null;
    const rel = key;
    const parent = rel ? rel.split("/").slice(0, -1).join("/") : null;
    return {
      rel_path: rel || ".",
      parent_rel_path: parent,
      entries: entries.map((e) => {
        const childRel = rel ? `${rel}/${e.name}` : e.name;
        return {
          name: e.name,
          is_dir: e.is_dir,
          size: e.size,
          rel_path: childRel,
          path: `/sandbox/${childRel}`,
        };
      }),
    };
  }

  /* --------------------------------------------------------------- event sink */

  function emit(eventName, data) {
    demo.eventSubscribers.slice().forEach((fn) => {
      try {
        fn({ event: eventName, data });
      } catch (_) {
        /* a subscriber that throws must not stop the replay */
      }
    });
  }

  let replayTimer = 0;

  function stopReplay() {
    if (replayTimer) {
      clearTimeout(replayTimer);
      replayTimer = 0;
    }
  }

  function startReplay(run, prompt, maxSteps) {
    stopReplay();
    const runId = run.id;
    const events = buildTrajectory(runId, prompt);
    run.events = run.events || [];
    run.reviewId = "";
    let idx = 0;
    const tick = () => {
      if (idx >= events.length) {
        replayTimer = 0;
        return;
      }
      const item = events[idx];
      idx += 1;
      const ev = { run_id: runId, kind: item.kind, ...item.payload, ts: Date.now() / 1000 };
      if (ev.kind === "user_message" || ev.kind === "thinking") ev.max_steps = maxSteps;
      if (ev.kind === "status_change") {
        run.status = ev.status;
        run.reviewId = ev.review_id || "";
      }
      if (ev.kind === "usage") {
        const prev = run.usage || {};
        ev.totals = { calls: (prev.calls || 0) + 2 };
        for (const key of ["prompt_tokens", "completion_tokens", "cached_tokens"]) {
          ev.totals[key] = (prev[key] || 0) + (ev.turn[key] || 0);
        }
        run.usage = ev.totals;
      }
      if (!ev.kind.endsWith("_delta")) run.events.push(ev);
      emit("agent_event", ev);
      const next = events[idx];
      const wait = next ? Math.max(40, Math.min(1400, next.delay - item.delay)) : 0;
      replayTimer = setTimeout(tick, wait);
    };
    replayTimer = setTimeout(tick, 220);
  }

  /* -------------------------------------------------------------------- fetch */

  window.__demoFetch = async function (path, opts) {
    const method = String((opts && opts.method) || "GET").toUpperCase();
    const seg = splitPath(path);
    const route = `/${seg.join("/")}`;
    let body = {};
    try {
      body = opts && opts.body ? JSON.parse(opts.body) : {};
    } catch (_) {
      body = {};
    }

    // --- system
    if (route === "/api/system/status") return jsonResponse(statusPayload());
    if (route === "/api/system/app/version") return jsonResponse(clone(rtState.app));
    if (route === "/api/system/app/check-update") {
      rtState.app.last_checked_at = Date.now() / 1000;
      return jsonResponse(clone(rtState.app));
    }
    if (route === "/api/system/app/update" || route === "/api/system/app/rollback") {
      return jsonResponse({ ...clone(rtState.app), running: false, phase: "error", message: "演示环境不支持真实更新。" }, 200);
    }
    if (route === "/api/system/changelog") {
      return jsonResponse({ entries: clone(changelogEntries), available: true, path: "CHANGELOG.md", current: rtState.app.current_version });
    }
    if (route === "/api/system/camoufox/status") return jsonResponse(clone(rtState.camoufox));
    if (route === "/api/system/rea/status") return jsonResponse(clone(rtState.rea));
    if (route === "/api/system/camoufox/install" || route === "/api/system/rea/install" || route === "/api/system/camoufox/repair" || route === "/api/system/rea/repair") {
      return jsonResponse({ ...clone(rtState.camoufox), running: false, message: "演示环境不会真正安装运行时。" });
    }
    if (route === "/api/system/runtimes/check-updates") {
      return jsonResponse({ app: clone(rtState.app), camoufox: clone(rtState.camoufox), rea: clone(rtState.rea) });
    }
    if (route === "/api/system/settings") {
      demo.settings = { ...demo.settings, ...body };
      return jsonResponse({ settings: clone(demo.settings) });
    }
    if (route === "/api/system/docker/up") return jsonResponse({ ok: true, note: "演示环境不会执行 docker compose。" });
    if (route === "/api/system/rea/log") {
      return jsonResponse({ phase: "ready", running: false, message: "已就绪", installed: true, version: rtState.rea.version, log: runtimeLog.join("\n") });
    }

    // --- auth
    if (route === "/api/auth/session") {
      return jsonResponse({ authenticated: true, auth_disabled: false, needs_setup: false, username: "admin" });
    }
    if (route === "/api/auth/sessions") {
      return jsonResponse({ sessions: clone(demo.sessions), current_id: demo.sessions[0].id });
    }
    if (route === "/api/auth/sessions/revoke") {
      demo.sessions = demo.sessions.filter((s) => s.id !== body.session_id);
      return jsonResponse({ revoked: 1 });
    }
    if (route === "/api/auth/sessions/revoke-others") {
      const keep = demo.sessions[0];
      const n = demo.sessions.length - 1;
      demo.sessions = [keep];
      return jsonResponse({ revoked: n });
    }
    if (route === "/api/auth/password") return jsonResponse({ ok: true });
    if (route === "/api/auth/logout") return jsonResponse({ ok: true });

    // --- providers
    if (route === "/api/providers" && method === "GET") return jsonResponse({ providers: clone(demo.providers) });
    if (route === "/api/providers" && method === "POST") {
      const p = {
        id: randomId("prov_demo_"),
        name: body.name || "演示供应商",
        protocol: body.protocol || "openai_chat",
        base_url: body.base_url || "",
        model: body.model || "demo-model",
        masked_api_key: body.api_key ? "••••••••" + String(body.api_key).slice(-4) : "",
        is_default: false,
        proxy_url: body.proxy_url || "",
      };
      demo.providers.push(p);
      return jsonResponse({ provider: clone(p) });
    }
    if (seg[0] === "api" && seg[1] === "providers" && seg[2] && method === "PUT") {
      const p = demo.providers.find((x) => x.id === seg[2]);
      if (!p) return notFound(route);
      Object.assign(p, { name: body.name ?? p.name, base_url: body.base_url ?? p.base_url, model: body.model ?? p.model });
      return jsonResponse({ provider: clone(p) });
    }
    if (seg[0] === "api" && seg[1] === "providers" && seg[2] && method === "DELETE") {
      demo.providers = demo.providers.filter((x) => x.id !== seg[2]);
      return jsonResponse({ ok: true });
    }
    if (seg[0] === "api" && seg[1] === "providers" && seg[3] === "test") {
      return jsonResponse({ ok: true, latency_ms: 420 + Math.round(Math.random() * 260), reply: "pong" });
    }
    if (route === "/api/providers/fetch-models") {
      return jsonResponse({
        models: [
          { id: "demo-large", name: "demo-large" },
          { id: "demo-small", name: "demo-small" },
        ],
      });
    }

    // --- proxies
    if (route === "/api/proxies") {
      return jsonResponse({
        proxies: clone(demo.proxies),
        slots: [
          {
            slot_id: 1,
            mode: "proxy",
            geo_profile: { ip: "203.0.113.24", country_code: "SG", timezone: "Asia/Singapore" },
            bytes_up: 184320,
            bytes_down: 2148352,
          },
        ],
        settings: clone(demo.settings),
      });
    }
    if (route === "/api/proxies/import") {
      const lines = String(body.raw_text || "").split(/\r?\n/).filter((l) => l.trim());
      lines.forEach((line) => {
        demo.proxies.push({
          id: randomId("px_"),
          label: line.split("@").pop() || line,
          masked_value: "••••@" + (line.split("@").pop() || ""),
          protocol: line.split("://")[0] || "socks5h",
          status: "pending",
          last_exit_ip: "",
          last_country: "",
          last_latency_ms: 0,
        });
      });
      return jsonResponse({ imported: lines.length, proxies: clone(demo.proxies) });
    }
    if (route === "/api/proxies/check-batch") return jsonResponse({ checked: demo.proxies.length, ok: demo.proxies.length - 1 });
    if (route === "/api/proxies/allocate") {
      return jsonResponse({ slot: { slot_id: 1, mode: "proxy", geo_profile: { ip: "203.0.113.24", country_code: "SG", timezone: "Asia/Singapore" } } });
    }
    if (route === "/api/proxies/clear") {
      demo.proxies = [];
      return jsonResponse({ ok: true });
    }
    if (seg[0] === "api" && seg[1] === "proxies" && seg[3] === "check") {
      return jsonResponse({ ok: true, latency_ms: 120 + Math.round(Math.random() * 200) });
    }
    if (seg[0] === "api" && seg[1] === "proxies" && seg[3] === "activate") {
      return jsonResponse({ ok: true });
    }
    if (seg[0] === "api" && seg[1] === "proxies" && seg[2] && method === "DELETE") {
      demo.proxies = demo.proxies.filter((x) => x.id !== seg[2]);
      return jsonResponse({ ok: true });
    }

    // --- agent runs
    if (route === "/api/agent/runs" && method === "GET") {
      const qs = new URLSearchParams(String(path).split("?")[1] || "");
      const archived = qs.get("archived") === "true";
      const payload = runsPayload(archived);
      const search = (qs.get("search") || "").trim().toLowerCase();
      if (search) {
        payload.runs = payload.runs.filter((r) => r.title.toLowerCase().includes(search));
      }
      return jsonResponse(payload);
    }
    if (route === "/api/agent/start") {
      const runId = body.run_id && String(body.run_id).startsWith("run_") ? body.run_id : randomId("run_");
      demo.currentRunId = runId;
      let run = demo.runs.find((r) => r.id === runId);
      if (!run) {
        run = {
          id: runId,
          title: (body.prompt || "新任务").slice(0, 24),
          status: "running",
          folder_id: body.folder_id || "",
          is_pinned: false,
          is_archived: false,
          created_at: Date.now() / 1000,
          updated_at: Date.now() / 1000,
          provider_id: body.provider_id || providers[0].id,
          usage: { prompt_tokens: 0, completion_tokens: 0, cached_tokens: 0, calls: 0 },
        };
        demo.runs.unshift(run);
      } else {
        run.status = "running";
      }
      startReplay(run, body.prompt, body.max_steps || 20);
      return jsonResponse({ run_id: runId, status: "running", title: run.title, folder_id: run.folder_id });
    }
    if (seg[0] === "api" && seg[1] === "agent" && seg[2] === "runs" && seg[3] && seg.length === 4) {
      const run = demo.runs.find((r) => r.id === seg[3]);
      if (!run) return notFound(route);
      if (method === "DELETE") {
        demo.runs = demo.runs.filter((r) => r.id !== seg[3]);
        return jsonResponse({ ok: true });
      }
      if (method === "PATCH") {
        Object.assign(run, {
          title: body.title ?? run.title,
          is_pinned: body.is_pinned ?? run.is_pinned,
          is_archived: body.is_archived ?? run.is_archived,
          folder_id: body.folder_id ?? run.folder_id,
        });
        return jsonResponse(clone(run));
      }
      return jsonResponse({ events: [], ...clone(run), messages: [] });
    }
    if (route === `/api/agent/runs/${seg[3]}/confirm` && method === "POST") {
      const run = demo.runs.find((r) => r.id === seg[3]);
      if (!run) return notFound(route);
      if (run.status !== "awaiting_review" || body.review_id !== run.reviewId) {
        return jsonResponse({ detail: "请重新加载演示会话" }, 409);
      }
      run.status = "completed";
      run.reviewId = "";
      const ev = { run_id: run.id, kind: "status_change", status: run.status, ts: Date.now() / 1000, note: "已确认完成。" };
      run.events.push(ev);
      emit("agent_event", ev);
      return jsonResponse({ run_id: run.id, status: run.status });
    }
    if (seg[0] === "api" && seg[1] === "agent" && seg[2] === "runs" && seg[4] === "stop") {
      stopReplay();
      const run = demo.runs.find((r) => r.id === seg[3]);
      if (run) run.status = "stopped";
      return jsonResponse({ run_id: seg[3], status: "stopped" });
    }
    if (seg[0] === "api" && seg[1] === "agent" && seg[2] === "runs" && seg[4] === "resume") {
      const run = demo.runs.find((r) => r.id === seg[3]);
      return jsonResponse({ run_id: seg[3], status: run ? run.status : "completed" });
    }
    if (seg[0] === "api" && seg[1] === "agent" && seg[2] === "runs" && seg[4] === "auto-title") {
      return jsonResponse({ title: "演示会话 · 自动命名" });
    }
    if (route === "/api/agent/folders") {
      if (method === "POST") {
        const f = { id: randomId("folder_"), name: body.name || "新目录", created_at: Date.now() / 1000 };
        demo.folders.push(f);
        return jsonResponse({ folder: f });
      }
      return jsonResponse({ folders: clone(demo.folders) });
    }
    if (seg[0] === "api" && seg[1] === "agent" && seg[2] === "folders" && seg[3]) {
      if (method === "DELETE") {
        demo.folders = demo.folders.filter((f) => f.id !== seg[3]);
      } else {
        const f = demo.folders.find((x) => x.id === seg[3]);
        if (f) f.name = body.name || f.name;
      }
      return jsonResponse({ ok: true });
    }

    // --- mail
    if (route === "/api/mail/accounts") {
      const counts = {
        total: demo.mailAccounts.length,
        microsoft: demo.mailAccounts.filter((a) => a.kind === "microsoft").length,
        icloud: demo.mailAccounts.filter((a) => a.kind === "icloud").length,
      };
      return jsonResponse({ accounts: clone(demo.mailAccounts), counts, icloud_masters: [] });
    }
    if (route === "/api/mail/messages") return jsonResponse({ messages: clone(mailMessages) });
    if (route === "/api/mail/import") {
      const acc = {
        email: body.email || "imported.demo@outlook.com",
        kind: String(body.email || "").includes("icloud") ? "icloud" : "microsoft",
        label: body.label || "演示导入",
        status: "active",
        last_error: "",
        last_checked_at: Date.now() / 1000,
      };
      demo.mailAccounts.unshift(acc);
      return jsonResponse({ account: clone(acc) });
    }
    if (route === "/api/mail/icloud/masters") return jsonResponse({ masters: [] });
    if (route === "/api/mail/icloud/prime/accounts") return jsonResponse({ accounts: [] });
    if (route === "/api/mail/icloud/prime/create" || route === "/api/mail/icloud/prime/sync") {
      return jsonResponse({ accounts: [], note: "演示环境不会创建真实隐藏邮箱。" });
    }

    // --- sandbox fs
    if (route === "/api/sandbox/fs/list") {
      const qs = new URLSearchParams(String(path).split("?")[1] || "");
      const listing = fsListing(qs.get("path") || "");
      if (!listing) return jsonResponse({ detail: "演示目录不存在" }, 404);
      return jsonResponse(listing);
    }
    if (route === "/api/sandbox/fs/read") {
      return jsonResponse({ content: "// 演示文件，内容不存在于真实沙盒。\n", path: body.path || "", size: 0 });
    }
    if (route === "/api/sandbox/fs/delete") return jsonResponse({ ok: true });
    if (route === "/api/browser/start") return jsonResponse({ ok: true, note: "演示环境不会启动浏览器。" });

    return notFound(route);
  };

  /* ------------------------------------------------------------- event bridge */

  // Returned to `connectEventSocket()`, which then assigns `onmessage` / `onclose` on it
  // exactly as it would on a real WebSocket. Deliver pending events only after the handler
  // is attached, otherwise the first frames are lost.
  window.__demoSocket = function () {
    const sink = {
      onmessage: null,
      onclose: null,
      onopen: null,
      readyState: 1,
      close() {
        demo.eventSubscribers = demo.eventSubscribers.filter((fn) => fn !== deliver);
      },
    };
    const deliver = (msg) => {
      if (typeof sink.onmessage === "function") sink.onmessage({ data: JSON.stringify(msg) });
    };
    demo.eventSubscribers.push(deliver);
    queueMicrotask(() => {
      if (typeof sink.onopen === "function") sink.onopen({});
    });
    return sink;
  };

  window.addEventListener("DOMContentLoaded", () => {
    const closeBtn = document.getElementById("demoBannerClose");
    if (closeBtn) {
      closeBtn.addEventListener("click", () => {
        const el = document.getElementById("demoBanner");
        if (el) el.remove();
      });
    }
  });
})();
