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

  // ---------------------------------------------------------------- storage
  const load = () => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { return {}; } };
  const save = (patch) => {
    try { localStorage.setItem(STORE, JSON.stringify(Object.assign(load(), patch))); } catch (e) { /* private mode */ }
  };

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

  // ---------------------------------------------------------------- results
  function describe(w) {
    const name = w.action.replace(/^(small|big) cut on /, "").replace(/^set up: /, "");
    if (w.kind === "setup") return { lead: "Set up:", text: name };
    return { lead: w.kind === "big" ? "Cut 1 hour a day:" : "Cut 30 minutes a day:", text: name };
  }
  const levelsText = (hours) => E.HABITS.map((h, i) => `${E.HABIT_NAMES[h]} ${fmtH(hours[i])}`).join(" · ");

  function planText(r) {
    const lines = ["My AI taper plan", ""];
    r.plan.weeks.forEach((w) => { const d = describe(w); lines.push(`Week ${w.week}: ${d.lead} ${d.text}`); });
    return lines.join("\n");
  }

  function render(r, a) {
    const out = $("#results");
    let h = `<div class="card"><h2>What the check found</h2>`;
    if (!r.flags.length) h += `<p class="none">No reliance patterns were flagged.</p>`;
    for (const f of r.flags) {
      h += `<div class="flag"><h3>${esc(f.label)}</h3>
        <p>Rule ${esc(f.rule)} fired because ${esc(f.reason)}.</p>
        <p class="small facts">Facts used: ${f.used.map((u) => `<code>${esc(u.join(" "))}</code>`).join(" ")}</p></div>`;
    }
    if (r.atRisk.length) {
      h += `<h3>Habits at risk</h3><ul>` + r.atRisk.map((x) =>
        `<li><strong>${esc(x.name)}</strong>: tied to ${esc(x.patterns.map((p) => p.replace(/_/g, " ")).join(", "))}. Harder to cut, so the plan sets up support first.</li>`).join("") + `</ul>`;
    }
    if (a.persona !== "n") {
      h += `<div class="advice"><strong>${a.persona === "y" ? "You use saved instructions or memory." : "You are not sure whether saved instructions or memory are on."}</strong>
        These settings can tell a chatbot to agree with you, copy your voice, and avoid ending on a question. You stop seeing them after you write them. Open them and read them again this week. Try one chat with them turned off and compare.</div>`;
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
        <p class="small">One change a week. Setup weeks come first where a habit is at risk, because support makes the cuts easier.</p>
        <ol class="weeks" id="weeks">` + p.weeks.map((w) => {
          const d = describe(w);
          return `<li class="${w.kind}" data-week="${w.week}"><span class="wk">Week ${w.week}</span>
            <span class="act"><strong>${esc(d.lead)}</strong> ${esc(d.text)}</span>
            <span class="lvl">${esc(levelsText(w.hours))}</span></li>`;
        }).join("") + `</ol>
        <div class="actions">
          <button type="button" class="primary" id="startBtn">Start this plan today</button>
          <button type="button" class="ghost" id="copyBtn">Copy plan</button>
          <button type="button" class="ghost" id="printBtn">Print</button>
        </div>
        <details class="small" style="margin-top:14px"><summary>How the plan was found</summary>
          <p>An expert system turned your answers into facts and fired if-then rules until nothing new appeared. A planner then treated each week as an action with rules about when it is allowed. A* search found the lowest-cost plan (cost ${p.cost}). It looked at ${p.expanded} plans on the way. A blind search that finds the same plan looked at ${r.uniform ? r.uniform.expanded : "?"}.</p>
        </details></div>`;
    } else {
      h += `<div class="card"><p class="none">You are already at your target and nothing was flagged. No plan needed.</p></div>`;
    }
    out.innerHTML = h;
    out.hidden = false;

    if (r.plan) {
      $("#startBtn").onclick = () => { save({ started: todayISO(), plan: r.plan.weeks, answers: a }); showCurrent(); };
      $("#copyBtn").onclick = () => copy(planText(r), $("#copyBtn"));
      $("#printBtn").onclick = () => window.print();
    }
  }

  function copy(text, btn) {
    const done = () => { const t = btn.textContent; btn.textContent = "Copied"; setTimeout(() => (btn.textContent = t), 1500); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, () => {});
    else {
      const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta);
      ta.select(); try { document.execCommand("copy"); done(); } catch (e) { /* ignore */ } ta.remove();
    }
  }

  // ------------------------------------------------------- current-week card
  const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  function showCurrent() {
    const s = load(), box = $("#current");
    if (!s.started || !s.plan || !s.plan.length) { box.hidden = true; return; }
    const days = Math.floor((Date.parse(todayISO()) - Date.parse(s.started)) / 86400000);
    const wk = Math.floor(days / 7) + 1;
    let h;
    if (wk > s.plan.length) {
      h = `<h2>Plan finished</h2><p>You started on ${esc(s.started)}. All ${s.plan.length} weeks are done. Run the check again to see where you are now.</p>`;
    } else {
      const d = describe(s.plan[wk - 1]);
      h = `<p class="eyebrow">Week ${wk} of ${s.plan.length}</p><h2>${esc(d.lead)} ${esc(d.text)}</h2>
        <p class="small">Started ${esc(s.started)}. Target this week: ${esc(levelsText(s.plan[wk - 1].hours))}.</p>`;
    }
    h += `<div class="actions"><button type="button" class="ghost" id="stopBtn">Clear plan</button></div>`;
    box.innerHTML = h; box.hidden = false;
    $("#stopBtn").onclick = () => { save({ started: null, plan: null }); showCurrent(); };
    const li = document.querySelector(`#weeks li[data-week="${wk}"]`);
    if (li) li.classList.add("now");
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

  // ------------------------------------------- embedding, install, offline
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
  function setupInstall() {
    let deferred = null;
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault(); deferred = e;
      const b = $("#installBtn"); b.hidden = false;
      b.onclick = async () => { b.hidden = true; deferred.prompt(); deferred = null; };
    });
    if ("serviceWorker" in navigator && location.protocol === "https:" && !embedded) {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }
  }

  // ------------------------------------------------------------------- init
  function init() {
    buildHabits();
    const s = load();
    fill(s.lastAnswers || Object.assign({ persona: "u" }, E.DEFAULTS));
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
    setupAudio();
    setupEmbed();
    setupInstall();
    showCurrent();
  }
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", init) : init();
})();
