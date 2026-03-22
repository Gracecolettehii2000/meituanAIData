/**
 * 知匣 — 个人知识库
 * 数据仅存于浏览器 localStorage，可导出/导入 JSON 备份。
 */

const STORAGE_KEY = "zhixia-knowledge-v1";
const THEME_KEY = "zhixia-theme";

const TYPE_LABELS = {
  note: "笔记",
  link: "链接",
  snippet: "摘录",
  idea: "灵感",
};

const TYPE_ORDER = ["note", "link", "snippet", "idea"];

let state = {
  entries: [],
  view: "all",
  typeFilter: null,
  tagFilter: null,
  search: "",
  sort: "updated",
  editingId: null,
};

function nowIso() {
  return new Date().toISOString();
}

function uid() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const data = JSON.parse(raw);
      if (Array.isArray(data.entries)) {
        state.entries = data.entries;
        return;
      }
    }
  } catch (_) {
    /* ignore */
  }
  seedDemo();
}

function saveState() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ entries: state.entries, savedAt: nowIso() })
  );
}

function seedDemo() {
  const t = nowIso();
  state.entries = [
    {
      id: uid(),
      title: "碎片化信息的整理思路",
      type: "note",
      source: "",
      url: "",
      body: "把「收藏」变成「可检索」：每条记录必须有一句标题 + 自己的一句话总结。标签用名词，控制在 3 个以内。",
      tags: ["方法论", "效率"],
      starred: true,
      createdAt: t,
      updatedAt: t,
    },
    {
      id: uid(),
      title: "MDN Web Docs",
      type: "link",
      source: "Mozilla",
      url: "https://developer.mozilla.org/",
      body: "前端 API 与概念的权威参考，查语义化标签和兼容性很方便。",
      tags: ["前端", "参考"],
      starred: false,
      createdAt: t,
      updatedAt: t,
    },
    {
      id: uid(),
      title: "「知识库」产品的三个核心场景",
      type: "snippet",
      source: "产品设计笔记",
      url: "",
      body: "收集（低摩擦录入）→ 整理（标签与类型）→ 回顾（搜索与星标）。轻量工具应把这三步都做短。",
      tags: ["产品", "知识管理"],
      starred: true,
      createdAt: t,
      updatedAt: t,
    },
  ];
  saveState();
}

function getTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  if (saved === "light" || saved === "dark") return saved;
  if (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  ) {
    return "dark";
  }
  return "light";
}

function setTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem(THEME_KEY, theme);
}

function parseTags(str) {
  if (!str || typeof str !== "string") return [];
  return str
    .split(/[,，、]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 20);
}

function allTags() {
  const set = new Set();
  state.entries.forEach((e) => (e.tags || []).forEach((t) => set.add(t)));
  return Array.from(set).sort((a, b) => a.localeCompare(b, "zh-CN"));
}

function filteredEntries() {
  let list = [...state.entries];

  if (state.view === "starred") {
    list = list.filter((e) => e.starred);
  } else if (state.view === "recent") {
    const week = 7 * 24 * 60 * 60 * 1000;
    const cutoff = Date.now() - week;
    list = list.filter((e) => new Date(e.updatedAt).getTime() >= cutoff);
  }

  if (state.typeFilter) {
    list = list.filter((e) => e.type === state.typeFilter);
  }

  if (state.tagFilter) {
    list = list.filter((e) => (e.tags || []).includes(state.tagFilter));
  }

  const q = state.search.trim().toLowerCase();
  if (q) {
    list = list.filter((e) => {
      const hay = [
        e.title,
        e.body,
        e.source,
        e.url,
        ...(e.tags || []),
      ]
        .join("\n")
        .toLowerCase();
      return hay.includes(q);
    });
  }

  const mult = state.sort === "title" ? 1 : -1;
  list.sort((a, b) => {
    if (state.sort === "title") {
      return mult * a.title.localeCompare(b.title, "zh-CN");
    }
    const key = state.sort === "created" ? "createdAt" : "updatedAt";
    return mult * (new Date(a[key]) - new Date(b[key]));
  });

  return list;
}

function formatDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function showToast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  el.classList.add("is-visible");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => {
    el.classList.remove("is-visible");
    setTimeout(() => el.classList.add("hidden"), 300);
  }, 2200);
}

function openDrawer(entry) {
  const overlay = document.getElementById("drawerOverlay");
  const drawer = document.getElementById("drawer");
  const titleEl = document.getElementById("drawerTitle");
  const form = document.getElementById("entryForm");

  state.editingId = entry ? entry.id : null;
  document.getElementById("entryId").value = entry ? entry.id : "";
  document.getElementById("entryTitle").value = entry ? entry.title : "";
  document.getElementById("entryType").value = entry ? entry.type : "note";
  document.getElementById("entrySource").value = entry ? entry.source || "" : "";
  document.getElementById("entryUrl").value = entry ? entry.url || "" : "";
  document.getElementById("entryBody").value = entry ? entry.body || "" : "";
  document.getElementById("entryTags").value = entry
    ? (entry.tags || []).join(", ")
    : "";
  document.getElementById("entryStarred").checked = entry
    ? !!entry.starred
    : false;

  document.getElementById("btnDelete").hidden = !entry;

  titleEl.textContent = entry ? "编辑条目" : "新建条目";
  toggleUrlField();

  overlay.classList.remove("hidden");
  drawer.classList.remove("hidden");
  requestAnimationFrame(() => {
    overlay.classList.add("is-open");
    drawer.classList.add("is-open");
  });
  overlay.setAttribute("aria-hidden", "false");
  document.getElementById("entryTitle").focus();
}

function closeDrawer() {
  const overlay = document.getElementById("drawerOverlay");
  const drawer = document.getElementById("drawer");
  overlay.classList.remove("is-open");
  drawer.classList.remove("is-open");
  overlay.setAttribute("aria-hidden", "true");
  setTimeout(() => {
    overlay.classList.add("hidden");
    drawer.classList.add("hidden");
    state.editingId = null;
  }, 300);
}

function toggleUrlField() {
  const type = document.getElementById("entryType").value;
  const urlField = document.getElementById("urlField");
  urlField.classList.toggle("hidden-field", type !== "link");
}

function renderTypeFilters() {
  const ul = document.getElementById("typeFilters");
  ul.innerHTML = "";
  TYPE_ORDER.forEach((type) => {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "nav-item" + (state.typeFilter === type ? " active" : "");
    btn.textContent = TYPE_LABELS[type];
    btn.dataset.type = type;
    btn.addEventListener("click", () => {
      state.typeFilter = state.typeFilter === type ? null : type;
      renderTypeFilters();
      renderTagList();
      renderList();
    });
    li.appendChild(btn);
    ul.appendChild(li);
  });
}

function renderTagList() {
  const ul = document.getElementById("tagList");
  const tags = allTags();
  ul.innerHTML = "";
  if (!tags.length) {
    const li = document.createElement("li");
    li.innerHTML =
      '<span style="font-size:0.85rem;color:var(--text-faint)">暂无标签</span>';
    ul.appendChild(li);
    return;
  }
  tags.forEach((tag) => {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "nav-item" + (state.tagFilter === tag ? " active" : "");
    btn.textContent = "# " + tag;
    btn.addEventListener("click", () => {
      state.tagFilter = state.tagFilter === tag ? null : tag;
      renderTagList();
      renderList();
    });
    li.appendChild(btn);
    ul.appendChild(li);
  });
}

