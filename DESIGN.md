# Cadence design system

Cadence is read by developers and engineers who need to know what's wrong, quickly. Every graded thing leads with a verdict, then the number, then the detail.

## Direction

The home page is a precision instrument on a dark ground, with phosphor green (`--signal`) as the one brand color. Pictures are flat diagrams in the frame-strip material. No rails: the page has no vertical hairlines and no hairlines between sections.

Every picture is built from the signal line's own parts: the groove, port housings, sockets, threaded tags, badges and wells. Don't bring in a foreign metaphor (an orbit, a film strip, a metronome), and don't repeat the frame-bar track from section to section; each section finds its own form inside this material.

## Signal line

One neutral line (`SignalLine.tsx`, `--art-line`, not the brand green, so the frames keep the color) runs down the whole home page. It never joins the header: it fades in over its first 160px at the top of the page (eased, a stop every 5px), comes down the left edge, turns into a section's picture at its trace, leaves from the picture's right edge, runs down the right edge to the next section's top, back across, and down into the next picture. A picture opts in with `data-signal`; the line meets it at its `[data-signal-y]` or first `.tl-track`. Corners are 12px. Each leg draws in (`--dur-draw`) as its picture comes into view; under reduced motion it's drawn at once. It never crosses text. It's cut into the page, not drawn on it: a groove lit from above: a faint 6px bevel rim `--groove-rim`, even on both sides, a 2px dark floor `--groove` centered in it, and a 1px lit lip `--groove-catch` on the lower wall, set per theme. The rim is what keeps it visible on a dark page, through every corner; a floor alone is black on near-black. The lip offsets straight down, never diagonally, or it slides under the floor at turns. No shaded upper wall: two dark strokes pull the line's visible center off the socket's. Positions come from layout boxes (offsetTop and offsetLeft), never from on-screen rects, so a section's reveal transform can't push a socket off its track; every socket sits exactly on its track's center. Where it meets a picture it plugs into a port: a 10 by 16 connector housing clamped over the picture's edge, raised (the badges' fill, a faint top edge, a short shadow) so it reads against both the page and the unringed well it straddles, with the groove running in as a pin. The port it leaves from is there as its leg sets off; the one it enters seats as the groove arrives.

## Hero

Copy on top (title left, lede and actions right, bottom-aligned on desktop; centered and stacked on phones), then the light harness (`HeroHarness.tsx`, `data-signal="pass"`). The page's line runs into the picture's left edge at its middle and splits into a small bundle of grooves (six; five on phones, spaced 20px and 14px) that crosses the hero, steps down at right angles with every groove turning just after its neighbor (the staggered bend of a circuit-board bus, 12px corners), passes through one connector housing clamped across the bundle (a pin per groove), steps back up, and gathers into the single line that runs on from the right edge. Light drifts through every groove, subtly: soft streaks, not dots, one stroke per streak with its head brightest and a gradient fading it back over 240px (160 on phones), moving slowly (0.2 px/ms) on offset phases, at about two-thirds strength and a little dimmer on the outer grooves. The bundle is already flowing when it appears (the light is run ahead to fill it). Only the jam is at full strength. In dark mode light adds (lighter compositing) with a faint 6px glow; light mode draws the core only. Once, Gallery's groove jams at the connector: its streak stops and turns red, its pin glows, the light behind runs up into it and pools in the same red, and a readout on the connector (above it; below the bundle on phones) seats the section's name with the count, ticking to 83 ms, then the cause tag (Forced layout). Then the pooled light surges through and the flow stays steady; it pauses offscreen. Under 720px, where the page's line is off, the harness runs edge to edge: full bleed, with every groove running straight off both screen edges instead of gathering into a trunk. The flow is the picture, so unlike the rest of the intro it runs on every visit: once the intro has played this session, the hero opens past the jam, flowing, with the readout already showing. Only reduced motion holds it still, on the jam. Rejected along the way: a dense 16-groove harness with dots (cluttered; each dot read on its own). (Earlier heroes are kept as alternatives, swapped in `Home.tsx`: `HeroRouting.tsx`, one groove per section with dots; `HeroPackets.tsx`; `HeroScope.tsx`; `HeroStall.tsx`; `HeroDial.tsx`.)

## Same page, different frame rates

A strobe (`FrameTimeline.tsx`): in each device's lane one dot glides at the same speed but is drawn only when that device delivers a frame. Each draw flares, holds for as long as its frame was on screen, then fades to a smaller, dimmer afterimage; the last draw stays lit. On time green, late amber, freeze red, and problems stay brightest once faded. A freeze's length is written in the gap the dot jumped across. No refresh grid: the trail's spacing is the reading. Lanes are as tall as their readout plates.

