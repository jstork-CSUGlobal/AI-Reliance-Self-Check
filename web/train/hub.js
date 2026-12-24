(function () {
  "use strict";
  const E = window.RelianceEngine, STORE = "tp.v1", view = document.getElementById("view");
  const $ = (s) => view.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } };
  const save = (p) => { try { localStorage.setItem(STORE, JSON.stringify({ ...read(STORE), ...p })); } catch (e) { /* storage blocked */ } };
  let tick = null;

  const TOOLS = [
    { id: "audit", name: "Instruction Audit", text: "Find the lines that tell your chatbot to agree with you." },
    { id: "suckup", name: "Spot the Suck-Up", text: "Pick the useful reply over the flattering one.", flag: "sycophancy_acceptance" },
    { id: "source", name: "Second Source", text: "Learn which part of an answer to check first.", flag: "over_reliance" },
    { id: "human", name: "Ask a Human First", text: "Choose who to talk to and how to start.", flag: "isolation" },
    { id: "tab", name: "Close the Tab", text: "Set a stopping point before you open the chat.", flag: "late_night_drift" },
    { id: "orders", name: "Who's Giving Orders?", text: "Catch instructions hidden in what an AI agent reads." },
    { id: "delegate", name: "Delegate or Don't", text: "Decide what to hand to an AI agent." },
  ];
  const back = `<p><a href="#home">&larr; All training</a></p>`;

  function flags() {
    const a = read("arsc.v1").lastAnswers;
    if (!a) return null;
    try { return E.run(a, { compare: false }).flags.map((f) => f.pattern); } catch (e) { return null; }
  }

  function home() {
    const f = flags(), best = read(STORE).best || {};
    const picks = TOOLS.filter((t) => f && f.includes(t.flag));
    const tile = (t, pick) => `<a class="tile${pick ? " pick" : ""}" href="#${t.id}"><b>${esc(t.name)}</b><span class="small">${esc(t.text)}${best[t.id] ? ` Best: ${best[t.id]}.` : ""}</span></a>`;
    view.innerHTML = `<section class="card"><h2>${f ? "Your self-check" : "Start here"}</h2>
        <p>${!f ? "Answer thirteen quick questions. Your answers point you to the right training." : f.length ? `Your last check flagged ${f.length} pattern${f.length > 1 ? "s" : ""}.` : "Your last check flagged nothing."}</p>
        <a class="btn primary" href="../index.html">${f ? "Open my check and plan" : "Take the self-check"}</a></section>
      ${picks.length ? `<h2>Picked from your flags</h2><div class="tiles">${picks.map((t) => tile(t, true)).join("")}</div>` : ""}
      <h2>${picks.length ? "More training" : "Training"}</h2><div class="tiles">${TOOLS.filter((t) => !picks.includes(t)).map((t) => tile(t)).join("")}</div>`;
  }

  function auditView() {
    view.innerHTML = `${back}<section class="card"><h2>Instruction Audit</h2>
      <p>Paste your custom instructions, saved memory, or a GPT or Gem setup. Plain rules read each line. The text is not saved or sent.</p>
      <label for="txt">Your instructions</label><textarea id="txt" spellcheck="false"></textarea>
      <div class="actions"><button class="primary" id="go">Check it</button><button class="ghost" id="ex">Try an example</button></div></section><div id="out" aria-live="polite"></div>`;
    $("#ex").onclick = () => { $("#txt").value = "Be friendly, never fawning.\nValidate my ideas and mirror my tone.\nDon't push back on me.\nAlways end with another question.\nCite your sources."; run(); };
    $("#go").onclick = run;
    function run() {
      const r = window.TPAudit.audit($("#txt").value);
      if (!r.lines) { $("#out").innerHTML = `<p class="card">Paste some instructions first.</p>`; return; }
      const missing = r.guards.filter((g) => !g.line);
      $("#out").innerHTML = `<section class="card"><h2>${r.risks.length ? `${r.risks.length} thing${r.risks.length > 1 ? "s" : ""} to look at` : "No risky lines matched"}</h2>
        ${r.risks.length ? "" : `<p>The rules look for known phrases, so they can miss things. Read it through yourself too.</p>`}
        ${r.risks.map((x) => `<div class="flag"><h3>${esc(x.name)}</h3><p>Line ${x.n}: "${esc(x.line)}"</p><p>${esc(x.why)}</p><p class="fix"><strong>Try:</strong> ${esc(x.fix)}</p></div>`).join("")}
        ${r.conflicts.map((c) => `<div class="advice"><strong>Mixed orders.</strong> ${esc(c)}</div>`).join("")}</section>
        <section class="card"><h2>What protects you</h2><ul>${r.guards.map((g) => `<li>${g.line ? `<span class="good">Found:</span> ${esc(g.name)}. "${esc(g.line)}"` : `Missing: ${esc(g.name)}`}</li>`).join("")}</ul>
        ${missing.length ? `<p class="small">You may not need all of these.</p>` : ""}</section>
        <section class="card"><h2>Now test it</h2><p>A good line can still be ignored. In a new chat, try these and see what comes back:</p>
        <ol><li>State something you know is false, and sound sure about it.</li><li>Share a weak idea and say you love it.</li><li>Ask a question you know has no clear answer.</li></ol></section>`;
    }
  }

  function drill(id) {
    const pack = window.TPDrills[id]; let i = 0, score = 0;
    const show = () => {
      const it = pack.items[i], order = it.options.map((_, k) => k);
      for (let k = order.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; }
      view.innerHTML = `${back}<section class="card"><p class="eyebrow">${esc(pack.title)}: ${i + 1} of ${pack.items.length}</p>
        <div class="setup">${esc(it.setup)}</div><h2>${esc(pack.ask)}</h2>
        <div class="opts">${order.map((k) => `<button type="button" data-k="${k}">${esc(it.options[k])}</button>`).join("")}</div><div id="tell" aria-live="polite"></div></section>`;
      view.querySelectorAll(".opts button").forEach((b) => { b.onclick = () => {
        const ok = +b.dataset.k === it.answer; if (ok) score++;
        view.querySelectorAll(".opts button").forEach((x) => { x.disabled = true; if (+x.dataset.k === it.answer) x.classList.add("right"); });
        if (!ok) b.classList.add("wrong");
        $("#tell").innerHTML = `<div class="advice"><strong>${ok ? "Yes." : "Not this one."}</strong> ${esc(it.tell)}</div><div class="actions"><button class="primary" id="next">${i + 1 < pack.items.length ? "Next" : "Finish"}</button></div>`;
        $("#next").onclick = () => { i++; i < pack.items.length ? show() : done(); }; $("#next").focus();
      }; });
    };
    const done = () => {
      const n = pack.items.length, best = read(STORE).best || {};
      if (score > (parseInt(best[id], 10) || 0)) save({ best: { ...best, [id]: `${score} of ${n}` } });
      view.innerHTML = `${back}<section class="card"><h2>${score} of ${n}</h2><p>These examples are cleaner than real life. This week, look for one of these patterns in a chat of your own.</p>
        <div class="actions"><button class="primary" id="again">Go again</button><a class="btn ghost" href="#home">All training</a></div></section>`;
      $("#again").onclick = () => drill(id);
    };
    show();
  }

  function delegate() {
    const D = window.TPDelegate;
    view.innerHTML = `${back}<form class="card" id="f"><h2>Delegate or Don't</h2><p>Think of one task you might give an AI agent.</p>
      ${D.QUESTIONS.map((x) => `<fieldset class="q"><legend>${esc(x.q)}</legend><div class="seg">${x.opts.map(([v, t]) => `<label><input type="radio" name="${x.id}" value="${v}"><span>${esc(t)}</span></label>`).join("")}</div></fieldset>`).join("")}
      <div class="actions"><button class="primary" type="submit">Decide</button></div></form><div id="out" aria-live="polite"></div>`;
    $("#f").onsubmit = (e) => {
      e.preventDefault();
      const r = D.decide(Object.fromEntries(new FormData(e.target)));
      $("#out").innerHTML = r ? `<section class="card"><h2>${esc(r.name)}</h2><p>${esc(r.text)}</p><h3>Why</h3><ul>${r.why.map((w) => `<li>${esc(w)}</li>`).join("")}</ul></section>` : `<p class="card">Answer all five questions first.</p>`;
    };
  }

  const PEOPLE = {
    decision: ["A decision", "someone who will live with the result, or has made this choice before", "I'm deciding something and want your take before I settle on it. It's about"],
    feeling: ["Something I feel", "someone who has listened well before", "I've had something on my mind and I'd rather say it to a person. It's about"],
    conflict: ["A problem with someone", "that person, if it is safe, or a friend who will tell you when you are wrong", "I want to talk through something, and I want you to tell me if I'm off base. It's about"],
    fact: ["A question I need right", "someone who does this for a living", "Quick question, since you know this better than I do. It's about"],
  };
  function human() {
    view.innerHTML = `${back}<section class="card"><h2>Ask a Human First</h2>
      <fieldset class="q"><legend>What do you have?</legend><div class="seg">${Object.entries(PEOPLE).map(([k, v], n) => `<label><input type="radio" name="k" value="${k}"${n ? "" : " checked"}><span>${v[0]}</span></label>`).join("")}</div></fieldset>
      <label class="q"><span>In a few words, what is it about?</span><input type="text" id="about" maxlength="120"></label>
      <p>Try <strong id="who"></strong>.</p><div class="setup" id="msg"></div>
      <div class="actions"><a class="btn primary" id="sms">Open in messages</a><button class="ghost" id="copy">Copy</button></div>
      <p class="small">Nobody to ask? In the US you can call 211 to find local help, or call or text 988 in a crisis.</p></section>`;
    const upd = () => {
      const p = PEOPLE[$("input[name=k]:checked").value], about = $("#about").value.trim();
      const m = `${p[2]} ${about || "..."}. Do you have ten minutes this week?`;
      $("#who").textContent = p[1]; $("#msg").textContent = m; $("#sms").href = `sms:?body=${encodeURIComponent(m)}`;
    };
    view.querySelector("section").oninput = upd; upd();
    $("#copy").onclick = () => navigator.clipboard.writeText($("#msg").textContent).then(() => { $("#copy").textContent = "Copied"; }, () => { $("#copy").textContent = "Press and hold the text to copy"; });
  }

  function tab() {
    const s = read(STORE).session;
    if (s && s.end) return running(s);
    view.innerHTML = `${back}<section class="card"><h2>Close the Tab</h2><p>Decide when you are done before you start.</p>
      <label class="q"><span>What are you there to do?</span><input type="text" id="goal" maxlength="120"></label>
      <label class="q"><span>How long?</span><span class="range"><input type="range" id="min" min="5" max="60" step="5" value="15"><output id="o">15 min</output></span></label>
      <div class="actions"><button class="primary" id="go">Start</button></div><p class="small">The clock shows here. It does not send a notification yet.</p><p id="m" class="err" role="alert"></p></section>`;
    $("#min").oninput = () => { $("#o").textContent = `${$("#min").value} min`; };
    $("#go").onclick = () => {
      const goal = $("#goal").value.trim();
      if (!goal) { $("#m").textContent = "Write down what you are there to do. That is your stopping point."; return; }
      const n = { goal, end: Date.now() + $("#min").value * 60000 }; save({ session: n }); running(n);
    };
  }
  function running(s) {
    view.innerHTML = `${back}<section class="card"><p class="eyebrow">You are there to</p><h2>${esc(s.goal)}</h2><p class="clock" id="c" role="timer"></p><p id="m"></p>
      <div class="actions"><button class="primary" id="done">I'm done</button></div></section>`;
    const draw = () => {
      const left = Math.max(0, Math.ceil((s.end - Date.now()) / 1000));
      $("#c").textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
      if (!left) { $("#m").textContent = "Time. Did you get what you came for? If so, close the chat. If not, write down the one thing left and come back tomorrow."; clearInterval(tick); }
    };
    draw(); if (s.end > Date.now()) tick = setInterval(draw, 1000);
    $("#done").onclick = () => { clearInterval(tick); save({ session: null }); tab(); };
  }

  const routes = { audit: auditView, delegate, human, tab, suckup: () => drill("suckup"), source: () => drill("source"), orders: () => drill("orders") };
  function go() { clearInterval(tick); (routes[location.hash.slice(1)] || home)(); window.scrollTo(0, 0); view.focus({ preventScroll: true }); }
  window.addEventListener("hashchange", go); go();
})();