function renderList() {
  const list = filteredEntries();
  const cardList = document.getElementById("cardList");
  const empty = document.getElementById("emptyState");
  const statText = document.getElementById("statText");

  statText.textContent = `共 ${state.entries.length} 条 · 当前显示 ${list.length} 条`;

  if (!list.length) {
    cardList.innerHTML = "";
    empty.classList.remove("hidden");
    return;
  }
  empty.classList.add("hidden");
  cardList.innerHTML = "";

  list.forEach((entry) => {
    const li = document.createElement("li");
    li.className = "card";
    li.dataset.id = entry.id;

    const header = document.createElement("div");
    header.className = "card-header";
    const h3 = document.createElement("h3");
    h3.className = "card-title";
    h3.textContent = entry.title || "（无标题）";
    const starBtn = document.createElement("button");
    starBtn.type = "button";
    starBtn.className = "card-star" + (entry.starred ? " is-on" : "");
    starBtn.setAttribute("aria-label", entry.starred ? "取消星标" : "星标");
    starBtn.textContent = entry.starred ? "★" : "☆";
    starBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      entry.starred = !entry.starred;
      entry.updatedAt = nowIso();
      saveState();
      renderList();
      renderTagList();
    });
    header.appendChild(h3);
    header.appendChild(starBtn);

    const meta = document.createElement("div");
    meta.className = "card-meta";
    const pill = document.createElement("span");
    pill.className = "type-pill " + entry.type;
    pill.textContent = TYPE_LABELS[entry.type] || entry.type;
    meta.appendChild(pill);
    if (entry.source) {
      const src = document.createElement("span");
      src.className = "card-source";
      src.textContent = entry.source;
      meta.appendChild(src);
    }

    const body = document.createElement("p");
    body.className = "card-body";
    body.textContent = entry.body || (entry.type === "link" && entry.url ? entry.url : "暂无摘要");

    const tagsEl = document.createElement("div");
    tagsEl.className = "card-tags";
    (entry.tags || []).forEach((t) => {
      const chip = document.createElement("span");
      chip.className = "tag-chip";
      chip.textContent = t;
      tagsEl.appendChild(chip);
    });

    const footer = document.createElement("div");
    footer.className = "card-footer";
    footer.innerHTML = `<span>更新 ${formatDate(entry.updatedAt)}</span>`;
    if (entry.type === "link" && entry.url) {
      const a = document.createElement("a");
      a.href = entry.url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = "打开链接";
      a.style.color = "var(--accent)";
      a.style.fontWeight = "600";
      a.addEventListener("click", (e) => e.stopPropagation());
      footer.appendChild(a);
    }

    li.appendChild(header);
    li.appendChild(meta);
    li.appendChild(body);
    if ((entry.tags || []).length) li.appendChild(tagsEl);
    li.appendChild(footer);

    li.addEventListener("click", () => {
      const e = state.entries.find((x) => x.id === entry.id);
      if (e) openDrawer(e);
    });

    cardList.appendChild(li);
  });
}

function bindViewNav() {
  const root = document.getElementById("navViews");
  if (!root) return;
  root.querySelectorAll(".nav-item[data-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      root.querySelectorAll(".nav-item[data-view]").forEach((b) => {
        b.classList.remove("active");
      });
      btn.classList.add("active");
      state.view = btn.dataset.view;
      renderList();
    });
  });
}

function submitForm(ev) {
  ev.preventDefault();
  const id = document.getElementById("entryId").value;
  const title = document.getElementById("entryTitle").value.trim();
  const type = document.getElementById("entryType").value;
  const source = document.getElementById("entrySource").value.trim();
  const url = document.getElementById("entryUrl").value.trim();
  const body = document.getElementById("entryBody").value.trim();
  const tags = parseTags(document.getElementById("entryTags").value);
  const starred = document.getElementById("entryStarred").checked;
  const t = nowIso();

  if (!title) {
    showToast("请填写标题");
    return;
  }

  if (type === "link" && url && !/^https?:\/\//i.test(url)) {
    showToast("链接请以 http:// 或 https:// 开头");
    return;
  }

  if (id) {
    const idx = state.entries.findIndex((e) => e.id === id);
    if (idx >= 0) {
      state.entries[idx] = {
        ...state.entries[idx],
        title,
        type,
        source,
        url: type === "link" ? url : "",
        body,
        tags,
        starred,
        updatedAt: t,
      };
    }
  } else {
    state.entries.unshift({
      id: uid(),
      title,
      type,
      source,
      url: type === "link" ? url : "",
      body,
      tags,
      starred,
      createdAt: t,
      updatedAt: t,
    });
  }

  saveState();
  closeDrawer();
  renderTypeFilters();
  renderTagList();
  renderList();
  showToast(id ? "已保存" : "已添加");
}

