(function () {
  "use strict";

  const OWNER = "shako";
  const PROJECT_NUMBER = 1;
  const TOKEN_KEY = "scoreshare_cockpit_gh_token";
  const THEME_KEY = "scoreshare_cockpit_theme";

  const SNAPSHOT_QUERY = `
    query($owner: String!, $number: Int!, $endCursor: String) {
      user(login: $owner) {
        projectV2(number: $number) {
          id
          status: field(name: "Status") {
            ... on ProjectV2SingleSelectField { id options { id name } }
          }
          waiting: field(name: "Wacht op") {
            ... on ProjectV2SingleSelectField { id options { id name } }
          }
          items(first: 100, after: $endCursor) {
            pageInfo { hasNextPage endCursor }
            nodes {
              id
              isArchived
              status: fieldValueByName(name: "Status") {
                ... on ProjectV2ItemFieldSingleSelectValue { name updatedAt }
              }
              waiting: fieldValueByName(name: "Wacht op") {
                ... on ProjectV2ItemFieldSingleSelectValue { name }
              }
              content {
                ... on Issue {
                  id
                  number
                  title
                  body
                  url
                  state
                  updatedAt
                  repository { name nameWithOwner }
                  labels(first: 20) { nodes { name color } }
                }
              }
            }
          }
        }
      }
    }
  `;

  const UPDATE_FIELD_MUTATION = `
    mutation($projectId: ID!, $itemId: ID!, $fieldId: ID!, $optionId: String!) {
      updateProjectV2ItemFieldValue(input: {
        projectId: $projectId,
        itemId: $itemId,
        fieldId: $fieldId,
        value: { singleSelectOptionId: $optionId }
      }) {
        projectV2Item { id }
      }
    }
  `;

  const CLEAR_FIELD_MUTATION = `
    mutation($projectId: ID!, $itemId: ID!, $fieldId: ID!) {
      clearProjectV2ItemFieldValue(input: {
        projectId: $projectId,
        itemId: $itemId,
        fieldId: $fieldId
      }) {
        projectV2Item { id }
      }
    }
  `;

  const DEMO_ITEMS = [
    {
      itemId: "demo-546",
      repo: "shako/FootShare",
      repoShort: "FootShare",
      number: 546,
      title: "Idee: eigen foto (bv. kind of favoriete speler) als wedstrijdachtergrond in GameView",
      status: "Prototype",
      waiting: "Human",
      labels: [{ name: "feature", color: "0e8a16" }],
      url: "https://github.com/shako/FootShare/issues/546",
      updatedAt: "2026-11-28T19:33:00Z",
      body: "Prototype v2: automatische klokbalk-onderaan indeling bij Eigen foto.\nMockup: https://htmlpreview.github.io/?https://gist.githubusercontent.com/shako/e37a05fc160988dfc17e244c925b66aa/raw/370e61e1876447b8beef73bb36b36657f3abb42b/prototype-546-v2-klok-onderaan.html",
      comments: [
        { author: "Neon (Design)", createdAt: "2026-11-28T19:33:00Z", body: "Prototype v2 staat klaar: klik op Demo Live <-> Pauze om het gordijn-effect te zien." }
      ]
    },
    {
      itemId: "demo-38",
      repo: "shako/scoreshare_website",
      repoShort: "scoreshare_website",
      number: 38,
      title: "Duidelijke Android-wachtlijstboodschap direct na de downloadklik",
      status: "Testen",
      waiting: "Human",
      labels: [{ name: "grokbot", color: "5319e7" }],
      url: "https://github.com/shako/scoreshare_website/issues/38",
      updatedAt: "2026-11-29T16:55:00Z",
      body: "PR: https://github.com/shako/scoreshare_website/pull/39\nDeploy Preview: https://deploy-preview-39--effulgent-torte-af8591.netlify.app/nl/download/\nDesktop (1280x800) + mobiel (390x844) geverifieerd, 60/60 JS tests groen.",
      comments: []
    },
    {
      itemId: "demo-581",
      repo: "shako/FootShare",
      repoShort: "FootShare",
      number: 581,
      title: "Bug: VoetbalAssist-feed faalt bij afgelaste wedstrijd met '(Afgelast)' in SUMMARY",
      status: "Testen",
      waiting: "Human",
      labels: [{ name: "bug", color: "d73a4a" }],
      url: "https://github.com/shako/FootShare/issues/581",
      updatedAt: "2026-11-28T18:10:00Z",
      body: "- **Status:** Testen (TestFlight DEV · build 517) · **Wacht op:** Human\n- **PR:** [PR #582](https://github.com/shako/FootShare/pull/582)",
      comments: []
    },
    {
      itemId: "demo-586",
      repo: "shako/FootShare",
      repoShort: "FootShare",
      number: 586,
      title: "Bug: Pro-abonnement wordt offline niet betrouwbaar herkend (6-wedstrijdenlimiet)",
      status: "Bouwen",
      waiting: "Dev",
      labels: [{ name: "bug", color: "d73a4a" }],
      url: "https://github.com/shako/FootShare/issues/586",
      updatedAt: "2026-11-29T16:55:00Z",
      body: "Loopt nu op de MacBook-builder (v2-orchestrator).",
      comments: []
    },
    {
      itemId: "demo-121",
      repo: "shako/FootShare",
      repoShort: "FootShare",
      number: 121,
      title: "Idee: persoonlijke herinneringsfeed per speler over teams heen",
      status: "Idee",
      waiting: "None",
      labels: [{ name: "later", color: "6e7781" }],
      url: "https://github.com/shako/FootShare/issues/121",
      updatedAt: "2026-11-25T10:00:00Z",
      body: "Bouwt voort op #348 (spelers koppelen) + spelerfoto op Liam-tab (Richting C).",
      comments: []
    }
  ];

  let state = {
    mode: "empty", // "live" | "demo" | "empty"
    token: localStorage.getItem(TOKEN_KEY) || "",
    projectId: null,
    fields: {},
    items: [],
    tab: "mine",
    search: "",
    selectedKey: null,
    detailSubtab: "auto", // "proto" | "overview" | "comments"
    commentsCache: new Map(),
    protoHtmlCache: new Map(),
    busy: false
  };

  const $ = (id) => document.getElementById(id);

  function showToast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => { el.hidden = true; }, 3200);
  }

  function applyTheme(theme) {
    if (theme) document.documentElement.setAttribute("data-theme", theme);
    else document.documentElement.removeAttribute("data-theme");
  }

  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved) applyTheme(saved);
    else if (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches) {
      applyTheme("light");
    }
  }

  function itemKey(item) { return `${item.repo}#${item.number}`; }

  function isLater(item) {
    return item.labels.some((l) => l.name.toLowerCase() === "later") ||
      /#later\b/i.test(`${item.title} ${item.body}`);
  }

  function isMyAction(item) {
    return (item.status === "Prototype" && item.waiting === "Human") ||
      (item.status === "Testen" && item.waiting === "Human") ||
      (item.status === "Pre-release" && item.waiting === "Human");
  }

  function isAgentWork(item) {
    return item.status === "Bouwen" ||
      item.status === "Review" ||
      (item.status === "Prototype" && item.waiting !== "Human") ||
      (item.status === "Testen" && item.waiting !== "Human");
  }

  function extractMockupUrl(item, comments = []) {
    const texts = [...comments.slice().reverse().map((c) => c.body || ""), item.body || ""];
    const htmlPreviewRe = /https:\/\/htmlpreview\.github\.io\/\?https:\/\/gist\.githubusercontent\.com\/[^\s)\]"'<>]+/g;
    const rawGistRe = /https:\/\/gist\.githubusercontent\.com\/[^\s)\]"'<>]+\.html/g;
    for (const txt of texts) {
      const m1 = txt.match(htmlPreviewRe);
      if (m1 && m1.length) return m1[m1.length - 1];
      const m2 = txt.match(rawGistRe);
      if (m2 && m2.length) return `https://htmlpreview.github.io/?${m2[m2.length - 1]}`;
    }
    return null;
  }

  function rawGistFromPreview(url) {
    if (!url) return null;
    if (url.startsWith("https://htmlpreview.github.io/?")) {
      return url.slice("https://htmlpreview.github.io/?".length);
    }
    if (url.startsWith("https://gist.githubusercontent.com/")) return url;
    return null;
  }

  function extractPrUrl(item, comments = []) {
    const texts = [item.body || "", ...comments.slice().reverse().map((c) => c.body || "")];
    for (const txt of texts) {
      const m = txt.match(/https:\/\/github\.com\/shako\/[A-Za-z0-9_.-]+\/pull\/\d+/);
      if (m) return m[0];
    }
    return null;
  }

  function extractPreviewLinks(item, comments = []) {
    const texts = [item.body || "", ...comments.map((c) => c.body || "")];
    const links = new Set();
    for (const txt of texts) {
      const matches = txt.match(/https:\/\/(?:deploy-preview-\d+--[a-z0-9-]+\.netlify\.app|getscoreshare\.com\/follow-dev)[^\s)\]"'<>]*/g);
      if (matches) matches.forEach((u) => links.add(u));
    }
    return [...links];
  }

  function extractScreenshots(item, comments = []) {
    const texts = [item.body || "", ...comments.map((c) => c.body || "")];
    const urls = new Set();
    for (const txt of texts) {
      const m1 = txt.match(/https:\/\/raw\.githubusercontent\.com\/shako\/FootShare\/pr-screenshots\/[^\s)\]"'<>]+\.png/g);
      if (m1) m1.forEach((u) => urls.add(u));
      const m2 = txt.match(/https:\/\/github\.com\/user-attachments\/assets\/[a-f0-9-]+/g);
      if (m2) m2.forEach((u) => urls.add(u));
    }
    return [...urls];
  }

  function extractBuildNumber(item) {
    const m = (item.body || "").match(/TestFlight DEV[^)\n]*build\s+(\d+)/i);
    return m ? m[1] : null;
  }

  async function ghGraphQL(query, variables = {}) {
    const res = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${state.token}`,
        "Content-Type": "application/json",
        "Accept": "application/json"
      },
      body: JSON.stringify({ query, variables })
    });
    if (!res.ok) throw new Error(`GitHub API HTTP ${res.status}`);
    const json = await res.json();
    if (json.errors && json.errors.length) {
      throw new Error(json.errors.map((e) => e.message).join("; "));
    }
    return json.data;
  }

  async function ghRest(path, options = {}) {
    const res = await fetch(`https://api.github.com${path}`, {
      ...options,
      headers: {
        "Authorization": `Bearer ${state.token}`,
        "Accept": "application/vnd.github+json",
        "Content-Type": "application/json",
        ...(options.headers || {})
      }
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(`GitHub REST HTTP ${res.status}: ${txt.slice(0, 140)}`);
    }
    if (res.status === 204) return null;
    return res.json();
  }

  async function loadBoard() {
    if (state.mode === "demo") {
      state.items = DEMO_ITEMS.slice();
      renderAll();
      return;
    }
    if (!state.token) {
      openTokenModal();
      return;
    }
    $("btnRefresh").disabled = true;
    $("connLabel").textContent = "Laden…";
    try {
      let cursor = null;
      let projectId = null;
      let fields = {};
      const items = [];
      for (let page = 0; page < 6; page++) {
        const data = await ghGraphQL(SNAPSHOT_QUERY, { owner: OWNER, number: PROJECT_NUMBER, endCursor: cursor });
        const proj = data?.user?.projectV2;
        if (!proj) throw new Error("Project #1 niet gevonden (check 'project' scope op token).");
        projectId = proj.id;
        fields = { Status: proj.status, "Wacht op": proj.waiting };
        for (const node of proj.items.nodes) {
          const c = node.content;
          if (node.isArchived || !c || c.state !== "OPEN") continue;
          const st = node.status?.name || "Idee";
          if (["Live", "Gereed", "Done", "Archief"].includes(st)) continue;
          items.push({
            itemId: node.id,
            repo: c.repository.nameWithOwner,
            repoShort: c.repository.name,
            number: c.number,
            title: c.title,
            body: c.body || "",
            url: c.url,
            updatedAt: c.updatedAt,
            status: st,
            waiting: node.waiting?.name || "None",
            labels: c.labels?.nodes || []
          });
        }
        if (!proj.items.pageInfo.hasNextPage) break;
        cursor = proj.items.pageInfo.endCursor;
      }
      state.mode = "live";
      state.projectId = projectId;
      state.fields = fields;
      state.items = items;
      $("connDot").className = "dot";
      $("connLabel").textContent = `Live · ${items.length} open`;
      renderAll();
      if (state.selectedKey) {
        const cur = state.items.find((x) => itemKey(x) === state.selectedKey);
        if (cur) loadIssueComments(cur);
      }
    } catch (err) {
      $("connDot").className = "dot off";
      $("connLabel").textContent = "Verbindingsfout";
      showToast(`Fout: ${err.message}`);
    } finally {
      $("btnRefresh").disabled = false;
    }
  }

  async function loadIssueComments(item) {
    const key = itemKey(item);
    if (state.mode === "demo") {
      state.commentsCache.set(key, item.comments || []);
      renderDetail();
      return;
    }
    try {
      const comments = await ghRest(`/repos/${item.repo}/issues/${item.number}/comments?per_page=30`);
      state.commentsCache.set(key, comments.map((c) => ({
        author: c.user?.login || "unknown",
        createdAt: c.created_at,
        body: c.body || ""
      })));
      if (state.selectedKey === key) renderDetail();
    } catch (_) { /* keep existing */ }
  }

  async function setBoardState(item, phase, waiting) {
    if (state.mode === "demo") {
      item.status = phase;
      item.waiting = waiting || "None";
      showToast(`Demo: #${item.number} → ${phase} · ${waiting || "None"}`);
      renderAll();
      return;
    }
    const statusField = state.fields.Status;
    const waitField = state.fields["Wacht op"];
    const statusOpt = statusField?.options?.find((o) => o.name === phase);
    if (!statusOpt) throw new Error(`Status '${phase}' niet gevonden op Project 1`);
    await ghGraphQL(UPDATE_FIELD_MUTATION, {
      projectId: state.projectId,
      itemId: item.itemId,
      fieldId: statusField.id,
      optionId: statusOpt.id
    });
    if (waiting && waiting !== "None") {
      const waitOpt = waitField?.options?.find((o) => o.name === waiting);
      if (waitOpt) {
        await ghGraphQL(UPDATE_FIELD_MUTATION, {
          projectId: state.projectId,
          itemId: item.itemId,
          fieldId: waitField.id,
          optionId: waitOpt.id
        });
      }
    } else if (waitField) {
      await ghGraphQL(CLEAR_FIELD_MUTATION, {
        projectId: state.projectId,
        itemId: item.itemId,
        fieldId: waitField.id
      });
    }
    item.status = phase;
    item.waiting = waiting || "None";
  }

  async function postComment(item, body) {
    if (!body.trim()) return;
    if (state.mode === "demo") {
      const list = state.commentsCache.get(itemKey(item)) || [];
      list.push({ author: "shako", createdAt: new Date().toISOString(), body });
      state.commentsCache.set(itemKey(item), list);
      return;
    }
    await ghRest(`/repos/${item.repo}/issues/${item.number}/comments`, {
      method: "POST",
      body: JSON.stringify({ body })
    });
    await loadIssueComments(item);
  }

  async function triggerOrchestratorIfFootShare(item) {
    if (state.mode === "demo" || item.repo !== "shako/FootShare") return false;
    try {
      await ghRest("/repos/shako/FootShare/actions/workflows/v2-orchestrator.yml/dispatches", {
        method: "POST",
        body: JSON.stringify({ ref: "main", inputs: { dry_run: "false" } })
      });
      return true;
    } catch (_) {
      return false;
    }
  }

  async function toggleLaterLabel(item, add) {
    if (state.mode === "demo") {
      if (add && !isLater(item)) item.labels.push({ name: "later", color: "6e7781" });
      if (!add) item.labels = item.labels.filter((l) => l.name !== "later");
      return;
    }
    if (add) {
      await ghRest(`/repos/${item.repo}/issues/${item.number}/labels`, {
        method: "POST",
        body: JSON.stringify({ labels: ["later"] })
      });
      if (!isLater(item)) item.labels.push({ name: "later", color: "6e7781" });
    } else if (item.labels.some((l) => l.name === "later")) {
      await ghRest(`/repos/${item.repo}/issues/${item.number}/labels/later`, { method: "DELETE" }).catch(() => {});
      item.labels = item.labels.filter((l) => l.name !== "later");
    }
  }

  function escapeHtml(s) {
    return String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
  }

  function statusPill(item) {
    const cls = item.status === "Prototype" ? "pill-proto"
      : item.status === "Testen" ? "pill-test"
      : item.status === "Bouwen" ? "pill-build"
      : item.status === "Review" ? "pill-qa"
      : "pill-idea";
    const wt = item.waiting && item.waiting !== "None" ? ` · ${item.waiting}` : "";
    return `<span class="pill ${cls}">${escapeHtml(item.status + wt)}</span>`;
  }

  function filteredItems() {
    const q = state.search.trim().toLowerCase();
    return state.items.filter((it) => {
      if (state.tab === "mine" && !isMyAction(it)) return false;
      if (state.tab === "ideas" && it.status !== "Idee") return false;
      if (state.tab === "agents" && !isAgentWork(it)) return false;
      if (q) {
        const hay = `#${it.number} ${it.title} ${it.repoShort} ${it.status} ${it.labels.map((l) => l.name).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderSidebar() {
    $("cntMine").textContent = String(state.items.filter(isMyAction).length);
    $("cntIdeas").textContent = String(state.items.filter((i) => i.status === "Idee").length);
    $("cntAgents").textContent = String(state.items.filter(isAgentWork).length);
    $("cntAll").textContent = String(state.items.length);

    document.querySelectorAll(".ftab").forEach((b) => b.classList.toggle("active", b.dataset.tab === state.tab));

    const list = filteredItems();
    const container = $("cardList");
    if (!list.length) {
      container.innerHTML = `<div style="padding:28px 12px;text-align:center;color:var(--muted);font-size:13px;">Geen tickets in deze weergave.</div>`;
      return;
    }

    const groups = [];
    if (state.tab === "mine") {
      const protos = list.filter((i) => i.status === "Prototype");
      const tests = list.filter((i) => i.status === "Testen");
      const pre = list.filter((i) => i.status === "Pre-release");
      if (protos.length) groups.push(["Te keuren prototypes", protos]);
      if (tests.length) groups.push(["Klaar om te testen", tests]);
      if (pre.length) groups.push(["Pre-release", pre]);
    } else if (state.tab === "ideas") {
      const active = list.filter((i) => !isLater(i));
      const later = list.filter((i) => isLater(i));
      if (active.length) groups.push(["Nieuwe ideeën", active]);
      if (later.length) groups.push(["Geparkeerd (#later)", later]);
    } else {
      groups.push([state.tab === "agents" ? "Lopend bij agents" : "Alle open tickets", list]);
    }

    container.innerHTML = groups.map(([label, items]) => `
      <div class="group-label"><span>${escapeHtml(label)}</span><span>${items.length}</span></div>
      ${items.map((it) => {
        const key = itemKey(it);
        const sel = state.selectedKey === key ? "selected" : "";
        const laterCls = isLater(it) ? "is-later" : "";
        const hasMockup = Boolean(extractMockupUrl(it, state.commentsCache.get(key) || []));
        const buildNum = extractBuildNumber(it);
        return `
          <button class="ticket-card ${sel} ${laterCls}" data-key="${escapeHtml(key)}" type="button">
            <div class="card-meta">
              <span><strong>${escapeHtml(it.repoShort === "FootShare" ? `#${it.number}` : `${it.repoShort}#${it.number}`)}</strong></span>
              <span>${escapeHtml(it.updatedAt ? it.updatedAt.slice(0, 10) : "")}</span>
            </div>
            <div class="card-title">${escapeHtml(it.title)}</div>
            <div class="pill-row">
              ${statusPill(it)}
              ${it.repoShort !== "FootShare" ? `<span class="pill pill-repo">${escapeHtml(it.repoShort)}</span>` : ""}
              ${hasMockup ? `<span class="pill pill-mockup">Prototype</span>` : ""}
              ${buildNum ? `<span class="pill pill-repo">TF #${escapeHtml(buildNum)}</span>` : ""}
              ${isLater(it) ? `<span class="pill pill-later">#later</span>` : ""}
            </div>
          </button>`;
      }).join("")}
    `).join("");

    container.querySelectorAll(".ticket-card").forEach((btn) => {
      btn.onclick = () => selectItem(btn.dataset.key);
    });
  }

  function selectItem(key) {
    state.selectedKey = key;
    state.detailSubtab = "auto";
    $("workspace").classList.add("mobile-detail");
    renderSidebar();
    const item = state.items.find((x) => itemKey(x) === key);
    renderDetail();
    if (item && !state.commentsCache.has(key)) loadIssueComments(item);
  }

  async function loadPrototypeIntoIframe(iframeEl, previewUrl) {
    const rawUrl = rawGistFromPreview(previewUrl);
    if (!rawUrl) {
      iframeEl.src = previewUrl;
      return;
    }
    if (state.protoHtmlCache.has(rawUrl)) {
      iframeEl.srcdoc = state.protoHtmlCache.get(rawUrl);
      return;
    }
    try {
      const res = await fetch(rawUrl);
      if (!res.ok) throw new Error("gist fetch failed");
      const html = await res.text();
      state.protoHtmlCache.set(rawUrl, html);
      iframeEl.srcdoc = html;
    } catch (_) {
      iframeEl.src = previewUrl;
    }
  }

  function renderDetail() {
    const pane = $("detailPane");
    const item = state.items.find((x) => itemKey(x) === state.selectedKey);
    if (!item) {
      pane.innerHTML = `<div class="detail-empty"><div><h2 style="margin:0 0 6px;font-size:18px;color:var(--text);">Kies een ticket links</h2><p style="margin:0;font-size:13.5px;">Alles wat op jouw akkoord of test wacht staat direct bovenaan onder <strong>Acties</strong>.</p></div></div>`;
      return;
    }

    const key = itemKey(item);
    const comments = state.commentsCache.get(key) || [];
    const mockupUrl = extractMockupUrl(item, comments);
    const prUrl = extractPrUrl(item, comments);
    const previewLinks = extractPreviewLinks(item, comments);
    const screenshots = extractScreenshots(item, comments);
    const buildNum = extractBuildNumber(item);

    const activeSubtab = state.detailSubtab === "auto"
      ? (item.status === "Prototype" && mockupUrl ? "proto" : "overview")
      : state.detailSubtab;

    // Status-specific instruction + buttons
    let bannerCls = "agent";
    let bannerText = "Lopend bij de agents — jij hoeft nu niets te doen.";
    let actionHtml = "";

    if (item.status === "Prototype" && item.waiting === "Human") {
      bannerCls = "proto";
      bannerText = "<strong>Jouw actie:</strong> beoordeel het prototype hieronder. Akkoord = direct naar <strong>Bouwen</strong>; anders typ je feedback en stuur je terug naar Design.";
      actionHtml = `
        <button class="btn btn-approve" id="actApproveBuild" type="button">✓ Goedkeuren → Bouwen</button>
        <button class="btn btn-warn" id="actFeedbackDesign" type="button">↩ Feedback → Design</button>`;
    } else if (item.status === "Testen" && item.waiting === "Human") {
      bannerCls = "test";
      const targetHint = buildNum ? `TestFlight DEV build #${buildNum}` : (previewLinks.length ? "de live preview-link" : "DEV TestFlight / preview");
      bannerText = `<strong>Jouw actie:</strong> test dit ticket op <strong>${escapeHtml(targetHint)}</strong>. Akkoord = naar Pre-release; anders stuur je feedback terug.`;
      actionHtml = `
        <button class="btn btn-approve" id="actApprovePre" type="button">✓ Goedkeuren → Pre-release</button>
        <button class="btn btn-warn" id="actBackBuild" type="button">↩ Terug naar Bouwen</button>
        <button class="btn" id="actBackProto" type="button">🎨 Terug naar Prototype</button>`;
    } else if (item.status === "Idee") {
      bannerCls = "proto";
      bannerText = isLater(item)
        ? "Geparkeerd als <strong>#later</strong>. Klik op <em>Direct prototypen</em> zodra je hem wilt oppakken."
        : "<strong>Triage:</strong> laat direct een prototype maken, bouw hem meteen of parkeer met <strong>#later</strong>.";
      actionHtml = `
        <button class="btn btn-primary" id="actToProto" type="button">🎨 Direct prototypen</button>
        <button class="btn btn-approve" id="actApproveBuild" type="button">🔧 Direct bouwen</button>
        ${isLater(item)
          ? `<button class="btn" id="actUnlater" type="button">▶ Haal uit #later</button>`
          : `<button class="btn btn-muted" id="actLater" type="button">⏸ Parkeer (#later)</button>`}`;
    } else if (item.status === "Pre-release") {
      bannerCls = "test";
      bannerText = "Klaar voor release. Gebruik het commentveld onderaan voor release-opmerkingen.";
    }

    const quickLinks = [
      `<a class="btn" href="${escapeHtml(item.url)}" target="_blank" rel="noopener">GitHub #${item.number} ↗</a>`,
      prUrl ? `<a class="btn" href="${escapeHtml(prUrl)}" target="_blank" rel="noopener">Open PR ↗</a>` : "",
      ...previewLinks.map((u, idx) => `<a class="btn btn-primary" href="${escapeHtml(u)}" target="_blank" rel="noopener">Live Preview${previewLinks.length > 1 ? ` ${idx + 1}` : ""} ↗</a>`)
    ].filter(Boolean).join("");

    let bodyContent = "";
    if (activeSubtab === "proto" && mockupUrl) {
      bodyContent = `
        <div class="proto-stage">
          <div class="proto-bar">
            <span>Interactief prototype (live)</span>
            <a href="${escapeHtml(mockupUrl)}" target="_blank" rel="noopener">Open groot in nieuw tabblad ↗</a>
          </div>
          <iframe class="proto-frame" id="protoIframe" sandbox="allow-scripts allow-forms allow-same-origin" title="Prototype"></iframe>
        </div>`;
    } else if (activeSubtab === "comments") {
      bodyContent = comments.length
        ? comments.map((c) => `
          <div class="comment-item">
            <div class="comment-head"><strong>${escapeHtml(c.author)}</strong><span>${escapeHtml((c.createdAt || "").replace("T", " ").slice(0, 16))}</span></div>
            <pre class="md-pre">${escapeHtml(c.body)}</pre>
          </div>`).join("")
        : `<div class="info-card" style="color:var(--muted);">Nog geen reacties op dit ticket.</div>`;
    } else {
      const shotsHtml = screenshots.length ? `
        <div class="info-card">
          <h3>Screenshots (${screenshots.length})</h3>
          <div class="shots-grid">
            ${screenshots.map((u, i) => `
              <a class="shot-thumb" href="${escapeHtml(u)}" target="_blank" rel="noopener">
                <img src="${escapeHtml(u)}" alt="Screenshot ${i + 1}" loading="lazy" />
                <span>Screenshot ${i + 1} ↗</span>
              </a>`).join("")}
          </div>
        </div>` : "";
      bodyContent = `
        ${shotsHtml}
        <div class="info-card">
          <h3>Ticketoverzicht</h3>
          <pre class="md-pre">${escapeHtml(item.body || "(geen omschrijving)")}</pre>
        </div>`;
    }

    pane.innerHTML = `
      <div class="detail-header">
        <div>
          <button class="btn mobile-back" id="btnMobileBack" type="button">← Terug naar lijst</button>
          <div class="detail-top">
            <div>
              <div class="pill-row" style="margin-bottom:6px;">
                ${statusPill(item)}
                <span class="pill pill-repo">${escapeHtml(item.repo)}#${item.number}</span>
                ${buildNum ? `<span class="pill pill-mockup">TestFlight DEV #${escapeHtml(buildNum)}</span>` : ""}
                ${isLater(item) ? `<span class="pill pill-later">#later</span>` : ""}
              </div>
              <h2 class="detail-title">${escapeHtml(item.title)}</h2>
            </div>
          </div>
        </div>

        <div class="action-banner ${bannerCls}">
          <div>${bannerText}</div>
          <div class="action-buttons">${actionHtml}</div>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <div class="detail-tabs">
            ${mockupUrl ? `<button class="dtab ${activeSubtab === "proto" ? "active" : ""}" data-subtab="proto" type="button">Interactief Prototype</button>` : ""}
            <button class="dtab ${activeSubtab === "overview" ? "active" : ""}" data-subtab="overview" type="button">Overzicht${screenshots.length ? ` &amp; Foto's (${screenshots.length})` : ""}</button>
            <button class="dtab ${activeSubtab === "comments" ? "active" : ""}" data-subtab="comments" type="button">Reacties (${comments.length})</button>
          </div>
          <div class="action-buttons">${quickLinks}</div>
        </div>
      </div>

      <div class="detail-body">${bodyContent}</div>

      <div class="composer">
        <textarea id="feedbackInput" rows="1" placeholder="Typ feedback of opmerking voor dit ticket…"></textarea>
        <button class="btn btn-primary" id="btnSendComment" type="button">Plaats reactie</button>
      </div>
    `;

    // Bind events
    const backBtn = $("btnMobileBack");
    if (backBtn) backBtn.onclick = () => $("workspace").classList.remove("mobile-detail");

    pane.querySelectorAll(".dtab").forEach((b) => {
      b.onclick = () => { state.detailSubtab = b.dataset.subtab; renderDetail(); };
    });

    const iframe = $("protoIframe");
    if (iframe && mockupUrl) loadPrototypeIntoIframe(iframe, mockupUrl);

    async function runAction(fn, okMsg) {
      if (state.busy) return;
      state.busy = true;
      try {
        await fn();
        showToast(okMsg);
        renderAll();
      } catch (err) {
        showToast(`Fout: ${err.message}`);
      } finally {
        state.busy = false;
      }
    }

    const fb = () => ($("feedbackInput")?.value || "").trim();

    if ($("actApproveBuild")) {
      $("actApproveBuild").onclick = () => runAction(async () => {
        if (fb()) await postComment(item, fb());
        await toggleLaterLabel(item, false);
        await setBoardState(item, "Bouwen", "Dev");
        const triggered = await triggerOrchestratorIfFootShare(item);
        if (triggered) showToast(`#${item.number} → Bouwen · Dev (builder gestart!)`);
      }, `#${item.number} goedgekeurd → Bouwen · Dev`);
    }

    if ($("actFeedbackDesign")) {
      $("actFeedbackDesign").onclick = () => {
        const text = fb();
        if (!text) { showToast("Typ eerst onderaan je feedback voordat je terugstuurt."); $("feedbackInput").focus(); return; }
        runAction(async () => {
          await postComment(item, text);
          await setBoardState(item, "Prototype", "Design");
        }, `Feedback gepost → terug naar Prototype · Design`);
      };
    }

    if ($("actApprovePre")) {
      $("actApprovePre").onclick = () => runAction(async () => {
        if (fb()) await postComment(item, fb());
        await setBoardState(item, "Pre-release", "Human");
      }, `#${item.number} goedgekeurd → Pre-release`);
    }

    if ($("actBackBuild")) {
      $("actBackBuild").onclick = () => {
        const text = fb();
        if (!text) { showToast("Typ eerst onderaan wat er aangepast moet worden."); $("feedbackInput").focus(); return; }
        runAction(async () => {
          await postComment(item, text);
          await setBoardState(item, "Bouwen", "Dev");
          await triggerOrchestratorIfFootShare(item);
        }, `Feedback gepost → terug naar Bouwen · Dev`);
      };
    }

    if ($("actBackProto")) {
      $("actBackProto").onclick = () => {
        const text = fb();
        if (!text) { showToast("Typ eerst onderaan je feedback voor het nieuwe prototype."); $("feedbackInput").focus(); return; }
        runAction(async () => {
          await postComment(item, text);
          await setBoardState(item, "Prototype", "Design");
        }, `Feedback gepost → terug naar Prototype · Design`);
      };
    }

    if ($("actToProto")) {
      $("actToProto").onclick = () => runAction(async () => {
        if (fb()) await postComment(item, fb());
        await toggleLaterLabel(item, false);
        await setBoardState(item, "Prototype", "Design");
      }, `#${item.number} → Prototype · Design`);
    }

    if ($("actLater")) {
      $("actLater").onclick = () => runAction(async () => {
        await toggleLaterLabel(item, true);
      }, `#${item.number} geparkeerd met label #later`);
    }

    if ($("actUnlater")) {
      $("actUnlater").onclick = () => runAction(async () => {
        await toggleLaterLabel(item, false);
      }, `Label #later verwijderd van #${item.number}`);
    }

    $("btnSendComment").onclick = () => {
      const text = fb();
      if (!text) return;
      runAction(async () => {
        await postComment(item, text);
        $("feedbackInput").value = "";
      }, `Reactie geplaatst op #${item.number}`);
    };
  }

  function renderAll() {
    renderSidebar();
    const list = filteredItems();
    if (!state.selectedKey && list.length && window.innerWidth >= 900) {
      state.selectedKey = itemKey(list[0]);
      const item = list[0];
      if (item && !state.commentsCache.has(state.selectedKey)) loadIssueComments(item);
    }
    renderDetail();
  }

  function openTokenModal() {
    $("tokenInput").value = state.token ? "••••••••••••" : "";
    $("btnDisconnect").hidden = !state.token;
    $("tokenModal").hidden = false;
  }

  function closeTokenModal() {
    $("tokenModal").hidden = true;
  }

  // Wire global UI controls
  document.querySelectorAll(".ftab").forEach((b) => {
    b.onclick = () => {
      state.tab = b.dataset.tab;
      const list = filteredItems();
      if (window.innerWidth >= 900 && list.length && !list.some((i) => itemKey(i) === state.selectedKey)) {
        state.selectedKey = itemKey(list[0]);
        state.activeDetailTab = "auto";
        if (!state.commentsCache.has(state.selectedKey)) loadIssueComments(list[0]);
      }
      renderSidebar();
      if (window.innerWidth >= 900) renderDetail();
    };
  });
  $("searchInput").oninput = (e) => { state.search = e.target.value; renderSidebar(); };
  $("btnRefresh").onclick = loadBoard;
  $("btnToken").onclick = openTokenModal;
  $("btnCancelModal").onclick = closeTokenModal;
  $("btnTheme").onclick = () => {
    const next = document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
    localStorage.setItem(THEME_KEY, next);
    applyTheme(next);
  };
  $("btnSaveToken").onclick = () => {
    const val = $("tokenInput").value.trim();
    if (!val || val.startsWith("••")) { closeTokenModal(); return; }
    state.token = val;
    localStorage.setItem(TOKEN_KEY, val);
    state.mode = "live";
    closeTokenModal();
    loadBoard();
  };
  $("btnDisconnect").onclick = () => {
    localStorage.removeItem(TOKEN_KEY);
    state.token = "";
    state.mode = "empty";
    state.items = [];
    $("connDot").className = "dot off";
    $("connLabel").textContent = "Niet gekoppeld";
    closeTokenModal();
    renderAll();
  };
  $("btnDemoMode").onclick = () => {
    state.mode = "demo";
    $("connDot").className = "dot demo";
    $("connLabel").textContent = "Demo-modus";
    closeTokenModal();
    loadBoard();
  };

  initTheme();
  const params = new URLSearchParams(window.location.search);
  if (params.get("demo") === "1") {
    state.mode = "demo";
    $("connDot").className = "dot demo";
    $("connLabel").textContent = "Demo-modus";
    loadBoard();
  } else if (state.token) {
    state.mode = "live";
    loadBoard();
  } else {
    openTokenModal();
  }
})();
