/* Loading-screen tips. Each one opens with something most people have really done, then gives one thing to try.
   To add a tip, add a line: ["question people nod at", "one useful thing to do"]. */
(function (root) {
  "use strict";
  const TIPS = [
    ["Ever caught a chatbot being wrong?", "Then you already know how to check one. Do it again on the next answer that matters."],
    ["Ever told a chatbot it was wrong and watched it fold?", "Try it when you know it is right. See if it folds then too."],
    ["Ever read a reply and thought, \"nobody talks like that\"?", "Trust that enough to look closer. Then check the source, because a gut feeling can miss."],
    ["Ever explained something better than the chatbot did?", "Explain one thing to a person this week without looking it up first."],
    ["Do you know a friend who would tell you the truth?", "Ask them the thing you were about to ask the chatbot."],
    ["Ever fixed a problem after everyone else gave up?", "Give the next one ten minutes before you open a chat."],
    ["Ever noticed a chatbot call an average idea brilliant?", "Paste in a bad idea on purpose. Count the compliments."],
    ["Ever changed your mind because of good evidence?", "Ask for the best case against your idea before you ask for help with it."],
    ["Ever closed an app because you were done?", "Decide what \"done\" looks like before you start the chat."],
    ["Ever spotted a detail in an answer that felt too perfect?", "Exact numbers, names, and quotes are the first things to look up."],
    ["Ever written something that sounded like you?", "Write the first draft yourself. Let the chatbot find typos, not your voice."],
    ["Ever noticed the reply ends with another question?", "You are allowed to not answer it."],
    ["Do you remember a phone number from when you were a kid?", "Your memory works. Give it something to hold this week."],
    ["Ever gotten two different answers to the same question?", "Ask it again in a new chat. If the answer moves, look it up."],
    ["Ever slept on a decision and felt better about it?", "Late-night chats can wait too. Write the question down for morning."],
    ["Ever helped a friend see something they missed?", "Show someone what a chatbot sounds like when it is only agreeing."],
    ["Ever been glad somebody told you no?", "Look for the last time your chatbot did. If you can't find one, ask it to."],
    ["Ever learned something by getting it wrong first?", "Guess before you ask. You will remember the answer longer."],
  ];
  if (typeof module === "object" && module.exports) { module.exports = { TIPS }; return; }

  const box = document.getElementById("tips");
  if (!box) return;
  const SECONDS = 12, KEY = "arsc.tips.off", $ = (id) => document.getElementById(id);
  const still = root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let hidden = false, deck = [], last = -1, timer = null, playing = !still;
  try { hidden = sessionStorage.getItem(KEY) === "1"; } catch (e) { /* storage blocked */ }
  if (hidden) return;

  function draw() {
    if (!deck.length) {
      deck = TIPS.map((_, i) => i);
      for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
      if (deck[deck.length - 1] === last) deck.unshift(deck.pop()); // no repeat across shuffles
    }
    last = deck.pop();
    $("tipAsk").textContent = TIPS[last][0];
    $("tipTry").textContent = TIPS[last][1];
  }
  function next() {
    if (still) return draw();
    box.classList.add("fading");
    setTimeout(() => { draw(); box.classList.remove("fading"); }, 400);
  }
  function run() {
    clearInterval(timer);
    if (playing) timer = setInterval(() => { if (!document.hidden) next(); }, SECONDS * 1000);
    $("tipPause").textContent = playing ? "Pause" : "Play";
  }
  $("tipNext").onclick = () => { next(); run(); };
  $("tipPause").onclick = () => { playing = !playing; run(); };
  $("tipHide").onclick = () => { clearInterval(timer); box.hidden = true; try { sessionStorage.setItem(KEY, "1"); } catch (e) { /* fine */ } };
  draw(); run(); box.hidden = false;
})(typeof self !== "undefined" ? self : this);