function deleteEntry() {
  const id = document.getElementById("entryId").value;
  if (!id) return;
  if (!confirm("确定删除这条知识？此操作不可撤销。")) return;
  state.entries = state.entries.filter((e) => e.id !== id);
  saveState();
  closeDrawer();
  renderTypeFilters();
  renderTagList();
  renderList();
  showToast("已删除");
}

function exportJson() {
  const blob = new Blob(
    [JSON.stringify({ entries: state.entries, exportedAt: nowIso() }, null, 2)],
    { type: "application/json" }
  );
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `知匣备份-${formatDate(nowIso())}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  showToast("已导出");
}

function importJson(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      const entries = data.entries;
      if (!Array.isArray(entries)) throw new Error("invalid");
      const valid = entries.filter(
        (e) => e && typeof e.id === "string" && typeof e.title === "string"
      );
      if (!valid.length) {
        showToast("文件中没有有效条目");
        return;
      }
      if (
        !confirm(`将导入 ${valid.length} 条，与现有数据合并。是否继续？`)
      ) {
        return;
      }
      const ids = new Set(state.entries.map((e) => e.id));
      valid.forEach((e) => {
        if (!ids.has(e.id)) {
          state.entries.push({
            id: e.id,
            title: e.title,
            type: TYPE_ORDER.includes(e.type) ? e.type : "note",
            source: e.source || "",
            url: e.url || "",
            body: e.body || "",
            tags: Array.isArray(e.tags) ? e.tags : [],
            starred: !!e.starred,
            createdAt: e.createdAt || nowIso(),
            updatedAt: e.updatedAt || nowIso(),
          });
          ids.add(e.id);
        }
      });
      saveState();
      renderTypeFilters();
      renderTagList();
      renderList();
      showToast("导入完成");
    } catch {
      showToast("文件格式错误");
    }
  };
  reader.readAsText(file, "UTF-8");
}

function init() {
  setTheme(getTheme());
  loadState();

  document.getElementById("btnNew").addEventListener("click", () => openDrawer(null));
  document.getElementById("btnNewEmpty").addEventListener("click", () =>
    openDrawer(null)
  );
  document.getElementById("drawerClose").addEventListener("click", closeDrawer);
  document.getElementById("drawerOverlay").addEventListener("click", closeDrawer);
  document.getElementById("btnCancel").addEventListener("click", closeDrawer);
  document.getElementById("entryForm").addEventListener("submit", submitForm);
  document.getElementById("btnDelete").addEventListener("click", deleteEntry);
  document.getElementById("entryType").addEventListener("change", toggleUrlField);

  document.getElementById("searchInput").addEventListener("input", (e) => {
    state.search = e.target.value;
    renderList();
  });

  document.getElementById("sortSelect").addEventListener("change", (e) => {
    state.sort = e.target.value;
    renderList();
  });

  document.getElementById("btnTheme").addEventListener("click", () => {
    const next = getTheme() === "light" ? "dark" : "light";
    setTheme(next);
  });

  document.getElementById("btnExport").addEventListener("click", exportJson);
  document.getElementById("importFile").addEventListener("change", (e) => {
    const f = e.target.files && e.target.files[0];
    if (f) importJson(f);
    e.target.value = "";
  });

  bindViewNav();
  renderTypeFilters();
  renderTagList();
  renderList();

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !document.getElementById("drawer").classList.contains("hidden")) {
      closeDrawer();
    }
  });
}

init();
