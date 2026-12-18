// Agent monitor for the "yp-cyberpunk" layout: every agent as a card, most urgent
// first (blocked > error > done > working > idle), with its space, title and how long
// it has been in that state. Sub-agents without a pane (started with `hc run`)
// get cards too. Click a card to jump to its pane, or peek a sub-agent.

import { View, div, svg, image } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { agents, terminals, spaces, knownAgents, run, theme, setAgentOrder } from "herdr";

// "error" is ours: Herdr folds an agent's error into blocked, and the raw
// report tells them apart (a turn that failed, e.g. on a usage limit).
const RANK = { blocked: 4, error: 3, done: 2, working: 1, idle: 0 };
// What a blocked agent waits for, from its own report's kind.
const WAIT = { question: "▲ QUESTION", permission: "▲ PERMIT", auth: "▲ AUTH" };
// Latin headings and status words only; Japanese stays in the UI font.
const HUD = "Rajdhani";
// Small subtitles beside the headings. null shows none; "ja" shows Japanese ones.
const SUBTITLES = null;
const SUB = {
  ja: { monitor: "エージェント監視", alert: "操作待ち", error: "エラーで停止（上限など）", standby: "待機中", history: "作業履歴" },
}[SUBTITLES] ?? {};

// The program's icon from the app's program table: a one-color glyph or a picture.
function icon(p, size, color) {
  if (!p?.icon) return null;
  return p.tint ? svg(p.icon).size(size).flex_none().text_color(color) : image(p.icon).w(size).h(size).flex_none();
}

// When the state changed, as a clock time: "HH:MM" today, "M/D HH:MM" before.
function stamp(ms) {
  if (!ms) return "";
  const d = new Date(ms);
  const hm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return d.toDateString() === new Date().toDateString() ? hm : `${d.getMonth() + 1}/${d.getDate()} ${hm}`;
}

// A sub-agent reports a raw word: its done is its parent's news, so it shows as idle.
function kidStatus(s) {
  return s === "done" ? "idle" : RANK[s] === undefined ? "idle" : s;
}

export default class CmdMonitor extends View {
  init(_props, cx) {
    // Each terminal's last state and when it changed (ms), kept across restarts.
    this.changed = JSON.parse(localStorage.getItem("changed") ?? "{}");
    // Titles agents have had, per space, newest first: { space, title, at }.
    this.history = JSON.parse(localStorage.getItem("history") ?? "[]");
    this.seen = new Set();
    this.errorSplit = localStorage.getItem("errorSplit") === "1";
    // Agent names, lower-cased: a tab Herdr 0.1.18 named after its agent shows its number, as in the top bar.
    this.agentNames = new Set();
    cx.spawn(async (cx) => {
      const list = await knownAgents().catch(() => []);
      for (const a of list) for (const s of [a.name, a.key]) if (s) this.agentNames.add(s.toLowerCase());
      cx.notify();
    });
    cx.timer.every(30000, (cx) => cx.notify());
  }

  // Keep each new title once per space, with when it first showed up. Titles
  // that only name the program or the space say nothing about the work.
  record(list) {
    const now = Date.now();
    let dirty = false;
    for (const a of list) {
      const title = (a.title ?? "").trim();
      // The terminal's own address ("t8r"), a path or "user@host" is no work title either.
      const plain = [a.program?.name, a.program?.key, a.space_name, a.address].map((s) => (s ?? "").toLowerCase());
      const shellish = /^[~/]|^[A-Za-z]:\\/.test(title.replace(/^[^\p{L}\p{N}~/]+/u, "")) || title.includes("@");
      if (!title || shellish || plain.includes(title.toLowerCase())) continue;
      // `seen` also covers titles already cut by the cap, so they aren't added again.
      const key = `${a.space}\t${title}`;
      if (this.seen.has(key)) continue;
      this.seen.add(key);
      if (this.history.some((h) => h.space === a.space && h.title === title)) continue;
      this.history.unshift({ space: a.space, title, at: now });
      dirty = true;
    }
    const kept = this.history.filter((h) => now - h.at < 90 * 86400000).slice(0, 300);
    if (!dirty && kept.length === this.history.length) return;
    this.history = kept;
    localStorage.setItem("history", JSON.stringify(this.history));
  }

  track(items) {
    const now = Date.now();
    let dirty = false;
    for (const it of items) {
      // Done and idle count as one: looking at a finished agent turns done into idle.
      const s = it.status === "done" ? "idle" : it.status;
      const prev = this.changed[it.address];
      if (prev?.s === s) continue;
      // Saved before errors had their own word, an error was "blocked": keep its time once.
      const relabel = !this.errorSplit && prev?.s === "blocked" && s === "error";
      this.changed[it.address] = { s, at: relabel ? prev.at : now };
      dirty = true;
    }
    if (!this.errorSplit) { this.errorSplit = true; localStorage.setItem("errorSplit", "1"); }
    if (!dirty) return;
    const listed = new Set(items.map((it) => it.address));
    for (const [k, c] of Object.entries(this.changed)) if (!listed.has(k) && now - c.at > 30 * 86400000) delete this.changed[k];
    localStorage.setItem("changed", JSON.stringify(this.changed));
  }