## How it works

The signal line carries it (`HowPipeline.tsx`, `data-signal="thread"`): the groove runs straight across, through a socket where `<Cadence />` seats, one where `?perf` seats, and into a short frame track that records once both are in. A socket is the dashed outline for a place waiting; its badge drops in as the groove arrives. Titles centered under each stop. Phones, where the line is off, stack the stops.

## Strips on phones

Under 760px every frame strip shows a shorter stretch so its bars stay wide (about twice the width), never a ton of narrow slivers: the hero 24 refreshes (the freeze kept), the frame timeline its first 300 ms (Android's freeze included), Lighthouse and DevTools 22 refreshes around Pricing's freeze, the example reports their first 22, saved runs 20 stretches. Numbers beside a strip (fps, ratings, scores) always come from the whole run.

## Intro once per session

The home page's intro (frames recording, sections rising, the signal line drawing, Lighthouse stepping to cadence, counts) plays on the first visit of a session. On a refresh or coming back to the page it opens finished: components check `introStill()`, `[data-still]` stops the recording animations, and `[data-settling]` holds transitions for the first frames only, so hovers, tabs and tooltips keep their motion.

## Depth on a dark page

A well (a track a picture sits in) keeps its fill all the way to its top edge. On a near-black page, never darken a well's top with a gradient or a deep inset shadow: the top lip blends into the page and the container looks cut in half. Shade with a short shadow tucked under the top lip, a floor that lightens slightly toward the bottom, a lit bottom lip and a firm ring. Frames standing in it are lit from above, with a bright top edge and a short shadow beneath. All depth comes from the `--well-*` and `--face-*` tokens, set per theme: light keeps shadows soft and close and the floor even; dark goes deeper and lights the bottom lip. Never hard-code a shadow color in a picture.


Badges share one style across the home page: the timeline's name tags and readout plates, the step discs in How it works, and the Smooth and Choppy ratings on the example reports. A flat raised fill (`--raised`), a faint top edge, a ring and a 1px shadow; no lit face. Lit faces belong to the frames only. Containers have no border ring; they read by fill, inner shading and outer depth. A well (`--well-out`) has a faint dark edge just outside its top lip and a lit one just outside its bottom; a raised container (`--lift`: the console, example cards) has a soft top edge, a close contact shadow and a soft spread beneath. Both are set per theme, firm enough to read on a raised panel (the console's fields also sit a step further from its fill). A raised container must separate from the page by more than a shadow: in dark mode its fill sits a step above the page, in light mode its lift is firmer. Badges keep their ring, except the rating badges (Smooth, Choppy), the theme switch's chosen option, the proof tokens in Free and open source, the Lighthouse switch's chosen tool, the <Cadence /> and ?perf tags, and the timeline's name tags and readout plates, which read by fill, top edge and a 1px shadow. The primary button (Get started, Open) has no ring either. Only secondary buttons (whose outline is their shape) and the cause tag still carry one. Light mode carries a step more outer depth than dark (white needs it to read): badges a contact shadow plus a short soft one (`--badge-out`), wells a clearer edge above the lip and a deeper shade under it, raised containers a firmer lift. Key buttons (Get started, Open: `.btn-primary`) are inverted neutrals, flat: a neutral charcoal (#1f1f1f) with white text in light mode, a neutral light gray (#e8e8e8) with near-black text in dark mode. No warm tint, no face, edge or shadow; hover moves a step toward the page. (Tried and set aside: soft neutral gray, which read weakly, and the track green, whose white label fell below AA.) Labels that used to be a solid fill (the <Cadence /> and ?perf tags in How it works, the cause tag on report charts) are neutral gray badges in both themes: `--neutral` (the raised fill a step toward ink), ink text, the badge's top edge, ring and 1px shadow, hover one step deeper (`--neutral-hover`). This deliberately overrides the global rule of a filled black, lit, pressable main call to action, on the owner's call (2026-11-30). The whole home page uses two shared recipes, `--well` (what holds: panels, tracks, the tool switch, fields) and `--badge` (what sits on top: tags, the chosen tool, the cause tag, proof tokens); the console and example cards, things you work in or press, lift quietly with a soft top edge and a short shadow.


Inputs (fields, code wells, the command box) are read and typed into, so in dark mode they take a much lighter well than the tracks: a fill a step above the page, a soft 1px top lip, a faint lit bottom edge and a quiet ring. The tracks' deep top shade made them hard to read.

## Icons

Every icon comes from Tabler (tabler.io/icons, `@tabler/icons-react`, pinned), outline, stroke 2 on its 24 grid, through `Icon` in `ui.tsx`, which maps the app's names to Tabler glyphs. Device marks (laptop, Apple, Android) and the GitHub mark are Tabler too. Only the Cadence mark is our own. Don't draw new icons; pick one from Tabler and add it to the map.

