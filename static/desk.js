"use strict";
const $ = (s) => document.querySelector(s),
  D = JSON.parse($("#initial").textContent),
  U = D.user,
  Q = D.problems,
  S = D.history;
const esc = (x) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const cache = {
  get(k, f = "") {
    try {
      return (
        JSON.parse(localStorage.getItem("ae." + U.id + "." + k) ?? "null") ?? f
      );
    } catch {
      return f;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem("ae." + U.id + "." + k, JSON.stringify(v));
      return true;
    } catch {
      return false;
    }
  },
};
const paths = {
  home: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  problems: "M8 6l-6 6 6 6m8-12 6 6-6 6M14 3l-4 18",
  topics: "M2 6h8l2 2h10v12H2z",
  assignments: "M5 3h14v18H5zM8 9h8m-8 4h8m-8 4h5",
  history: "M3 12a9 9 0 1 0 3-7L3 8M3 3v5h5m4 0v5l4 2",
  analytics: "M4 20V10m8 10V4m8 16v-7",
  ranking:
    "M7 3h10v7a5 5 0 0 1-10 0zM7 5H3q0 7 4 7m10-7h4q0 7-4 7m-5 3v6m-5 0h10",
  saved: "M6 3h12v18l-6-4-6 4z",
  notifications: "M4 17h16l-2-4V9a6 6 0 0 0-12 0v4zM10 20q2 3 4 0",
  settings: "M4 6h16M4 12h16M4 18h16M8 4v4m8 2v4m-6 2v4",
};
function icon(k) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="' +
    (paths[k] || paths.home) +
    '"/></svg>'
  );
}
const menu = {
  home: "Dashboard",
  problems: "Problems",
  topics: "Repositories",
  assignments: "Assignments",
  history: "Submissions",
  analytics: "Analytics",
  ranking: "Leaderboard",
  saved: "Bookmarks",
  notifications: "Notifications",
  settings: "Settings",
};
const body = document.body,
  main = $("#content"),
  views = {},
  pageId = () => location.hash.slice(1).split("/")[0] || "home";
let cleanup = () => {},
  timer;
function toast(msg) {
  const t = $("#toast");
  t.hidden = false;
  t.textContent = msg;
  clearTimeout(timer);
  timer = setTimeout(() => (t.hidden = true), 3600);
}
function theme(mode) {
  cache.set("theme", mode);
  document.documentElement.dataset.theme =
    mode === "system"
      ? matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
      : mode;
  $("#mode").title = "Theme: " + mode;
}
theme(cache.get("theme", "system"));
$("#mode").onclick = () =>
  theme(
    { system: "dark", dark: "light", light: "system" }[
      cache.get("theme", "system")
    ],
  );
$("#avatar").textContent = U.name.slice(0, 1).toUpperCase();
$("#avatar").href = "/profile/" + U.id;
$("#classic").href = "/" + U.role + "_dashboard?classic=1";
$("#bell").innerHTML =
  icon("notifications") +
  (D.messages.some((m) => m.status === "unread") ? "<i></i>" : "");
body.classList.toggle("compact", cache.get("compact", false));
$("#collapse").onclick = () => {
  if (innerWidth <= 800) body.classList.toggle("drawer");
  else cache.set("compact", body.classList.toggle("compact"));
};
function search() {
  const term = $("#lookup").value.toLowerCase();
  const items = Object.entries(menu).concat(
    Q.map((q) => ["solve/" + q.id, q.id + " · " + q.title]),
  );
  $("#matches").innerHTML =
    items
      .filter(([, s]) => s.toLowerCase().includes(term))
      .slice(0, 12)
      .map(([k, s]) => '<a href="#' + k + '">' + esc(s) + "</a>")
      .join("") || "No matches";
}
$("#find").onclick = () => {
  $("#lookup").value = "";
  search();
  $("#palette").showModal();
  $("#lookup").focus();
};
$("#matches").onclick = () => $("#palette").close();
$("#lookup").oninput = search;
addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    $("#find").click();
  }
  if (e.key === "Escape") {
    body.classList.remove("drawer");
    $("#palette").close();
  }
});
views.settings = () => {
  main.innerHTML =
    '<section class="card stack"><h1>Settings</h1><p>Appearance</p><div class="row">' +
    ["system", "light", "dark"]
      .map((t) => '<button data-mode="' + t + '">' + t + "</button>")
      .join("") +
    '</div><a href="/profile/' +
    U.id +
    '">Edit profile</a><a href="/logout">Sign out</a></section>';
  main
    .querySelectorAll("[data-mode]")
    .forEach((b) => (b.onclick = () => theme(b.dataset.mode)));
};
views.notifications = () => {
  main.innerHTML =
    "<h1>Notifications</h1>" +
      D.messages
        .map(
          (m) =>
            '<article class="card"><small>' +
            esc(m.created_at) +
            "</small><p>" +
            esc(m.message) +
            "</p></article>",
        )
        .join("") || "";
  if (!D.messages.length)
    main.insertAdjacentHTML("beforeend", "<p>No messages yet.</p>");
};
function draw() {
  cleanup();
  cleanup = () => {};
  const k = pageId();
  body.classList.remove("drawer", "focus");
  $("#nav").innerHTML = Object.entries(menu)
    .map(
      ([id, v]) =>
        '<a title="' +
        v +
        '" href="#' +
        id +
        '" ' +
        (id === k ? 'class="active" aria-current="page"' : "") +
        ">" +
        icon(id) +
        "<span>" +
        v +
        "</span></a>",
    )
    .join("");
  $("#crumb").textContent = menu[k] || "Code editor";
  main.innerHTML = "";
  let arg = "";
  try {
    arg = decodeURIComponent(location.hash.split("/")[1] || "");
  } catch {}
  (Object.hasOwn(views, k) ? views[k] : views.home)(arg);
  window.scrollTo(0, 0);
}
addEventListener("hashchange", draw);
addEventListener("DOMContentLoaded", draw);
const passed = (s) => s.total > 0 && s.passed === s.total,
  solved = new Set(S.filter(passed).map((s) => s.id)),
  attempted = new Set(S.map((s) => s.id)),
  topics = [...new Set(Q.map((q) => q.topic))];
