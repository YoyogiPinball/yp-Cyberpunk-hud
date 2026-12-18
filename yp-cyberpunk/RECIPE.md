# yp-cyberpunk

A dark HUD-style window for running several AI agents at once. Terminals fill the left, each with a header strip that says what the agent is doing; the right column shows the current project, a monitor card for every agent (the ones waiting on you first) and the machine name. Colors come from the active theme; it was made for the `cyberpunk-hud` theme in this repo.

## What you see

Top to bottom, left to right:

- Window background: `backgrounds/yp-cyberpunk-grid.png` (a dark gradient with a faint grid), `fit: cover`; it shows through the 8px gaps. No title bar; terminal padding 14px × 12px.
- Subtitles: `SUBTITLES` at the top of `yp-cyberpunk-monitor/main.js` is `null`, so everything the layout draws is English (agent titles show as written). Set it to `"ja"` to show small Japanese subtitles (`// エージェント監視` and so on) beside the monitor's five headings, in 10–10.5px `dim` (`blocked` on the alert and error lines).
- Fonts: Latin headings, status words and the logo use Rajdhani (Bold and SemiBold, in `mods/yp-cyberpunk-topbar/fonts/`). Japanese text never gets it and stays in the UI font.
- Top bar, 42px, draggable (`yp-cyberpunk-topbar`), on `chrome` with a 1px `border` line under it:
  - A 4×20px `accent` bar and "HERDR" in Rajdhani 23px bold `accent`.
  - Spaces as tabs, uppercased, 13.5px semibold, max 160px each. The active one is on `selected` with a 2px `accent` underline; a 6px square in the space's status color when it is working, blocked or done.
  - The active space's tabs as 24px outlined chips: a hex index (`0x01`) in `accent` when active, a label, a status square (`dim` when idle); then a `+` button. The label is the tab's name; an unnamed tab, or one named after its agent (herdr 0.1.18's `+` menu saved names like "Claude Code"), shows the title its agent gave the work instead, else the program running in it.
  - `FILES` and `CHANGES` toggles on the right, then minimize / maximize / close when the window has its own buttons.
- Body, 8px padding and 8px gaps, three columns:
  - Terminals (`main`): panes with 8px gaps, square corners, a 1px `border` outline that turns `#ff766d66` on focus (a fixed color, the theme's accent at 40%; it does not follow other themes). Each pane has a 32px header (`yp-cyberpunk-pane`) on `surface`: 12px `accent` corner brackets (2px) on its top corners when focused, a 3×14px bar (`accent` when focused, else `dim`), a `FOCUS` tag in Rajdhani 12.5px on `accent` for the focused pane, the program name uppercased 13.5px bold, the folder with `~` for home, `⎇ branch` in `ansi4`, and on the right the status label in Rajdhani 13.5px: `◢ EXECUTING` in `working`, `▲ ALERT` in `blocked`, `◢ COMPLETE` in `done`.
  - Panel (`panel`), hidden at start, 368px (280–900): a stack of the shipped `files` and `changes` mods.
  - Side column, 360px (240–640), 10px gaps:
    - Current job, 62px (`yp-cyberpunk-job`): no border, 10px `accent` corner brackets (2px) on all four corners. Two rows, each with a 36px label in Rajdhani 13px `ansi2`: `JOB` and the project folder name uppercased 16px bold, then `GIT` and the branch 12.5px semibold `ansi2`.
    - Agent monitor, fills the rest (`yp-cyberpunk-monitor`): "AGENT MONITOR" in Rajdhani 17px bold `accent`, a rule, and "N ACT · N STBY". A red "▲ N ALERT" line when any agent is blocked, and "■ N ERROR" when any stopped on an error. Then one card per active agent, a "STANDBY" heading with one 24px row per idle agent, a 140px "HISTORY // SPACE" list of past agent titles, and 64px of empty space at the bottom for herdr's own toasts.
    - Machine, 26px (`yp-cyberpunk-machine`): the machine name uppercased on an `accent` block, right-aligned.

## How it behaves

- Agent status colors: working is `working` (yellow), blocked is `blocked` (red), done is `done` (cyan), idle is `dim`. The monitor lists idle agents as one-line rows under "STANDBY", and a top-bar tab chip shows a `dim` square; pane headers show no label for an idle agent.
- Errors: herdr reports an agent's error as blocked. The monitor reads the agent's own report and shows it as its own state, `■ ERROR` in `blocked`, outlined. A blocked agent's badge says what it waits for, from the report's kind: `▲ QUESTION`, `▲ PERMIT`, `▲ AUTH`, else `▲ ALERT`.
- Monitor cards: sorted blocked > error > done > working > idle, then newest first. Each card has a 3px status-colored left edge (a blocked card gets 10px of yellow-and-black hazard stripes, `stripe.png`, instead), an 88px badge in Rajdhani 12.5px (filled for working and blocked, outlined otherwise), the program icon, "SPACE · TAB" uppercased, and the time the state last changed (`HH:MM` today, `M/D HH:MM` before; from herdr 0.1.19 the agent's own report time, so it holds across windows and machines). A tab named after its agent shows its number in "SPACE · TAB". The second line is `// ` and the agent's title. Blocked cards get a `blocked` border, the focused one an `accent` border on `selected`. Click a card to focus its pane. Sub-agents started with `hc run` get a card too (`↳ parent space · name`); clicking peeks at them. Card order also drives `agent.next` / `agent.prev`.
- Idle rows: an idle agent folds to one line: program icon, "SPACE · TAB", its title and the time. Click it to focus its pane.
- History: each new agent title is kept once per space with its time, newest first, up to 300 entries and 90 days. Titles that only repeat the program or space name, the terminal's address, a path or `user@host` are skipped.
- Top bar: click a space or tab to select it; right-click opens the shipped `menu` popup; double-click a tab to rename it; scroll the wheel over the bar to move between spaces. `+` opens the shipped `new-menu`. `FILES` / `CHANGES` show the panel on that view, or hide it when it is already showing.
- Pane header: hover shows split right, split down, zoom and close buttons; click focuses the pane.
- Current job follows the focused terminal (checked every 0.5s).

## Built from

- Layout `yp-cyberpunk.json`: `root` column (image background, `titlebar: none`) → `topbar` block 42px (`yp-cyberpunk-topbar`) → `work-body` row → `main` block (`tab: active`, pane header `yp-cyberpunk-pane` 32px, `reveal: always`), `panel` column (hidden, stack `panel-body` with `files` and `changes`), `side` column (`job` 62px `yp-cyberpunk-job`, `monitor` `yp-cyberpunk-monitor`, `machine` 26px `yp-cyberpunk-machine`). `yp-cyberpunk.svg` is the layout's picker icon.
- Mods, all `place: none`: `yp-cyberpunk-topbar`, `yp-cyberpunk-pane` (gets `props().pane`), `yp-cyberpunk-job`, `yp-cyberpunk-monitor`, `yp-cyberpunk-machine`.
- Shipped mods used: `files`, `changes`, `menu`, `new-menu`, and the icons in `mods/pane/`.
- herdr calls: `spaces`, `panes`, `agents`, `terminals`, `knownAgents`, `focused`, `layout`, `shared("workspace.panels")`, `window`, `theme`, `home`, `setAgentOrder`, `openOverlay`, and `run` with `space.select`, `space.next`, `space.prev`, `tab.select`, `tab.rename`, `pane.focus`, `pane.split`, `pane.zoom`, `pane.close`, `terminal.peek`, `layout.show`, `layout.hide`, `layout.select`, `window.minimize`, `window.maximize`, `window.close`.
- Programs: `yp-cyberpunk-machine` runs `hostname` once; it shows the active space's `machine` when there is one and the local hostname otherwise. Nothing reaches the network.
- Storage: `yp-cyberpunk-monitor` uses `localStorage` keys `changed` (state times; entries for agents gone for 30 days are dropped the next time any state changes), `history`, and `errorSplit` (a one-time marker: a state time saved as blocked before errors had their own state is kept when it turns into error).
- Files beside the mods: `yp-cyberpunk-monitor/stripe.png`, `yp-cyberpunk-topbar/fonts/` (Rajdhani, SIL Open Font License, `Rajdhani-OFL.txt`), and `backgrounds/yp-cyberpunk-grid.png`, which goes in `~/.config/herdr-app/backgrounds/` because a layout's background image is a path in the herdr home folder.

## Watch out

- The look depends on the theme's `working`, `blocked`, `done`, `accent`, `chrome`, `surface`, `selected`, `ansi2` and `ansi4`. Other themes work but lose the HUD look.
- `yp-cyberpunk-machine` shows the raw hostname; edit `short()` to map long names to short labels.
- The pane header buttons load icons from the shipped `pane` mod. If that mod is renamed or removed, the buttons render empty.
- Before herdr 0.1.19, the monitor's state times start when the mod first sees an agent, so after installing, every agent shows the install time.
- herdr loads a mod's fonts at start and on the next look change. Right after copying, restart herdr or reapply the theme (`herdr-app do app.theme --name cyberpunk-hud`) to see Rajdhani.

## Done when

- `herdr-app check` passes for each of the 5 mods.
- `layout.switch` with `yp-cyberpunk` shows the top bar, terminals and the right column.
- Starting an agent shows a card in the monitor and a `◢ EXECUTING` label on its pane; when it waits for you, the card moves to the top with hazard stripes and `▲ ALERT` (or what it waits for).
- `FILES` opens the panel and clicking it again hides it.