## Logo

- The mark is an orbit: a ring with a dot riding on it, in a gap. The wordmark is lowercase "cadence" in Inter, a touch heavier and tighter than body text.
- The mark sits on the wordmark's baseline the way a round letter does: its box ends at the ring's outer edge (viewBox 0 0 16 14) and the logo aligns by baseline. Never nudge it with offsets.
- In display or marketing type (headlines, video, social), the name only appears as the lockup: the mark with lowercase "cadence". Never a capitalized "Cadence" set as a headline word. Where a line needs the product as its subject, rewrite it so the lockup can answer it instead. `<Cadence />` in code and plain running text in docs are the exceptions.
- On hover the dot travels once around the orbit; skipped under reduced motion.

## Tokens

All live in `src/app/styles.css` (`:root`) and are mirrored in `src/probe/styles.ts` for the overlay.

| Role | Token | Value |
|---|---|---|
| Text | `--ink`, `--ink-2`, `--ink-3` | `#1a1a1a`, `#52514e`, `#6e6d68` (all pass AA on paper and recess) |
| Surfaces | `--paper`, `--recess`, `--hover` | `#fff`, `#f4f4f2`, `#f7f7f5` |
| Outlines | `--ring`, `--ring-firm` | 8% and 14% black, always inset |
| Hairlines | `--grid` | `#ecebe6` |
| Data | `--data`, `--data-dim`, `--data-line` | `#c6c6c0`, `#e6e6e1`, `#a8a7a0` |
| Status | `--good`, `--warn`, `--warn-ink`, `--bad` | `#0ca30c`, `#f5a623`, `#d38900`, `#d03b3b` |
| Motion | `--dur-*`, `--ease-*` | from `src/shared/motion.ts` |

Type is Inter (variable, with the optical-size axis so large sizes pick up the Display cut), self-hosted. Tracking follows Inter's own curve: body text at -0.006em, -0.012em at 17, about -0.02em from 24 up. Inter's tracking, not Satoshi's: anything tighter crushes it. Sizes in use: 28 title, 24 subtitle, 17 card heading and hero sentence, 15 and 14 body and buttons, 13 meta, 12 labels, tags and axis ticks. Nothing goes under 12. Fields are 16 on phones so iOS doesn't zoom in. Don't add new sizes.

## Themes

Dark by default, whatever the system says; light is a choice in the top bar, remembered per browser. `index.html` sets `data-theme` before first paint. Dark mode is its own set of steps, not an inversion: status hues stay the same, while dims, data grays and the solid fill are re-stepped. Solid fills (`--solid`, `--solid-face`) are black in light mode and near-white in dark. Canvas charts read the tokens when they draw. QR codes stay dark on white in both.

The toggle lives in the footer on every page, not the top bar, as text among the links: it names the theme it switches to ("Light mode" while dark, "Dark mode" while light), the words flipping upward when it changes.

## Status

One scale for everything graded, defined in `src/shared/vitals.ts`:

| Level | Word | Icon | Frame rating |
|---|---|---|---|
| `good` | Good | circle with a check | Smooth |
| `warn` | Needs work | triangle with a mark | Uneven |
| `bad` | Poor | circle with a mark | Choppy |

- A status is always shape, color and word together (`StatusTag`). An icon alone (`StatusIcon`) only goes where the row already names what's graded, like a legend count or the overlay's section rows.
- Status colors mark problems. Bars for good results stay gray `--data`; only needs-work and poor bars take amber and red, so problems are what stands out.
- Frame tiers follow the same order: on time gray, late amber, freeze (50 ms or more) red.
- Thresholds are published standards wherever one exists (Core Web Vitals, Lighthouse page size). Cadence's own thresholds live in `src/shared/stats.ts` and are explained in the notes beside each rating.

## Layout