const pct = (x, y) => (y ? Math.round((x * 100) / y) + "%" : "—"),
  day = (d) => d.toISOString().slice(0, 10),
  daysAgo = (i) => day(new Date(Date.now() - 86400000 * i)),
  counts = {};
S.forEach((s) => {
  const date = s.stamp.slice(0, 10);
  counts[date] = (counts[date] || 0) + 1;
});
function streak() {
  let n = 0,
    start = counts[daysAgo(0)] ? 0 : 1;
  while (counts[daysAgo(start + n)]) n++;
  return n;
}
const title = (q) => esc(q.title.replace(/^AYB100-\d+ \| /, "")),
  topic = (t) => esc(t.replace(/^AYB100 - \d+ - /, "")),
  getQ = (id) => Q.find((q) => q.id == id),
  link = (q) => '<a href="#solve/' + q.id + '">' + title(q) + "</a>";
const activity = () =>
  '<div class="heat" aria-label="Last 105 days">' +
  Array.from({ length: 105 }, (_, i) => {
    let d = daysAgo(104 - i),
      n = counts[d] || 0;
    return (
      '<i title="' +
      d +
      " · " +
      n +
      ' submissions" data-count="' +
      Math.min(n, 3) +
      '"></i>'
    );
  }).join("") +
  "</div>";
function stats() {
  return (
    '<div class="stats">' +
    [
      ["Problems solved", solved.size + " / " + Q.length, "problems"],
      ["Acceptance", pct(S.filter(passed).length, S.length), "analytics"],
      ["Day streak", streak(), "ranking"],
      ["Submissions", S.length, "history"],
    ]
      .map(
        ([l, n, k]) =>
          '<section class="card"><div class="spread"><small>' +
          l +
          "</small>" +
          icon(k) +
          "</div><h1>" +
          n +
          "</h1></section>",
      )
      .join("") +
    "</div>"
  );
}
function progress(t) {
  let list = Q.filter((q) => q.topic === t),
    n = list.filter((q) => solved.has(q.id)).length;
  return (
    '<a class="spread" href="#problems/' +
    encodeURIComponent(t) +
    '"><b>' +
    topic(t) +
    "</b><small>" +
    n +
    " / " +
    list.length +
    '</small></a><progress value="' +
    n +
    '" max="' +
    list.length +
    '"></progress>'
  );
}
function recent() {
  return (
    S.slice(0, 5)
      .map(
        (s) =>
          '<div class="spread">' +
          (getQ(s.id) ? link(getQ(s.id)) : "Archived") +
          "<small>" +
          esc(s.lang) +
          " · " +
          (passed(s) ? "Accepted" : "Attempted") +
          "</small></div>",
      )
      .join("") || '<p class="sub">Your first submission will appear here.</p>'
  );
}
views.home = () => {
  let q = getQ(cache.get("last")) || Q.find((q) => !solved.has(q.id)) || Q[0],
    goal = cache.get("goal", 3);
  main.innerHTML =
    '<div class="spread"><h1>Welcome, ' +
    esc(U.name.split(" ")[0]) +
    '</h1><a href="#settings" class="tag">Daily goal · ' +
    (counts[daysAgo(0)] || 0) +
    " / " +
    goal +
    "</a></div>" +
    stats() +
    '<section class="hero stack"><small>' +
    (cache.get("last") ? "CONTINUE LEARNING" : "START PRACTICING") +
    "</small>" +
    (q
      ? "<h1>" +
        title(q) +
        "</h1><div>" +
        topic(q.topic) +
        " &nbsp; / &nbsp; " +
        esc(q.level) +
        '</div><div><a class="btn" href="#solve/' +
        q.id +
        '">Open problem →</a></div>'
      : "<h2>No published problems yet</h2>") +
    "</section>" +
    '<div class="split"><section class="card stack"><div class="spread"><h2>Topic progress</h2><a href="#topics">All topics →</a></div>' +
    topics
      .slice(0, 4)
      .map((t) => "<div>" + progress(t) + "</div>")
      .join("") +
    '</section><div class="stack"><section class="card stack"><h2>Activity <small>Last 15 weeks</small></h2>' +
    activity() +
    '</section><section class="card stack"><div class="spread"><h2>Recent submissions</h2><a href="#history">View all</a></div>' +
    recent() +
    "</section></div></div>";
};
const baseSettings = views.settings;
views.settings = () => {
  baseSettings();
  main.insertAdjacentHTML(
    "beforeend",
    '<label>Daily submission goal <input id="goal" type="number" min="1" max="100" value="' +
      Number(cache.get("goal", 3)) +
      '"></label>',
  );
  $("#goal").onchange = (e) => {
    if (e.target.checkValidity() && e.target.value)
      cache.set("goal", +e.target.value);
  };
};
views.ranking = () =>
  (main.innerHTML =
    '<h1>Leaderboard</h1><section class="card stack">' +
    (D.ranking
      .map(
        (r, i) =>
          '<div class="spread"><b>' +
          (i + 1) +
          " · " +
          esc(r.name) +
          "</b>" +
          r.solved +
          " solved</div>",
      )
      .join("") || "No accepted submissions yet.") +
    "</section>");
