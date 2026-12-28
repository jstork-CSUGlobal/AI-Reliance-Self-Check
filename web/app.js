/* UI for the AI-Reliance Self-Check. All work happens in this browser. */
(function () {
  "use strict";
  const E = window.RelianceEngine;
  const A = window.ARSCAnswers;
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
  const MAX_HOURS = E.MAX_BLOCKS * E.BLOCK_HOURS;
  const hourOptions = (max) => `<option value="">Choose</option>` +
    Array.from({ length: max / E.BLOCK_HOURS + 1 }, (_, i) => i * E.BLOCK_HOURS)
      .map((v) => `<option value="${v}">${v === 0 ? "None" : v === 1 ? "1 hour" : `${v} hours`}</option>`).join("");
  const seg = (name, opts) => opts.map(([v, t]) => `<label><input type="radio" name="${name}" value="${v}"><span>${t}</span></label>`).join("");

  function buildForm() {
    $("#habits").innerHTML = E.HABITS.map((h) => `
      <div class="habit" role="group" aria-labelledby="${h}-name">
        <h3 id="${h}-name">${esc(E.HABIT_NAMES[h])}</h3>
        <div class="q" data-q="${h}-now"><label for="${h}-now">Hours a day now</label>
          <select id="${h}-now">${hourOptions(MAX_HOURS)}</select></div>
        <div id="${h}-more">
          <div class="q" data-q="${h}-goal"><label for="${h}-goal">Hours a day you want</label>
            <select id="${h}-goal">${hourOptions(MAX_HOURS)}</select></div>
          <fieldset class="q" data-q="${h}-diff"><legend>How hard is it to cut?</legend>
            <div class="seg">${seg(`${h}-diff`, [1, 2, 3].map((d) => [d, DIFF[d]]))}</div></fieldset>
        </div>
      </div>`).join("");
    $("#tens").innerHTML = seg("unchecked", Array.from({ length: 11 }, (_, i) => [i, i]));
    const onAnswer = (ev) => {
      for (const h of E.HABITS) if (ev.target.id === `${h}-now`) syncHabit(h);
      const q = ev.target.closest("[data-q]");
      if (q) setError(q, "");
      $("#formMsg").textContent = "";
    };
    $("#form").addEventListener("input", onAnswer);
    $("#form").addEventListener("change", onAnswer);
  }

  /** Offer only goals up to the hours now. A goal that no longer fits goes blank. */
  function syncHabit(h) {
    const now = $(`#${h}-now`).value, goal = $(`#${h}-goal`), had = goal.value;
    goal.innerHTML = hourOptions(now === "" ? MAX_HOURS : +now);
    goal.value = now !== "" && had !== "" && +had > +now ? "" : had;
    $(`#${h}-more`).hidden = now !== "" && +now === 0;
  }

  function setError(q, message) {
    let p = q.querySelector(".q-err");
    if (!p && message) {
      p = document.createElement("p");
      p.className = "q-err err small";
      p.id = `${q.dataset.q}-err`;
      q.appendChild(p);
    }
    if (p) p.textContent = message;
    q.querySelectorAll("input, select").forEach((el) => {
      if (message) { el.setAttribute("aria-invalid", "true"); el.setAttribute("aria-describedby", p.id); }
      else { el.removeAttribute("aria-invalid"); el.removeAttribute("aria-describedby"); }
    });
  }
  const clearErrors = () => {
    document.querySelectorAll("#form [data-q]").forEach((q) => setError(q, ""));
    $("#formMsg").textContent = "";
  };

  const RADIOS = E.HABITS.map((h) => `${h}-diff`).concat("unchecked", "agrees", "persona");
  const getRadio = (name) => { const el = document.querySelector(`input[name="${name}"]:checked`); return el ? el.value : null; };
  const setRadio = (name, v) => document.querySelectorAll(`input[name="${name}"]`).forEach((el) => { el.checked = el.value === String(v); });

  /** Put saved answers in the form. With no answers, every question starts blank. */
  function fill(a) {
    for (const h of E.HABITS) {
      $(`#${h}-now`).value = a ? String(a.current[h]) : "";
      syncHabit(h);
      const none = a && a.current[h] === 0;
      $(`#${h}-goal`).value = a && !none ? String(Math.min(a.target[h], a.current[h])) : "";
      setRadio(`${h}-diff`, a && !none ? a.difficulty[h] : null);
    }
    setRadio("unchecked", a ? a.unchecked : null);
    $("#talks").value = a ? a.talks : "";
    setRadio("agrees", a ? (a.agrees ? "y" : "n") : null);
    setRadio("persona", a ? a.persona : null);
    clearErrors();
  }
  function rawForm() {
    const raw = { talks: $("#talks").value };
    // A number box hides what it can't read, so "abc" would look blank. Both get the same message.
    for (const h of E.HABITS) for (const k of ["now", "goal"]) raw[`${h}-${k}`] = $(`#${h}-${k}`).value;
    for (const name of RADIOS) raw[name] = getRadio(name);
    return raw;
  }
  function showMissing(missing) {
    clearErrors();
    const at = (id) => document.querySelector(`#form [data-q="${id}"]`);
    missing.forEach((m) => setError(at(m.id), m.message));
    $("#formMsg").textContent = missing.length === 1 ? "1 question still needs an answer." : `${missing.length} questions still need an answer.`;
    const first = at(missing[0].id);
    first.querySelector("input, select").focus({ preventScroll: true });
    first.scrollIntoView({ block: "center" });
  }

  // ------------------------------------------------------- ask before erasing
  /**
   * Ask in place, right under the button that was pressed. (A pop-up would open
   * off screen in the tall WordPress frame, and browsers block confirm() there.)
   */
  function askFirst(anchor, { title, text, yes, no }, onYes) {
    const old = document.querySelector(".confirm");
    if (old) old.remove();
    const back = document.activeElement;
    const box = document.createElement("div");
    box.className = "confirm";
    box.setAttribute("role", "alertdialog");
    box.setAttribute("aria-labelledby", "confirmTitle");
    box.setAttribute("aria-describedby", "confirmText");
    box.innerHTML = `<p id="confirmTitle"><strong>${esc(title)}</strong></p><p id="confirmText">${esc(text)}</p>
      <div class="actions"><button type="button" class="ghost" data-a="no">${esc(no)}</button><button type="button" class="ghost danger" data-a="yes">${esc(yes)}</button></div>`;
    const close = () => { box.remove(); if (back && back.isConnected) back.focus(); };
    box.querySelector('[data-a="no"]').onclick = close;
    box.querySelector('[data-a="yes"]').onclick = () => { box.remove(); onYes(); };
    box.addEventListener("keydown", (ev) => { if (ev.key === "Escape") { ev.stopPropagation(); close(); } });
    anchor.after(box);
    box.querySelector('[data-a="no"]').focus({ preventScroll: true });
    box.scrollIntoView({ block: "nearest" });
  }
  const checkedOff = (s) => `${sanitizeDone(s.doneWeeks, s.plan.length).length} of ${s.plan.length} weeks checked off`;
  const hasPlan = (s) => Boolean(s.started && Array.isArray(s.plan) && s.plan.length);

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
  const listText = (xs) => (xs.length < 3 ? xs.join(" and ") : `${xs.slice(0, -1).join(", ")}, and ${xs[xs.length - 1]}`);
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
    const n = r.flags.length;
    let h = `<div class="card"><h2 id="resultsTitle" tabindex="-1">What the check found</h2>`;
    h += n ? `<p>${n === 1 ? "One pattern to watch, with something to try." : `${["", "", "Two", "Three", "Four"][n]} patterns to watch. Each one has something to try.`}</p>`
      : `<p class="none">Nothing flagged. None of the rules matched your answers.</p>`;
    for (const f of r.flags) {
      const x = A.explainFlag(f, a);
      h += `<div class="flag"><h3>${esc(x.title)}</h3>
        <p>${esc(x.why)}</p>
        <p><strong>Try this:</strong> ${esc(x.fix)}</p>
        ${TRAINERS[f.pattern] ? `<p><a href="train/index.html#${TRAINERS[f.pattern][0]}">Practice: ${TRAINERS[f.pattern][1]}</a></p>` : ""}
        <details class="small facts"><summary>See the rule</summary>
          <p>This pattern is called ${esc(f.label)}. Rule ${esc(f.rule)} flagged it because ${esc(f.reason)}.</p>
          <p>Facts used: ${f.used.map((u) => `<code>${esc(u.join(" "))}</code>`).join(" ")}</p>
          <p>I picked the cutoff. If it doesn't fit you, you can decide it's wrong.</p></details></div>`;
    }
    if (r.atRisk.length && r.plan) {
      h += `<h3>Where the plan goes slower</h3>
        <p>${esc(listText(r.atRisk.map((x) => x.name)))}. ${r.atRisk.length === 1 ? "This habit feeds" : "These habits feed"} what was flagged, so big cuts wait until you have support in place.</p>`;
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
        <p class="small">Each week works on one habit. Some weeks add a support step and a small cut together.</p>
        <ol class="weeks" id="weeks">` + p.weeks.map((w) => {
          const d = describe(w);
          return `<li class="${w.kind}" data-week="${w.week}"><span class="wk">Week ${w.week}</span>
            <span class="act"><strong>${esc(d.lead)}</strong> ${esc(d.text)}</span>
            <span class="lvl">${esc(levelsText(w.hours))}</span></li>`;
        }).join("") + `</ol>
        ${navigator.standalone === false ? `<p class="small">On an iPhone or iPad? <a href="#install">Add this to your Home Screen</a> before you start, or the plan may not carry over.</p>` : ""}
        <div class="actions" id="planActions">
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
      h += `<div class="card"><p class="none">You are already at your target. No plan needed.</p></div>`;
    }
    out.innerHTML = h;
    out.hidden = false;

    if (r.plan) {
      const txt = weeksToText(r.plan.weeks);
      const start = () => {
        $("#planMsg").textContent = "";
        save({ started: todayISO(), plan: r.plan.weeks, answers: a, doneWeeks: [] });
        persistStorage();
        showCurrent();
        $("#current").scrollIntoView({ behavior: "smooth", block: "start" });
      };
      $("#startBtn").onclick = () => {
        const s = load();
        if (!hasPlan(s) || planOver(s)) return start();
        askFirst($("#planActions"), {
          title: "Replace the plan you are on?",
          text: `You started it on ${s.started} and have ${checkedOff(s)}. The new plan starts at week 1.`,
          yes: "Replace it", no: "Keep my plan",
        }, start);
      };
      $("#calBtn").onclick = () => exportCalendar(r.plan.weeks, todayISO(), $("#calBtn"));
      if ($("#shareBtn")) $("#shareBtn").onclick = () => sharePlan(txt, $("#shareBtn"));
      out.querySelectorAll('a[href="#install"]').forEach((el) => { el.onclick = () => { $("#install").open = true; }; });
      $("#copyBtn").onclick = () => copy(txt, $("#copyBtn"));
      $("#printBtn").onclick = () => window.print();
    }
  }

  // ------------------------------------------------------- current-week card
  function sanitizeDone(raw, maxLen) {
    if (!Array.isArray(raw)) return [];
    return Array.from(new Set(raw.filter((n) => Number.isInteger(n) && n >= 1 && n <= maxLen))).sort((a, b) => a - b);
  }

  const weekNow = (s) => Math.max(1, Math.floor((Date.parse(todayISO()) - Date.parse(s.started)) / 86400000 / 7) + 1);
  const planOver = (s) => weekNow(s) > s.plan.length || sanitizeDone(s.doneWeeks, s.plan.length).length === s.plan.length;

  function showCurrent() {
    const s = load(), box = $("#current");
    document.querySelectorAll("#weeks li").forEach((li) => li.classList.remove("now", "done"));
    if (!hasPlan(s)) { box.hidden = true; return; }

    const total = s.plan.length;
    const done = sanitizeDone(s.doneWeeks, total);
    const doneSet = new Set(done);
    const pct = Math.round((done.length / total) * 100);
    const wk = weekNow(s);
    const activeWk = Math.min(wk, total);
    const isDone = doneSet.has(activeWk);
    const canShare = typeof navigator.share === "function";

    let h;
    if (planOver(s)) {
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
      <div class="actions" id="curActions">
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
    $("#stopBtn").onclick = () => askFirst($("#curActions"), {
      title: "Clear this plan?",
      text: `You have ${checkedOff(s)}. Clearing removes the plan and those check marks. Your answers stay.`,
      yes: "Clear it", no: "Keep my plan",
    }, () => {
      save({ started: null, plan: null, doneWeeks: [] });
      showCurrent();
      $("#planMsg").textContent = "Plan cleared.";
      $("#formTitle").focus();
    });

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
    if (["y", "n", "u"].includes(a.persona)) out.persona = a.persona;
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
          const restore = () => {
            save(next);
            if (next.lastAnswers) { fill(next.lastAnswers); $("#results").hidden = true; }
            showCurrent();
            setDataMsg("Backup restored on this device.");
          };
          const s = load();
          const lost = [];
          if (next.lastAnswers && s.lastAnswers) lost.push("your saved answers");
          if (next.plan && hasPlan(s)) lost.push(`your current plan (${checkedOff(s)})`);
          if (!lost.length) return restore();
          setDataMsg("");
          askFirst($("#dataActions"), {
            title: "Replace what is on this device?",
            text: `This backup will replace ${lost.join(" and ")}.`,
            yes: "Replace it", no: "Keep what I have",
          }, restore);
        } catch (e) {
          setDataMsg("Could not read that backup file. Pick a JSON file exported by this app.", true);
        }
      };
      reader.readAsText(file);
    };
    $("#wipeBtn").onclick = () => askFirst($("#dataActions"), {
      title: "Clear everything on this device?",
      text: "This removes your answers, your plan, and your training scores. You can't undo it. A backup keeps your answers and plan, but not your training scores.",
      yes: "Clear everything", no: "Keep my data",
    }, () => {
      clearAll();
      fill(null);
      $("#results").hidden = true;
      showCurrent();
      setDataMsg("All saved data cleared from this device.");
      $("#wipeBtn").focus();
    });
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
      const b = $("#installBtn"); b.hidden = false; $("#install").open = true;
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
    buildForm();
    const s = load();
    fill(validateAnswers(s.lastAnswers));
    if (s.started && Array.isArray(s.plan) && s.plan.length) persistStorage();
    $("#form").addEventListener("submit", (ev) => {
      ev.preventDefault();
      const { answers: a, missing } = A.readForm(rawForm());
      if (missing.length) { $("#results").hidden = true; showMissing(missing); return; }
      clearErrors();
      save({ lastAnswers: a });
      render(E.run(a), a);
      showCurrent();
      $("#resultsTitle").focus({ preventScroll: true });
      $("#results").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    $("#resetBtn").onclick = () => {
      const clear = () => {
        save({ lastAnswers: null });
        fill(null);
        $("#results").hidden = true;
        $("#formTitle").focus();
      };
      const raw = rawForm();
      if (Object.values(raw).every((v) => v === null || v === "")) return clear();
      askFirst($("#formActions"), {
        title: "Clear your answers?",
        text: hasPlan(load()) ? "Every question goes back to blank. Your plan stays." : "Every question goes back to blank.",
        yes: "Clear them", no: "Keep my answers",
      }, clear);
    };
    setupDataTools();
    setupAudio();
    setupEmbed();
    setupOfflineBanner();
    setupInstall();
    showCurrent();
  }
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", init) : init();
})();
