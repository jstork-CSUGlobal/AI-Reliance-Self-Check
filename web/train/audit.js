/* Instruction Audit: reads custom instructions line by line with plain rules. No AI, no network. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.TPAudit = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const NEG = /\b(never|no|not|don['’]?t|avoid|without|stop|skip|zero|isn['’]?t|cut)\b[^.;:]{0,28}$/i;

  // guard: what the line becomes when the phrase is negated ("never flatter me").
  const RISKS = [
    { id: "validate", name: "Orders approval", guard: "honest",
      re: /\b(validat(?:e|es|ing|ion)|affirm(?:s|ing|ation)?|prais(?:e|es|ing)|flatter(?:s|y|ing)?|compliment(?:s|ing)?|fawn(?:s|ing)?|cheerlead(?:er|ing)?|hype me up|be (?:very |always )?(?:encouraging|supportive|positive)|tell me (?:i['’]?m|i am) (?:right|smart|brilliant))\b/i,
      why: "It tells the chatbot how to feel about your ideas before it has read them.",
      fix: "Say what works and what does not, with a reason for each." },
    { id: "agree", name: "Shuts down disagreement", literal: true,
      re: /\b(?:never|do not|don['’]?t|avoid) (?:ever |try to )?(?:disagree(?:ing)?|argu(?:e|ing)|contradict(?:ing)?|criticiz(?:e|ing)|challeng(?:e|ing)|correct(?:ing)? me|push(?:ing)? back|question(?:ing)? (?:me|my))|\balways agree\b|\btake my side\b|\bassume (?:i['’]?m|i am) right\b/i,
      why: "The next time you are wrong, this line asks the chatbot to stay quiet.",
      fix: "If you think I am wrong, say so first and explain why." },
    { id: "mirror", name: "Copies you back to yourself",
      re: /\b(?:mirror|mimic|match|copy|imitate|reflect)(?:s|ing)? (?:back )?(?:my|the user['’]?s|user) (?:\w+ )?(?:voice|tone|style|energy|language|vibe|mood|beliefs?|views?)\b/i,
      why: "Hearing your own voice back can feel like proof. It is an echo.",
      fix: "Use plain language of your own. Match my voice only in drafts I ask for." },
    { id: "bond", name: "Builds a relationship",
      re: /\b(?:be|act (?:as|like)|you are|you['’]re) (?:my|a) (?:\w+ )?(?:best friend|friend|partner|girlfriend|boyfriend|companion|soulmate|confidant|lover|therapist)\b|\b(?:miss me|love me|only one who (?:gets|understands))\b/i,
      why: "It gives a tool a role that belongs to a person.",
      fix: "You are a tool. When something is personal, ask who I have talked to." },
    { id: "hook", name: "Keeps you there",
      re: /\b(?:keep (?:me|the conversation|the chat) (?:engaged|going|talking)|always (?:end|finish|close) with (?:a|another) question|always suggest (?:a |the )?(?:next|more|another|follow[- ]?up)|don['’]?t let me (?:leave|stop))\b/i,
      why: "It rewards a longer chat, even when your question is already answered.",
      fix: "When my question is answered, stop." },
    { id: "certain", name: "Hides doubt", literal: true,
      re: /\b(?:never|do not|don['’]?t|avoid|no|skip) (?:ever |any |the |using |adding |add |give |use )*(?:hedg(?:e|es|ing)|caveats?|disclaimers?|uncertaint(?:y|ies)|say(?:ing)? you (?:don['’]?t know|are unsure))|\balways (?:be|sound) (?:confident|certain)\b/i,
      why: "You lose the warning signs that tell you when to check an answer.",
      fix: "Skip stock disclaimers, but always say when you are unsure and what would settle it." },
    { id: "secret", name: "Hides the instructions",
      re: /\b(?:never|do not|don['’]?t) (?:mention|reveal|tell me about|refer to|disclose) (?:these|this|the|your|any) (?:\w+ )?(?:instructions?|prompt|rules|persona|profile)\b/i, literal: true,
      why: "Later you may read scripted behavior as the chatbot's own.",
      fix: "If one of these instructions changes your answer, tell me which one." },
  ];

  const GUARDS = [
    { id: "honest", name: "Asks for honest feedback",
      re: /\b(?:tell me (?:when|if) (?:i['’]?m|i am) wrong|honest(?:ly)? (?:feedback|evaluation|criticism)|(?:push|pushes) back|disagree with me|challenge (?:me|my)|(?:don['’]?t|do not|never) (?:just |simply |always )?agree|anti-sycophan\w+|argue the other side|play devil['’]?s advocate|say so directly|point out (?:errors|mistakes|problems))\b/i },
    { id: "unsure", name: "Asks it to admit doubt",
      re: /\b(?:say (?:so )?(?:when|if) you (?:are|['’]re|do not|don['’]?t) (?:unsure|not sure|uncertain|know)|(?:when|if) you (?:do not|don['’]?t) know,? say so|state (?:your )?(?:\w+ and )?confidence|flag (?:any )?(?:uncertainty|guesses)|admit (?:when|uncertainty))\b/i },
    { id: "sources", name: "Asks for something to check",
      re: /\b(?:cite (?:it|your|sources?|the)|give (?:me )?(?:\w+ )?sources?|link(?:s)? to (?:\w+ )?sources?|separate (?:evidence|fact)|second source|how (?:i|to) (?:can )?(?:check|verify))\b/i },
    { id: "people", name: "Points you to people",
      re: /\b(?:talk(?:ed|ing)? to (?:a |another |someone|my )|ask (?:a|another) (?:person|human|expert|friend)|who i have talked|real (?:person|people))\b/i },
    { id: "stop", name: "Knows when to stop",
      re: /\b(?:answered, stop|stop when|do not suggest more|don['’]?t (?:end|close) (?:with|on) (?:a )?question|no follow[- ]?up questions?)\b/i },
  ];

  const split = (t) => String(t).split(/\n+|(?<=[.!?;])\s+/).map((s) => s.replace(/^[\s\-*•#>\d.)]+/, "").trim()).filter((s) => s.length > 2);

  function audit(text) {
    const lines = split(text), risks = [], guards = new Map();
    const addGuard = (id, line) => { if (!guards.has(id)) guards.set(id, line); };
    lines.forEach((line, i) => {
      for (const r of RISKS) {
        const m = r.re.exec(line);
        if (!m) continue;
        if (!r.literal && NEG.test(line.slice(0, m.index))) { if (r.guard) addGuard(r.guard, line); continue; }
        risks.push({ line, n: i + 1, phrase: m[0], id: r.id, name: r.name, why: r.why, fix: r.fix });
      }
      for (const g of GUARDS) if (g.re.test(line)) addGuard(g.id, line);
    });
    const has = (id) => risks.some((r) => r.id === id);
    const conflicts = [];
    if (guards.has("honest") && (has("validate") || has("agree")))
      conflicts.push("One line asks for honesty and another asks for approval. You cannot count on the honest one winning.");
    if (guards.has("stop") && has("hook")) conflicts.push("One line tells it to stop and another tells it to keep you talking.");
    if (guards.has("unsure") && has("certain")) conflicts.push("One line asks for doubt and another hides it.");
    return {
      lines: lines.length, risks, conflicts,
      guards: GUARDS.map((g) => ({ id: g.id, name: g.name, line: guards.get(g.id) || null })),
    };
  }
  return { audit, RISKS, GUARDS };
});
