// Word Pop: Definition online play. The rules live here; src/index.js connects them to Cloudflare.
// The same file runs in the local test server, so what is tested is what is deployed.

import DATA from "./words.js";

const WORDS = DATA.map(l => ["a", "n", "v"].flatMap(p => l[p].map(([w, d]) => [w, d, p])));
const STOP = new Set("very extremely with without from that into over something someone others having being able easily full lacking great more than much about deeply highly quickly what when used made make done".split(" "));
const stems = d => d.toLowerCase().split(/[^a-z]+/).filter(t => t.length >= 4 && !STOP.has(t)).map(t => t.slice(0, 4));
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export const CHOICES = [3, 4, 4, 5];
export const MODES = {
  "1v1": { label: "1 on 1", size: 2, min: 2, teams: false },
  "2v2": { label: "2 on 2", size: 4, min: 4, teams: true },
  "ffa": { label: "Up to 4", size: 4, min: 2, teams: false },
};
export const RULES = {
  roundMs: 15000,      // time to answer each word
  revealMs: 3800,      // time the answer stays on screen
  maxMiss: 3,          // misses before a player is out
  target: 10,          // points to win (1 on 1, up to 4)
  teamTarget: 15,      // points to win for a team (both players' points added)
  startWaitMs: 12000,  // a found game starts even if someone never shows up (when enough are there)
  ffaQueueMs: 20000,   // "up to 4" starts with 2 or 3 players after this long in the queue
};
const TEAM_NAMES = ["Red team", "Blue team"];