let saved = new Set(cache.get("saved", []));
function badge(q) {
  return (
    '<span class="tag" data-level="' +
    esc(q.level) +
    '">' +
    esc(q.level) +
    "</span>"
  );
}
function options(list) {
  return list.map((v) => "<option>" + esc(v) + "</option>").join("");
}
function bank(t) {
  main.innerHTML =
    '<div class="spread"><h1>' +
    menu[pageId()] +
    '</h1><button id="random" class="primary">Shuffle a problem ↗</button></div>' +
    '<section class="card stack"><div class="row"><input type="search" id="query" aria-label="Search problems" placeholder="Search title or ID"><select id="topic" aria-label="Topic"><option value="">All topics</option>' +
    options(topics) +
    '</select><select id="level" aria-label="Difficulty"><option value="">Difficulty</option>' +
    options([...new Set(Q.map((q) => q.level))]) +
    '</select><select id="status" aria-label="Status"><option value="">Status</option>' +
    options(["Solved", "Attempted", "Unsolved", "Bookmarked"]) +
    '</select><select id="marks" aria-label="Marks"><option value="">Marks</option>' +
    options([...new Set(Q.map((q) => q.marks))]) +
    '</select><button id="clear" class="quiet">Reset</button></div><small id="count"></small><div class="table"><table><thead><tr><th>Status</th><th>ID</th><th>Problem</th><th>Topic</th><th>Difficulty</th><th>Marks</th><th>Due</th><th>Save</th></tr></thead><tbody></tbody></table></div></section>';
  $("#topic").value = t || "";
  let list = [];
  function refresh() {
    const term = $("#query").value.trim().toLowerCase(),
      s = $("#status").value;
    list = Q.filter(
      (q) =>
        (pageId() !== "saved" || saved.has(q.id)) &&
        (!s ||
          (s === "Solved"
            ? solved.has(q.id)
            : s === "Attempted"
              ? attempted.has(q.id) && !solved.has(q.id)
              : s === "Unsolved"
                ? !solved.has(q.id)
                : saved.has(q.id))) &&
        [q.title, q.id].join(" ").toLowerCase().includes(term) &&
        ["topic", "level", "marks"].every(
          (k) => !$("#" + k).value || $("#" + k).value == q[k],
        ),
    );
    $("#random").disabled = !list.length;
    $("#count").textContent = list.length
      ? list.length + " of " + Q.length + " problems"
      : "No matching problems. Try different filters or bookmark a problem.";
    $("tbody").innerHTML = list
      .map(
        (q) =>
          "<tr><td>" +
          (solved.has(q.id)
            ? '<b class="ok">Solved</b>'
            : attempted.has(q.id)
              ? "Attempted"
              : "Open") +
          "</td><td>" +
          q.id +
          "</td><td>" +
          link(q) +
          "</td><td>" +
          topic(q.topic) +
          "</td><td>" +
          badge(q) +
          "</td><td>" +
          q.marks +
          "</td><td>" +
          esc(q.due.slice(0, 10)) +
          '</td><td><button class="quiet" data-save="' +
          q.id +
          '" aria-label="Bookmark ' +
          title(q) +
          '" aria-pressed="' +
          saved.has(q.id) +
          '">' +
          (saved.has(q.id) ? "★" : "☆") +
          "</button></td></tr>",
      )
      .join("");
  }
  $("tbody").onclick = (e) => {
    let id = +e.target.dataset.save;
    if (id) {
      if (saved.has(id)) saved.delete(id);
      else saved.add(id);
      if (!cache.set("saved", [...saved]))
        toast("Bookmarks unavailable in this browser");
      refresh();
    }
  };
  main.querySelectorAll("input,select").forEach((x) => (x.oninput = refresh));
  $("#random").onclick = () =>
    (location.hash =
      "solve/" + list[Math.floor(Math.random() * list.length)].id);
  $("#clear").onclick = () => bank("");
  refresh();
}
views.problems = views.saved = views.assignments = bank;
views.topics = () => {
  main.innerHTML =
    '<h1>Repositories</h1><div class="grid">' +
    topics
      .map((t) => {
        const list = Q.filter((q) => q.topic === t),
          next = list.find((q) => !solved.has(q.id)) || list[0];
        return (
          '<section class="card stack"><div class="row">' +
          icon("topics") +
          "<small>" +
          list.length +
          " problems</small></div><div>" +
          progress(t) +
          '</div><div class="row">' +
          [...new Set(list.map((q) => q.level))]
            .map((l) => badge({ level: l }))
            .join("") +
          '</div><a class="btn" href="#solve/' +
          next.id +
          '">Continue →</a></section>'
        );
      })
      .join("") +
    "</div>" +
    (topics.length
      ? ""
      : "<p>No repositories with published problems yet.</p>");
};
function samples(q) {
  return (
    q.examples
      .map(
        (x, i) =>
          "<section><h3>Example " +
          (i + 1) +
          "</h3><small>Input</small><pre>" +
          esc(x.i) +
          "</pre><small>Output</small><pre>" +
          esc(x.o) +
          "</pre><p>" +
          esc(x.note) +
          "</p></section>",
      )
      .join("") || "No public examples."
  );
}
function describe(q) {
  const text = esc(q.description).replace(
    /\b(Input|Output|Constraints):/gi,
    "<h3>$1</h3>",
  );
  const panels = {
    Description: '<div class="prose">' + text + "</div>" + samples(q),
    Examples: samples(q),
    Hints:
      "<details><summary>Reveal hint</summary><p>" +
      esc(q.hint || "No hint published.") +
      "</p></details>",
    Submissions:
      S.filter((s) => s.id === q.id)
        .map(
          (s) =>
            '<a href="/code_submission_report?submission_id=' +
            s.sid +
            '">' +
            esc(s.stamp) +
            " · " +
            esc(s.lang) +
            "</a>",
        )
        .join("") || "No attempts yet.",
    Editorial: solved.has(q.id)
      ? esc(
          S.find((s) => s.id === q.id && passed(s)).feedback ||
            "No editorial published.",
        )
      : "Unlock a review by passing all tests.",
  };
  $("#reading").innerHTML =
    '<div class="row">' +
    badge(q) +
    "<small>" +
    topic(q.topic) +
    " · " +
    q.marks +
    " marks</small></div><h2>" +
    title(q) +
    "</h2><small>Due " +
    esc(q.due) +
    '</small><div id="tabs" class="row">' +
    Object.keys(panels)
      .map((k) => '<button class="quiet">' + k + "</button>")
      .join("") +
    '</div><div id="detail" class="stack"></div><a href="/code_editor/' +
    q.id +
    '?classic=1">Open classic editor ↗</a>';
  $("#tabs").onclick = (e) => {
    if (e.target.tagName === "BUTTON") {
      for (const x of $("#tabs").children)
        x.classList.toggle("active", x === e.target);
      $("#detail").innerHTML = panels[e.target.textContent];
    }
  };
  $("#tabs button").click();
}
function editor(q) {
  mountEditor(q);
}
views.solve = (id) => {
  const q = getQ(id),
    i = Q.indexOf(q);
  if (!q) {
    main.textContent = "Problem unavailable.";
    return;
  }
  cache.set("last", q.id);
  main.innerHTML =
    '<div class="spread"><a href="#problems">← All problems</a><div class="row">' +
    (i ? '<a href="#solve/' + Q[i - 1].id + '">← Previous</a>' : "") +
    (i < Q.length - 1
      ? '<a href="#solve/' + Q[i + 1].id + '">Next →</a>'
      : "") +
    '</div></div><div id="studio"><article class="card stack" id="reading"></article><div id="divider" role="separator" aria-orientation="vertical" tabindex="0" aria-label="Resize panels"></div><section id="coding" class="card stack"></section></div>';
  describe(q);
  editor(q);
};
const templates = {
  python3: "# Read from standard input\n",
  cpp: "#include <iostream>\nusing namespace std;\nint main(){\n    \n}\n",
  c: "#include <stdio.h>\nint main(void){\n    return 0;\n}\n",
  java: "import java.util.*;\npublic class Main {\n    public static void main(String[] args){\n    }\n}\n",
};
let monacoReady;
function loadMonaco() {
  if (!monacoReady)
    monacoReady = new Promise((ok, fail) => {
      const src = "https://cdn.jsdelivr.net/npm/monaco-editor@0.44.0/min/vs",
        s = document.createElement("script");
      s.src = src + "/loader.js";
      s.onerror = fail;
      s.onload = () => {
        window.require.config({ paths: { vs: src } });
        window.require(["vs/editor/editor.main"], ok, fail);
      };
      document.head.append(s);
    });
  return monacoReady;
}
function mountEditor(q) {
  $("#coding").innerHTML =
    '<div class="row tools"><select id="lang" aria-label="Language"><option value="python3">Python</option><option value="cpp">C++</option><option value="c">C</option><option value="java">Java</option></select><button id="less" title="Decrease font">A−</button><button id="more" title="Increase font">A+</button><button id="copy">Copy</button><button id="reset">Reset</button><button id="focus">Focus</button><button id="watch">00:00</button></div><div id="canvas"><textarea spellcheck="false" aria-label="Source code" id="fallback"></textarea><div id="monaco" hidden></div></div><div class="spread controls"><small id="saving"></small><div class="row"><button id="run">▷ Run code</button><button id="submit" class="green">Submit</button></div></div><div class="row tools"><button id="test">Test cases</button><button id="custom">Custom input</button><button id="output">Output</button><button id="evaluation">Evaluation</button></div><textarea id="stdin" hidden aria-label="Custom input" placeholder="Enter standard input"></textarea><div id="log" aria-live="polite"></div>';
  const select = $("#lang"),
    ta = $("#fallback"),
    box = $("#monaco"),
    log = $("#log"),
    input = $("#stdin"),
    saving = $("#saving");
  let lang = cache.get("language", "python3"),
    size = cache.get("font", 15),
    ed,
    elapsed = 0,
    live = false,
    disposed = false,
    custom = false;
  if (!Object.hasOwn(templates, lang)) lang = "python3";
  select.value = lang;
  const code = () => (ed ? ed.getValue() : ta.value),
    set = (v) => {
      if (ed) ed.setValue(v);
      else ta.value = v;
      save();
    },
    language = () => (lang === "python3" ? "python" : lang);
  const key = () => "draft." + q.id + "." + lang;
  function save() {
    const ok = cache.set(key(), code());
    saving.textContent = ok ? "Saved locally" : "Storage unavailable";
    if (!ok) saving.setAttribute("role", "alert");
  }
  function restore() {
    const value = cache.get(key(), null);
    ta.value = value ?? templates[lang];
    if (ed) ed.setValue(ta.value);
    saving.textContent = value === null ? "New draft" : "Draft restored";
  }
  restore();
  ta.oninput = save;
  const font = (n) => {
    size = Math.max(11, Math.min(28, n));
    ta.style.fontSize = size + "px";
    ed?.updateOptions({ fontSize: size });
    cache.set("font", size);
  };
  font(size);
  $("#less").onclick = () => font(size - 1);
  $("#more").onclick = () => font(size + 1);
  select.onchange = () => {
    save();
    lang = select.value;
    cache.set("language", lang);
    if (ed) monaco.editor.setModelLanguage(ed.getModel(), language());
    restore();
  };
  $("#reset").onclick = () => {
    if (confirm("Replace this draft with the starter code?"))
      set(templates[lang]);
  };
  $("#copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(code());
      toast("Copied");
    } catch {
      toast("Select your code and use Ctrl+C");
    }
  };
  $("#focus").onclick = (e) => {
    e.target.textContent = body.classList.toggle("focus")
      ? "Exit focus"
      : "Focus";
    ed?.layout();
  };
  const clock = $("#watch");
  clock.title = "Start or pause timer";
  clock.onclick = () => {
    live = !live;
    clock.classList.toggle("active", live);
  };
  const ticks = setInterval(() => {
    if (live) {
      elapsed++;
      clock.textContent = [Math.floor(elapsed / 60), elapsed % 60]
        .map((x) => String(x).padStart(2, "0"))
        .join(":");
    }
  }, 1000);
  const div = $("#divider"),
    studio = $("#studio"),
    resize = (n) => {
      const w = Math.max(27, Math.min(65, n));
      studio.style.setProperty("--width", w + "%");
      cache.set("width", w);
    };
  resize(cache.get("width", 42));
  div.onpointerdown = (e) => div.setPointerCapture(e.pointerId);
  div.onpointermove = (e) => {
    if (div.hasPointerCapture(e.pointerId))
      resize(
        (100 * (e.clientX - studio.getBoundingClientRect().left)) /
          studio.clientWidth,
      );
  };
  div.onkeydown = (e) => {
    if (["ArrowLeft", "ArrowRight"].includes(e.key))
      resize(cache.get("width", 42) + (e.key === "ArrowLeft" ? -2 : 2));
  };
  loadMonaco()
    .then(() => {
      if (disposed) return;
      box.hidden = false;
      ed = monaco.editor.create(box, {
        value: ta.value,
        language: language(),
        theme: "vs-dark",
        fontSize: size,
        automaticLayout: true,
        minimap: { enabled: false },
        wordWrap: "on",
        scrollBeyondLastLine: false,
        padding: { top: 14 },
      });
      ta.hidden = true;
      ed.onDidChangeModelContent(save);
    })
    .catch(() => {
      box.hidden = true;
      ta.hidden = false;
      toast("Using the plain text editor");
    });
  $("#test").onclick = () => {
    custom = false;
    input.hidden = true;
    log.innerHTML = samples(q);
  };
  $("#custom").onclick = () => {
    custom = true;
    input.hidden = false;
    input.focus();
    log.textContent = "Using custom input";
  };
  $("#output").onclick = () =>
    (log.textContent = "Run your code to see output.");
  $("#evaluation").onclick = () =>
    (log.textContent = "Submit to see evaluation.");
  $("#test").click();
  const context = {
    q,
    log,
    code,
    language: () => lang,
    inputs: () => (custom ? [input.value] : q.examples.map((x) => x.i)),
    custom: () => custom,
    alive: () => !disposed,
  };
  bindJudge(context);
  cleanup = () => {
    disposed = true;
    clearInterval(ticks);
    const model = ed?.getModel();
    ed?.dispose();
    model?.dispose();
  };
}
function bindJudge(ctx) {
  controlsForJudge(ctx);
}
function controlsForJudge(ctx) {
  let result = "Submit a solution to see its grade.",
    output = "Run code to see output.";
  const { log, code, q } = ctx,
    run = $("#run"),
    submit = $("#submit");
  $("#evaluation").onclick = () => (log.innerHTML = result);
  $("#output").onclick = () => (log.innerHTML = output);
  async function evaluate(grading) {
    const source = code(),
      lang = ctx.language(),
      inputs = ctx.inputs(),
      isCustom = ctx.custom();
    if (!source.trim() || (!grading && !inputs.length)) {
      toast("Provide code and a test input.");
      return;
    }
    run.disabled = submit.disabled = true;
    log.textContent = grading ? "Evaluating submission…" : "Running code…";
    try {
      const response = await fetch(grading ? "/submit-code" : "/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          grading
            ? { assignment_id: q.id, source_code: source, language: lang }
            : { code: source, lang, inputs },
        ),
      });
      const data = await response.json();
      if (!response.ok)
        throw Error(data.message || data.error || "Execution unavailable.");
      if (grading) {
        const t = data.tests;
        const row = {
          id: q.id,
          sid: data.submission_id,
          stamp: new Date().toISOString().slice(0, 19).replace("T", " "),
          lang,
          passed: t.passed,
          total: t.total,
          score: data.score,
          grade: data.grade,
          feedback: data.feedback,
          complexity: data.complexity,
          seconds: t.avg_time,
          memory: t.memory_usage,
        };
        cache.set("attempt." + row.sid, source);
        S.unshift(row);
        attempted.add(q.id);
        if (passed(row)) solved.add(q.id);
        counts[daysAgo(0)] = (counts[daysAgo(0)] || 0) + 1;
        result =
          '<div class="spread"><h2>' +
          esc(t.state) +
          "</h2><b>" +
          t.passed +
          " / " +
          t.total +
          ' passed</b></div><progress max="' +
          t.total +
          '" value="' +
          t.passed +
          '"></progress><p>Grade ' +
          esc(row.grade) +
          " · " +
          Number(row.score).toFixed(1) +
          "% · " +
          (1000 * t.avg_time).toFixed(1) +
          " ms average · " +
          t.memory_usage +
          " KB peak</p>" +
          review(row, q) +
          '<a href="/code_submission_report?submission_id=' +
          row.sid +
          '">Full report →</a>';
      } else
        output = data
          .map((r, i) => {
            const ok =
              r.state === "Completed" &&
              (isCustom || r.stdout.trim() === q.examples[i].o.trim());
            return (
              "<article><h3>" +
              (isCustom ? "Custom run" : "Example " + (i + 1)) +
              " · " +
              esc(
                ok
                  ? isCustom
                    ? "Completed"
                    : "Passed"
                  : r.state === "Completed"
                    ? "Wrong answer"
                    : r.state,
              ) +
              '</h3><div class="grid"><div>Actual<pre>' +
              esc(r.stdout) +
              "</pre></div>" +
              (isCustom
                ? ""
                : "<div>Expected<pre>" +
                  esc(q.examples[i].o) +
                  "</pre></div>") +
              "</div>" +
              (r.stderr
                ? "<b>Console</b><pre>" + esc(r.stderr) + "</pre>"
                : "") +
              "</article>"
            );
          })
          .join("");
      if (ctx.alive()) log.innerHTML = grading ? result : output;
    } catch (e) {
      if (ctx.alive()) log.textContent = e.message;
    } finally {
      run.disabled = submit.disabled = false;
    }
  }
  run.onclick = () => evaluate(false);
  submit.onclick = () => evaluate(true);
}
function review(row, q) {
  return feedbackPanel(row, q);
}
function feedbackPanel(row, q) {
  const summary =
    typeof row.feedback === "string"
      ? row.feedback
      : JSON.stringify(row.feedback || "Feedback pending");
  const parts = [
    ["Correctness", row.passed + " of " + row.total + " test cases passed."],
    ["Review and suggestions", summary],
    [
      "Code quality",
      row.complexity
        ? "Cyclomatic complexity: " +
          row.complexity +
          ". This measures branching, not running time."
        : "Static analysis unavailable.",
    ],
    [
      "Next hint",
      q.hint || "Trace one public example before changing your solution.",
    ],
  ];
  return parts
    .map(
      ([k, v], i) =>
        "<details " +
        (i === 1 ? "open" : "") +
        "><summary>" +
        k +
        '</summary><div class="prose">' +
        esc(v) +
        "</div></details>",
    )
    .join("");
}
views.history = () => {
  main.innerHTML =
    '<h1>Submissions</h1><div class="card row"><input id="filter" type="search" placeholder="Search title or language" aria-label="Search submissions"><input type="date" aria-label="Submission date" id="date"><select id="verdict" aria-label="Result"><option value="">All results</option><option>Accepted</option><option>Retry</option></select><button id="compare">Compare two</button></div><div id="attempts" class="stack"></div><div id="comparison"></div>';
  function refresh() {
    const term = $("#filter").value.toLowerCase(),
      date = $("#date").value,
      v = $("#verdict").value;
    $("#attempts").innerHTML =
      S.filter(
        (s) =>
          [getQ(s.id)?.title || "", s.lang]
            .join(" ")
            .toLowerCase()
            .includes(term) &&
          s.stamp.startsWith(date) &&
          (!v || (v === "Accepted") === passed(s)),
      )
        .map((s) => {
          const q = getQ(s.id);
          return (
            '<article class="card stack"><div class="spread"><div class="row"><input type="checkbox" value="' +
            s.sid +
            '" aria-label="Compare attempt ' +
            s.sid +
            '">' +
            (q ? link(q) : "Archived") +
            '</div><b class="tag">' +
            (passed(s) ? "Accepted" : s.total ? "Retry" : "Pending") +
            "</b></div><small>" +
            esc(s.stamp) +
            " · " +
            esc(s.lang) +
            " · " +
            s.passed +
            " / " +
            s.total +
            ' passed</small><div class="row"><a href="/code_submission_report?submission_id=' +
            s.sid +
            '">View report</a><button data-view="' +
            s.sid +
            '">View code</button></div><div id="v' +
            s.sid +
            '" hidden></div></article>'
          );
        })
        .join("") ||
      '<section class="card">No submissions match these filters.</section>';
  }
  async function read(sid) {
    let local = cache.get("attempt." + sid, null);
    if (local !== null) return local;
    const res = await fetch("/workspace/source/" + sid);
    if (!res.ok) throw Error("Source unavailable for this submission.");
    return (await res.json()).code;
  }
  for (const e of main.querySelectorAll("input,select")) e.oninput = refresh;
  $("#attempts").onclick = async (e) => {
    const id = e.target.dataset.view;
    if (!id) return;
    const s = S.find((a) => a.sid == id),
      box = $("#v" + id);
    if (!box.hidden) {
      box.hidden = true;
      return;
    }
    try {
      const code = await read(id),
        lang = s.lang === "python" ? "python3" : s.lang;
      box.hidden = false;
      box.innerHTML =
        "<pre>" +
        esc(code) +
        '</pre><div class="row"><button>Restore in editor</button><a download="submission-' +
        s.sid +
        "." +
        ({ cpp: "cpp", c: "c", java: "java", python3: "py" }[lang] || "txt") +
        '" href="data:text/plain;charset=utf-8,' +
        encodeURIComponent(code) +
        '">Download</a></div>';
      box.querySelector("button").onclick = () => {
        if (confirm("Replace your current draft with this version?")) {
          if (!cache.set("draft." + s.id + "." + lang, code))
            return toast("Local storage is unavailable");
          cache.set("language", lang);
          location.hash = "solve/" + s.id;
        }
      };
    } catch (e) {
      toast(e.message);
    }
  };
  $("#compare").onclick = async () => {
    let ids = [...main.querySelectorAll("input:checked")].map((x) => x.value);
    if (ids.length !== 2) return toast("Select two submissions to compare.");
    try {
      const lines = (await Promise.all(ids.map(read))).map((code) =>
        code.split("\n"),
      );
      $("#comparison").innerHTML =
        '<div class="grid">' +
        lines
          .map(
            (side, i) =>
              '<div class="card"><h3>Attempt ' +
              ids[i] +
              "</h3><pre>" +
              side
                .map((l, j) =>
                  l === lines[1 - i][j]
                    ? esc(l)
                    : "<mark>" + esc(l || " ") + "</mark>",
                )
                .join("\n") +
              "</pre></div>",
          )
          .join("") +
        "</div>";
      $("#comparison").scrollIntoView();
    } catch (e) {
      toast(e.message);
    }
  };
  refresh();
};
views.analytics = () => {
  const freq = (key) =>
    S.reduce((m, s) => {
      const k = key(s);
      m.set(k, (m.get(k) || 0) + 1);
      return m;
    }, new Map());
  const bars = (label, map) =>
    '<section class="card stack"><h2>' +
    label +
    "</h2>" +
    ([...map]
      .map(
        ([k, v]) =>
          '<div><div class="spread"><span>' +
          esc(k) +
          "</span><b>" +
          v +
          '</b></div><progress max="' +
          Math.max(1, S.length) +
          '" value="' +
          v +
          '"></progress></div>',
      )
      .join("") || "No submissions yet.") +
    "</section>";
  let best = 0,
    current = 0,
    prev;
  for (const d of Object.keys(counts).sort()) {
    current = Date.parse(d) - prev === 86400000 ? current + 1 : 1;
    best = Math.max(current, best);
    prev = Date.parse(d);
  }
  const weak = topics
    .map((t) => Q.filter((q) => q.topic === t))
    .sort(
      (a, b) =>
        a.filter((x) => solved.has(x.id)).length / a.length -
        b.filter((x) => solved.has(x.id)).length / b.length,
    );
  const next = weak.flat().find((q) => !solved.has(q.id));
  main.innerHTML =
    "<h1>Learning analytics</h1>" +
    stats() +
    '<div class="grid"><section class="card stack"><h2>Activity · best streak ' +
    best +
    " days</h2>" +
    activity() +
    "<p>" +
    (next ? "Try next · " + link(next) : "No remaining problems.") +
    "</p></section>" +
    bars(
      "Last seven days",
      new Map(
        Array.from({ length: 7 }, (_, i) => [
          daysAgo(6 - i),
          counts[daysAgo(6 - i)] || 0,
        ]),
      ),
    ) +
    bars(
      "By language",
      freq((s) => s.lang),
    ) +
    bars(
      "By difficulty",
      freq((s) => getQ(s.id)?.level || "Archived"),
    ) +
    bars(
      "By month",
      freq((s) => s.stamp.slice(0, 7)),
    ) +
    bars(
      "Outcomes",
      freq((s) =>
        passed(s)
          ? "Accepted"
          : !s.total
            ? "Pending"
            : s.passed
              ? "Partial"
              : "No tests passed",
      ),
    ) +
    '</div><section class="card stack"><h2>Topics · lowest completion first</h2>' +
    weak.map((a) => "<div>" + progress(a[0].topic) + "</div>").join("") +
    '</section><a href="/performance_history/' +
    U.id +
    '">Full performance report →</a>';
};
function staff() {
  const work = D.work;
  main.innerHTML =
    '<div class="spread"><h1>' +
    menu.home +
    '</h1><a class="btn primary" href="/create-assignment">Manage assignments</a></div><div class="grid">' +
    [
      ["Registered students", D.students],
      ["Assignments", work.length],
      ["Attempts", work.reduce((s, x) => s + x.attempts, 0)],
    ]
      .map(
        ([k, v]) =>
          '<div class="card"><small>' + k + "</small><h1>" + v + "</h1></div>",
      )
      .join("") +
    '</div><div id="adminTools"></div><section class="card stack"><div class="spread"><h2>Assignment performance</h2><button id="export">Export results</button></div><div class="table"><table><thead><tr><th>Assignment</th><th>Due</th><th>Students</th><th>Mean score</th><th>Peak similarity</th><th>Actions</th></tr></thead><tbody>' +
    work
      .map(
        (x) =>
          '<tr><td><a href="/code_editor/' +
          x.id +
          '">' +
          esc(x.title) +
          "</a></td><td>" +
          esc(x.due.slice(0, 10)) +
          "</td><td>" +
          x.participants +
          "</td><td>" +
          esc(x.mean_score ?? "—") +
          "</td><td>" +
          esc(x.similarity ?? "—") +
          '</td><td><button data-clone="' +
          x.id +
          '">Duplicate</button></td></tr>',
      )
      .join("") +
    '</tbody></table></div></section><section class="card stack" id="importer"><h2>Batch authoring</h2><p>Upload JSON or CSV with the fields below. Each example and private test is an input/output pair. Use a different input for each. Dates end at 23:59:59 server time.</p><small>' +
    D.repos.map((r) => r.id + " · " + esc(r.title)).join(" / ") +
    '</small><input id="upload" type="file" accept=".json,.csv" aria-label="Import assignments"><textarea id="draft" rows="9" aria-label="Assignment draft"></textarea><div class="row"><button id="preview">Preview</button><button disabled id="publish" class="primary">Publish batch</button><small id="draftState"></small></div><div id="proof" class="stack"></div></section>';
  const ta = $("#draft"),
    proof = $("#proof"),
    publish = $("#publish");
  let pending = null;
  ta.placeholder = JSON.stringify(
    [
      {
        title: "Sum of two numbers",
        description: "Read two integers. Print their sum.",
        hint: "Add both values.",
        difficulty: 1,
        due_date: "2030-12-31",
        repository_id: D.repos[0]?.id || 1,
        examples: [["2 3", "5"]],
        tests: [["1 0", "1"]],
      },
    ],
    null,
    2,
  );
  ta.value = cache.get("author", "");
  ta.oninput = () => {
    pending = null;
    publish.disabled = true;
    proof.innerHTML = "";
    $("#draftState").textContent = cache.set("author", ta.value)
      ? "Draft saved in this browser"
      : "Storage unavailable";
  };
  $("#upload").onchange = async (e) => {
    const f = e.target.files[0];
    if (f) {
      ta.value = await f.text();
      ta.oninput();
    }
  };
  $("#export").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(work, null, 2)], { type: "application/json" }),
    );
    a.download = "assignment-results.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  async function batch(data) {
    const r = await fetch("/workspace/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const j = await r.json();
    if (!r.ok) throw Error(j.error || "Unable to import.");
    return j;
  }
  $("#preview").onclick = async () => {
    const val = ta.value.trim();
    try {
      let res = await batch(
        val.startsWith("[") ? { rows: JSON.parse(val) } : { csv: val },
      );
      if (ta.value.trim() !== val) return;
      pending = res.rows;
      proof.innerHTML = pending
        .map(
          (x) =>
            "<article><h3>" +
            esc(x.title) +
            "</h3><p>" +
            esc(x.description) +
            "</p><small>" +
            x.examples.length +
            " examples · " +
            x.tests.length +
            " private tests · due " +
            esc(x.due_date) +
            "</small></article>",
        )
        .join("");
      publish.disabled = false;
    } catch (e) {
      proof.textContent = e.message;
    }
  };
  publish.onclick = async () => {
    if (
      !pending ||
      !confirm("Publish " + pending.length + " assignments to students?")
    )
      return;
    publish.disabled = true;
    try {
      await batch({ rows: pending, publish: true });
      cache.set("author", "");
      location.reload();
    } catch (e) {
      toast(e.message);
      publish.disabled = false;
    }
  };
  main.querySelectorAll("[data-clone]").forEach(
    (b) =>
      (b.onclick = async () => {
        if (ta.value && !confirm("Replace the current local draft?")) return;
        const x = work.find((x) => x.id == b.dataset.clone);
        const r = await fetch("/api/assignment/" + x.id);
        if (!r.ok) return toast("Unable to load assignment.");
        const src = await r.json();
        ta.value = JSON.stringify(
          [
            {
              title: x.title + " (copy)",
              description: x.description,
              hint: x.hint,
              difficulty: x.difficulty_level,
              repository_id: x.repository_id,
              due_date: x.due.slice(0, 10),
              examples: src.sample_pairs || [],
              tests: (src.test_cases || []).map((t) => [t.input, t.expected]),
            },
          ],
          null,
          2,
        );
        ta.oninput();
        ta.focus();
      }),
  );
  if (U.role === "admin") adminTools();
}
if (U.role !== "student") {
  for (const k of Object.keys(menu)) delete menu[k];
  Object.assign(menu, {
    home: U.role === "admin" ? "Administration" : "Instructor studio",
    settings: "Settings",
  });
  views.home = staff;
  $("#bell").hidden = true;
}
function adminTools() {
  const h = D.health;
  $("#adminTools").innerHTML =
    '<section class="card stack"><h2>Service checks</h2><div class="grid">' +
    [
      ["Database", "Query successful"],
      [
        "Isolated grader",
        h.runner ? "Configured · not probed" : "Setup required",
      ],
      [
        "Email delivery",
        h.email ? "Configured · not probed" : "Check credentials",
      ],
      ["Backup status", "Verify in TiDB Cloud"],
    ]
      .map(
        ([k, v]) => "<div><b>" + k + '</b><p class="sub">' + v + "</p></div>",
      )
      .join("") +
    '</div><div class="row"><a class="btn" href="/admin_dashboard?classic=1#tab-users">User management</a><a class="btn" href="/admin_dashboard?classic=1#issues-table">' +
    Number(h.issues) +
    ' open issues</a><a class="btn" href="/create_notification">Announcements</a><a class="btn" href="https://dashboard.render.com/" target="_blank" rel="noopener">Render logs ↗</a></div></section>';
}
const bottom = document.createElement("div");
bottom.className = "bottom";
bottom.innerHTML = Object.entries(menu)
  .filter(([k]) =>
    ["home", "problems", "topics", "history", "settings"].includes(k),
  )
  .map(([k, v]) => '<a href="#' + k + '">' + icon(k) + esc(v) + "</a>")
  .join("");
body.append(bottom);
$("#sidebar").addEventListener("click", (e) => {
  if (e.target.closest("a")) body.classList.remove("drawer");
});
body.classList.toggle("staff", U.role !== "student");
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
  if (cache.get("theme", "system") === "system") theme("system");
});
window.addEventListener("keydown", (e) => {
  if (pageId() === "solve" && (e.ctrlKey || e.metaKey) && e.key === "Enter") {
    e.preventDefault();
    if (!e.shiftKey) $("#run")?.click();
  }
});
