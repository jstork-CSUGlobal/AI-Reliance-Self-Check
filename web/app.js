/* UI for the AI-Reliance Self-Check. All work happens in this browser. */
(function () {
  "use strict";
  const E = window.RelianceEngine;
  const CFG = window.ARSC_CONFIG || {};
  const STORE = "arsc.v1";
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmtH = (h) => (h === 0 ? "0 h" : `${h % 1 ? h.toFixed(1) : h} h`);
  const isISO = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);

  // ---------------------------------------------------------------- storage
  const load = () => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { return {}; } };
  const save = (patch) => {
    try { localStorage.setItem(STORE, JSON.stringify(Object.assign(load(), patch))); } catch (e) { /* private mode */ }
  };
  // Which trainer goes with each flag: [page anchor, name].
  const TRAINERS = {
    sycophancy_acceptance: ["suckup", "Spot the Suck-Up"],
    over_reliance: ["source", "Second Source"],
    isolation: ["human", "Ask a Human First"],
    late_night_drift: ["tab", "Close the Tab"],
  };
  const clearAll = () => { try { localStorage.removeItem(STORE); localStorage.removeItem("tp.v1"); } catch (e) { /* ignore */ } };
  function persistStorage() {
    if (navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().catch(() => {});
    }
  }

  // ------------------------------------------------------------------- form
  const DIFF = ["", "Easy", "Medium", "Hard"];
  function buildHabits() {
    const box = $("#habits");
    box.innerHTML = E.HABITS.map((h) => `
      <div class="habit" data-h="${h}">
        <h3>${esc(E.HABIT_NAMES[h])}</h3>
        <label class="q"><span>Hours a day now</span>
          <span class="range"><input type="range" id="${h}-now" min="0" max="6" step="0.5"><output></output></span></label>
        <label class="q"><span>Hours a day you want</span>
          <span class="range"><input type="range" id="${h}-goal" min="0" max="6" step="0.5"><output></output></span></label>
        <fieldset class="q"><legend>How hard is it to cut?</legend><div class="seg">
          ${[1, 2, 3].map((d) => `<label><input type="radio" name="${h}-diff" value="${d}"><span>${DIFF[d]}</span></label>`).join("")}
        </div></fieldset>
      </div>`).join("");
    box.addEventListener("input", (ev) => {
      const t = ev.target;
      if (t.id && t.id.endsWith("-now")) {
        const goal = $(`#${t.id.replace("-now", "-goal")}`);
        goal.max = t.value;
        if (+goal.value > +t.value) goal.value = t.value;
      }
      syncOutputs();
    });
  }
  function syncOutputs() {
    document.querySelectorAll(".range").forEach((r) => {
      const i = r.querySelector("input"), o = r.querySelector("output");
      o.textContent = i.id === "unchecked" ? `${i.value} of 10` : fmtH(+i.value);
    });
  }
  const setRadio = (name, v) => { const el = document.querySelector(`input[name="${name}"][value="${v}"]`); if (el) el.checked = true; };
  const getRadio = (name) => { const el = document.querySelector(`input[name="${name}"]:checked`); return el ? el.value : null; };

  function fill(a) {
    for (const h of E.HABITS) {
      const now = $(`#${h}-now`), goal = $(`#${h}-goal`);
      now.value = a.current[h];
      goal.max = a.current[h];
      goal.value = Math.min(a.target[h], a.current[h]);
      setRadio(`${h}-diff`, a.difficulty[h]);
    }
    $("#unchecked").value = a.unchecked;
    $("#talks").value = a.talks;
    setRadio("agrees", a.agrees ? "y" : "n");
    setRadio("persona", a.persona || "u");
    syncOutputs();
  }
  function read() {
    const a = { current: {}, target: {}, difficulty: {} };
    for (const h of E.HABITS) {
      a.current[h] = +$(`#${h}-now`).value;
      a.target[h] = Math.min(+$(`#${h}-goal`).value, a.current[h]);
      a.difficulty[h] = +(getRadio(`${h}-diff`) || 2);
    }
    a.unchecked = +$("#unchecked").value;
    const t = parseInt($("#talks").value, 10);
    a.talks = Number.isFinite(t) ? Math.max(0, Math.min(50, t)) : 0;
    a.agrees = getRadio("agrees") === "y";
    a.persona = getRadio("persona") || "u";
    return a;
  }

  // ------------------------------------------------------- helpers / export
  function describe(w) {
    if (w.kind === "pair") {
      const [step, habit] = w.action.replace(/^set up: /, "").split(" + small cut on ");
      return { lead: "Add one support and cut 30 minutes a day:", text: `${step}. Cut: ${habit}` };
    }
    const name = w.action.replace(/^(small|big) cut on /, "").replace(/^set up: /, "");
    if (w.kind === "setup") return { lead: "Set up:", text: name };
    return { lead: w.kind === "big" ? "Cut 1 hour a day:" : "Cut 30 minutes a day:", text: name };
  }
  const levelsText = (hours) => E.HABITS.map((h, i) => `${E.HABIT_NAMES[h]} ${fmtH(hours[i])}`).join(" · ");

  function weeksToText(weeks) {
    const lines = ["My AI taper plan", ""];
    weeks.forEach((w) => { const d = describe(w); lines.push(`Week ${w.week}: ${d.lead} ${d.text}`); });
    return lines.join("\n");
  }

  /** Support steps set up from week 1 through week n. Works on older saved plans too. */
  function supportsThrough(weeks, n) {
    return weeks.slice(0, n).map((w) => /^set up: (.+?)(?: \+ small cut on .+)?$/.exec(w.action))
      .filter(Boolean).map((m) => m[1]);
  }

  /** A plain instruction block the user can read, edit, and paste into a chatbot. */
  function taperRules(weeks, n) {
    const w = weeks[n - 1];
    const lines = [
      "I am cutting back on how much I use AI chatbots. Follow these rules with me.",
      "",
      `My limits this week (week ${n} of ${weeks.length}):`,
      ...E.HABITS.map((h, i) => `- ${E.HABIT_NAMES[h]}: ${fmtH(w.hours[i])} a day at most`),
    ];
    const steps = supportsThrough(weeks, n);
    if (steps.length) lines.push("", "Support steps I am using. Remind me of one when it fits:", ...steps.map((s) => `- ${s}`));
    lines.push("",
      "How to answer me:",
      "- Do not agree with me just to be agreeable. Tell me when I am wrong.",
      "- When I ask you to decide something for me, give the best case against my first choice, then ask who I have talked to about it.",
      "- Say when you are unsure, and tell me what to check in another source.",
      "- When my question is answered, stop. Do not suggest more things to chat about.",
      "",
      "You cannot track my hours or enforce these limits. I am responsible for that.");
    return lines.join("\n");
  }

  function flashBtn(btn, label) {
    if (!btn) return;
    const prev = btn.dataset.origLabel || btn.textContent;
    btn.dataset.origLabel = prev;
    btn.textContent = label;
    setTimeout(() => { btn.textContent = prev; }, 1600);
  }

  function copy(text, btn) {
    const done = () => flashBtn(btn, "Copied");
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, () => {});
    else {
      const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta);
      ta.select(); try { document.execCommand("copy"); done(); } catch (e) { /* ignore */ } ta.remove();
    }
  }

  function sharePlan(text, btn) {
    if (navigator.share) {
      navigator.share({ title: "My AI taper plan", text }).catch((err) => {
        if (err && err.name === "AbortError") return;
        copy(text, btn);
      });
    } else {
      copy(text, btn);
    }
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const todayISO = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  function addDaysISO(iso, days) {
    const [y, m, d] = iso.split("-").map(Number);
    const dt = new Date(y, m - 1, d + days);
    return `${dt.getFullYear()}${String(dt.getMonth() + 1).padStart(2, "0")}${String(dt.getDate()).padStart(2, "0")}`;
  }
  const escapeICS = (s) => String(s)
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");

  function buildICS(weeks, startISO) {
    const now = new Date();
    const stamp = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, "0")}${String(now.getUTCDate()).padStart(2, "0")}T${String(now.getUTCHours()).padStart(2, "0")}${String(now.getUTCMinutes()).padStart(2, "0")}${String(now.getUTCSeconds()).padStart(2, "0")}Z`;
    const base = isISO(startISO) ? startISO : todayISO();
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Deeez Nuuuts Consulting LLC//AI-Reliance Self-Check//EN",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "X-WR-CALNAME:AI Taper Plan",
    ];
    weeks.forEach((w, idx) => {
      const d = describe(w);
      const day = addDaysISO(base, idx * 7);
      const summary = `AI Taper Plan — Week ${w.week} of ${weeks.length}: ${d.lead} ${d.text}`;
      const desc = `Target this week: ${levelsText(w.hours)}\n\nGenerated locally by AI-Reliance Self-Check.`;
      lines.push(
        "BEGIN:VEVENT",
        `UID:arsc-${base}-w${w.week}@ai-reliance-self-check`,
        `DTSTAMP:${stamp}`,
        `DTSTART:${day}T090000`,
        `DTEND:${day}T091500`,
        `SUMMARY:${escapeICS(summary)}`,
        `DESCRIPTION:${escapeICS(desc)}`,
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        `DESCRIPTION:${escapeICS(`Week ${w.week}: ${d.lead} ${d.text}`)}`,
        "TRIGGER:PT0M",
        "END:VALARM",
        "END:VEVENT"
      );
    });
    lines.push("END:VCALENDAR", "");
    return lines.join("\r\n");
  }

  function exportCalendar(weeks, startISO, btn) {
    downloadFile("ai-taper-plan.ics", buildICS(weeks, startISO), "text/calendar;charset=utf-8");
    flashBtn(btn, "Downloaded .ics");
  }

  // ---------------------------------------------------------------- results
  function render(r, a) {
    const out = $("#results");
    const canShare = typeof navigator.share === "function";
    let h = `<div class="card"><h2>What the check found</h2>`;
    if (!r.flags.length) h += `<p class="none">No reliance patterns were flagged.</p>`;
    for (const f of r.flags) {
      h += `<div class="flag"><h3>${esc(f.label)}</h3>
        <p>Rule ${esc(f.rule)} fired because ${esc(f.reason)}.</p>
        <p class="small facts">Facts used: ${f.used.map((u) => `<code>${esc(u.join(" "))}</code>`).join(" ")}</p>
        ${TRAINERS[f.pattern] ? `<p><a href="train/index.html#${TRAINERS[f.pattern][0]}">Practice: ${TRAINERS[f.pattern][1]}</a></p>` : ""}</div>`;
    }
    if (r.atRisk.length) {
      h += `<h3>Habits at risk</h3><ul>` + r.atRisk.map((x) =>
        `<li><strong>${esc(x.name)}</strong>: tied to ${esc(x.patterns.map((p) => p.replace(/_/g, " ")).join(", "))}. Harder to cut, so big cuts wait until its support steps are in place.</li>`).join("") + `</ul>`;
    }
    if (a.persona !== "n") {
      h += `<div class="advice"><strong>${a.persona === "y" ? "You use saved instructions or memory." : "You are not sure whether saved instructions or memory are on."}</strong>
        These settings can tell a chatbot to agree with you, copy your voice, and avoid ending on a question. You stop seeing them after you write them. Open them and read them again this week. Try one chat with them turned off and compare. <a href="train/index.html#audit">Check them with the Instruction Audit</a>.</div>`;
    }
    h += `</div>`;

    if (r.plan) {
      const p = r.plan;
      h += `<div class="card"><h2>Your plan</h2>
        <div class="summary">
          <div class="stat"><b>${p.weeks.length}</b><span>weeks</span></div>
          <div class="stat"><b>${fmtH(r.current.reduce((s, b) => s + b, 0) * E.BLOCK_HOURS)}</b><span>a day now</span></div>
          <div class="stat"><b>${fmtH(r.target.reduce((s, b) => s + b, 0) * E.BLOCK_HOURS)}</b><span>a day at the end</span></div>
        </div>
        <p class="small">Each week works on one habit. Some weeks add a support step and a small cut together. Big cuts on an at-risk habit wait until its support steps are in place.</p>
        <ol class="weeks" id="weeks">` + p.weeks.map((w) => {
          const d = describe(w);
          return `<li class="${w.kind}" data-week="${w.week}"><span class="wk">Week ${w.week}</span>
            <span class="act"><strong>${esc(d.lead)}</strong> ${esc(d.text)}</span>
            <span class="lvl">${esc(levelsText(w.hours))}</span></li>`;
        }).join("") + `</ol>
        <div class="actions">
          <button type="button" class="primary" id="startBtn">Start this plan today</button>
          <button type="button" class="ghost" id="calBtn">Calendar reminders (.ics)</button>
          ${canShare ? `<button type="button" class="ghost" id="shareBtn">Share plan</button>` : ""}
          <button type="button" class="ghost" id="copyBtn">Copy plan</button>
          <button type="button" class="ghost" id="printBtn">Print</button>
        </div>
        <details class="small" style="margin-top:14px"><summary>How the plan was found</summary>
          <p>An expert system turned your answers into facts and fired if-then rules until nothing new appeared. A planner then treated each week as an action with rules about when it is allowed. A* search found the lowest-cost plan (cost ${p.cost}). It checked ${p.expanded} possible points along the way (states) to find it. A search with no hints checked ${r.uniform ? r.uniform.expanded : "?"} to reach the same cost.</p>
        </details></div>`;
    } else {
      h += `<div class="card"><p class="none">You are already at your target and nothing was flagged. No plan needed.</p></div>`;
    }
    out.innerHTML = h;
    out.hidden = false;

    if (r.plan) {
      const txt = weeksToText(r.plan.weeks);
      $("#startBtn").onclick = () => {
        save({ started: todayISO(), plan: r.plan.weeks, answers: a, doneWeeks: [] });
        persistStorage();
        showCurrent();
        $("#current").scrollIntoView({ behavior: "smooth", block: "start" });
      };
      $("#calBtn").onclick = () => exportCalendar(r.plan.weeks, todayISO(), $("#calBtn"));
      if ($("#shareBtn")) $("#shareBtn").onclick = () => sharePlan(txt, $("#shareBtn"));
      $("#copyBtn").onclick = () => copy(txt, $("#copyBtn"));
      $("#printBtn").onclick = () => window.print();
    }
  }

  // ------------------------------------------------------- current-week card
  function sanitizeDone(raw, maxLen) {
    if (!Array.isArray(raw)) return [];
    return Array.from(new Set(raw.filter((n) => Number.isInteger(n) && n >= 1 && n <= maxLen))).sort((a, b) => a - b);
  }

  function showCurrent() {
    const s = load(), box = $("#current");
    document.querySelectorAll("#weeks li").forEach((li) => li.classList.remove("now", "done"));
    if (!s.started || !Array.isArray(s.plan) || !s.plan.length) { box.hidden = true; return; }

    const total = s.plan.length;
    const done = sanitizeDone(s.doneWeeks, total);
    const doneSet = new Set(done);
    const pct = Math.round((done.length / total) * 100);
    const days = Math.floor((Date.parse(todayISO()) - Date.parse(s.started)) / 86400000);
    const wk = Math.max(1, Math.floor(days / 7) + 1);
    const activeWk = Math.min(wk, total);
    const isDone = doneSet.has(activeWk);
    const canShare = typeof navigator.share === "function";

    let h;
    if (wk > total || done.length === total) {
      h = `<p class="eyebrow">${done.length === total ? "All weeks checked off" : "Plan finished"}</p>
        <h2>${done.length} of ${total} weeks checked off</h2>
        <p class="small">Started ${esc(s.started)}. Run the check again to see where you are now.</p>`;
    } else {
      const d = describe(s.plan[activeWk - 1]);
      h = `<p class="eyebrow">Week ${activeWk} of ${total}</p>
        <h2>${esc(d.lead)} ${esc(d.text)}</h2>
        <p class="small">Started ${esc(s.started)}. Target this week: ${esc(levelsText(s.plan[activeWk - 1].hours))}.</p>`;
    }
    h += `<div class="progress-wrap" aria-label="${done.length} of ${total} weeks checked off">
        <div class="progress"><div class="progress-bar" style="width:${pct}%"></div></div>
        <span class="small">${done.length} of ${total} checked off (${pct}%)</span>
      </div>
      <div class="actions">
        ${wk <= total ? `<button type="button" class="${isDone ? "ghost" : "primary"}" id="toggleWeekBtn">${isDone ? `Undo Week ${activeWk}` : `Mark Week ${activeWk} done`}</button>` : ""}
        ${wk <= total ? `<button type="button" class="ghost" id="rulesBtn">Copy rules for my chatbot</button>` : ""}
        <button type="button" class="ghost" id="curCalBtn">Calendar reminders (.ics)</button>
        ${canShare ? `<button type="button" class="ghost" id="curShareBtn">Share</button>` : ""}
        <button type="button" class="ghost" id="stopBtn">Clear plan</button>
      </div>`;
    if (wk <= total) {
      h += `<details class="small rules"><summary>See the chatbot rules before you copy them</summary>
        <p>Paste these into your chatbot's custom instructions or project rules. Edit anything you like. They change each week, so replace them when the week changes. A chatbot cannot hold you to a limit. You and your people do that.</p>
        <pre>${esc(taperRules(s.plan, activeWk))}</pre></details>`;
    }

    box.innerHTML = h;
    box.hidden = false;

    if ($("#toggleWeekBtn")) {
      $("#toggleWeekBtn").onclick = () => {
        const next = new Set(done);
        if (next.has(activeWk)) next.delete(activeWk);
        else next.add(activeWk);
        save({ doneWeeks: Array.from(next).sort((a, b) => a - b) });
        if (navigator.vibrate) try { navigator.vibrate(15); } catch (e) { /* ignore */ }
        showCurrent();
      };
    }
    if ($("#rulesBtn")) $("#rulesBtn").onclick = () => copy(taperRules(s.plan, activeWk), $("#rulesBtn"));
    $("#curCalBtn").onclick = () => exportCalendar(s.plan, s.started, $("#curCalBtn"));
    if ($("#curShareBtn")) $("#curShareBtn").onclick = () => sharePlan(weeksToText(s.plan), $("#curShareBtn"));
    $("#stopBtn").onclick = () => { save({ started: null, plan: null, doneWeeks: [] }); showCurrent(); };

    document.querySelectorAll("#weeks li").forEach((li) => {
      const n = Number(li.dataset.week);
      if (doneSet.has(n)) li.classList.add("done");
      if (n === wk && wk <= total) li.classList.add("now");
    });
  }

  // --------------------------------------------------- backup / restore / wipe
  function setDataMsg(msg, isErr) {
    const el = $("#dataMsg");
    if (!el) return;
    el.textContent = msg;
    el.className = isErr ? "small err" : "small";
  }

  function validateAnswers(a) {
    if (!a || typeof a !== "object") return null;
    const out = { current: {}, target: {}, difficulty: {} };
    for (const h of E.HABITS) {
      const c = Number(a.current && a.current[h]);
      const t = Number(a.target && a.target[h]);
      const d = Number(a.difficulty && a.difficulty[h]);
      if (!Number.isFinite(c) || c < 0 || c > 6) return null;
      if (!Number.isFinite(t) || t < 0 || t > 6) return null;
      if (!Number.isInteger(d) || d < 1 || d > 3) return null;
      out.current[h] = Math.round(c * 2) / 2;
      out.target[h] = Math.min(out.current[h], Math.round(t * 2) / 2);
      out.difficulty[h] = d;
    }
    const u = Number(a.unchecked);
    const tk = Number(a.talks);
    if (!Number.isInteger(u) || u < 0 || u > 10) return null;
    if (!Number.isInteger(tk) || tk < 0 || tk > 50) return null;
    out.unchecked = u;
    out.talks = tk;
    out.agrees = Boolean(a.agrees);
    out.persona = ["y", "n", "u"].includes(a.persona) ? a.persona : "u";
    return out;
  }

  function validatePlan(plan) {
    if (!Array.isArray(plan)) return null;
    for (let i = 0; i < plan.length; i++) {
      const w = plan[i];
      if (!w || typeof w !== "object") return null;
      if (!Number.isInteger(w.week) || typeof w.action !== "string") return null;
      if (!["setup", "small", "big", "pair"].includes(w.kind)) return null;
      if (!Array.isArray(w.hours) || w.hours.length !== E.HABITS.length) return null;
      if (w.hours.some((v) => !Number.isFinite(Number(v)))) return null;
    }
    return plan;
  }

  function setupDataTools() {
    $("#exportBackupBtn").onclick = () => {
      const payload = { app: "ai-reliance-self-check", version: 1, exportedAt: new Date().toISOString(), data: load() };
      downloadFile(`ai-reliance-backup-${todayISO()}.json`, JSON.stringify(payload, null, 2), "application/json");
      setDataMsg("Backup downloaded.");
    };
    $("#importBackupBtn").onclick = () => $("#importFile").click();
    $("#importFile").onchange = (ev) => {
      const file = ev.target.files && ev.target.files[0];
      ev.target.value = "";
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          const raw = parsed && parsed.data && typeof parsed.data === "object" ? parsed.data : parsed;
          if (!raw || typeof raw !== "object") throw new Error("invalid");
          const next = {};
          if (raw.lastAnswers) {
            const v = validateAnswers(raw.lastAnswers);
            if (!v) throw new Error("invalid answers");
            next.lastAnswers = v;
          }
          if (raw.answers) {
            const v = validateAnswers(raw.answers);
            if (v) next.answers = v;
          }
          if (raw.started && raw.plan) {
            if (!isISO(raw.started)) throw new Error("invalid date");
            const vp = validatePlan(raw.plan);
            if (!vp) throw new Error("invalid plan");
            next.started = raw.started;
            next.plan = vp;
            next.doneWeeks = sanitizeDone(raw.doneWeeks, vp.length);
          }
          if (!Object.keys(next).length) throw new Error("empty");
          save(next);
          if (next.lastAnswers) fill(next.lastAnswers);
          showCurrent();
          setDataMsg("Backup restored on this device.");
        } catch (e) {
          setDataMsg("Could not read that backup file. Pick a JSON file exported by this app.", true);
        }
      };
      reader.readAsText(file);
    };
    $("#wipeBtn").onclick = () => {
      clearAll();
      fill(Object.assign({ persona: "u" }, E.DEFAULTS));
      $("#results").hidden = true;
      showCurrent();
      setDataMsg("All saved data cleared from this device.");
    };
  }

  // ------------------------------------------------------------- audio slot
  function setupAudio() {
    let src = CFG.audioSrc || "";
    const q = new URLSearchParams(location.search).get("audio");
    if (q) src = q;
    if (!/^https:\/\//i.test(src)) return;
    $("#audio").src = src;
    if (CFG.audioTitle) $("#audioTitle").textContent = CFG.audioTitle;
    $("#audioSlot").hidden = false;
  }

  // ----------------------------------- embedding, install, offline, updates
  const embedded = window.self !== window.top;
  function setupEmbed() {
    if (!embedded) return;
    document.documentElement.classList.add("embedded");
    document.body.classList.add("embedded");
    const send = () => parent.postMessage({ type: "arsc-height", height: document.documentElement.scrollHeight }, "*");
    new ResizeObserver(send).observe(document.body);
    window.addEventListener("load", send);
    document.addEventListener("toggle", send, true);
  }
  function setupOfflineBanner() {
    if (embedded) return;
    const banner = $("#offlineBanner");
    const sync = () => { banner.hidden = navigator.onLine !== false; };
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    sync();
  }
  function setupInstall() {
    let deferred = null;
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault(); deferred = e;
      const b = $("#installBtn"); b.hidden = false;
      b.onclick = async () => { b.hidden = true; deferred.prompt(); deferred = null; };
    });
    if ("serviceWorker" in navigator && location.protocol === "https:" && !embedded) {
      let refreshing = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (refreshing) return;
        refreshing = true;
        location.reload();
      });
      navigator.serviceWorker.register("sw.js").then((reg) => {
        const promptUpdate = (worker) => {
          const bar = $("#updateBanner");
          bar.hidden = false;
          $("#reloadBtn").onclick = () => worker.postMessage({ type: "SKIP_WAITING" });
        };
        if (reg.waiting && navigator.serviceWorker.controller) promptUpdate(reg.waiting);
        reg.addEventListener("updatefound", () => {
          const worker = reg.installing;
          if (!worker) return;
          worker.addEventListener("statechange", () => {
            if (worker.state === "installed" && navigator.serviceWorker.controller) promptUpdate(worker);
          });
        });
      }).catch(() => {});
    }
  }

  // ------------------------------------------------------------------- init
  function init() {
    buildHabits();
    const s = load();
    fill(s.lastAnswers || Object.assign({ persona: "u" }, E.DEFAULTS));
    if (s.started && Array.isArray(s.plan) && s.plan.length) persistStorage();
    $("#form").addEventListener("input", syncOutputs);
    $("#form").addEventListener("submit", (ev) => {
      ev.preventDefault();
      const a = read();
      save({ lastAnswers: a });
      render(E.run(a), a);
      showCurrent();
      $("#results").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    $("#resetBtn").onclick = () => { fill(Object.assign({ persona: "u" }, E.DEFAULTS)); $("#results").hidden = true; };
    setupDataTools();
    setupAudio();
    setupEmbed();
    setupOfflineBanner();
    setupInstall();
    showCurrent();
  }
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", init) : init();
})();