- On the home page, two rails on the shell's edges run the full height of the page, so the top bar, every section and the footer sit between them. A hairline separates each. Content keeps the shell's content edge. Phones drop the side rails and keep the hairlines.
- Single rails: on wide screens each rail is one hairline, and the hairlines between sections run edge to edge, meeting it in a clean T. No marks at the joints, and the rails carry nothing else: no ticks, live data or scroll traces.
- Home sections alternate: most put the heading centered above the content; a few (copy beside a chart or a pair of cards) split into a left heading column and content, vertically centered beside it. On desktop the pictures carry the scale: the How it works band's stages are 5:4, the frame timeline tracks stand 72px and the comparison bars 120px or taller. Never all one layout. Sections get real room: 96px above and below on desktop, 56px on phones. One heading and one visual per section: no lede line under section headings and no paragraphs. The readers are developers who don't need the picture explained; only the hero keeps a lede.
- The home page's display type scales with the screen (`--fs-title`, `--fs-sub`, `--fs-lede` on `.rails`, clamped), never jumping at one breakpoint: hero title 30 on phones, about 38 on tablets, 44 on laptops, 52 on wide screens; section headings 24 to 36; ledes 15 to 18. From 1024px the page widens to 1200px and steps the rest up: 17 card titles, 15 body, meta, nav and footer, 13 chart labels and tags. These sizes are for the home page only.
- Without the split (under 860px), every home section heading centers, phones included. Split sections on desktop give the heading a third of the row and the picture two.
- The hero is centered on phones and tablets: the line, lede and actions at the top, the stack beneath them. On desktop (from 1024px) it splits near evenly (copy 1fr, stack 1.15fr): the copy on the left, left-aligned and vertically centered, with the title wrapping to two lines (10em) so the copy reads as a block rather than a thin strip, and the stack on the right (440 to 600px tall, with the screen), so the hero uses the page's whole width instead of floating a drawing in white. The hero fills the first screen under the top bar and banner, capped at 960px tall. On phones the lede is one short line ("Frame timing from a real phone."), never a wrapped sentence; from 760px it gives the whole thought. The heading is always the widest line in the copy, at every width: the lede wraps inside it, and the heading never balances into lines shorter than the lede's. The title is weight 500; the visual still carries the scale. Headings never end in a period. Section headings on the home page match the hero at weight 500; headings in the app stay at 600.
- A heading is always the widest line of text in its stack. The lede under it is narrower, in even lines (`text-wrap: balance` on both, the hero lede capped at 30em, 21em on phones), so the stack narrows from heading to lede to actions.
- Every other page uses the same `.shell` (960px, 16 or 32px gutters). The scrollbar takes room only when the page scrolls; no gutter is reserved, so full-width bars reach the window edge.

## Components

- **Compare page**: in the rails like the report, in four sections, each under a plain heading. The header: an All runs link back and the "Compare runs" title with the count as a badge beside it. **Summary**: the report's stat cards, never sentences: Slowest run, Fastest run and Widest gap, each with its label, the number as the big value, and beneath it whose it is (the run's color key, "Run N" and device; for the gap, the section and its two values). Three across, or two with the gap beneath on phones; when the runs agree, one short line. **Runs**: a plain card per run, no color fill or band (its color key and "Run N", rating, device and browser, the labeled average frame rate, then Mode, Page and Tested as labeled fields), each opening its report. Then the frame-rate-by-section chart: a row per section with the whole run first and set apart; each run's row is its color key, its bar in a faint track out to the top refresh rate, and its value in a fixed column, on gridlines at each tick, with a legend naming each color by its Run number. On phones each section is its own block: its name in ink above its rows, more space and a line between sections, no gridlines. Tapping a bar shows its readout, as hovering does.
- **Section rows highlight on tap**: on the report a section row is picked by tap, click or Enter and stays highlighted in the chart until tapped again; a mouse hover previews meanwhile. A highlighted row is a recessed band with rounded ends that reaches 12px past the text on both sides, never flush with the words, and the hairlines beside it step aside.
- **Popups open from their trigger**: info cards and the Details popover grow out of the button that opened them and shrink back into it when they close (origin measured from the button when they open, wherever the layout puts the panel). A card above its trigger hangs from its bottom edge. Scrolling closes an info card at once, since its place was measured from the trigger. Chart readouts that follow the pointer are exempt.

