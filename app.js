(function () {
  "use strict";

  const OWNER = "shako";
  const PROJECT_NUMBER = 1;
  const TOKEN_KEY = "scoreshare_cockpit_gh_token";
  const THEME_KEY = "scoreshare_cockpit_theme";
  const COLLAPSED_KEY = "scoreshare_cockpit_collapsed_groups";
  const SORT_KEY = "scoreshare_cockpit_sort_by_tab";
  const DEFAULT_SORTS = { mine: "updated", ideas: "created", pipeline: "updated", all: "updated" };
  function loadSortMap() {
    try {
      const parsed = JSON.parse(localStorage.getItem(SORT_KEY) || "{}");
      return { ...DEFAULT_SORTS, ...(parsed && typeof parsed === "object" ? parsed : {}) };
    } catch (_) {
      return { ...DEFAULT_SORTS };
    }
  }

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
                  bodyHTML
                  url
                  state
                  createdAt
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
      body: "<!-- overview:start -->\n## Overzicht\n- **Status:** Testen (TestFlight DEV · build 517) · **Wacht op:** Human\n- **PR:** [PR #582](https://github.com/shako/FootShare/pull/582)\n- **Probleem:** Afgelaste wedstrijden met `(Afgelast)` in `SUMMARY` lieten de parser crashen.\n- **Werkelijk gedaan:** Parser herkent `(Afgelast)` nu veilig en toont nette afgelast-status + 4 unit tests.\n<!-- overview:end -->\n\n## Details\n- Getest op echte VoetbalAssist ICS-feed.\n- Geen wijzigingen aan andere kalenders.",
      comments: []
    },
    {
      itemId: "demo-571",
      repo: "shako/FootShare",
      repoShort: "FootShare",
      number: 571,
      title: "Feature: seizoensgebonden Apple App Store In-App Events + /season deep link",
      status: "Testen",
      waiting: "None",
      labels: [{ name: "feature", color: "0e8a16" }],
      url: "https://github.com/shako/FootShare/issues/571",
      updatedAt: "2026-11-27T20:10:00Z",
      body: "<!-- overview:start -->\n## Overzicht\n- **Status:** Testen · **Wacht op:** None (wachtrij volgende DEV-golf)\n- **PR:** [PR #572](https://github.com/shako/FootShare/pull/572)\n- **Probleem:** Apple App Store In-App Events vereisen een directe deep link `/season`.\n- **Werkelijk gedaan:** Universal link `/season` + compacte `SeasonShowcaseSheet` gebouwd en QA-goedgekeurd.\n<!-- overview:end -->",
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
      body: "Bouwt voort op **#348** (spelers koppelen) + spelerfoto op `Liam`-tab (Richting C).",
      comments: []
    }
  ];

  let state = {
    mode: "empty", // "live" | "demo" | "empty"
    token: localStorage.getItem(TOKEN_KEY) || "",
    projectId: null,
    fields: {},
    items: [],
    liveRuns: [],
    runners: [],
    tab: "mine",
    search: "",
    sortByTab: loadSortMap(),
    selectedKey: null,
    detailSubtab: "auto", // "proto" | "overview" | "comments"
    selectedProtoIdx: -1, // -1 = always latest version
    selectedOption: null, // { key, option, label } synced from prototype iframe
    commentsCache: new Map(),
    prScreensCache: new Map(),
    protoHtmlCache: new Map(),
    imageBlobCache: new Map(),
    signedAttachments: new Map(),
    collapsedGroups: new Set(JSON.parse(localStorage.getItem(COLLAPSED_KEY) || "[]")),
    lightbox: { urls: [], index: 0 },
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
    return item.status === "Geparkeerd" ||
      item.labels.some((l) => l.name.toLowerCase() === "later") ||
      /#later\b/i.test(`${item.title} ${item.body}`);
  }

  // Mutually exclusive & collectively exhaustive bucket classification:
  // mine + ideas + pipeline === ALL open items (always exact!)
  function classifyItem(item) {
    if (
      (item.status === "Prototype" && item.waiting === "Human") ||
      (item.status === "Testen" && item.waiting === "Human") ||
      item.status === "Pre-release" ||
      (item.status === "Geblokkeerd" && item.waiting === "Human")
    ) return "mine";
    if (item.status === "Idee" || item.status === "Geparkeerd") return "ideas";
    return "pipeline";
  }

  function isActiveAgent(item) {
    return item.status === "Bouwen" ||
      item.status === "Review" ||
      (item.status === "Prototype" && item.waiting !== "Human") ||
      (item.status === "Testen" && item.waiting === "Dev");
  }

  function isQueuedDevWave(item) {
    return item.status === "Testen" && item.waiting !== "Human" && item.waiting !== "Dev";
  }

  function extractMockups(item, comments = []) {
    // 1. Scan comments oldest -> newest so chronological order is ALWAYS exact.
    // 2. Only add URLs from item.body if not already seen in comments (since ## Overzicht mirrors the latest URL).
    const htmlPreviewRe = /https:\/\/htmlpreview\.github\.io\/\?https:\/\/gist\.githubusercontent\.com\/[^\s)\]"'<>]+/g;
    const rawGistRe = /https:\/\/gist\.githubusercontent\.com\/[^\s)\]"'<>]+\.html/g;
    const ordered = [];
    const indexByKey = new Map();

    const addUrl = (previewUrl, date, fromBody) => {
      const raw = rawGistFromPreview(previewUrl) || previewUrl;
      // Deduplicate by gist id + filename so identical raw/htmlpreview links collapse cleanly
      const parts = raw.split("/");
      const fileName = decodeURIComponent((parts[parts.length - 1] || "prototype.html").replace(/\.html$/i, ""));
      const dedupeKey = raw;
      if (indexByKey.has(dedupeKey)) {
        if (!fromBody) {
          // Re-referenced in a newer comment -> move to latest position
          const prevIdx = indexByKey.get(dedupeKey);
          const existing = ordered.splice(prevIdx, 1)[0];
          existing.date = (date || existing.date || "").slice(0, 10);
          ordered.push(existing);
          ordered.forEach((m, i) => indexByKey.set(m.rawUrl, i));
        }
        return;
      }
      const entry = { url: previewUrl, rawUrl: raw, fileName, date: (date || "").slice(0, 10) };
      indexByKey.set(dedupeKey, ordered.length);
      ordered.push(entry);
    };

    const scanText = (text, date, fromBody) => {
      const m1 = String(text || "").match(htmlPreviewRe) || [];
      m1.forEach((u) => addUrl(u, date, fromBody));
      const m2 = String(text || "").match(rawGistRe) || [];
      m2.forEach((u) => addUrl(`https://htmlpreview.github.io/?${u}`, date, fromBody));
    };

    comments.forEach((c) => scanText(c.body, c.createdAt, false));
    // Add any body-only URLs (e.g. before comments load, or if mockup only lives in issue body)
    scanText(item.body, item.updatedAt, true);

    return ordered.map((m, idx) => ({
      ...m,
      version: idx + 1,
      isLatest: idx === ordered.length - 1
    }));
  }

  function extractMockupUrl(item, comments = []) {
    const list = extractMockups(item, comments);
    return list.length ? list[list.length - 1].url : null;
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
      const m1 = txt.match(/https:\/\/raw\.githubusercontent\.com\/shako\/[^\s)\]"'<>]+\.(?:png|jpe?g|webp)/gi);
      if (m1) m1.forEach((u) => urls.add(u));
      const m2 = txt.match(/https:\/\/github\.com\/user-attachments\/assets\/[a-f0-9-]+/gi);
      if (m2) m2.forEach((u) => urls.add(u));
    }
    return [...urls];
  }

  function extractBuildNumber(item) {
    const m = (item.body || "").match(/TestFlight DEV[^)\n]*build\s+(\d+)/i);
    return m ? m[1] : null;
  }

  function mimeFromPath(path) {
    const low = String(path || "").toLowerCase();
    if (low.endsWith(".jpg") || low.endsWith(".jpeg")) return "image/jpeg";
    if (low.endsWith(".webp")) return "image/webp";
    if (low.endsWith(".gif")) return "image/gif";
    if (low.endsWith(".svg")) return "image/svg+xml";
    return "image/png";
  }

  function parseGithubRawUrl(url) {
    const m = String(url || "").match(/^https:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/([^/]+)\/(.+)$/);
    if (!m) return null;
    return { owner: m[1], repo: m[2], ref: m[3], path: m[4] };
  }

  function indexSignedAttachments(html) {
    if (!html) return;
    const re = /https:\/\/private-user-images\.githubusercontent\.com\/[^"'\s<>]+?([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})[^"'\s<>]*/gi;
    let m;
    while ((m = re.exec(html)) !== null) {
      const signed = m[0].replace(/&amp;/g, "&");
      state.signedAttachments.set(m[1].toLowerCase(), signed);
    }
  }

  async function resolveAuthImage(url) {
    if (!url) return null;
    const assetMatch = String(url).match(/user-attachments\/assets\/([a-f0-9-]+)/i);
    if (assetMatch) {
      const signed = state.signedAttachments.get(assetMatch[1].toLowerCase());
      if (signed) return signed;
    }
    if (state.imageBlobCache.has(url)) return state.imageBlobCache.get(url);
    const parsed = parseGithubRawUrl(url);
    if (parsed && state.token) {
      const encodedPath = parsed.path.split("/").map(encodeURIComponent).join("/");
      const apiUrl = `https://api.github.com/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}/contents/${encodedPath}?ref=${encodeURIComponent(parsed.ref)}`;
      const res = await fetch(apiUrl, {
        headers: {
          "Authorization": `Bearer ${state.token}`,
          "Accept": "application/vnd.github.raw+json"
        }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = await res.arrayBuffer();
      const blobUrl = URL.createObjectURL(new Blob([buf], { type: mimeFromPath(parsed.path) }));
      state.imageBlobCache.set(url, blobUrl);
      return blobUrl;
    }
    return url;
  }

  function hydrateAuthImages(root) {
    root.querySelectorAll("img[data-auth-src]").forEach(async (img) => {
      const rawUrl = img.getAttribute("data-auth-src");
      const wrap = img.closest(".shot-img-wrap");
      const statusEl = wrap ? wrap.querySelector(".shot-status") : null;
      try {
        const resolved = await resolveAuthImage(rawUrl);
        img.src = resolved;
        img.onload = () => { if (statusEl) statusEl.remove(); };
        img.onerror = () => {
          if (statusEl) statusEl.textContent = "Privé-afbeelding (open op GitHub)";
        };
      } catch (_) {
        if (statusEl) statusEl.textContent = "Kan afbeelding niet laden";
      }
    });
  }

  function openLightbox(urls, index) {
    if (!urls.length) return;
    state.lightbox = { urls, index: Math.max(0, Math.min(index, urls.length - 1)) };
    renderLightbox();
    $("lightbox").hidden = false;
  }

  async function renderLightbox() {
    const { urls, index } = state.lightbox;
    const rawUrl = urls[index];
    $("lbCaption").textContent = `Screenshot ${index + 1} van ${urls.length}`;
    $("lbPrev").hidden = urls.length <= 1;
    $("lbNext").hidden = urls.length <= 1;
    $("lbImg").src = "";
    try {
      $("lbImg").src = await resolveAuthImage(rawUrl);
    } catch (_) {
      $("lbImg").src = rawUrl;
    }
  }

  function closeLightbox() { $("lightbox").hidden = true; }

  // Safe, clean Markdown renderer (strips HTML comments, formats headings/lists/bold/code/links)
  function renderInlineMd(escaped) {
    let s = escaped;
    // Inline code first (protect content inside backticks)
    const codes = [];
    s = s.replace(/`([^`\n]+)`/g, (_, code) => {
      const idx = codes.length;
      codes.push(`<code>${code}</code>`);
      return `\u0000CODE${idx}\u0000`;
    });
    // Markdown links [label](url)
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, label, url) => {
      return `<a href="${url}" target="_blank" rel="noopener">${label}</a>`;
    });
    // Bare URLs (not already inside href="...")
    s = s.replace(/(^|[\s(])(https?:\/\/[^\s)<>"']+)/g, (m, pre, url) => {
      const clean = url.replace(/[.,;:!?]+$/, "");
      const tail = url.slice(clean.length);
      return `${pre}<a href="${clean}" target="_blank" rel="noopener">${clean}</a>${tail}`;
    });
    // Bare getscoreshare.com/... domains without https://
    s = s.replace(/(^|[\s(])(getscoreshare\.com\/[^\s)<>"']*)/g, (m, pre, path) => {
      const clean = path.replace(/[.,;:!?]+$/, "");
      const tail = path.slice(clean.length);
      return `${pre}<a href="https://${clean}" target="_blank" rel="noopener">${clean}</a>${tail}`;
    });
    // Bold & italic
    s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,;:!?]|$)/g, "$1<em>$2</em>");
    // Restore inline code
    s = s.replace(/\u0000CODE(\d+)\u0000/g, (_, idx) => codes[Number(idx)]);
    return s;
  }

  function cleanRawMarkdown(raw, { hideScreenshotLines = false } = {}) {
    let text = String(raw || "").replace(/\r\n/g, "\n");
    // Strip HTML comments (<!-- overview:start -->, <!-- codex:issue:N -->, etc.)
    text = text.replace(/<!--[\s\S]*?-->/g, "");
    // Convert raw <img src="..." ...> tags from GitHub comments into markdown image syntax
    text = text.replace(/<img\b[^>]*\bsrc=["'](https?:\/\/[^"']+)["'][^>]*>/gi, "![Afbeelding]($1)");
    if (hideScreenshotLines) {
      text = text.replace(/^\s*-\s*\*\*Screenshots?:\*\*.*$/gim, "");
      text = text.replace(/!\[[^\]]*\]\(https:\/\/(?:raw\.githubusercontent\.com\/shako\/|github\.com\/user-attachments\/assets\/)[^)]+\)/gi, "");
    }
    return text.replace(/\n{3,}/g, "\n\n").trim();
  }

  function renderMarkdown(raw, opts = {}) {
    const cleaned = cleanRawMarkdown(raw, opts);
    if (!cleaned) return `<p style="color:var(--muted);">Geen aanvullende tekst.</p>`;

    // Split fenced code blocks first
    const chunks = cleaned.split(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g);
    let html = "";
    for (let i = 0; i < chunks.length; i += 3) {
      const prose = chunks[i] || "";
      const lines = prose.split("\n");
      let inUl = false;
      let inOl = false;
      const closeLists = () => {
        if (inUl) { html += "</ul>"; inUl = false; }
        if (inOl) { html += "</ol>"; inOl = false; }
      };

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line) { closeLists(); continue; }
        if (/^---+$/.test(line)) { closeLists(); html += "<hr />"; continue; }
        const hMatch = line.match(/^(#{1,4})\s+(.+)$/);
        if (hMatch) {
          closeLists();
          const lvl = hMatch[1].length;
          html += `<h${lvl}>${renderInlineMd(escapeHtml(hMatch[2]))}</h${lvl}>`;
          continue;
        }
        const imgMatch = line.match(/^!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)$/);
        if (imgMatch) {
          closeLists();
          html += `<img data-auth-src="${escapeHtml(imgMatch[2])}" alt="${escapeHtml(imgMatch[1] || "Afbeelding")}" loading="lazy" />`;
          continue;
        }
        const bqMatch = line.match(/^>\s?(.*)$/);
        if (bqMatch) {
          closeLists();
          html += `<blockquote>${renderInlineMd(escapeHtml(bqMatch[1]))}</blockquote>`;
          continue;
        }
        const ulMatch = line.match(/^[-*]\s+(.+)$/);
        if (ulMatch) {
          if (inOl) { html += "</ol>"; inOl = false; }
          if (!inUl) { html += "<ul>"; inUl = true; }
          html += `<li>${renderInlineMd(escapeHtml(ulMatch[1]))}</li>`;
          continue;
        }
        const olMatch = line.match(/^\d+\.\s+(.+)$/);
        if (olMatch) {
          if (inUl) { html += "</ul>"; inUl = false; }
          if (!inOl) { html += "<ol>"; inOl = true; }
          html += `<li>${renderInlineMd(escapeHtml(olMatch[1]))}</li>`;
          continue;
        }
        closeLists();
        html += `<p>${renderInlineMd(escapeHtml(line))}</p>`;
      }
      closeLists();

      if (i + 2 < chunks.length) {
        html += `<pre><code>${escapeHtml(chunks[i + 2])}</code></pre>`;
      }
    }
    return `<div class="md">${html}</div>`;
  }

  // Extract scannable summary rows from the standard ## Overzicht block
  function parseOverviewBlock(body) {
    const text = String(body || "");
    const m = text.match(/<!--\s*overview:start\s*-->([\s\S]*?)<!--\s*overview:end\s*-->/i);
    if (!m) return { summaryRows: [], restBody: text };
    const block = m[1];
    const restBody = text.replace(m[0], "").trim();
    const wantedKeys = ["Aangepaste schermen", "Waar testen", "Probleem", "Volgende stap", "Werkelijk gedaan", "Analyse & voorstel", "PR", "Mockup"];
    const rows = [];
    for (const line of block.split("\n")) {
      const bm = line.match(/^\s*-\s*\*\*([^:*]+):\*\*\s*(.+)$/);
      if (!bm) continue;
      const key = bm[1].trim();
      const val = bm[2].trim();
      if (/^Screenshots?$/i.test(key) || /^Status$/i.test(key)) continue;
      if (wantedKeys.some((k) => k.toLowerCase() === key.toLowerCase()) || rows.length < 4) {
        rows.push({ key, val });
      }
    }
    return { summaryRows: rows, restBody };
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
      loadLiveRuns();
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
          indexSignedAttachments(c.bodyHTML || "");
          items.push({
            itemId: node.id,
            repo: c.repository.nameWithOwner,
            repoShort: c.repository.name,
            number: c.number,
            title: c.title,
            body: c.body || "",
            url: c.url,
            createdAt: c.createdAt,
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
      loadLiveRuns();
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

  async function loadLiveRuns() {
    if (state.mode === "demo") {
      state.liveRuns = [];
      state.runners = [
        { name: "Steven-Mac-ScoreShare-Codex", status: "online", busy: true },
        { name: "Steven-Mac-ScoreShare-TestFlight", status: "online", busy: false },
        { name: "Mac-mini-Steven", status: "online", busy: false }
      ];
      return;
    }
    if (!state.token) {
      state.liveRuns = [];
      state.runners = [];
      return;
    }
    const [runsRes, runnersRes] = await Promise.allSettled([
      ghRest("/repos/shako/FootShare/actions/runs?per_page=10"),
      ghRest("/repos/shako/FootShare/actions/runners")
    ]);
    state.liveRuns = runsRes.status === "fulfilled"
      ? (runsRes.value?.workflow_runs || []).filter((r) => r.status === "in_progress" || r.status === "queued" || r.status === "pending")
      : [];
    state.runners = runnersRes.status === "fulfilled"
      ? (runnersRes.value?.runners || [])
      : [];
    if (state.tab === "pipeline") renderSidebar();
  }

  const PR_SHOT_BASE = "https://raw.githubusercontent.com/shako/FootShare/pr-screenshots/";
  const SCREEN_CATALOG = {
    GameView: {
      icon: "⚽", label: "Wedstrijdscherm",
      paths: ["Wedstrijden → tik op een live of opgeslagen wedstrijd", "Nieuwe wedstrijd → Start wedstrijd"],
      preview: PR_SHOT_BASE + "issue-546/93b1f2f/screenshot-1.png"
    },
    ScoreView: {
      icon: "⚽", label: "Scorebord & Pauze/Afgelopen",
      paths: ["Wedstrijdscherm → tabblad 'Score' (live, pauze en afgelopen)"],
      preview: PR_SHOT_BASE + "issue-546/93b1f2f/screenshot-1.png"
    },
    GameStatHighlightCell: {
      icon: "🏅", label: "Goal- & kaart-chips",
      paths: ["Wedstrijdscherm (Pauze of Afgelopen) → lijst met goal-chips onder elke ploeg"],
      preview: PR_SHOT_BASE + "issue-546/93b1f2f/screenshot-1.png"
    },
    ClockButtonView: {
      icon: "⏱", label: "Klokpil & Klokmenu",
      paths: ["Wedstrijdscherm → tik bovenaan op de klokpil (periode & tijd)"],
      preview: PR_SHOT_BASE + "issue-546/93b1f2f/screenshot-1.png"
    },
    ClockActionsView: {
      icon: "⏱", label: "Klokacties (Start / Pauze / Einde)",
      paths: ["Wedstrijdscherm → tik bovenaan op de klokpil"],
      preview: PR_SHOT_BASE + "issue-546/93b1f2f/screenshot-1.png"
    },
    HighlightsView: {
      icon: "📋", label: "Hoogtepunten",
      paths: ["Sheet: Wedstrijdscherm → tik op het scorevak (of lijst-icoon)", "Gepusht: Afgelopen wedstrijd / detail → Hoogtepunten"],
      preview: PR_SHOT_BASE + "verification/ios-443-350/actual/unassigned_highlights_no_empty_summary.png"
    },
    HighlightView: {
      icon: "⚽", label: "Doelpunt- / Kaartdetail",
      paths: ["Live: Wedstrijdscherm → tik op +1 doelpunt of gele kaart", "Achteraf: Hoogtepunten → tik op een doelpunt of kaart"],
      preview: PR_SHOT_BASE + "verification/ios-443-350/actual/unassigned_highlights_no_empty_summary.png"
    },
    GoalTimePickerSheet: {
      icon: "⏱", label: "Doelpunt-minuut kiezen",
      paths: ["Hoogtepunten → ••• → Bewerken → + Goal toevoegen", "Hoogtepunten → tik op een doelpunt → tik op het tijdstip"],
      preview: PR_SHOT_BASE + "verification/ios-443-350/actual/unassigned_highlights_no_empty_summary.png"
    },
    GoalCelebrationView: {
      icon: "🎉", label: "Doelpunt-animatie",
      paths: ["Wedstrijdscherm → tik op +1 doelpunt (onderkant van Doelpuntdetail-sheet)"],
      preview: PR_SHOT_BASE + "issue-546/93b1f2f/screenshot-1.png"
    },
    TeamEditView: {
      icon: "🛡️", label: "Team bewerken",
      paths: ["Gepusht: Wedstrijden → ••• → Mijn teams → tik op een team", "Sheet: Nieuwe wedstrijd → Team kiezen → Nieuw team / Bewerken"],
      preview: null
    },
    PlayerEditView: {
      icon: "👤", label: "Speler bewerken",
      paths: ["Gepusht: Wedstrijden → ••• → Mijn teams → kies team → Spelers → tik op speler"],
      preview: null
    },
    TeamSelectionView: {
      icon: "🔍", label: "Team kiezen",
      paths: ["Nieuwe wedstrijd → tik op Thuisploeg of Uitploeg"],
      preview: null
    },
    PrepTeamAreaView: {
      icon: "👕", label: "Thuis/Uit teamkaart",
      paths: ["Nieuwe wedstrijd → stap 'Wie speelt er?' (team kiezen & Teams wisselen)"],
      preview: null
    },
    GameCreationScreen: {
      icon: "➕", label: "Nieuwe wedstrijd",
      paths: ["Wedstrijden → knop '+ Nieuwe wedstrijd' onderaan"],
      preview: null
    },
    GamesView: {
      icon: "📅", label: "Wedstrijdenoverzicht",
      paths: ["Startscherm → Scorekeeper (hoofdlijst met aankomende & gespeelde wedstrijden)"],
      preview: PR_SHOT_BASE + "verification/ios-444-351/actual/history_ready_stable.png"
    },
    GamesUpcomingCarousel: {
      icon: "🎠", label: "Aankomende carrousel",
      paths: ["Wedstrijdenoverzicht → horizontale kaart-carrousel bovenaan bij gekoppelde kalenders"],
      preview: PR_SHOT_BASE + "verification/ios-444-351/actual/history_ready_stable.png"
    },
    CalendarFixtureDetailView: {
      icon: "🗓️", label: "Kalenderwedstrijd detail",
      paths: ["Wedstrijdenoverzicht → tik op een geplande kalenderwedstrijd"],
      preview: PR_SHOT_BASE + "verification/ios-442-349/actual/calendar_details_result_action_choice.png"
    },
    CalendarFixtureRow: {
      icon: "🗓️", label: "Kalenderwedstrijd-rij",
      paths: ["Wedstrijdenoverzicht → Aankomend → lijst met kalenderwedstrijden"],
      preview: PR_SHOT_BASE + "verification/ios-442-349/actual/calendar_details_result_action_choice.png"
    },
    PreviousMeetingsView: {
      icon: "🤝", label: "Vorige ontmoetingen",
      paths: ["Wedstrijdscherm → ••• → Alle wedstrijden / Vorige ontmoetingen", "Kalenderdetail → Vorige ontmoetingen"],
      preview: PR_SHOT_BASE + "verification/ios-441-348/actual/two_meetings_fit_medium.png"
    },
    TeamDepartureView: {
      icon: "🚗", label: "Vertrekplanning (per team)",
      paths: ["Mijn teams → kies team → Vertrekplanning"],
      preview: PR_SHOT_BASE + "issue-583/d493c29/screenshot-1.png"
    },
    DepartureSettingsView: {
      icon: "🚗", label: "Vertrekplanning (algemeen)",
      paths: ["Instellingen → Vertrekplanning"],
      preview: PR_SHOT_BASE + "issue-583/d493c29/screenshot-1.png"
    },
    SettingsView: {
      icon: "⚙️", label: "Instellingen",
      paths: ["Startscherm → tandwiel rechtsboven"],
      preview: PR_SHOT_BASE + "issue-583/d493c29/screenshot-1.png"
    },
    BackgroundChoiceView: {
      icon: "🖼️", label: "Achtergrondkiezer",
      paths: ["Instellingen → Achtergrond", "Wedstrijdscherm → ••• → Voorkeuren → Achtergrond"],
      preview: PR_SHOT_BASE + "issue-546/93b1f2f/screenshot-11.png"
    },
    ShareStatsButtonView: {
      icon: "📤", label: "Deelkaart & Status delen",
      paths: ["Wedstrijdscherm → deel-icoon rechtsboven (tijdens of na wedstrijd)"],
      preview: PR_SHOT_BASE + "issue-591/c98087f/screenshot-1.png"
    },
    ShareLiveGameView: {
      icon: "📡", label: "Live delen",
      paths: ["Wedstrijdscherm → uitzend-/antenne-icoon rechtsboven"],
      preview: PR_SHOT_BASE + "issue-546/93b1f2f/screenshot-1.png"
    },
    RevenueCatPaywallView: {
      icon: "⭐", label: "Pro Paywall",
      paths: ["Instellingen → Upgrade", "Elke Pro-functie zonder actief abonnement (altijd volledig scherm)"],
      preview: PR_SHOT_BASE + "issue-583/d493c29/screenshot-2.png"
    },
    PlayerFollowUpView: {
      icon: "⏱", label: "Speeltijd bijhouden (Track)",
      paths: ["Wedstrijdscherm → tabblad 'Track' onderaan"],
      preview: PR_SHOT_BASE + "issue-546/93b1f2f/screenshot-1.png"
    },
    HistoryStatisticsView: {
      icon: "📊", label: "Teamstatistieken",
      paths: ["Wedstrijdenoverzicht → staafdiagram-icoon bovenaan"],
      preview: PR_SHOT_BASE + "verification/ios-441-348/actual/statistics_dutch_normal_text_content_audit.png"
    },
    TeamStatisticsScreen: {
      icon: "📊", label: "Teamstatistieken (Android)",
      paths: ["Android: Matches → staafdiagram-icoon bovenaan"],
      preview: PR_SHOT_BASE + "verification/ios-441-348/actual/statistics_dutch_normal_text_content_audit.png"
    },
    HostMatchScreen: {
      icon: "⚽", label: "Wedstrijdscherm (Android)",
      paths: ["Android: Matches → tik op een wedstrijd of + New match"],
      preview: PR_SHOT_BASE + "issue-546/93b1f2f/screenshot-1.png"
    }
  };

  function screenMeta(rawName) {
    const clean = String(rawName || "").replace(/`/g, "").replace(/\.(swift|kt|html)$/i, "").trim();
    const hit = SCREEN_CATALOG[clean];
    if (hit) return { key: clean, ...hit };
    const readable = clean.replace(/([a-z])([A-Z])/g, "$1 $2");
    return {
      key: clean,
      icon: "📱",
      label: readable || clean,
      paths: [`Bestand: ${clean} (open de PR-link bovenaan voor exacte codecontext)`],
      preview: null
    };
  }

  function extractScreensFromText(val) {
    const raw = String(val || "");
    if (!raw || /^n\.v\.t\.?$/i.test(raw.trim())) return [];
    const tokens = raw.split(/[,·•;|\n]+/).map((s) => s.replace(/`/g, "").trim()).filter(Boolean);
    const out = [];
    const seen = new Set();
    for (const tok of tokens) {
      const m = tok.match(/\b([A-Z][A-Za-z0-9]+(?:View|Screen|Sheet|Cell|Row|Carousel|Modal|Dialog|Popover|Picker|Paywall))\b/);
      const name = m ? m[1] : tok.replace(/\s*\([^)]*\)\s*/g, "").trim();
      if (name && !seen.has(name)) {
        seen.add(name);
        out.push(name);
      }
    }
    return out;
  }

  let screenPopTimer = null;
  let screenPopPinned = false;

  function hideScreenPopover(force = false) {
    if (screenPopPinned && !force) return;
    screenPopPinned = false;
    const pop = $("screenPopover");
    if (pop) pop.hidden = true;
    document.querySelectorAll(".screen-chip.active").forEach((c) => c.classList.remove("active"));
  }

  function showScreenPopover(chip, screenName, prScreenshots, pin = false) {
    clearTimeout(screenPopTimer);
    const pop = $("screenPopover");
    if (!pop) return;
    screenPopPinned = pin;
    document.querySelectorAll(".screen-chip.active").forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");

    const meta = screenMeta(screenName);
    const previewUrl = meta.preview || (prScreenshots && prScreenshots[0]) || null;
    pop.innerHTML = `
      <div class="sp-head">
        <div>
          <div class="sp-title">${meta.icon} ${escapeHtml(meta.label)}</div>
          <div class="sp-file">${escapeHtml(meta.key)}</div>
        </div>
        <button class="sp-close" id="spCloseBtn" type="button" aria-label="Sluit">✕</button>
      </div>
      <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:var(--muted);">📍 Waar je dit scherm vindt</div>
      <ul class="sp-paths">${meta.paths.map((p) => `<li>${escapeHtml(p)}</li>`).join("")}</ul>
      ${previewUrl ? `
        <div class="sp-img-wrap" id="spImgWrap" title="Klik om groot te zien">
          <div class="shot-status">Preview laden…</div>
          <img data-auth-src="${escapeHtml(previewUrl)}" alt="${escapeHtml(meta.label)}" />
        </div>` : ""}`;
    pop.hidden = false;

    const closeBtn = $("spCloseBtn");
    if (closeBtn) closeBtn.onclick = () => hideScreenPopover(true);
    const imgWrap = $("spImgWrap");
    if (imgWrap && previewUrl) {
      imgWrap.onclick = () => {
        hideScreenPopover(true);
        openLightbox([previewUrl], 0);
      };
      hydrateAuthImages(pop);
    }

    // Position cleanly within viewport
    const r = chip.getBoundingClientRect();
    const pw = pop.offsetWidth || 320;
    const ph = pop.offsetHeight || 280;
    let left = Math.min(Math.max(12, r.left), window.innerWidth - pw - 12);
    let top = r.bottom + 8;
    if (top + ph > window.innerHeight - 12) {
      top = Math.max(12, r.top - ph - 8);
    }
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;
  }

  async function loadPrScreens(item) {
    const key = itemKey(item);
    if (state.mode === "demo" || !state.token || state.prScreensCache.has(key)) return;
    const prUrl = extractPrUrl(item, state.commentsCache.get(key) || []);
    if (!prUrl) return;
    const m = prUrl.match(/github\.com\/([^/]+\/[^/]+)\/pull\/(\d+)/i);
    if (!m) return;
    try {
      const files = await ghRest(`/repos/${m[1]}/pulls/${m[2]}/files?per_page=100`);
      const screens = [];
      const seen = new Set();
      for (const f of files || []) {
        const p = String(f.filename || "");
        if (/(Tests|UITests|androidTest|test\/|docs\/)/i.test(p)) continue;
        const base = p.split("/").pop() || "";
        if (!/(View|Screen|Sheet|Modal|Dialog|Popover|Picker|Paywall)\.(swift|kt)$/i.test(base) && !/\.html$/i.test(base)) continue;
        const name = base.replace(/\.(swift|kt|html)$/i, "");
        if (!seen.has(name)) {
          seen.add(name);
          screens.push(name);
        }
      }
      state.prScreensCache.set(key, screens);
      if (state.selectedKey === key) renderDetail();
    } catch (_) { /* optional enhancement */ }
  }

  async function loadIssueComments(item) {
    const key = itemKey(item);
    if (state.mode === "demo") {
      state.commentsCache.set(key, item.comments || []);
      renderDetail();
      return;
    }
    try {
      const comments = await ghRest(`/repos/${item.repo}/issues/${item.number}/comments?per_page=30`, {
        headers: { "Accept": "application/vnd.github.full+json" }
      });
      comments.forEach((c) => indexSignedAttachments(c.body_html || ""));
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

  function formatDateTime(iso) {
    if (!iso) return "—";
    try {
      const d = new Date(iso);
      return d.toLocaleString("nl-BE", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
    } catch (_) {
      return String(iso).replace("T", " ").slice(0, 16);
    }
  }

  function escapeHtml(s) {
    return String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
  }

  function detectTicketType(item) {
    const labels = (item.labels || []).map((l) => String(l.name || "").toLowerCase());
    if (labels.includes("bug")) return { kind: "bug", icon: "🐞", label: "Bug", cls: "pill-type-bug" };
    if (labels.some((l) => ["infra", "ops", "task", "chore", "docs"].includes(l))) {
      return { kind: "task", icon: "🔧", label: "Taak", cls: "pill-type-task" };
    }
    if (labels.some((l) => ["feature", "enhancement"].includes(l))) {
      return { kind: "feature", icon: "✨", label: "Feature", cls: "pill-type-feature" };
    }
    const body = String(item.body || "");
    const cm = body.match(/"type"\s*:\s*"(bug|feature|infra|task)"/i);
    if (cm) {
      const k = cm[1].toLowerCase();
      if (k === "bug") return { kind: "bug", icon: "🐞", label: "Bug", cls: "pill-type-bug" };
      if (k === "infra" || k === "task") return { kind: "task", icon: "🔧", label: "Taak", cls: "pill-type-task" };
      return { kind: "feature", icon: "✨", label: "Feature", cls: "pill-type-feature" };
    }
    const title = String(item.title || "").trim();
    if (/^bug\b/i.test(title) || /\b(bug|fix|crash|lekt|faalt|snijdt|onleesbaar)\b/i.test(title)) {
      return { kind: "bug", icon: "🐞", label: "Bug", cls: "pill-type-bug" };
    }
    if (/^(infra|taak|task|onderzoek|\[?ad-hoc|eenmalige|android:)/i.test(title)) {
      return { kind: "task", icon: "🔧", label: "Taak", cls: "pill-type-task" };
    }
    return { kind: "feature", icon: "✨", label: "Feature", cls: "pill-type-feature" };
  }

  function typePill(item) {
    const t = detectTicketType(item);
    return `<span class="pill ${t.cls}" title="Type: ${t.label}">${t.icon} ${t.label}</span>`;
  }

  function statusPill(item) {
    const cls = item.status === "Prototype" ? "pill-proto"
      : item.status === "Testen" ? "pill-test"
      : item.status === "Bouwen" ? "pill-build"
      : item.status === "Review" ? "pill-qa"
      : item.status === "Pre-release" ? "pill-mockup"
      : "pill-idea";
    const displayStatus = item.status === "Pre-release" ? "Klaar voor release" : item.status;
    const wt = (item.waiting && item.waiting !== "None" && item.status !== "Pre-release") ? ` · ${item.waiting}` : "";
    return `<span class="pill ${cls}">${escapeHtml(displayStatus + wt)}</span>`;
  }

  function filteredItems() {
    const q = state.search.trim().toLowerCase();
    const list = state.items.filter((it) => {
      const bucket = classifyItem(it);
      if (state.tab === "mine" && bucket !== "mine") return false;
      if (state.tab === "ideas" && bucket !== "ideas") return false;
      if (state.tab === "pipeline" && bucket !== "pipeline") return false;
      if (q) {
        const t = detectTicketType(it);
        const buildNum = extractBuildNumber(it);
        const buildHay = buildNum ? `tf #${buildNum} tf${buildNum} build ${buildNum} #${buildNum} ${buildNum}` : "";
        const prUrl = extractPrUrl(it) || "";
        const prMatch = prUrl.match(/\/pull\/(\d+)/);
        const prHay = prMatch ? `pr #${prMatch[1]} #${prMatch[1]} ${prMatch[1]}` : "";
        const hay = `#${it.number} ${it.title} ${it.repoShort} ${it.status} ${it.waiting || ""} ${t.kind} ${t.label} ${buildHay} ${prHay} ${it.labels.map((l) => l.name).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const ts = (iso) => (iso ? new Date(iso).getTime() : 0);
    const activeSort = state.sortByTab[state.tab] || "updated";
    return list.sort((a, b) => {
      if (activeSort === "created") return ts(b.createdAt || b.updatedAt) - ts(a.createdAt || a.updatedAt);
      if (activeSort === "number") return (b.number || 0) - (a.number || 0);
      return ts(b.updatedAt) - ts(a.updatedAt);
    });
  }

  function renderRunnersRow() {
    const known = [
      { match: /codex$/i, icon: "💻", label: "MacBook (iOS)" },
      { match: /testflight/i, icon: "🚀", label: "TestFlight" },
      { match: /mini/i, icon: "🤖", label: "Mac mini (Android)" }
    ];
    const chips = known.map((spec) => {
      const r = (state.runners || []).find((x) => spec.match.test(x.name || ""));
      if (!r) return "";
      const online = r.status === "online";
      const busy = online && Boolean(r.busy);
      const cls = !online ? "offline" : (busy ? "busy" : "idle");
      const statusTxt = !online ? "Offline" : (busy ? "Bezig" : "Rustig");
      return `<div class="runner-chip ${cls}"><span class="runner-name">${spec.icon} ${escapeHtml(spec.label)}</span><span class="runner-state"><span class="dot ${!online ? "off" : (busy ? "" : "off")}"></span>${statusTxt}</span></div>`;
    }).filter(Boolean);
    if (!chips.length) return "";
    return `<div class="runner-grid">${chips.join("")}</div>`;
  }

  function renderLiveStrip() {
    const runnersHtml = renderRunnersRow();
    if (state.liveRuns.length) {
      const runningCount = state.liveRuns.filter((r) => r.status === "in_progress").length;
      const queuedCount = state.liveRuns.length - runningCount;
      const headText = queuedCount > 0
        ? `GitHub-runs: ${runningCount} bezig · ${queuedCount} in wachtrij`
        : `GitHub-runs bezig (${runningCount})`;
      const links = state.liveRuns.map((r) => {
        const mins = Math.max(0, Math.round((Date.now() - new Date(r.created_at).getTime()) / 60000));
        const stNl = r.status === "in_progress" ? "bezig" : "wachtrij";
        const icon = r.status === "in_progress" ? "⚡" : "⏳";
        return `<a class="live-run-link" href="${escapeHtml(r.html_url)}" target="_blank" rel="noopener">${icon} ${escapeHtml(r.name)} (${stNl}, ${mins}m) ↗</a>`;
      }).join("");
      return `<div class="live-strip running"><div class="live-strip-head"><span class="dot"></span><span>${headText}</span></div>${runnersHtml}${links}</div>`;
    }
    const activeCount = state.items.filter(isActiveAgent).length;
    if (activeCount > 0) {
      return `<div class="live-strip running"><div class="live-strip-head"><span class="dot demo"></span><span>${activeCount} ticket${activeCount > 1 ? "s" : ""} klaar voor / bij agent</span></div>${runnersHtml}<div style="color:var(--muted);font-size:12px;">Wacht op runner-start of klik op ↻ Vernieuw voor live status.</div></div>`;
    }
    return `<div class="live-strip"><div class="live-strip-head"><span class="dot off"></span><span>Rustig — op dit moment draait er geen agent</span></div>${runnersHtml}<div style="color:var(--muted);font-size:12px;">Tickets hieronder zijn al gebouwd &amp; gekeurd.</div></div>`;
  }

  function renderSidebar() {
    const counts = { mine: 0, ideas: 0, pipeline: 0 };
    state.items.forEach((it) => { counts[classifyItem(it)] += 1; });
    $("cntMine").textContent = String(counts.mine);
    $("cntIdeas").textContent = String(counts.ideas);
    $("cntPipeline").textContent = String(counts.pipeline);
    $("cntAll").textContent = String(state.items.length);

    document.querySelectorAll(".ftab").forEach((b) => b.classList.toggle("active", b.dataset.tab === state.tab));

    const list = filteredItems();
    const container = $("cardList");
    const liveHtml = state.tab === "pipeline" ? renderLiveStrip() : "";
    if (!list.length) {
      container.innerHTML = `${liveHtml}<div style="padding:28px 12px;text-align:center;color:var(--muted);font-size:13px;">Geen tickets in deze weergave.</div>`;
      return;
    }

    const groups = [];
    if (state.tab === "mine") {
      const protos = list.filter((i) => i.status === "Prototype");
      const webTests = list.filter((i) => i.status === "Testen" && (i.repoShort !== "FootShare" || extractPreviewLinks(i).length > 0));
      const appTests = list.filter((i) => i.status === "Testen" && !webTests.includes(i));
      const pre = list.filter((i) => i.status === "Pre-release");
      const otherMine = list.filter((i) => !protos.includes(i) && !webTests.includes(i) && !appTests.includes(i) && !pre.includes(i));
      if (protos.length) groups.push(["mine:proto", "🎨 Prototype kiezen", "accent-proto", protos]);
      if (webTests.length) groups.push(["mine:web", "🌐 Testen: Website (DEV)", "accent-web", webTests]);
      if (appTests.length) groups.push(["mine:app", "📱 Testen: App (TestFlight DEV)", "accent-test", appTests]);
      if (pre.length) groups.push(["mine:pre", "🚀 Klaar voor live release", "accent-green", pre]);
      if (otherMine.length) groups.push(["mine:other", "⚠️ Actie nodig", "accent-test", otherMine]);
    } else if (state.tab === "ideas") {
      const active = list.filter((i) => !isLater(i));
      const later = list.filter((i) => isLater(i));
      if (active.length) groups.push(["ideas:new", "💡 Nieuwe ideeën", "accent-web", active]);
      if (later.length) groups.push(["ideas:later", "⏸ Geparkeerd (#later)", "accent-muted", later]);
    } else if (state.tab === "pipeline") {
      const running = list.filter(isActiveAgent);
      const queued = list.filter(isQueuedDevWave);
      const rest = list.filter((i) => !running.includes(i) && !queued.includes(i));
      if (running.length) groups.push(["pipe:active", "⚡ Actief bij agents", "accent-web", running]);
      if (queued.length) groups.push(["pipe:queue", "⏳ Wacht op TestFlight-ruimte (al gebouwd)", "accent-muted", queued]);
      if (rest.length) groups.push(["pipe:other", "⛔ Overig in pipeline", "accent-test", rest]);
    } else {
      groups.push(["all:open", "Alle open tickets", "accent-web", list]);
    }

    const searchActive = Boolean(state.search.trim());
    container.innerHTML = liveHtml + groups.map(([gid, label, accentCls, items]) => {
      const collapsed = !searchActive && state.collapsedGroups.has(gid);
      return `
        <button class="group-header ${accentCls} ${collapsed ? "collapsed" : ""}" data-gid="${escapeHtml(gid)}" type="button" aria-expanded="${!collapsed}" title="${collapsed ? "Uitklappen" : "Inklappen"}">
          <span class="group-header-left">
            <span class="group-chev" aria-hidden="true"><svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6l4 4 4-4"/></svg></span>
            <span>${escapeHtml(label)}</span>
          </span>
          <span class="group-cnt">${items.length}</span>
        </button>
        <div class="group-items" ${collapsed ? "hidden" : ""}>
          ${items.map((it) => {
            const key = itemKey(it);
            const sel = state.selectedKey === key ? "selected" : "";
            const laterCls = isLater(it) ? "is-later" : "";
            const hasMockup = Boolean(extractMockupUrl(it, state.commentsCache.get(key) || []));
            const previewUrls = extractPreviewLinks(it, state.commentsCache.get(key) || []);
            const hasPreview = previewUrls.length > 0;
            const isFollowDev = previewUrls.some((u) => u.includes("/follow-dev"));
            const buildNum = extractBuildNumber(it);
            const queueBadge = isQueuedDevWave(it) ? `<span class="pill pill-repo">Wacht op TestFlight</span>` : "";
            return `
              <button class="ticket-card ${sel} ${laterCls}" data-key="${escapeHtml(key)}" type="button">
                <div class="card-meta">
                  <span class="card-meta-left"><strong>${escapeHtml(it.repoShort === "FootShare" ? `#${it.number}` : `${it.repoShort}#${it.number}`)}</strong> ${typePill(it)}</span>
                  <span>${escapeHtml(((state.sortByTab[state.tab] === "created") ? (it.createdAt || it.updatedAt) : it.updatedAt || "").slice(0, 10))}</span>
                </div>
                <div class="card-title">${escapeHtml(it.title)}</div>
                <div class="pill-row">
                  ${isQueuedDevWave(it) ? queueBadge : statusPill(it)}
                  ${it.repoShort !== "FootShare" ? `<span class="pill pill-repo">${escapeHtml(it.repoShort)}</span>` : ""}
                  ${(hasMockup && (it.status === "Prototype" || it.status === "Idee")) ? `<span class="pill pill-mockup">Interactief</span>` : ""}
                  ${(hasPreview && it.status === "Testen") ? `<span class="pill pill-mockup">${isFollowDev ? "Follow DEV" : "Website DEV"}</span>` : ""}
                  ${buildNum ? `<span class="pill pill-repo">TF #${escapeHtml(buildNum)}</span>` : ""}
                  ${isLater(it) ? `<span class="pill pill-later">#later</span>` : ""}
                </div>
              </button>`;
          }).join("")}
        </div>`;
    }).join("");

    container.querySelectorAll(".group-header").forEach((btn) => {
      btn.onclick = () => {
        const gid = btn.dataset.gid;
        if (state.collapsedGroups.has(gid)) state.collapsedGroups.delete(gid);
        else state.collapsedGroups.add(gid);
        localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...state.collapsedGroups]));
        renderSidebar();
      };
    });

    container.querySelectorAll(".ticket-card").forEach((btn) => {
      btn.onclick = () => selectItem(btn.dataset.key);
    });
  }

  function selectItem(key) {
    state.selectedKey = key;
    state.detailSubtab = "auto";
    state.selectedProtoIdx = -1;
    state.selectedOption = null;
    $("workspace").classList.add("mobile-detail");
    renderSidebar();
    const item = state.items.find((x) => itemKey(x) === key);
    renderDetail();
    if (item && !state.commentsCache.has(key)) loadIssueComments(item);
    if (item) loadPrScreens(item);
  }

  const PROTO_BRIDGE_SCRIPT = `<script>(function(){
    function report(){
      var el = document.querySelector("[data-opt].active,[data-variant].active,[data-option].active");
      if(!el) return;
      var val = el.getAttribute("data-opt") || el.getAttribute("data-variant") || el.getAttribute("data-option") || "";
      if(!val || /^bug$/i.test(val)) return;
      var lbl = (el.textContent || "").replace(/\\s+/g, " ").trim();
      try { window.parent.postMessage({ type: "scoreshare-cockpit-option", option: val, label: lbl }, "*"); } catch(_) {}
    }
    document.addEventListener("click", function(){ setTimeout(report, 35); }, true);
    window.addEventListener("load", function(){ setTimeout(report, 60); });
    setTimeout(report, 120);
  })();<` + `/script>`;

  function injectProtoHelpers(html) {
    let out = String(html || "");
    if (!/<base\b/i.test(out)) {
      out = out.replace(/<head([^>]*)>/i, '<head$1><base target="_blank" />');
    }
    if (!out.includes("scoreshare-cockpit-option")) {
      out = /<\/body>/i.test(out) ? out.replace(/<\/body>/i, PROTO_BRIDGE_SCRIPT + "</body>") : (out + PROTO_BRIDGE_SCRIPT);
    }
    return out;
  }

  function updateApproveOptionLabel() {
    const btn = $("actApproveBuild");
    if (!btn || state.busy) return;
    const opt = state.selectedOption && state.selectedOption.key === state.selectedKey ? state.selectedOption : null;
    if (opt) {
      const shortOpt = /^[A-Z0-9]{1,3}$/i.test(opt.option) ? `Optie ${opt.option}` : opt.option;
      btn.textContent = `✓ Goedkeuren & bouwen (${shortOpt})`;
      btn.title = `Gekozen uit prototype: ${opt.label}`;
    }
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
      const html = injectProtoHelpers(await res.text());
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
      pane.innerHTML = `<div class="detail-empty"><div><h2 style="margin:0 0 6px;font-size:18px;color:var(--text);">Kies een ticket links</h2><p style="margin:0;font-size:13.5px;">Alles wat op jouw akkoord of test wacht staat direct bovenaan onder <strong>Jouw beurt</strong>.</p></div></div>`;
      return;
    }

    const key = itemKey(item);
    const comments = state.commentsCache.get(key) || [];
    const mockups = extractMockups(item, comments);
    const latestIdx = mockups.length - 1;
    const protoIdx = (state.selectedProtoIdx >= 0 && state.selectedProtoIdx < mockups.length)
      ? state.selectedProtoIdx
      : latestIdx;
    const activeMockup = protoIdx >= 0 ? mockups[protoIdx] : null;
    const prUrl = extractPrUrl(item, comments);
    const previewLinks = extractPreviewLinks(item, comments);
    const screenshots = extractScreenshots(item, comments);
    const buildNum = extractBuildNumber(item);

    const activeSubtab = state.detailSubtab === "auto"
      ? (item.status === "Prototype" && activeMockup ? "proto" : "overview")
      : state.detailSubtab;

    // Status-specific instruction + buttons (honest & plain Dutch)
    let bannerCls = "agent";
    let bannerText = "Lopend bij een agent — jij hoeft nu niets te doen.";
    let actionHtml = "";

    if (item.status === "Prototype" && item.waiting === "Human") {
      bannerCls = "proto";
      const chosen = state.selectedOption && state.selectedOption.key === key ? state.selectedOption : null;
      const optSuffix = chosen
        ? ` (${/^[A-Z0-9]{1,3}$/i.test(chosen.option) ? `Optie ${chosen.option}` : chosen.option})`
        : "";
      bannerText = activeMockup
        ? "<strong>Jouw actie:</strong> klik de gewenste optie aan in het prototype hieronder (die verschijnt live op de groene knop) en klik op <strong>Goedkeuren &amp; bouwen</strong>, of stuur feedback terug."
        : "<strong>Jouw actie:</strong> dit ticket heeft geen visueel prototype — bekijk de samenvatting of laatste reactie hieronder en kies je vervolgstap.";
      actionHtml = `
        <button class="btn btn-approve" id="actApproveBuild" type="button">✓ Goedkeuren &amp; bouwen${escapeHtml(optSuffix)}</button>
        <button class="btn btn-warn" id="actFeedbackDesign" type="button">↩ Feedback → Design</button>
        ${!activeMockup ? `<button class="btn btn-muted" id="actLater" type="button">⏸ Parkeer (#later)</button>` : ""}`;
    } else if (item.status === "Testen" && item.waiting === "Human") {
      bannerCls = "test";
      const isWebDev = item.repoShort !== "FootShare" || previewLinks.length > 0;
      const isFollowDev = previewLinks.some((u) => u.includes("/follow-dev"));
      const targetHint = buildNum
        ? `TestFlight DEV #${buildNum}`
        : (isFollowDev ? "Follow DEV (getscoreshare.com/follow-dev)" : (isWebDev ? "Website DEV-preview" : "TestFlight DEV"));
      const approveLabel = isWebDev ? "✓ Goedkeuren — mag live op website" : "✓ Goedkeuren — mag in volgende release";
      const approveDesc = isWebDev
        ? "Werkt alles? Dan zetten we het klaar om live op de website te zetten."
        : "Werkt alles? Dan zetten we het klaar voor de volgende App Store / Play Store release.";
      bannerText = `<strong>Jouw actie:</strong> test op <strong>${escapeHtml(targetHint)}</strong>. ${approveDesc}`;
      actionHtml = `
        <button class="btn btn-approve" id="actApprovePre" type="button">${approveLabel}</button>
        <button class="btn btn-warn" id="actBackBuild" type="button" title="Stuur terug naar dev-agent voor een code-fix">↩ Code-aanpassing</button>
        <button class="btn" id="actBackProto" type="button" title="Stuur terug naar Design voor een nieuw of aangepast prototype">🎨 Prototype-aanpassing</button>`;
    } else if (item.status === "Idee" || item.status === "Geparkeerd") {
      bannerCls = "proto";
      bannerText = isLater(item)
        ? "<strong>Geparkeerd (#later).</strong> Blijft staan tot jij hem wilt oppakken."
        : "<strong>Idee:</strong> kies of er direct een prototype moet komen of parkeer met <strong>#later</strong>.";
      actionHtml = `
        <button class="btn btn-primary" id="actToProto" type="button">🎨 Maak prototype</button>
        <button class="btn btn-approve" id="actApproveBuild" type="button">🔧 Direct bouwen</button>
        ${isLater(item)
          ? `<button class="btn" id="actUnlater" type="button">▶ Haal uit #later</button>`
          : `<button class="btn btn-muted" id="actLater" type="button">⏸ Parkeer (#later)</button>`}`;
    } else if (item.status === "Pre-release") {
      bannerCls = "test";
      bannerText = "<strong>Goedgekeurd &amp; klaar voor live release.</strong> Gaat mee zodra we de volgende release (website of App Store) live zetten.";
    } else if (isQueuedDevWave(item)) {
      bannerCls = "agent";
      bannerText = "<strong>Al gebouwd &amp; gekeurd — staat in de wachtrij voor TestFlight DEV.</strong> Kan niet tegelijk in dezelfde test-app als de huidige TestFlight-tickets omdat ze dezelfde code aanpassen. Zodra je die tickets onder <em>Jouw beurt</em> goedkeurt en ze naar <code>main</code> gaan, komt deze automatisch mee in de volgende TestFlight DEV-build.";
    } else if (isActiveAgent(item)) {
      bannerCls = "agent";
      bannerText = `<strong>Actief bij agents (${escapeHtml(item.status)}${item.waiting && item.waiting !== "None" ? " · " + escapeHtml(item.waiting) : ""})</strong> — jij hoeft nu niets te doen.`;
    }

    const compactLinks = [
      ...previewLinks.map((u, idx) => {
        const lbl = u.includes("/follow-dev") ? "Open Follow DEV" : "Open Website DEV";
        return `<a class="meta-link primary" href="${escapeHtml(u)}" target="_blank" rel="noopener">${lbl}${previewLinks.length > 1 ? ` ${idx + 1}` : ""} ↗</a>`;
      }),
      prUrl ? `<a class="meta-link" href="${escapeHtml(prUrl)}" target="_blank" rel="noopener">PR ↗</a>` : "",
      `<button class="meta-link" id="btnCopyUrl" type="button" title="Kopieer GitHub-link">📋 Kopieer link</button>`,
      `<a class="meta-link" href="${escapeHtml(item.url)}" target="_blank" rel="noopener">GitHub #${item.number} ↗</a>`
    ].filter(Boolean).join("");

    let bodyContent = "";
    if (activeSubtab === "proto" && activeMockup) {
      const versionBadge = activeMockup.isLatest
        ? `<span class="pill pill-mockup">Nieuwste · ${escapeHtml(activeMockup.fileName)}${activeMockup.date ? ` (${escapeHtml(activeMockup.date)})` : ""}</span>`
        : `<span class="pill pill-test">Oudere versie · ${escapeHtml(activeMockup.fileName)}${activeMockup.date ? ` (${escapeHtml(activeMockup.date)})` : ""}</span>`;
      const versionPicker = mockups.length > 1
        ? `<select class="proto-select" id="protoVersionSelect" aria-label="Kies prototypeversie">
            ${mockups.slice().reverse().map((m) => {
              const i = m.version - 1;
              const lbl = `${m.isLatest ? "★ Nieuwste: " : ""}${m.fileName}${m.date ? " · " + m.date : ""}`;
              return `<option value="${i}" ${i === protoIdx ? "selected" : ""}>${escapeHtml(lbl)}</option>`;
            }).join("")}
          </select>`
        : "";
      bodyContent = `
        <div class="proto-stage">
          <div class="proto-bar">
            <div class="proto-bar-left">${versionBadge}${versionPicker}</div>
            <a href="${escapeHtml(activeMockup.url)}" target="_blank" rel="noopener">Open groot ↗</a>
          </div>
          <iframe class="proto-frame" id="protoIframe" sandbox="allow-scripts allow-forms allow-same-origin" title="Prototype"></iframe>
        </div>`;
    } else if (activeSubtab === "comments") {
      bodyContent = comments.length
        ? comments.map((c) => `
          <div class="comment-item">
            <div class="comment-head"><strong>${escapeHtml(c.author)}</strong><span>${escapeHtml((c.createdAt || "").replace("T", " ").slice(0, 16))}</span></div>
            ${renderMarkdown(c.body)}
          </div>`).join("")
        : `<div class="info-card" style="color:var(--muted);">Nog geen reacties op dit ticket.</div>`;
    } else {
      const shotsHtml = screenshots.length ? `
        <div class="info-card">
          <h3>Screenshots (${screenshots.length}) <span style="font-weight:500;color:var(--muted);font-size:12px;">· klik om groot te zien</span></h3>
          <div class="shots-grid">
            ${screenshots.map((u, i) => `
              <button class="shot-thumb" type="button" data-shot-idx="${i}">
                <div class="shot-img-wrap">
                  <div class="shot-status">Laden…</div>
                  <img data-auth-src="${escapeHtml(u)}" alt="Screenshot ${i + 1}" loading="lazy" />
                </div>
                <span class="shot-cap"><span>Screenshot ${i + 1}</span><span>⤢</span></span>
              </button>`).join("")}
          </div>
        </div>` : "";

      const { summaryRows, restBody } = parseOverviewBlock(item.body);
      const prScreens = state.prScreensCache.get(key) || [];
      const overviewScreensRow = summaryRows.find((r) => /aangepaste schermen|waar testen/i.test(r.key));
      const overviewScreens = overviewScreensRow ? extractScreensFromText(overviewScreensRow.val) : [];
      const combinedScreens = [...new Set([...overviewScreens, ...prScreens])];
      const filteredSummaryRows = summaryRows.filter((r) => !(/aangepaste schermen|waar testen/i.test(r.key) && combinedScreens.length));
      const screenRowHtml = combinedScreens.length ? `
            <div class="summary-row">
              <div class="summary-key">Aangepaste schermen</div>
              <div class="summary-val">
                <div class="pill-row">
                  ${combinedScreens.map((s) => {
                    const m = screenMeta(s);
                    return `<button class="screen-chip" type="button" data-screen="${escapeHtml(m.key)}"><span>${m.icon} ${escapeHtml(m.label)}</span><span class="chip-sub">ⓘ</span></button>`;
                  }).join("")}
                </div>
                <div style="font-size:11.5px;color:var(--muted);margin-top:4px;">Hover of tik op een scherm voor klikpad &amp; voorbeeld</div>
              </div>
            </div>` : "";
      const summaryHtml = (filteredSummaryRows.length || screenRowHtml) ? `
        <div class="summary-list">
          ${screenRowHtml}
          ${filteredSummaryRows.map((r) => `
            <div class="summary-row">
              <div class="summary-key">${escapeHtml(r.key)}</div>
              <div class="summary-val md">${renderInlineMd(escapeHtml(r.val))}</div>
            </div>`).join("")}
        </div>` : "";

      const cleanedRest = cleanRawMarkdown(summaryRows.length ? restBody : item.body, { hideScreenshotLines: screenshots.length > 0 });
      const detailsHtml = summaryRows.length && cleanedRest
        ? `<details class="md-details"><summary>▾ Toon volledige ticket-omschrijving</summary>${renderMarkdown(cleanedRest, { hideScreenshotLines: screenshots.length > 0 })}</details>`
        : (!summaryRows.length ? renderMarkdown(item.body, { hideScreenshotLines: screenshots.length > 0 }) : "");

      bodyContent = `
        ${shotsHtml}
        <div class="info-card">
          <h3>${summaryRows.length ? "Samenvatting" : "Omschrijving"}</h3>
          ${summaryHtml}
          ${detailsHtml}
        </div>`;
    }

    pane.innerHTML = `
      <div class="detail-header">
        <div>
          <button class="btn mobile-back" id="btnMobileBack" type="button">← Terug naar lijst</button>
          <div class="detail-meta-row" style="margin-bottom:6px;">
            <div class="pill-row">
              ${typePill(item)}
              ${isQueuedDevWave(item) ? `<span class="pill pill-repo">Wacht op TestFlight</span>` : statusPill(item)}
              <span class="pill pill-repo">${escapeHtml(item.repoShort)}#${item.number}</span>
              ${buildNum ? `<span class="pill pill-mockup">TF #${escapeHtml(buildNum)}</span>` : ""}
              ${isLater(item) ? `<span class="pill pill-later">#later</span>` : ""}
            </div>
            <div class="meta-links">${compactLinks}</div>
          </div>
          <h2 class="detail-title">${escapeHtml(item.title)}</h2>
          <div class="detail-dates">
            ${item.createdAt ? `<span>Aangemaakt: ${escapeHtml(formatDateTime(item.createdAt))}</span>` : ""}
            ${item.updatedAt ? `<span>Laatst gewijzigd: ${escapeHtml(formatDateTime(item.updatedAt))}</span>` : ""}
          </div>
        </div>

        <div class="action-banner ${bannerCls}">
          <div>${bannerText}</div>
          ${actionHtml ? `<div class="action-buttons">${actionHtml}</div>` : ""}
        </div>

        <div class="detail-tabs">
          ${activeMockup ? `<button class="dtab ${activeSubtab === "proto" ? "active" : ""}" data-subtab="proto" type="button">Prototype${mockups.length > 1 ? ` (v${mockups.length})` : ""}</button>` : ""}
          <button class="dtab ${activeSubtab === "overview" ? "active" : ""}" data-subtab="overview" type="button">Overzicht${screenshots.length ? ` &amp; Foto's (${screenshots.length})` : ""}</button>
          <button class="dtab ${activeSubtab === "comments" ? "active" : ""}" data-subtab="comments" type="button">Reacties (${comments.length})</button>
        </div>
      </div>

      <div class="detail-body">${bodyContent}</div>

      <div class="composer">
        <textarea id="feedbackInput" rows="1" placeholder="Typ feedback of opmerking voor dit ticket…"></textarea>
        <button class="btn btn-primary" id="btnSendComment" type="button">Plaats</button>
      </div>
    `;

    // Bind events
    const backBtn = $("btnMobileBack");
    if (backBtn) backBtn.onclick = () => $("workspace").classList.remove("mobile-detail");

    const copyBtn = $("btnCopyUrl");
    if (copyBtn) {
      copyBtn.onclick = async () => {
        try {
          await navigator.clipboard.writeText(item.url);
          copyBtn.textContent = "✓ Gekopieerd";
          showToast(`Link gekopieerd: ${item.repoShort}#${item.number}`);
          setTimeout(() => { copyBtn.textContent = "📋 Kopieer link"; }, 1800);
        } catch (_) {
          window.prompt("Kopieer ticket-URL:", item.url);
        }
      };
    }

    pane.querySelectorAll(".dtab").forEach((b) => {
      b.onclick = () => { state.detailSubtab = b.dataset.subtab; renderDetail(); };
    });

    const protoSelect = $("protoVersionSelect");
    if (protoSelect) {
      protoSelect.onchange = (e) => {
        state.selectedProtoIdx = Number(e.target.value);
        renderDetail();
      };
    }

    pane.querySelectorAll(".shot-thumb").forEach((btn) => {
      btn.onclick = () => openLightbox(screenshots, Number(btn.dataset.shotIdx));
    });

    pane.querySelectorAll(".screen-chip").forEach((chip) => {
      const name = chip.dataset.screen;
      chip.onmouseenter = () => {
        if (!screenPopPinned) showScreenPopover(chip, name, screenshots, false);
      };
      chip.onmouseleave = () => {
        screenPopTimer = setTimeout(() => hideScreenPopover(false), 180);
      };
      chip.onclick = (e) => {
        e.stopPropagation();
        const isSame = chip.classList.contains("active") && screenPopPinned;
        if (isSame) hideScreenPopover(true);
        else showScreenPopover(chip, name, screenshots, true);
      };
    });

    const sp = $("screenPopover");
    if (sp) {
      sp.onmouseenter = () => clearTimeout(screenPopTimer);
      sp.onmouseleave = () => { screenPopTimer = setTimeout(() => hideScreenPopover(false), 180); };
      sp.onclick = (e) => e.stopPropagation();
    }
    if (!window.__spOutsideBound) {
      window.__spOutsideBound = true;
      document.addEventListener("click", () => hideScreenPopover(true));
      document.addEventListener("keydown", (e) => { if (e.key === "Escape") hideScreenPopover(true); });
    }

    hydrateAuthImages(pane);

    const iframe = $("protoIframe");
    if (iframe && activeMockup) loadPrototypeIntoIframe(iframe, activeMockup.url);

    async function runAction(btnEl, busyLabel, fn, okMsg) {
      if (state.busy) return;
      state.busy = true;
      const allActionBtns = pane.querySelectorAll(".action-banner button, #btnSendComment");
      allActionBtns.forEach((b) => { b.disabled = true; });
      const origHtml = btnEl ? btnEl.innerHTML : "";
      if (btnEl) {
        btnEl.innerHTML = `<span class="spinner" aria-hidden="true"></span><span>${escapeHtml(busyLabel || "Bezig…")}</span>`;
      }
      try {
        await fn();
        showToast(okMsg);
        renderAll();
      } catch (err) {
        showToast(`Fout: ${err.message}`);
        if (btnEl) btnEl.innerHTML = origHtml;
        allActionBtns.forEach((b) => { b.disabled = false; });
      } finally {
        state.busy = false;
      }
    }

    const fb = () => ($("feedbackInput")?.value || "").trim();

    if ($("actApproveBuild")) {
      $("actApproveBuild").onclick = (e) => runAction(e.currentTarget, "Start bouwen…", async () => {
        const chosen = state.selectedOption && state.selectedOption.key === key ? state.selectedOption : null;
        const note = fb();
        const parts = [];
        if (chosen) {
          const shortOpt = /^[A-Z0-9]{1,3}$/i.test(chosen.option) ? `Optie ${chosen.option}` : chosen.option;
          parts.push(`Goedgekeurd via ScoreShare Cockpit: **${shortOpt}** (${chosen.label})`);
        }
        if (note) parts.push(note);
        if (parts.length) await postComment(item, parts.join("\n\n"));
        await toggleLaterLabel(item, false);
        await setBoardState(item, "Bouwen", "Dev");
        const triggered = await triggerOrchestratorIfFootShare(item);
        if (triggered) {
          showToast(`#${item.number} → Bouwen · Dev (builder gestart!)`);
          setTimeout(loadLiveRuns, 3000);
        }
      }, `#${item.number} goedgekeurd → Bouwen · Dev`);
    }

    if ($("actFeedbackDesign")) {
      $("actFeedbackDesign").onclick = (e) => {
        const text = fb();
        if (!text) { showToast("Typ eerst onderaan je feedback voordat je terugstuurt."); $("feedbackInput").focus(); return; }
        runAction(e.currentTarget, "Versturen…", async () => {
          await postComment(item, text);
          await setBoardState(item, "Prototype", "Design");
        }, `Feedback gepost → terug naar Prototype · Design`);
      };
    }

    if ($("actApprovePre")) {
      $("actApprovePre").onclick = (e) => runAction(e.currentTarget, "Goedkeuren…", async () => {
        if (fb()) await postComment(item, fb());
        await setBoardState(item, "Pre-release", "Human");
      }, `#${item.number} goedgekeurd → klaar voor live release`);
    }

    if ($("actBackBuild")) {
      $("actBackBuild").onclick = (e) => {
        const text = fb();
        if (!text) { showToast("Typ eerst onderaan wat er aangepast moet worden."); $("feedbackInput").focus(); return; }
        runAction(e.currentTarget, "Terugsturen…", async () => {
          await postComment(item, text);
          await setBoardState(item, "Bouwen", "Dev");
          await triggerOrchestratorIfFootShare(item);
        }, `Feedback gepost → terug naar Bouwen · Dev`);
      };
    }

    if ($("actBackProto")) {
      $("actBackProto").onclick = (e) => {
        const text = fb();
        if (!text) { showToast("Typ eerst onderaan je feedback voor het nieuwe prototype."); $("feedbackInput").focus(); return; }
        runAction(e.currentTarget, "Terugsturen…", async () => {
          await postComment(item, text);
          await setBoardState(item, "Prototype", "Design");
        }, `Feedback gepost → terug naar Prototype · Design`);
      };
    }

    if ($("actToProto")) {
      $("actToProto").onclick = (e) => runAction(e.currentTarget, "Starten…", async () => {
        if (fb()) await postComment(item, fb());
        await toggleLaterLabel(item, false);
        await setBoardState(item, "Prototype", "Design");
      }, `#${item.number} → Prototype · Design`);
    }

    if ($("actLater")) {
      $("actLater").onclick = (e) => runAction(e.currentTarget, "Parkeren…", async () => {
        await toggleLaterLabel(item, true);
        if (item.status !== "Idee" && item.status !== "Geparkeerd") {
          await setBoardState(item, "Idee", "None");
        }
      }, `#${item.number} geparkeerd als #later`);
    }

    if ($("actUnlater")) {
      $("actUnlater").onclick = (e) => runAction(e.currentTarget, "Activeren…", async () => {
        await toggleLaterLabel(item, false);
      }, `Label #later verwijderd van #${item.number}`);
    }

    $("btnSendComment").onclick = (e) => {
      const text = fb();
      if (!text) return;
      runAction(e.currentTarget, "Plaatsen…", async () => {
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

  window.addEventListener("message", (e) => {
    const d = e.data;
    if (!d || d.type !== "scoreshare-cockpit-option" || !d.option) return;
    state.selectedOption = { key: state.selectedKey, option: String(d.option), label: String(d.label || d.option) };
    updateApproveOptionLabel();
  });

  // Wire global UI controls
  document.querySelectorAll(".ftab").forEach((b) => {
    b.onclick = () => {
      state.tab = b.dataset.tab;
      $("sortSelect").value = state.sortByTab[state.tab] || "updated";
      if (state.tab === "pipeline" && state.mode === "live") loadLiveRuns();
      const list = filteredItems();
      if (window.innerWidth >= 900 && list.length && !list.some((i) => itemKey(i) === state.selectedKey)) {
        state.selectedKey = itemKey(list[0]);
        state.detailSubtab = "auto";
        state.selectedProtoIdx = -1;
        if (!state.commentsCache.has(state.selectedKey)) loadIssueComments(list[0]);
      }
      renderSidebar();
      if (window.innerWidth >= 900) renderDetail();
    };
  });
  $("lbClose").onclick = closeLightbox;
  $("lbPrev").onclick = () => {
    const n = state.lightbox.urls.length;
    if (!n) return;
    state.lightbox.index = (state.lightbox.index - 1 + n) % n;
    renderLightbox();
  };
  $("lbNext").onclick = () => {
    const n = state.lightbox.urls.length;
    if (!n) return;
    state.lightbox.index = (state.lightbox.index + 1) % n;
    renderLightbox();
  };
  $("lightbox").onclick = (e) => { if (e.target === $("lightbox")) closeLightbox(); };
  document.addEventListener("keydown", (e) => {
    if ($("lightbox").hidden) return;
    if (e.key === "Escape") closeLightbox();
    if (e.key === "ArrowLeft") $("lbPrev").click();
    if (e.key === "ArrowRight") $("lbNext").click();
  });
  $("searchInput").oninput = (e) => { state.search = e.target.value; renderSidebar(); };
  $("sortSelect").value = state.sortByTab[state.tab] || "updated";
  $("sortSelect").onchange = (e) => {
    state.sortByTab[state.tab] = e.target.value;
    localStorage.setItem(SORT_KEY, JSON.stringify(state.sortByTab));
    renderSidebar();
  };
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