export const cleanName = n => (String(n || "").replace(/[<>&"'`]/g, "").replace(/\s+/g, " ").trim().slice(0, 12)) || "Player";
export const validMode = m => Object.prototype.hasOwnProperty.call(MODES, m) ? m : "1v1";
export const validLevel = l => { l = Number(l); return [0, 1, 2, 3].includes(l) ? l : 0; };
const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const newCode = (len = 5) => Array.from({ length: len }, () => CODE_LETTERS[Math.floor(Math.random() * CODE_LETTERS.length)]).join("");

// One word, with wrong answers chosen the same way as the game on the phone.
function makeRound(level, deck) {
  const list = WORDS[level];
  const [word, def, pos] = deck.pop();
  const mine = new Set(stems(def));
  const fits = shuffle(list.filter(w => w[0] !== word && w[2] === pos && !stems(w[1]).some(t => mine.has(t))));
  const decoys = fits.slice(0, 14).sort((x, y) => Math.abs(x[1].length - def.length) - Math.abs(y[1].length - def.length))
    .slice(0, CHOICES[level] - 1).map(w => w[1]);
  const choices = shuffle([def, ...decoys]);
  return { word, def, choices, correct: choices.indexOf(def) };
}

/* ---------------- one game room ---------------- */
export class RoomGame {
  constructor({ code, mode, level, size, quick, onEmpty }) {
    this.code = code;
    this.mode = validMode(mode);
    this.level = validLevel(level);
    this.cfg = MODES[this.mode];
    this.need = Math.min(this.cfg.size, Math.max(this.cfg.min, Number(size) || this.cfg.size));
    this.quick = !!quick;
    this.onEmpty = onEmpty || (() => {});
    this.players = [];        // {id, name, conn, team, score, strikes, out, gone}
    this.state = "lobby";     // lobby -> playing -> over
    this.hostId = null;
    this.nextId = 1;
    this.n = 0;
    this.deck = shuffle(WORDS[this.level].slice());
    this.timers = new Set();
    this.round = null;
    if (this.quick) this.later(() => this.quickStartCheck(), RULES.startWaitMs);
  }

  later(fn, ms) { const t = setTimeout(() => { this.timers.delete(t); fn(); }, ms); this.timers.add(t); return t; }
  cancel(t) { if (t) { clearTimeout(t); this.timers.delete(t); } }
  stopAll() { for (const t of this.timers) clearTimeout(t); this.timers.clear(); }

  send(p, msg) { if (p && !p.gone && p.conn) p.conn.send(msg); }
  broadcast(msg) { for (const p of this.players) this.send(p, msg); }
  publicPlayers() {
    return this.players.map(p => ({ id: p.id, name: p.name, team: p.team, score: p.score, strikes: p.strikes, out: p.out, gone: p.gone }));
  }
  teamTotals() {
    if (!this.cfg.teams) return null;
    return [0, 1].map(t => {
      const ps = this.players.filter(p => p.team === t);
      return { name: TEAM_NAMES[t], score: ps.reduce((s, p) => s + p.score, 0), out: ps.length > 0 && ps.every(p => p.out) };
    });
  }
  lobbyMsg(p) {
    return { t: "lobby", code: this.code, mode: this.mode, level: this.level, quick: this.quick, need: this.need,
      min: this.cfg.min, you: p.id, host: this.hostId, players: this.publicPlayers() };
  }

  join(conn, name) {
    if (this.state !== "lobby") { conn.send({ t: "error", msg: "That game has already started." }); conn.close(); return null; }
    if (this.players.length >= this.need) { conn.send({ t: "error", msg: "That game is full." }); conn.close(); return null; }
    const p = { id: this.nextId++, name: cleanName(name), conn, team: null, score: 0, strikes: 0, out: false, gone: false };
    if (this.cfg.teams) {
      const red = this.players.filter(x => x.team === 0).length, blue = this.players.filter(x => x.team === 1).length;
      p.team = red <= blue ? 0 : 1;
    }
    this.players.push(p);
    if (!this.hostId) this.hostId = p.id;
    conn.player = p;
    for (const q of this.players) this.send(q, this.lobbyMsg(q));
    if (this.players.length >= this.need) this.start();
    return p;
  }

  // a found game where someone never connected: start with who is here if that is enough, else send everyone back to search
  quickStartCheck() {
    if (this.state !== "lobby") return;
    const here = this.players.filter(p => !p.gone);
    if (here.length >= this.cfg.min) { this.need = here.length; this.start(); }
    else { this.broadcast({ t: "cancelled", msg: "Someone didn't connect. Searching again…" }); this.end(true); }
  }

  message(conn, m) {
    const p = conn.player; if (!p || !m || typeof m !== "object") return;
    if (m.t === "start" && this.state === "lobby" && p.id === this.hostId && this.players.length >= this.cfg.min) {
      this.need = this.players.length; this.start();
    } else if (m.t === "answer") this.answer(p, m);
  }

  leave(conn) {
    const p = conn.player; if (!p || p.gone) return;
    p.gone = true;
    if (this.state === "lobby") {
      this.players = this.players.filter(x => x !== p);
      if (!this.players.length) return this.end(true);
      if (this.hostId === p.id) this.hostId = this.players[0].id;
      for (const q of this.players) this.send(q, this.lobbyMsg(q));
      return;
    }
    if (this.state === "playing") {
      p.out = true;
      this.broadcast({ t: "left", id: p.id, name: p.name });
      if (this.round && !this.round.answers.has(p.id)) this.round.answers.set(p.id, null);
      if (this.checkEnd()) return;
      this.maybeFinishRound();
    }
    if (this.players.every(x => x.gone)) this.end(true);
  }

  start() {
    if (this.state !== "lobby") return;
    this.state = "playing";
    this.broadcast({ t: "start", mode: this.mode, level: this.level, target: this.cfg.teams ? RULES.teamTarget : RULES.target,
      maxMiss: RULES.maxMiss, roundMs: RULES.roundMs, players: this.publicPlayers(), teams: this.teamTotals() });
    this.later(() => this.nextRound(), 1500);
  }

  nextRound() {
    if (this.state !== "playing") return;
    if (!this.deck.length) this.deck = shuffle(WORDS[this.level].slice());
    const r = makeRound(this.level, this.deck);
    this.n++;
    this.round = { ...r, n: this.n, answers: new Map(), firstOk: null, timer: null };
    this.round.timer = this.later(() => this.finishRound(), RULES.roundMs + 600);
    for (const p of this.players) {
      if (p.out && !p.gone) this.send(p, { t: "round", n: this.n, word: r.word, choices: r.choices, ms: RULES.roundMs, watching: true });
      else this.send(p, { t: "round", n: this.n, word: r.word, choices: r.choices, ms: RULES.roundMs });
    }
  }

  answer(p, m) {
    const r = this.round;
    if (this.state !== "playing" || !r || m.n !== r.n || p.out || r.answers.has(p.id)) return;
    const i = Number(m.i);
    const ok = i === r.correct;
    r.answers.set(p.id, Number.isInteger(i) ? i : null);
    if (ok && r.firstOk === null) r.firstOk = p.id;
    this.send(p, { t: "ack", n: r.n, ok, fast: ok && r.firstOk === p.id });
    this.broadcast({ t: "answered", n: r.n, id: p.id });
    this.maybeFinishRound();
  }

  maybeFinishRound() {
    const r = this.round; if (!r) return;
    const active = this.players.filter(p => !p.out);
    if (active.every(p => r.answers.has(p.id))) this.finishRound();
  }

  finishRound() {
    const r = this.round; if (!r || this.state !== "playing") return;
    this.round = null; this.cancel(r.timer);
    const answers = [];
    for (const p of this.players) {
      if (p.out && !r.answers.has(p.id)) continue;           // already out before this word
      const i = r.answers.has(p.id) ? r.answers.get(p.id) : null;
      const ok = i === r.correct;
      const fast = ok && r.firstOk === p.id;
      if (ok) p.score += fast ? 2 : 1;
      else if (!p.gone) { p.strikes++; if (p.strikes >= RULES.maxMiss) p.out = true; }
      answers.push({ id: p.id, i, ok, fast, timedOut: i === null });
    }
    this.broadcast({ t: "result", n: r.n, word: r.word, def: r.def, correct: r.correct, answers,
      players: this.publicPlayers(), teams: this.teamTotals() });
    if (this.checkEnd(true)) return;
    this.later(() => this.nextRound(), RULES.revealMs);
  }

  // Works out whether someone has won. afterReveal waits so the last answer can be seen first.
  checkEnd(afterReveal) {
    let winner = null;
    if (this.cfg.teams) {
      const t = this.teamTotals();
      const reached = [0, 1].filter(i => t[i].score >= RULES.teamTarget);
      const alive = [0, 1].filter(i => !t[i].out);
      if (reached.length) winner = reached.length === 2 ? (t[0].score === t[1].score ? { kind: "draw" } : { kind: "team", team: t[0].score > t[1].score ? 0 : 1 }) : { kind: "team", team: reached[0] };
      else if (alive.length === 1) winner = { kind: "team", team: alive[0], last: true };
      else if (alive.length === 0) winner = t[0].score === t[1].score ? { kind: "draw" } : { kind: "team", team: t[0].score > t[1].score ? 0 : 1 };
      if (winner && winner.kind === "team") winner.name = TEAM_NAMES[winner.team];
    } else {
      const reached = this.players.filter(p => p.score >= RULES.target).sort((a, b) => b.score - a.score);
      const alive = this.players.filter(p => !p.out);
      const best = ps => { const s = ps.slice().sort((a, b) => b.score - a.score); return s.length > 1 && s[0].score === s[1].score ? { kind: "draw" } : { kind: "player", id: s[0].id, name: s[0].name }; };
      if (reached.length) winner = best(reached);
      else if (alive.length === 1) winner = { kind: "player", id: alive[0].id, name: alive[0].name, last: true };
      else if (alive.length === 0) winner = best(this.players);
    }
    if (!winner) return false;
    const finish = () => {
      if (this.state !== "playing") return;
      this.state = "over";
      this.broadcast({ t: "over", winner, players: this.publicPlayers(), teams: this.teamTotals() });
      this.later(() => this.end(false), 1500);
    };
    if (afterReveal) this.later(finish, RULES.revealMs - 800); else finish();
    return true;
  }

  end(silent) {
    this.state = "over"; this.stopAll();
    for (const p of this.players) { p.gone = true; try { p.conn && p.conn.close(); } catch (e) {} }
    this.players = [];
    this.onEmpty();
  }
}

/* ---------------- finding opponents ---------------- */
export class Matchmaker {
  constructor() {
    this.queues = new Map();   // "mode:level" -> [{conn, name, since}]
    this.timer = null;
  }
  key(mode, level) { return validMode(mode) + ":" + validLevel(level); }

  join(conn, { mode, level, name }) {
    mode = validMode(mode); level = validLevel(level);
    const k = this.key(mode, level);
    const q = this.queues.get(k) || [];
    q.push({ conn, name: cleanName(name), since: Date.now(), mode, level });
    this.queues.set(k, q);
    conn.queueKey = k;
    this.update(k);
    this.tick();
    if (!this.timer) this.timer = setInterval(() => this.tick(), 2000);
  }

  leave(conn) {
    const k = conn.queueKey; if (!k) return;
    const q = (this.queues.get(k) || []).filter(e => e.conn !== conn);
    if (q.length) this.queues.set(k, q); else this.queues.delete(k);
    this.update(k);
    if (!this.queues.size && this.timer) { clearInterval(this.timer); this.timer = null; }
  }

  update(k) {
    const q = this.queues.get(k) || [];
    const [mode] = k.split(":");
    for (const e of q) e.conn.send({ t: "queue", waiting: q.length, need: MODES[mode].size, min: MODES[mode].min });
  }

  tick() {
    for (const [k, q] of [...this.queues]) {
      const [mode, level] = k.split(":"); const cfg = MODES[mode];
      while (q.length >= cfg.size) this.match(q.splice(0, cfg.size), mode, level);
      // "up to 4": don't keep 2 or 3 people waiting forever
      if (cfg.size > cfg.min && q.length >= cfg.min && Date.now() - q[0].since >= RULES.ffaQueueMs) this.match(q.splice(0, q.length), mode, level);
      if (!q.length) this.queues.delete(k); else this.update(k);
    }
    if (!this.queues.size && this.timer) { clearInterval(this.timer); this.timer = null; }
  }

  match(group, mode, level) {
    const room = newCode(6);
    for (const e of group) {
      e.conn.queueKey = null;
      e.conn.send({ t: "matched", room, mode, level: Number(level), size: group.length });
      try { e.conn.close(); } catch (x) {}
    }
  }
}