- **Score ring** (`ScoreRing`): a score out of 100 as a ring, like Lighthouse: the arc fills to the score in its band's status color (90+ good, 50 to 89 needs work, under 50 poor) with the number inside, and both count up. 56px for the report's overall score beside the device name, 28px on each overview tile (where it replaces the status icon) and in the runs list. A score always sits in the band its word says.
- **Docs in the frame**: the docs use the same top bar, rails and footer as every other page. On wide screens the section list has its own 224px lane, divided from the text by a single hairline like the rails, and each section is a cell whose hairline runs from that line to the rail. Prose keeps a 720px measure; pictures, card grids, code and tables take the cell's full width, so there is no empty lane beside the text. From 1200px card grids fill whole rows (four passes in one row, six tips in two rows of three). Color lives only in the docs' pictures, never in headings, the section list or icon tiles; the current section in the list is just ink text at medium weight, with no background or bar. The pictures use the home page's flat art: each pass card opens on a scene (a tall sheet of gray blocks scrolling past an ink frame with ringed corners, at the pass's speed; Idle holds still with one pulsing violet dot; Manual drags under a pointer); dropped frames as empty outlined slots and a freeze as one red bar past a dashed budget line, in recessed panels with the bars running off the sides; cause tags as light art pills with the art outline, stacked; the three term pictures are 152px tall. The privacy link is an ink pill for the address, a ringed # where it splits, and a locked light pill for the run running off the edge, with outlined brackets naming each half. The tiles specimen mirrors the report: its selected tile is a plain raised card.
- **Report in the rails**: the report sits in the same rails as the home page, at the same 1200px width on desktop, with three sections: the header, the overview, and the open tab.
- **Report colors**: the report uses the standard colors, no glass and no category tints. Data is gray: on-time frames and good bars in `--data`. Status colors carry the verdicts: late in amber, freezes and poor in red. The selected tile is a plain raised card; in dark mode it takes the page background (`--paper`) with a firmer ring. Interface is black.
- **Report layout**: the header (device, page, actions), then the overview, then the selected category. The overview has one tile per graded category (Smoothness, Page load, Memory), each with its status, headline number and a short verdict, so the whole report reads at a glance. Tiles are tabs, held in a recessed tray: the selected one lifts out as a raised card (never a solid black or white fill, which reads too loud at this size), and its cards open below. The tab lives in the URL (`?tab=load`), so a copied link opens the same view. The header shows only the device and the page; the run and device details are context, not a result, so they open in a Details popover. No summary sentence sits between the tiles and the tab; the tiles carry the verdict. Each tab opens with a row of four stat cards (the numbers worth seeing first), then its cards in a grid: on Smoothness the frame chart runs full width, with Sections and Why it slowed down side by side beneath it. The page keeps the same width as every other page.
- **Card** (`.card.block`): flat, inset ring, 20px padding, 16px apart. Every card opens with `.block-head`: an `h2` with its `Info`, and an optional legend or status on the right.
- **Card pair** (`.card-pair`): two cards side by side from 860px, sharing a top edge.
- **Metric row** (`.metric`): the name with its `Info`, the value on a threshold scale (`Scale`), the number, the status. Missing values say why, in place of the scale.
- **Table** (`.table`): 32px header, 44px rows, hairlines between, numbers right-aligned and tabular. Wide columns (`.wide`) hide under 600px.
- **Tag** (`.rating`): 24px (28px in the hero), recess fill, 4px radius (6px at 28).
- **Buttons**: 36px secondary for actions, the solid primary only for the one main action on a view. Buttons are flat: the primary is a solid ink fill, the secondary a paper fill with a hairline ring. No lit face, top edge or drop shadow, in either mode (this overrides the general "pressable call to action" taste). Hover shifts the fill a step; a press scales to 0.97.
- **Info** (`Info`): an "i" beside a title or column header that opens a raised card: what it is, why it matters, the thresholds, and where this run landed. Use it instead of subtitles. What stays visible: verdicts, numbers, thresholds and the sentences that explain a slowdown.
- **Disclosure**: only for reference material that isn't graded.
- **Footer**: under a hairline, on the page's content edges: the logo with who makes it and the license, then link groups (Product, Follow) with a 13px heading in ink and links in ink-2.
- **Device marks**: where a chart names devices, each name carries its platform's mark (Apple, Android) in ink, beside the name and always visible. A device with no single platform, like a laptop, gets a plain solid drawing at the same weight. This overrides "logos on hover only" for device names.
- **Art** (`.art`, `--art-*`, home page below the hero): the home page's pictures are flat illustrations, not glass. Three gray tones (`--art-1` to `--art-3`) and an outline (`--art-line`), with oversized shapes that run off their panel's edges, thick strokes, ringed handles and dashed trails. Solid ink marks interface (a code pill, a selection frame). Color appears at most once per picture, as the brand violet (`--art-pop`). A frame drawn on time is a green (`--signal`) bar; Lighthouse and DevTools lenses show frames gray, since they don't read them. The frame timeline (Same page, different frame rates) uses the status tiers instead (see Frame timeline); elsewhere a missed frame is an empty outlined slot (`data-miss`). No device mockups. The hero stack (see Hero stack) uses the same material. Nothing on the site uses glass any more.
- **Empty states** (home page): a dashed outline in `--ring-firm` marks a place waiting for something (no runs yet, no QR code yet), never a gray filled box. An empty runs list is one dashed row of empty frame slots in the lightest art tone, above "Your first run lands here".
- **Charts**: the frame timeline and memory spark are canvas or SVG, gray data, status color only for problems, hover tooltips as white raised cards.

## Writing

