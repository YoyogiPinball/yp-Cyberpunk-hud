// "Current job" card for the "yp-cyberpunk" layout: the focused terminal's folder
// and branch. Model, context use, diff and cost stay in Claude Code's own
// status line.

import { View, div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { focused, panes, theme } from "herdr";

export default class CmdJob extends View {
  init(_props, cx) {
    // Focus changes: redraw for the newly focused terminal.
    this.id = null;
    cx.spawn(async (cx) => {
      for (;;) {
        const id = focused()?.terminal ?? null;
        if (id !== this.id) { this.id = id; cx.notify(); }
        await cx.sleep(500);
      }
    });
  }

  render() {
    const t = theme();
    const f = focused();
    const pane = panes().find((p) => p.pane === f?.pane);
    const project = (f?.cwd ?? "").split("/").pop() || "—";
    const branch = pane?.branch;
    // Two lines: the project, then its branch. Each label is as wide as the other.
    const label = (text) => div().w(36).flex_none().font_family("Rajdhani").text_size(13).font_bold().text_color(t.ansi2).child(text);
    // HUD corner brackets in place of a full border.
    const L = 10, W = 2;
    const corner = (vert, horiz) => {
      const el = div().absolute().w(L).h(L).border_color(t.accent);
      const v = vert === "top" ? el.top(0).border_t(W) : el.bottom(0).border_b(W);
      return horiz === "left" ? v.left(0).border_l(W) : v.right(0).border_r(W);
    };

    return v_flex().relative().size_full().px(12).py(8).gap(2).justify_center().bg(t.background)
      .child(corner("top", "left")).child(corner("top", "right"))
      .child(corner("bottom", "left")).child(corner("bottom", "right"))
      .child(h_flex().items_center().min_w(0)
        .child(label("JOB"))
        .child(div().min_w(0).truncate().text_size(16).font_bold().text_color(t.foreground).child(project.toUpperCase())))
      .when(Boolean(branch), (el) => el.child(h_flex().items_center().min_w(0)
        .child(label("GIT"))
        .child(div().min_w(0).truncate().text_size(12.5).font_semibold().text_color(t.ansi2).child(branch))));
  }
}