  render() {
    const t = theme();
    const list = agents();
    const listed = new Set(list.map((a) => a.address));
    const byAddr = new Map(list.map((a) => [a.address, a]));
    const terms = terminals();
    const reports = new Map(terms.map((k) => [k.address, k.report]));
    // Names of known and running agents: a tab saved under one shows its number.
    const agentNames = new Set(this.agentNames);
    for (const a of list) for (const s of [a.program?.name, a.program?.key]) if (s) agentNames.add(s.toLowerCase());
    const items = list.map((a) => ({
      address: a.address, focused: a.focused, seq: a.seq, program: a.program,
      status: a.status === "blocked" && reports.get(a.address)?.state === "error" ? "error" : a.status,
      kind: reports.get(a.address)?.kind ?? null,
      // When the agent itself reported the change (Herdr 0.1.19+), so it holds
      // across windows and machines. Missing: fall back to when this mod saw it.
      since: a.since ?? null,
      where: `${a.space_name} · ${a.tab_name && !agentNames.has(a.tab_name.toLowerCase()) ? a.tab_name : a.tab_index}`,
      detail: a.title || a.program?.name || a.address,
      open: () => run("pane.focus", { pane: a.pane }),
    }));
    for (const k of terms) {
      if (k.state !== "live" || !k.parent || listed.has(k.address)) continue;
      const parent = byAddr.get(k.parent);
      items.push({
        address: k.address, status: kidStatus(k.status), kind: k.report?.kind ?? null, focused: false, seq: parent?.seq ?? 0, program: k.program,
        where: `↳ ${parent ? parent.space_name : k.parent} · ${k.name || k.template || k.program?.name || k.address}`,
        detail: k.program?.name || k.address,
        open: () => run("terminal.peek", { terminal: k.address }),
      });
    }
    this.track(items);
    items.sort((x, y) => (RANK[y.status] ?? 0) - (RANK[x.status] ?? 0) || y.seq - x.seq);
    setAgentOrder(items.filter((it) => listed.has(it.address)).map((it) => it.address));

    const when = (it) => it.since ?? this.changed[it.address]?.at;
    // An error shares the waiting red, but outlined and without the stripes.
    const color = (status) => (status === "error" ? t.blocked : status === "working" || status === "blocked" || status === "done" ? t[status] : t.dim);
    // Fixed width so the space names line up whatever the word's length.
    const badge = (status, kind) => {
      const word = status === "blocked" ? WAIT[kind] ?? "▲ ALERT"
        : { working: "◢ EXECUTING", error: "■ ERROR", done: "◢ COMPLETE" }[status] ?? "◇ STANDBY";
      const base = div().w(88).flex_none().flex().justify_center().font_family(HUD).text_size(12.5).font_bold().border(1).border_color(color(status));
      return status === "working" || status === "blocked"
        ? base.bg(color(status)).text_color(t.background).child(word)
        : base.text_color(color(status)).child(word);
    };

    const card = (it) => h_flex().id(`mon-${it.address}`).flex_none().items_stretch()
      .bg(it.focused ? t.selected : t.background)
      .border(1).border_color(it.focused ? t.accent : it.status === "blocked" ? t.blocked : t.border)
      .hover((s) => s.bg(t.hover))
      .on_click(it.open)
      // A waiting agent gets yellow-and-black hazard stripes; the others a thin bar.
      .child(it.status === "blocked"
        // absolute: the 400px image must not set the card's height, only fill it.
        ? div().relative().w(10).h_full().flex_none().overflow_hidden().child(image("mods/yp-cyberpunk-monitor/stripe.png").absolute().top(0).left(0).w(10).h(400))
        : div().w(3).flex_none().bg(color(it.status)))
      .child(v_flex().flex_1().min_w(0).gap(4).py(8).px(10)
        .child(h_flex().gap(8).items_center()
          .child(badge(it.status, it.kind))
          .when(Boolean(it.program?.icon), (el) => el.child(icon(it.program, 16, t.foreground)))
          .child(div().flex_1().min_w(0).truncate().text_size(12.5).font_bold().text_color(t.foreground).child(it.where.toUpperCase()))
          .child(div().flex_none().text_size(11.5).font_semibold().text_color(t.dim).child(stamp(when(it)))))
        .child(h_flex().gap(6).min_w(0)
          .child(div().flex_none().text_size(12).text_color(t.dim).child("//"))
          .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.muted).child(it.detail))));

    // An idle agent folds to one line: which agent, where, its title, when. The title stays.
    const row = (it) => h_flex().id(`mon-${it.address}`).flex_none().h(24).gap(8).px(8).items_center()
      .bg(it.focused ? t.selected : t.background)
      .border(1).border_color(it.focused ? t.accent : t.background)
      .hover((s) => s.bg(t.hover))
      .on_click(it.open)
      .child(it.program?.icon ? icon(it.program, 14, t.muted) : div().flex_none().text_size(11).text_color(t.dim).child("◇"))
      .child(div().w(112).flex_none().truncate().text_size(11.5).font_semibold().text_color(t.muted).child(it.where.toUpperCase()))
      .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.muted).child(it.detail))
      .child(div().flex_none().text_size(11).text_color(t.dim).child(stamp(when(it))));
    const active = items.filter((it) => it.status !== "idle");
    const idle = items.filter((it) => it.status === "idle");

    this.record(list);
    const space = spaces().find((s) => s.active);
    const past = this.history.filter((h) => h.space === space?.id);
    const entry = (h, i) => h_flex().id(`hist-${i}`).flex_none().gap(8).min_w(0).py(2).items_center()
      .child(div().w(76).flex_none().text_size(11.5).font_semibold().text_color(t.dim).child(stamp(h.at)))
      .child(div().flex_none().text_size(12).text_color(t.dim).child("//"))
      .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.muted).child(h.title));

    const blocked = items.filter((it) => it.status === "blocked").length;
    const errors = items.filter((it) => it.status === "error").length;
    return v_flex().size_full().min_h(0).gap(8)
      .child(h_flex().flex_none().gap(8).px(2).pt(2).items_center()
        .child(div().font_family(HUD).text_size(17).font_bold().text_color(t.accent).child("AGENT MONITOR"))
        .when(Boolean(SUB.monitor), (el) => el.child(div().text_size(10.5).text_color(t.dim).child(`// ${SUB.monitor}`)))
        .child(div().flex_1().h(1).bg(t.border))
        .child(div().font_family(HUD).text_size(12).font_semibold().text_color(t.dim).child(`${active.length} ACT · ${idle.length} STBY`)))
      .when(blocked > 0, (el) => el.child(h_flex().flex_none().px(2).gap(6).items_baseline()
        .child(div().font_family(HUD).text_size(13).font_bold().text_color(t.blocked).child(`▲ ${blocked} ALERT`))
        .when(Boolean(SUB.alert), (el) => el.child(div().text_size(10.5).text_color(t.blocked).child(`// ${SUB.alert}`)))))
      .when(errors > 0, (el) => el.child(h_flex().flex_none().px(2).gap(6).items_baseline()
        .child(div().font_family(HUD).text_size(13).font_bold().text_color(t.blocked).child(`■ ${errors} ERROR`))
        .when(Boolean(SUB.error), (el) => el.child(div().text_size(10.5).text_color(t.blocked).child(`// ${SUB.error}`)))))
      .child(v_flex().id("mon-list").flex_1().min_h(0).gap(6).overflow_y_scrollbar().children(active.map(card))
        .when(idle.length > 0, (el) => el
          .child(h_flex().flex_none().pt(2).px(2).gap(6).items_baseline()
            .child(div().font_family(HUD).text_size(12).font_bold().text_color(t.dim).child("STANDBY"))
            .when(Boolean(SUB.standby), (el) => el.child(div().text_size(10).text_color(t.dim).child(`// ${SUB.standby}`))))
          .child(v_flex().flex_none().gap(2).children(idle.map(row))))
        .when(items.length === 0, (el) => el.child(div().p(8).text_size(12).text_color(t.dim).child("NO AGENTS"))))
      .child(h_flex().flex_none().gap(8).px(2).pt(4).items_center()
        .child(div().flex_none().font_family(HUD).text_size(17).font_bold().text_color(t.ansi2).child("HISTORY"))
        .when(Boolean(SUB.history), (el) => el.child(div().flex_none().text_size(10.5).text_color(t.dim).child(`// ${SUB.history}`)))
        .child(div().flex_none().max_w(150).truncate().text_size(12).font_semibold().text_color(t.ansi2).child(`// ${(space?.name ?? "").toUpperCase()}`))
        .child(div().flex_1().h(1).bg(t.border)))
      .child(v_flex().id("mon-history").flex_none().h(140).px(2).overflow_y_scrollbar().children(past.map(entry))
        .when(past.length === 0, (el) => el.child(div().py(2).text_size(12).text_color(t.dim).child("NO RECORDS YET"))))
      // Room for Herdr's own toasts, which show at the bottom right over this column.
      .child(div().flex_none().h(64));
  }
}