- A verdict first, then the number, then why.
- Plain words over jargon. A term that has to stay ("main thread", "Hz") is defined in its `Info` note.
- Say what wasn't measured and why, never show a zero for it.
- No em dashes, no uppercase labels.
- No separator glyphs (dots, pipes, slashes, decorative marks) between facts. Facts that sit together get structure instead: labeled fields (`Fields`, a small muted label over each value) in headers, and a column header row in lists. A device name from the probe ("iPhone · Safari 26.0") is split with `splitName` into device and browser; in a sentence it reads as plain words.

## Copy buttons

A copy button keeps its width when it confirms. Each state is its icon and label as one group, stacked in place and centered, so "✓ Copied" sits centered rather than left in leftover space. The new state rises 4px with a light blur clearing while the old one leaves upward, over the base duration. Reduced motion keeps the crossfade and drops the movement. Nothing beside the button moves.

- Copy buttons are icon-only (copy or link icon, a check once copied), square, and named by a tooltip; no text label. The same goes for other single-action icon buttons (the QR code, remove).
- Tooltips (`data-tip`): a minimal raised card above the button, only as wide as its words, 24px, 12px type, no title. It shows after 300ms on hover and at once on keyboard focus, rising 4px into place; a confirmation (Copied) swaps in place with no delay. Not shown on touch screens except to confirm a copy.

## How it works

How it works is one pipeline (`HowPipeline.tsx`), not three separate cards, in the hero's and the frame timeline's material. From 1024px a single recessed band holds three equal cells, each picture centered in its cell with the same inset. Each step's title and line sit centered under its stage, unboxed; below 1024px the stages stack, each in its own recessed panel sized to its picture with the same padding (32px top and bottom, 24px sides), the stack drawn 152px tall. On the band, what sits on it is paper: the layout file is a white card, the slab tops and the timeline track are white.

Each stage is numbered on a ringed handle (28px, 32px on desktop, like Run a test) centered on its panel's top edge, the band's on desktop. It plays once, left to right, when first seen; each handle's ring is the art outline until its stage plays, then turns ink and stays, so the order reads as the sequence runs. No arrows, dotted trails or dividers between stages:

1. **Install the probe**: the `<Cadence />` line, an ink code pill, drops into a dashed slot among the file's gray code lines, and the slot's outline goes.
2. **Open with ?perf**: an ink `?perf` tag appears and the page, as a three-slab stack (Hero, Gallery, Footer), gets the ink selection frame with ringed corners. The frame steps down from Hero to Gallery and catches: frame and slab turn red, as in the hero.
3. **Read the report**: the recorded frames fill a timeline row left to right, grouped by section with the names beneath; Gallery's are late (amber) and frozen (red, 83 ms), and its name turns to ink.

Reduced motion shows the finished state.

- Step numbers are sockets: a round well (32px, 36px from 1024px) set into the panel's top edge, straddling it like the signal line's ports, in the wells' neutral material, never a black disc. When its step plays, a neutral disc in the badges' fill (`--raised`, as the name tags and readout plates) seats into the well with a short scale-in and the number comes up from gray to full ink. Under reduced motion every disc shows seated. Digits are optically centered, checked by measuring their ink in screenshots: proportional figures, badges on whole pixels, 13px digits on phones and 14px on desktop (15px sat half a pixel low). The socket and its disc are lit evenly, not from above: at this size a top-lip shadow, a lit bottom lip, a drop shadow or a darkening base all shift the visible gaps and make a centered disc look high. The socket shades evenly all round; the disc is a flat neutral fill with a faint top edge, a ring and only a hairline contact shadow.

- The ?perf frame is drawn in depth order: above the stack while it's on the top slab, and just above Gallery once it lands there, so the top slab covers the part of it behind. It changes layer on landing, so its slide still plays.

## Frame timeline

