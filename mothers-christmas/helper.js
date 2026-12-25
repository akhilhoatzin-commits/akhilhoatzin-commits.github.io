// Mrs. Claus, the peacemaker in the family chat.
//
// She reads the mood here, on the device. The messages themselves are NEVER sent
// to Gemini: Google's free tier may be read by people and used to improve its
// products. Gemini only gets fixed labels, such as "topic: chores, tone: blaming".
// With no key, or if Gemini can't be reached, she uses the built-in messages below.
const MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];

const STRONG = [/\bhate (you|this|it when you)\b/, /\bshut up\b/, /\b(screw|f+u+c+k+) you\b/, /\bgo to hell\b/, /\b(fed up|sick of|sick and tired|had enough)\b/, /\bdivorce\b/, /\bleave me alone\b/, /\b(done|finished) (with (you|this)|talking)\b/, /\byou('re| are) (being )?(so |such an? |just |really )?(selfish|lazy|ridiculous|unbelievable|impossible|stupid|crazy|rude|mean|pathetic|useless|liar|jerk|idiot|childish|dramatic)\b/];
const SIGNS = {
  'sweeping words like always and never': /\byou (always|never)\b|\bevery (single )?time\b|\bas usual\b/,
  'blaming': /\b(your|ur) fault\b|\bblam(e|ing)\b|\bbecause of you\b|\bwhy (don'?t|didn'?t|can'?t|won'?t|do|did) you\b|\bi told you\b/,
  'feeling unheard': /\b(not|never|don'?t|won'?t|didn'?t) (even )?(listen|listening|care|hear|understand|help)\b|\bignor(e|ed|ing)\b/,
  'shutting down': /\bwhatever\b|^fine[.!]*$|\bforget it\b|\bnever mind\b|\bi don'?t care\b|\bdon'?t (talk|speak) to me\b/,
  'frustration': /\b(angry|mad at|furious|annoyed|annoying|frustrat\w+|upset|unfair|not fair|ugh+|unbelievable|seriously)\b|\bstop (it|yelling|telling|blaming|acting|doing)\b|\bcalm down\b/,
};
const WARM = /\b(love you|lol|haha+|thank(s| you)|sorry|just kidding|jk|joking)\b|[❤😂🤣😘🥰😊]/u;
const TOPICS = {
  'chores and housework': /\b(dish(es)?|laundry|clean(ed|ing)?|chores?|trash|garbage|mess(y)?|vacuum|tidy|housework)\b/, 'money': /\b(money|spen[dt]|spending|bills?|budget|expensive|afford|credit card|bought)\b/,
  'being on time': /\b(late|on time|waiting|hours?|minutes)\b/, 'the kids': /\b(kids?|children|homework|bedtime|school)\b/, 'holiday plans': /\b(christmas|gifts?|presents?|party|guests?|holiday|tree|decorat\w+|wrap(ping)?)\b/,
  'relatives': /\b(your|my) (mother|father|mom|dad|parents|sister|brother|family)\b|\bin-?laws?\b/, 'cooking and meals': /\b(dinner|cook(ed|ing)?|lunch|kitchen|food)\b/, 'phones and attention': /\b(phone|tv|screen|scrolling)\b/, 'work': /\b(work(ing)?|job|office|meeting)\b/, 'driving and travel': /\b(driv(e|ing)|car|traffic|flight|trip)\b/,
};
// Too serious for a chat helper. These never go anywhere; she steps back and points to real help.
const DANGER = /\b(going to|gonna|will|'ll|want to|wanna) (hurt|hit|kill|beat|slap) (you|him|her|them|myself|me)\b|\bkill(ing)? myself\b|\bend my life\b|\bwant to die\b|\b(scared|afraid|terrified) of you\b|\byou (hit|slapped|choked|pushed|threatened) me\b|\bdon'?t hit me\b/;

export function readMood(list) {
  let heat = 0, hot = 0; const signs = new Set(), topics = new Set(), who = new Set(); let danger = false;
  for (const m of list) {
    const t = m.text.toLowerCase().replace(/[’‘]/g, "'"); let n = 0;
    if (DANGER.test(t)) danger = true;
    for (const r of STRONG) if (r.test(t)) { n += 3; signs.add('harsh words'); }
    for (const [name, r] of Object.entries(SIGNS)) if (r.test(t)) { n += 1.5; signs.add(name); }
    if ((m.text.match(/\b[A-Z]{3,}\b/g) ?? []).length > 1) { n += 1.5; signs.add('raised voices'); }
    if (/[!?]{2,}/.test(t)) n += .75;
    if (WARM.test(t)) n -= 1.5;
    for (const [name, r] of Object.entries(TOPICS)) if (r.test(t)) topics.add(name);
    if (n > 0) { heat += n; if (n >= 1.5) { hot++; who.add(m.from); } }
  }
  return { danger, tense: heat >= 4 && hot >= 2, level: heat >= 10 ? 'very heated' : heat >= 4 ? 'tense' : 'calm or mildly tense', signs: [...signs], topics: [...topics].slice(0, 2), both: who.size > 1 };
}

export const SAFETY = 'This sounds more serious than a chat helper can handle, so please pause here. If anyone feels unsafe or might get hurt, call 911. You can also call or text 988 at any hour to talk with someone.';

const OPEN = ['Let’s slow down for a moment, dears.', 'This sounds hard for both of you.', 'I can hear that this matters to both of you.', 'Let’s all take one slow breath.'];
const FIRST = ['Before the next reply, try saying back what you just heard, starting with “It sounds like you feel…”', 'Try one sentence each that starts with “I feel” and ends with “what would help me is…”', 'Each of you could name one thing the other has right. A small one counts.', 'Pick just one thing to sort out today. The rest can wait its turn.', 'If something came out sharper than you meant, it’s fine to write “Can I try that again?”'];
const LATER = ['A real break would help now. Take at least 20 minutes, do something calming, and agree on a time to come back to this.', 'When we’re this worked up, it’s hard to hear each other. Pause for 20 minutes or more, then start again gently.', 'This may go better in person, with a warm drink, once you’ve both had some time to settle.'];
const some = a => a[Math.floor(Math.random() * a.length)];
const builtIn = (mood, again) => [some(OPEN), mood.topics.length && !again ? `It sounds like ${mood.topics[0]} may be weighing on you both.` : '', some(again || mood.level === 'very heated' ? LATER : FIRST)].filter(Boolean).join(' ');

async function ask(key, prompt, contents = [{ role: 'user', parts: [{ text: prompt }] }]) {
  let last = 0;
  for (const model of MODELS) {
    let r; try { r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify({ contents }), signal: AbortSignal.timeout(20000) }); } catch { last = 0; continue; }
    last = r.status; if (r.status === 400 || r.status === 401 || r.status === 403) break;
    if (!r.ok) continue;
    const text = ((await r.json()).candidates?.[0]?.content?.parts ?? []).filter(p => !p.thought).map(p => p.text ?? '').join('').trim(); if (text) return { text };
  }
  return { error: last };
}
// A normal back-and-forth with Gemini, for the Apps tablet on Mama's page
export const converse = (key, talk) => ask(key, '', talk.map((m, i) => ({ role: m.role, parts: [{ text: (i ? '' : 'Answer briefly, in plain text without Markdown.\n\n') + m.text }] })));
export const checkKey = key => ask(key, 'Reply with the single word: ready');

export async function peaceMessage(key, mood, again) {
  if (mood.danger) return { text: SAFETY, serious: true };
  if (key) {
    const { text } = await ask(key, `You are Mrs. Claus, a warm AI peacemaker in a private chat between two parents. You can't see their messages, only this summary made on their device.
Tone: ${mood.level}. Signs noticed: ${mood.signs.join(', ') || 'none in particular'}. Likely topic: ${mood.topics.join(' and ') || 'unknown'}. Tension is coming from: ${mood.both ? 'both people' : 'unclear, do not single anyone out'}. You have ${again ? 'already stepped in recently and it is still tense' : 'not stepped in yet'}.
Write one message to both of them that helps lower the tension. Rules:
- At most 50 words, plain text, no quotation of what they said, no emoji, no lists.
- Never take sides, blame, diagnose, joke about the problem, or say who is right. Do not pretend to know details.
- Briefly acknowledge that both of them care about this, then give exactly one small step.
- ${again || mood.level === 'very heated' ? 'The step: a break of at least 20 minutes doing something calming, with an agreed time to come back.' : 'The step: a gentler restart, such as "I feel... what would help me is...", repeating back what they heard, or naming one thing the other has right.'}
Return only the message.`);
    if (text && text.length < 500) return { text: text.replace(/^["“]|["”]$/g, '') };
  }
  return { text: builtIn(mood, again) };
}