Frames and gaps are both exactly equal: every refresh is the same whole number of device pixels (CSS `round()` on container units, stepped by the screen's device pixel), the lane is exactly that many refreshes wide, and whatever is left over pads all four sides of the track alike, so the frames sit in an even frame. The refresh grid and the ms axis use the same step. Rounding each edge on its own is not enough: it gives equal frames but gaps that alternate a pixel. This applies to every frame track, including How it works.

Same page, different frame rates (`FrameTimeline.tsx`) is half a second of one scroll on three devices, drawn as a profiler's frame track on one shared ms axis (0 to 500). Each device row is headed by its mark in a 28px recessed tile (32px on desktop), its name, and its frame rate right-aligned in ink with the unit in gray. Below it, a recessed track with an even inset holds a faint grid of 16.7 ms refreshes, and each frame is a block as long as it took: the laptop's fill one cell each, a phone's late frames span two (amber) and a freeze spans several (red, its length in ms written on it; late frames carry no label). When first seen, the frames record in left to right at a third of real speed, each uncovered over its own duration (a clip, so the label never squashes), and the frame rates appear and count up once it ends. Reduced motion shows the finished state.

- Labels (with the signal line): the signal fans out. The trunk comes down the left edge and branches into each lane through its own socket; each device's name is a cable tag threaded on its branch: a small quiet-raised tag (32px, like the readout plate, name only, no icon) centered on the line in a 152px column, the groove running into one side and out the other to the lane's socket. Without the signal line (Docs) the name and mark sit centered beside the lane instead. Each lane runs out of a socket on its right into a readout plate, 104px, lit like the frames, holding the lane's fps; the plate stays empty until the recording ends, then its number counts up. The plates' branches merge back into the trunk on the right on the way to the next section. Under 1024px the lane takes the full width, and its top row carries the same pieces compressed: the name as a 28px tag on the left (no icon) and the 28px readout plate on the right, in the same badge styling, with nothing drawn between them. The signal leaves from the lane's own exit socket. The branches are short stubs on phones, and the axis runs 0 to 300 ms. The readout plate's depth is quieter than the frames': a flat raised fill, a faint top edge, a ring and a 1px shadow, no lit face.

Small screens are practical over decorative. Under 720px the signal line is off (it needs page edges to run on; in a phone's gutter it's clutter), example cards drop their description line, and the console drops its storage note. Under 1024px the hero fills the first screen exactly (its top is measured into `--hero-top`, since the banner wraps differently at every width) with a 136px trace. Also: on phones the Lighthouse and DevTools strip names only the flagged section (the others keep their space, hidden), and How it works uses tighter panels, every one as tall as the first (208px on phones, 232px on tablets), with the middle picture at 160px.

## Example reports

Each example is a card that opens on the top of its report, in the frame timeline's material (`ExampleRun.tsx`): a recessed panel with the verdict (`RatingTag`) on the left and the frame rate on the right, over a paper frame strip, then the card's title, one line and its link. No section names under the strips. Inertia's frames are all on time; the demo's run late and freeze. Both strips have the same number of refreshes, so their frames are the same width and compare directly. From 760px the cards stack with the picture on the left (3fr) and the words on the right (2fr), so the two strips line up; on phones the picture sits above the words. The strips record in left to right when the section is first seen.

- The strip area is a well inset in the card, 8px from the card's edges on every side it meets, with 4px corners; never flush, where its inner shading made it read shorter than the text half beside it. In dark mode its fill sits between the page's black and the card's, darker than the card so it reads sunk.

## Free and open source

Each fact is shown as the literal token that proves it, never an icon: `npm i cadence-probe` (no account or API key), `localStorage` (runs stay in your browser), `?perf` (never loads for visitors), `MIT` (open source). The token sits in a flat recessed mono tag, the fact beneath it in gray, centered. No cards, borders or icons. Two by two on phones and tablets, one row of four from 860px.

## Recessed panels and dark mode

A recessed panel (step visuals, icon tiles) is the recess fill alone, with no outline: the fill already sets it apart, and an outline on top makes it read as a card. Dark mode's page is near-black (#0b0b0a), never pure #000: pure black smears on OLED phones when scrolling and makes light text glow. The recess, raised, grid and data steps sit just above it so every level stays visible.

## Run a test

One panel, two states (`Console.tsx`).

- First visit (no runs saved in this browser): a guide of three steps shown one at a time, picked from tabs across the top (each a numbered badge, a green check once done) with Back and Next at the foot. 1, Install the probe: only what you type, in two labeled sunk code wells (the tracks' material, no borders or header bars): the install command, with the package manager as a small sunk switch beside its label, then the two lines to add under "Add to app/layout.tsx" (no surrounding layout). Each well has a 28px copy badge in its top right, centered on the first line and inset as far from the right. Done once either is copied. 2, Open your page on a phone: one line on `?perf`, then the page field with the QR code (desktop), Copy link and Open, done once any is used. 3, Record a scroll: one line on what to do, then the dashed slot where the first run lands, and a quiet "Have a run file? Import it". Progress is remembered in this browser, and the guide reopens on the first step not done. On phones the tabs other than the current shrink to their numbers.
- Returning (runs saved): New run on top (the page field and its actions, with a quiet "Setup steps" link beside the label that folds the install steps out), then Your runs (no count beside it), Compare and Import, and the saved-in-this-browser note.
- Get started (the hero) and the footer's Set up link bring the guide into view on the first step not yet done (or fold the setup steps out when runs exist), scrolled to the console's top with a ring that flashes and fades where it landed. On phones Get started opens the same guide as a bottom sheet instead: it rises over a veil, max 88% of the screen, with a grip to drag it down (past a third of its height, or a flick), a close button, Escape or a tap on the veil to put it away. Progress is shared between the sheet and the guide in the page.
- No gray hover washes in the console: a run row brings its quiet line up to ink on hover; icon buttons change only their icon's color.

## Lighthouse and DevTools miss this

One frame strip in the timeline's material, read through three tools picked by tabs above it (`VsLens.tsx`): a flat segmented switch (Lighthouse, DevTools, and the wordmark-style "cadence"), the selected tab a white chip a step off its track. Below it, a recessed panel holds the strip. **Lighthouse**: a 96 score ring and "Load only" over an empty dashed strip, no frames. **DevTools**: every frame drawn at its length, all plain gray, nothing named. **Cadence**: late frames amber, freezes red with their ms, the sections named beneath (the one that froze in ink), and the cause ("Forced layout") as an ink tag centered above it. Frames uncover left to right as the lens changes; colors and notes cross-fade. When first seen it steps Lighthouse, DevTools, Cadence about two seconds apart, then rests on Cadence; picking a tab stops the stepping. Reduced motion opens on Cadence. No feature tables or comparison cards.

## Report readability

- Zone scales in tooltips have a key under the bar (swatch, name, range per line), never names squeezed into each zone.
- The frame chart keeps at least 140px per second of run. When that's wider than the card it scrolls sideways under fixed frame time labels, with fades on the sides that have more. Hovering a section row scrolls its frames into view.
- Stat tiles open the same card as their metric's info button, on hover (mouse) or tap.
- Metric rows on phones: name, value and status on one line, the scale full width below. Wider: one line with the scale in the middle.

## Docs

Named in full wherever it's shown: the page is titled "Cadence documentation" (heading and browser tab), and links to it read "Documentation" (top bar, footer). The URL stays /docs.

A conventional developer docs page (the user's call: the custom version read as too bespoke). Full width. On wide screens the top bar steps aside: the sidebar carries the logo at its top and the GitHub Star at its bottom. The sidebar runs the page's full height, its divider unbroken down beside the footer, which on Docs sits in the content column; its logo and links stick to the top of the window and the Star to the bottom; on phones the top bar stays, without its Docs link (never link to the page you're on). The footer spans the window; a sidebar on the left edge (260 to 280px) behind a hairline pane divider holds grouped links (Guide: Get started, Running a test, Reading a report, Comparing devices, Tips; Reference: Options, Address switches, Browser support; More: Privacy), group titles in ink, links quiet, the current one a flat recessed chip. The content column fills the rest at a reading width (max 960px with padding) on one left edge. On phones the sidebar is a list pinned under the title.

- Plain parts, as docs sites use: h1 32, h2 24 and h3 17 at weight 600; prose 15/26; tables with a quiet header row and hairline rows (passes, options, address switches, browser support); code blocks recessed with a header row (language, Copy); notes recessed with an info icon; figures in a recessed panel with a caption, kept plain: static and flat, no motion or depth (three devices as flat frame strips with their fps; a report link as its two halves, labeled). The report tiles are a table, not a picture. Site chrome stays flat: no depth on the docs' own parts.
- Get started is the home page's setup guide, progress shared.
- Every section heading has a copy-link badge, shown on hover or focus.

## Footer

One row on every page: the logo and "by Inertia, MIT", then the links (Documentation, Demo, GitHub, npm, X) and, last among them, the theme toggle as text. It wraps on phones (stacked, left-aligned).

## Report

Focused on the fixes that give the biggest gain, with everything else folded. No sidebar or contents list: the page is short enough to need none.

- Header (score, device, page, pass and time, flags, Details, Copy as Markdown, Copy link), then the verdict in one sentence.
- Fix first: one ranked list of everything worth fixing. Sections that dragged while scrolling come first (a freeze counts as five dropped frames), then page load measures that are poor, then ones that need work, then memory that kept growing. Each is one row (rank, the first in red; name; rating; the main lead, usually the function in code; a chevron). Only the first is open.
- An open section names the code most likely behind it, not just the section: every slow frame is matched to the long frames the browser reported over it, and the scripts behind them are grouped by function and file and ranked by the freezes and slow frames they sat behind ("4 of 17 slow frames, all 4 freezes"). Each suspect shows its function, file name (full address on hover), what called it in plain words ("A scroll listener", "A timer"), forced layout when its scripts forced it, its time, and one fix written for that caller. Slow frames with no long script are their own line (drawing or small per-frame work), never blamed on code. Show frames pins the section in the timeline.
- Frames (the timeline) stays open; Sections, Page load and Memory fold to one row each with a summary.
- In browsers that don't report scripts, Fix first says so once and points to a Chromium run.
