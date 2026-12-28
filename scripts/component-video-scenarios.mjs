// Scripted interactions for `record-component-videos.mjs`, keyed by component.
// Coordinates are CSS pixels in the 480x360 capture frame; string targets are
// Playwright selectors resolved when the step runs. Every scenario starts and
// ends with the cursor at rest so the clip loops cleanly.

// Pointer travel, in px, for the tick-ruler flicks and the final drag.
const TICK_RULER_FLICKS = [84, 137, 200];

export const scenarios = {
	"scroll-accordion": {
		rest: { x: 458, y: 330 },
		async run(d) {
			const viewport = '[data-slot="scroll-accordion-viewport"]';
			// Scroll offset at which section `index` opens: its header reaches
			// its slot in the top stack.
			const opensAt = (index) =>
				d.page.evaluate((i) => {
					const body = document.querySelectorAll(
						'[data-slot="scroll-accordion-content"]',
					)[i];
					return body.offsetTop - 48 - i * 12;
				}, index);
			// A trackpad-like read: eased scroll, stepped with the frame clock.
			// Snapping is paused so each step lands where it is set.
			const read = async (to, ms) => {
				const from = await d.page.evaluate(
					(s) => document.querySelector(s).scrollTop,
					viewport,
				);
				const frames = Math.round(ms / (1000 / 60));
				for (let f = 1; f <= frames; f++) {
					const t = f / frames;
					const eased = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
					await d.page.evaluate(
						([s, top]) => {
							const v = document.querySelector(s);
							v.style.scrollSnapType = "none";
							v.scrollTop = top;
						},
						[viewport, from + (to - from) * eased],
					);
					await d.wait(1000 / 60);
				}
			};
			await d.wait(700);
			// Rest on the panel and read down: each next card slides up over
			// the open one and the deck builds at the top.
			await d.move({ x: 250, y: 200 }, 700);
			await d.wait(250);
			await read(await opensAt(1), 900);
			await d.wait(650);
			await read(await opensAt(2), 800);
			await d.wait(500);
			// Partway through a section the ring fills as you read.
			await read((await opensAt(2)) + 90, 700);
			await d.wait(500);
			await read(await opensAt(3), 700);
			await d.wait(700);
			// Tap the deepest card in the top stack: the panel glides back to
			// the start, riffling through the deck.
			await d.move('h3[data-slot="scroll-accordion-header"]', 750, {
				x: 0.5,
				y: 0.12,
			});
			await d.wait(200);
			await d.click();
			await d.wait(1200);
			await d.page.evaluate(
				(s) =>
					document.querySelector(s).style.removeProperty("scroll-snap-type"),
				viewport,
			);
			await d.move(d.rest, 800);
			await d.wait(600);
		},
	},
	"agent-thinking": {
		async run(d) {
			// Nothing to click: the four looks run on their own.
			d.hideCursor();
			// The scene starts a run on the virtual clock from its quiet first
			// frame: the dot cluster, the shimmer line, the orb, and the card
			// in sync. Steps land at 1.0, 2.2, 3.3, and 4.4 s while the card
			// streams its reasoning, and all four finish together at 5.5 s.
			await d.page.evaluate(() =>
				window.dispatchEvent(new Event("agent-thinking-capture")),
			);
			await d.wait(5500);
			// The card folds into its summary and the rest settle: a calm hold.
			// Ends just before the scene resets to the first frame at 7.3 s.
			await d.wait(1750);
		},
	},
	"snap-sheet": {
		rest: { x: 420, y: 320 },
		async run(d) {
			const handle = '[data-slot="snap-sheet-handle"]';
			const easeIn = (t) => t * t;
			// Grab the handle and drag it to `y`; a short hold zeroes the velocity.
			const drag = async (y, ms, { holdMs = 150, ease } = {}) => {
				const box = await d.page.locator(handle).boundingBox();
				const x = box.x + box.width / 2;
				await d.move({ x, y: box.y + box.height / 2 }, 650);
				await d.wait(150);
				await d.down();
				await d.move({ x, y }, ms, {}, ease);
				if (holdMs) await d.wait(holdMs);
				await d.up();
			};
			await d.wait(1500);
			// Half to full: the sheet pops at the top and the page scales back.
			await drag(48, 700);
			await d.wait(1000);
			// Full down to the peek height.
			await drag(232, 800);
			await d.wait(1000);
			// A flick down from peek closes it.
			const box = await d.page.locator(handle).boundingBox();
			await drag(box.y + 90, 120, { holdMs: 0, ease: easeIn });
			await d.wait(1000);
			await d.move('[data-slot="snap-sheet-trigger"]', 700, { x: 0.6, y: 0.6 });
			await d.wait(200);
			await d.click();
			await d.wait(1600);
			await d.move(d.rest, 800);
			await d.wait(500);
		},
	},

	"morph-dialog": {
		rest: { x: 440, y: 330 },
		async run(d) {
			const card = '[data-slot="morph-dialog-trigger"]';
			const photo =
				'[data-slot="morph-dialog-content"] [data-slot="morph-dialog-media"]';
			// The dialog takes focus and hands it back to the card, and both draw
			// their ring and shadow with box-shadow, which the recorder's
			// focus-hiding style strips. Nothing here shows a focus ring (a
			// pointer close returns focus without one), so drop that style.
			await d.page.evaluate(() => {
				for (const style of document.querySelectorAll("style")) {
					if (style.textContent?.startsWith("*:focus,*:focus-visible{")) {
						style.remove();
					}
				}
			});
			await d.wait(500);
			// The card grows into its dialog: the photo uncrops, the title glides.
			await d.move(card, 700, { x: 0.55, y: 0.5 });
			await d.wait(150);
			await d.click();
			await d.wait(1300);
			// Pull the photo down: the dialog rewinds under the cursor and lands
			// back in its card.
			await d.move(photo, 500, { x: 0.45, y: 0.55 });
			await d.wait(200);
			const from = await d.point(photo, { x: 0.45, y: 0.55 });
			await d.down();
			await d.move({ x: from.x - 20, y: from.y + 130 }, 600);
			await d.up();
			await d.wait(900);
			await d.move(d.rest, 700);
			await d.wait(400);
		},
	},

	"morph-lightbox": {
		rest: { x: 440, y: 330 },
		async run(d) {
			const thumb = (index) =>
				`[data-slot="morph-lightbox-trigger"] >> nth=${index}`;
			const slide = (index) =>
				`[data-slot="morph-lightbox-slide"][data-slide="${index}"]`;
			await d.wait(400);
			// The poppies lift out of their cell and uncrop to the whole photo.
			await d.move(thumb(2), 650, { x: 0.5, y: 0.55 });
			await d.wait(120);
			await d.click();
			await d.wait(750);
			// A click on the peeking neighbour brings the next photo in.
			await d.move(slide(3), 450, { x: 0.3, y: 0.5 });
			await d.wait(100);
			await d.click();
			await d.wait(750);
			// Pull it down: it shrinks under the cursor and lands in its own cell.
			await d.move(slide(3), 350, { x: 0.5, y: 0.45 });
			await d.wait(120);
			const from = await d.point(slide(3), { x: 0.5, y: 0.45 });
			await d.down();
			await d.move({ x: from.x - 30, y: from.y + 150 }, 520);
			await d.up();
			await d.wait(750);
			await d.move(d.rest, 600);
			await d.wait(300);
		},
	},

	"swipe-actions": {
		rest: { x: 455, y: 330 },
		async run(d) {
			const row = (title) =>
				`[data-slot="swipe-actions"][aria-label="${title}"]`;
			const swipe = async (title, from, distance, ms, holdMs = 150) => {
				const box = await d.page.locator(row(title)).boundingBox();
				const y = box.y + box.height * 0.55;
				const x = box.x + box.width * from;
				await d.move({ x, y }, 650);
				await d.wait(150);
				await d.down();
				await d.move({ x: x + distance, y }, ms);
				// Hold so the release has no velocity and the position decides.
				await d.wait(holdMs);
				await d.up();
			};
			await d.wait(1500);
			// A long swipe right on row 1 arms Pin, fires it, and snaps back.
			await swipe("Swipe left or right", 0.18, 260, 750, 300);
			await d.wait(900);
			// A shorter swipe left on row 1 reveals Archive and Delete.
			await swipe("Swipe left or right", 0.8, -150, 600);
			await d.wait(1000);
			// A full swipe on row 2 arms Delete, stretches it, and collapses the row.
			await swipe("Full swipe to delete", 0.85, -300, 900, 350);
			await d.wait(1300);
			await d.move(d.rest, 800);
			await d.wait(500);
		},
	},

	"number-stepper": {
		rest: { x: 455, y: 335 },
		async run(d) {
			const plus = '[aria-label="Increase Quantity"]';
			const minus = '[aria-label="Decrease Quantity"]';
			await d.wait(1500);
			// Two taps roll the value up from 3 to 5.
			await d.move(plus, 750, { x: 0.55, y: 0.6 });
			await d.wait(250);
			await d.click();
			await d.wait(350);
			await d.click();
			await d.wait(700);
			// Hold: repeats speed up until 12, where the wall nudges and stops it.
			await d.down();
			await d.wait(1500);
			await d.up();
			await d.wait(700);
			// Hold minus back down. On the virtual clock the 10th step (2) lands at
			// 1148 ms and the 11th (1) at 1214 ms, so let go in between.
			await d.move(minus, 650, { x: 0.45, y: 0.6 });
			await d.wait(250);
			await d.down();
			await d.wait(1180);
			await d.up();
			await d.wait(500);
			// One more tap to 1, then another bumps the min wall.
			await d.click();
			await d.wait(450);
			await d.click();
			await d.wait(900);
			await d.move(d.rest, 800);
			await d.wait(1500);
		},
	},

	"chart-brush": {
		rest: { x: 440, y: 330 },
		async run(d) {
			const plot = await d.page
				.locator('[data-slot="chart-brush-plot"]')
				.boundingBox();
			const grip = (edge) =>
				`[data-slot="chart-brush-${edge}"] [data-slot="chart-brush-grip"]`;
			// The preview has 90 evenly spaced days inside a 12px inset.
			const inset = (12 / 400) * plot.width;
			const xAt = (index) =>
				plot.x + inset + (index / 89) * (plot.width - inset * 2);
			const y = plot.y + plot.height * 0.45;
			await d.wait(500);
			// Pull the end handle back through the dip: the ink retracts, the
			// change rolls from +38% into the red, and each day ticks.
			await d.move(grip("end"), 800);
			await d.wait(150);
			await d.down();
			await d.move({ x: xAt(50), y: (await d.point(grip("end"))).y }, 900);
			await d.wait(120);
			await d.up();
			await d.wait(700);
			// Grab the window and slide it along the climb.
			await d.move({ x: xAt(42), y }, 600);
			await d.wait(150);
			await d.down();
			await d.move({ x: xAt(64), y }, 1100);
			await d.wait(120);
			await d.up();
			await d.wait(700);
			// Sweep a fresh range on the empty plot before the dip.
			await d.move({ x: xAt(8), y }, 650);
			await d.wait(150);
			await d.down();
			await d.move({ x: xAt(30), y }, 800);
			await d.up();
			await d.wait(700);
			// Double-click glides back to the default range, so the clip loops.
			// The second press needs clickCount 2 for the browser to fire dblclick.
			await d.click(70);
			await d.wait(60);
			await d.page.mouse.down({ clickCount: 2 });
			await d.wait(70);
			await d.page.mouse.up({ clickCount: 2 });
			await d.wait(1000);
			await d.move(d.rest, 700);
			await d.wait(400);
		},
	},

	"tick-ruler": {
		async run(d) {
			const track = '[data-slot="tick-ruler-track"]';
			const easeIn = (t) => t * t;
			const box = await d.page.locator(track).boundingBox();
			const y = box.y + box.height * 0.55;
			const right = box.x + box.width * 0.82;
			const flick = async (distance) => {
				await d.move({ x: right, y }, 700);
				await d.wait(200);
				await d.down();
				await d.move({ x: right - distance, y }, 160, {}, easeIn);
				await d.up();
			};
			await d.wait(400);
			// Flick from 25: coasts and ticks, then lands on 45.
			await flick(TICK_RULER_FLICKS[0]);
			await d.wait(1100);
			// A harder flick coasts most of the way to the top.
			await flick(TICK_RULER_FLICKS[1]);
			await d.wait(1100);
			// Drag past 90: the strip rubber-bands, pops, then springs back.
			await d.move({ x: right, y }, 500);
			await d.wait(150);
			await d.down();
			await d.move({ x: right - TICK_RULER_FLICKS[2], y }, 800);
			await d.wait(450);
			await d.up();
			await d.wait(900);
			// A flick the other way coasts back down the ruler.
			const left = box.x + box.width * 0.18;
			await d.move({ x: left, y }, 700);
			await d.wait(200);
			await d.down();
			await d.move({ x: left + TICK_RULER_FLICKS[1], y }, 160, {}, easeIn);
			await d.up();
			await d.wait(1400);
			await d.move(d.rest, 800);
			await d.wait(500);
		},
	},

	"star-rating": {
		rest: { x: 420, y: 320 },
		async run(d) {
			const star = (index) => `[data-slot="star-rating-star"] >> nth=${index}`;
			await d.wait(1200);
			// Sweep across the row: each star ticks as the preview fills.
			await d.move(star(0), 700, { x: 0.7, y: 0.55 });
			await d.wait(200);
			await d.move(star(4), 900, { x: 0.7, y: 0.55 });
			await d.wait(250);
			// A full five pops.
			await d.click();
			await d.wait(900);
			// The left half of the second star picks 1.5.
			await d.move(star(1), 700, { x: 0.25, y: 0.55 });
			await d.wait(250);
			await d.click();
			await d.wait(900);
			// Back to 3.5, where the clip started.
			await d.move(star(3), 700, { x: 0.25, y: 0.55 });
			await d.wait(250);
			await d.click();
			await d.wait(900);
			await d.move(d.rest, 800);
			await d.wait(800);
		},
	},

	"hold-to-confirm": {
		async run(d) {
			const button = '[data-slot="hold-to-confirm"]';
			await d.wait(300);
			await d.move(button, 750, { x: 0.62, y: 0.62 });
			await d.wait(250);
			// Full hold confirms, then the component resets on its own.
			await d.down();
			await d.wait(1950);
			await d.up();
			await d.wait(2300);
			// Early release springs back.
			await d.down();
			await d.wait(750);
			await d.up();
			await d.wait(700);
			await d.move(d.rest, 800);
			await d.wait(500);
		},
	},

	"interactive-sprite": {
		rest: { x: 400, y: 320 },
		async run(d) {
			await d.wait(300);
			await d.move({ x: 70, y: 120 }, 900);
			await d.wait(450);
			await d.move({ x: 240, y: 20 }, 800);
			await d.wait(450);
			await d.move({ x: 430, y: 110 }, 800);
			await d.wait(450);
			await d.move({ x: 330, y: 300 }, 800);
			await d.wait(450);
			await d.move({ x: 110, y: 290 }, 800);
			await d.wait(450);
			await d.move(d.rest, 900);
			await d.wait(1300);
		},
	},

	"tile-field": {
		rest: { x: 420, y: 320 },
		async run(d) {
			await d.wait(300);
			await d.move({ x: 50, y: 150 }, 900);
			await d.move({ x: 440, y: 120 }, 2200);
			await d.move({ x: 250, y: 60 }, 900);
			await d.move({ x: 160, y: 200 }, 900);
			await d.move(d.rest, 1000);
			await d.wait(1600);
		},
	},

	"search-command": {
		async run(d) {
			const trigger = 'button:has-text("Search")';
			const select = async (query) => {
				await d.move(trigger, 700);
				await d.wait(150);
				await d.click();
				await d.wait(500);
				await d.move({ x: 400, y: 330 }, 500);
				await d.type(query, 110);
				await d.wait(500);
				await d.key("ArrowDown");
				await d.wait(350);
				await d.key("ArrowUp");
				await d.wait(450);
				await d.key("Enter");
				await d.wait(900);
			};
			await d.wait(300);
			await select("bill");
			await select("home");
			await d.blur();
			await d.move(d.rest, 600);
			await d.wait(400);
		},
	},

	"tailwindcss-buttons": {
		rest: { x: 250, y: 330 },
		async run(d) {
			const buttons = ["Primary", "Secondary", "3D Button", "3D Destructive"];
			await d.wait(300);
			for (const label of buttons) {
				await d.move(`button:has-text("${label}")`, 650, { x: 0.6, y: 0.6 });
				await d.wait(350);
				await d.click(260);
				await d.wait(450);
			}
			await d.move(d.rest, 800);
			await d.wait(500);
		},
	},

	"component-sidebar": {
		rest: { x: 400, y: 320 },
		async run(d) {
			const link = (title) =>
				`[data-slot="component-sidebar"] a:has-text("${title}")`;
			await d.wait(300);
			for (const title of ["Installation", "Changelog", "Button", "Dialog"]) {
				await d.move(link(title), 600, { x: 0.35, y: 0.5 });
				await d.wait(200);
				await d.click();
				await d.wait(550);
			}
			await d.move(link("Overview"), 700, { x: 0.35, y: 0.5 });
			await d.wait(200);
			await d.click();
			await d.wait(500);
			await d.move(d.rest, 800);
			await d.wait(500);
		},
	},

	"peeping-button": {
		rest: { x: 400, y: 320 },
		async run(d) {
			await d.wait(1300);
			await d.move({ x: 60, y: 60 }, 1100);
			await d.wait(300);
			await d.move({ x: 430, y: 70 }, 1300);
			await d.wait(300);
			await d.move({ x: 240, y: 330 }, 1100);
			await d.wait(300);
			await d.move('[data-slot="peeping-button"]', 900, { x: 0.6, y: 0.6 });
			await d.wait(500);
			await d.click();
			await d.wait(700);
			await d.move(d.rest, 900);
			await d.wait(1200);
		},
	},

	"brand-context-menu": {
		rest: { x: 380, y: 300 },
		async run(d) {
			const items = '[role="menuitem"]';
			await d.wait(300);
			await d.move('button[aria-label^="Open TentUI"]', 900, {
				x: 0.3,
				y: 0.55,
			});
			await d.wait(300);
			await d.click(110, "right");
			await d.wait(700);
			const count = await d.page.locator(items).count();
			for (let index = 0; index < Math.min(count, 4); index++) {
				await d.move(`${items} >> nth=${index}`, 420, { x: 0.4, y: 0.5 });
				await d.wait(380);
			}
			await d.wait(300);
			await d.key("Escape");
			await d.blur();
			await d.wait(500);
			await d.move(d.rest, 800);
			await d.wait(600);
		},
	},

	"prompt-chip-input": {
		rest: { x: 400, y: 320 },
		async run(d) {
			// The capture scene starts focused, with "Ask " typed.
			await d.key("Control+End");
			await d.wait(500);
			// Grow: the live capsule follows each letter, the ghost and list appear.
			await d.type("@an", 140);
			await d.wait(450);
			// Solidify: the capsule morphs into the Ana Lima chip.
			await d.key("Tab");
			await d.wait(550);
			await d.type("to tidy the notes with ~op", 55);
			await d.wait(350);
			await d.key("Tab");
			await d.wait(800);
			// Melt: one Backspace turns the Opus chip back into "~Opus".
			await d.key("Backspace");
			await d.wait(650);
			// It's plain text again: the next Backspace deletes a letter.
			await d.key("Backspace");
			await d.wait(450);
			await d.type("s", 200);
			await d.key("Tab");
			await d.wait(900);
			// Back to "Ask " for the loop.
			await d.key("Control+a");
			await d.page.keyboard.type("Ask ");
			await d.wait(400);
		},
	},

	"fluid-tooltip": {
		rest: { x: 410, y: 320 },
		async run(d) {
			const tool = (label) =>
				`[data-slot="fluid-tooltip-trigger"][aria-label="${label}"]`;
			await d.wait(300);
			// Rest on Bold: after the delay the bubble fades in above it.
			await d.move(tool("Bold"), 700, { x: 0.5, y: 0.6 });
			await d.wait(800);
			// Slide along: each step the bubble glides over and the label crossfades.
			for (const label of ["Italic", "Link", "Comment"]) {
				await d.move(tool(label), 380, { x: 0.5, y: 0.6 });
				await d.wait(label === "Comment" ? 650 : 320);
			}
			// A quick sweep back heads straight to Bold.
			await d.move(tool("Bold"), 260, { x: 0.5, y: 0.6 });
			await d.wait(600);
			// Leaving the toolbar straight down fades it out without crossing Italic.
			const bold = await d.page.locator(tool("Bold")).first().boundingBox();
			await d.move(
				{ x: bold.x + bold.width / 2, y: bold.y + bold.height + 40 },
				300,
			);
			await d.move(d.rest, 600);
			await d.wait(450);
		},
	},

	"ink-filter-bar": {
		rest: { x: 330, y: 300 },
		async run(d) {
			const chip = (label) =>
				`[data-slot="ink-filter-bar-chip"]:has-text("${label}")`;
			await d.wait(250);
			// Ink buds from the pill, floods Cycling, and the count rolls to 17.
			await d.move(chip("Cycling"), 500, { x: 0.5, y: 0.6 });
			await d.wait(150);
			await d.click();
			await d.wait(700);
			// Tennis joins the same capsule: 11 results.
			await d.move(chip("Tennis"), 380, { x: 0.5, y: 0.6 });
			await d.wait(120);
			await d.click();
			await d.wait(750);
			// Cycling tears free and drains back, then Tennis, back to 24.
			await d.move(chip("Cycling"), 380, { x: 0.5, y: 0.6 });
			await d.wait(100);
			await d.click();
			await d.wait(700);
			await d.move(chip("Tennis"), 320, { x: 0.5, y: 0.6 });
			await d.wait(100);
			await d.click();
			await d.wait(650);
			await d.move(d.rest, 500);
			await d.wait(150);
		},
	},

	"liquid-glass-menu": {
		rest: { x: 300, y: 330 },
		async run(d) {
			const items = '[data-slot="liquid-glass-menu-item"]';
			await d.wait(300);
			await d.move('[data-slot="liquid-glass-menu-trigger"]', 550, {
				x: 0.55,
				y: 0.6,
			});
			await d.wait(100);
			// The button flows into the panel and the rows sharpen.
			await d.click();
			await d.wait(550);
			// Down the rows and back up: the lens slides after the pointer.
			for (const index of [0, 1, 2, 0]) {
				await d.move(`${items} >> nth=${index}`, 320, { x: 0.45, y: 0.5 });
				await d.wait(170);
			}
			// A click on the page outside drains it back into the button.
			await d.move({ x: 140, y: 120 }, 400);
			await d.wait(80);
			await d.click();
			await d.wait(600);
			await d.move(d.rest, 500);
			await d.wait(200);
		},
	},

	"animated-tabs": {
		rest: { x: 360, y: 320 },
		async run(d) {
			const tab = (label) =>
				`[data-slot="animated-tabs-trigger"]:has-text("${label}")`;
			await d.wait(300);
			for (const label of ["Analytics", "Settings", "Overview"]) {
				await d.move(tab(label), 650, { x: 0.55, y: 0.6 });
				await d.wait(200);
				await d.click();
				await d.wait(900);
			}
			await d.move(d.rest, 800);
			await d.wait(600);
		},
	},

	"liquid-glass-carousel": {
		rest: { x: 450, y: 330 },
		async run(d) {
			const current = '[data-slot="liquid-glass-carousel-item"][data-current]';
			// Autoplay steps twice (every 2.2 s) while the cursor rests off the
			// column: each card drains into the top edge as the next is born
			// from the bottom one.
			await d.wait(4700);
			// Then a slow drag up melts the next card in by hand.
			await d.move(current, 750, { x: 0.5, y: 0.6 });
			await d.wait(150);
			const from = await d.point(current, { x: 0.5, y: 0.6 });
			await d.down();
			await d.move({ x: from.x, y: from.y - 120 }, 700);
			await d.wait(120);
			await d.up();
			await d.wait(900);
			await d.move(d.rest, 800);
			await d.wait(600);
		},
	},

	"glass-toggle": {
		rest: { x: 420, y: 310 },
		async run(d) {
			const thumb = '[data-slot="glass-toggle-thumb"]';
			const track = '[data-slot="glass-toggle-track"]';
			await d.wait(400);
			// Starts on (sun, amber rim). Click: the moon reassembles, the rim runs to lilac.
			await d.move(thumb, 700);
			await d.wait(250);
			await d.click();
			await d.wait(1400);
			// Click again: back to the sun, the light runs the same way round.
			await d.move(thumb, 250);
			await d.wait(200);
			await d.click();
			await d.wait(1400);
			// Drag the glass slowly to scrub the flip both ways, then let go on the on side so the loop starts and ends the same.
			await d.move(thumb, 250);
			await d.wait(200);
			await d.down();
			await d.wait(120);
			await d.move(track, 1200, { x: 0.5, y: 0.5 });
			await d.wait(200);
			await d.move(track, 700, { x: 0.68, y: 0.5 });
			await d.wait(200);
			await d.move(track, 900, { x: 0.22, y: 0.5 });
			await d.wait(200);
			await d.move(track, 900, { x: 0.85, y: 0.5 });
			await d.wait(100);
			await d.up();
			await d.wait(1400);
			await d.move(d.rest, 650);
			await d.wait(300);
		},
	},

	"theme-toggle": {
		rest: { x: 360, y: 300 },
		async run(d) {
			const toggle = '[data-slot="button"], button';
			await d.wait(300);
			await d.move(toggle, 800, { x: 0.6, y: 0.65 });
			await d.wait(300);
			await d.click();
			await d.wait(1500);
			await d.click();
			await d.wait(1300);
			await d.move(d.rest, 800);
			await d.wait(600);
		},
	},

	"copy-button": {
		rest: { x: 380, y: 300 },
		async run(d) {
			await d.wait(300);
			await d.move("button", 800, { x: 0.6, y: 0.65 });
			await d.wait(300);
			await d.click();
			await d.wait(2600);
			await d.click();
			await d.wait(1200);
			await d.move(d.rest, 800);
			await d.wait(1600);
		},
	},

	"email-dock": {
		rest: { x: 400, y: 330 },
		async run(d) {
			const action = (index) =>
				`[data-slot="email-dock-action"] >> nth=${index}`;
			await d.wait(300);
			for (const index of [0, 1, 2]) {
				await d.move(action(index), 700);
				await d.wait(1300);
			}
			await d.move(action(0), 900);
			await d.wait(900);
			await d.move(d.rest, 800);
			await d.wait(900);
		},
	},

	"stateful-button": {
		rest: { x: 400, y: 330 },
		async run(d) {
			const button = (index) => `[data-slot="stateful-button"] >> nth=${index}`;
			await d.wait(300);
			await d.move(button(0), 750, { x: 0.6, y: 0.6 });
			await d.wait(250);
			await d.click();
			await d.wait(2900);
			await d.move({ x: 330, y: 270 }, 600);
			await d.wait(400);
			await d.move(button(0), 700, { x: 0.4, y: 0.5 });
			await d.wait(250);
			await d.click();
			await d.wait(2900);
			await d.move(d.rest, 800);
			await d.wait(500);
		},
	},

	"animated-arrow": {
		rest: { x: 380, y: 300 },
		async run(d) {
			await d.wait(300);
			await d.move("button", 800, { x: 0.45, y: 0.6 });
			await d.wait(1200);
			await d.move({ x: 300, y: 250 }, 600);
			await d.wait(700);
			await d.move("button", 700, { x: 0.8, y: 0.6 });
			await d.wait(500);
			await d.click(140);
			await d.wait(900);
			await d.move(d.rest, 800);
			await d.wait(800);
		},
	},

	"scribbled-text": {
		async run(d) {
			// The capture scene cycles four marks every 2s; one full cycle loops.
			d.hideCursor();
			await d.wait(8000);
		},
	},

	"ascii-decode-text": {
		rest: { x: 420, y: 320 },
		async run(d) {
			const headline = '[data-slot="ascii-decode-text"]';
			// The capture scene decodes 400 ms after the first pointer move and
			// re-encodes at 5 s, so the take starts and ends as ASCII art.
			await d.wait(1700);
			await d.move(headline, 600, { x: 0.04, y: 0.55 });
			// Glide across: the lens re-encodes the letters and heals behind.
			await d.move(headline, 1700, { x: 0.96, y: 0.45 }, (t) => t);
			await d.move(d.rest, 700);
			await d.wait(2300);
		},
	},

	"rotary-knob": {
		async run(d) {
			const dial = '[data-slot="rotary-knob-dial"]';
			await d.wait(600);
			await d.move(dial, 650, { x: 0.5, y: 0.6 });
			await d.wait(150);
			const start = await d.point(dial, { x: 0.5, y: 0.6 });
			// Drag up: the pointer springs onto each detent with a tick.
			await d.down();
			await d.wait(100);
			await d.move({ x: start.x, y: start.y - 120 }, 1100);
			await d.wait(250);
			await d.up();
			await d.wait(200);
			// Second stroke runs into the max: it rubber-bands and thunks.
			await d.move(start, 450);
			await d.down();
			await d.move({ x: start.x, y: start.y - 150 }, 900);
			await d.wait(450);
			await d.up();
			await d.wait(400);
			// A quick spin down: the ticks blur into a rattle.
			await d.move(start, 450);
			await d.down();
			await d.move({ x: start.x, y: start.y + 150 }, 450);
			await d.wait(150);
			await d.up();
			await d.wait(900);
			await d.move(d.rest, 650);
			await d.wait(300);
		},
	},

	"before-after-compare": {
		rest: { x: 420, y: 330 },
		async run(d) {
			const handle = '[data-slot="before-after-compare"] [data-slot="handle"]';
			await d.wait(600);
			await d.move(handle, 700);
			await d.wait(150);
			const start = await d.point(handle);
			// Grab the handle and reveal more of the dark side, then the light.
			await d.down();
			await d.wait(100);
			await d.move({ x: start.x - 140, y: start.y + 6 }, 900);
			await d.wait(350);
			await d.move({ x: start.x + 150, y: start.y - 4 }, 1300);
			await d.wait(350);
			// Settle back on the middle so the clip loops on the first frame.
			await d.move(start, 800);
			await d.wait(100);
			await d.up();
			await d.wait(300);
			await d.move(d.rest, 750);
			await d.wait(500);
		},
	},

	"pagination-rail": {
		rest: { x: 420, y: 315 },
		async run(d) {
			const pageBtn = (n) => `[data-pagination-page="${n}"]`;
			const endPeek = '[data-peek-side="end"]';
			const trayPage = (n) =>
				`[data-slot="pagination-rail-peek-page"]:has-text("${n}")`;

			await d.wait(450);
			// Hover page 4 so the floating preview card appears, then slide the pill over.
			await d.move(pageBtn(4), 620, { x: 0.5, y: 0.55 });
			await d.wait(320);
			await d.click();
			await d.wait(650);

			// Rest on the edge-masked peek slot to open the Peek Tray into upcoming pages.
			await d.move(endPeek, 520, { x: 0.5, y: 0.55 });
			await d.wait(500);
			// Glide up into the tray, preview page 8, and jump straight to it.
			await d.move(trayPage(8), 420, { x: 0.5, y: 0.55 });
			await d.wait(480);
			await d.click();
			await d.wait(780);

			// Slide back to page 1, then settle onto page 2 so the clip loops on frame 1.
			await d.move(pageBtn(1), 580, { x: 0.5, y: 0.55 });
			await d.wait(180);
			await d.click();
			await d.wait(520);
			await d.move(pageBtn(2), 360, { x: 0.5, y: 0.55 });
			await d.wait(160);
			await d.click();
			await d.wait(280);
			await d.move(d.rest, 620);
			await d.wait(500);
		},
	},

	"variable-font-hover": {
		rest: { x: 400, y: 320 },
		async run(d) {
			const text = '[data-slot="variable-font-hover"]';
			await d.wait(600);
			// Sweep across the headline: the weight swells under the pointer.
			await d.move(text, 750, { x: 0.04, y: 0.55 });
			await d.wait(200);
			await d.move(text, 1600, { x: 0.96, y: 0.55 });
			await d.wait(250);
			await d.move(text, 1300, { x: 0.3, y: 0.5 });
			await d.wait(400);
			// Leave: the type relaxes back to its resting weight.
			await d.move(d.rest, 750);
			await d.wait(1100);
		},
	},

	"text-scramble": {
		rest: { x: 410, y: 315 },
		async run(d) {
			const trigger = '[data-slot="text-scramble-capture-trigger"]';
			await d.wait(500);
			// Hover onto Precision to scramble it in place.
			await d.move(trigger, 600, { x: 0.52, y: 0.55 });
			await d.wait(1100);
			// Click to morph Precision -> Clarity.
			await d.click();
			await d.wait(1250);
			// Click to morph Clarity -> Velocity.
			await d.click();
			await d.wait(1250);
			// Click to morph Velocity -> Precision so the clip loops on frame 1.
			await d.click();
			await d.wait(1100);
			await d.move(d.rest, 650);
			await d.wait(500);
		},
	},

	"hover-peek-card": {
		rest: { x: 432, y: 318 },
		async run(d) {
			const first = '[data-peek-trigger="edge-cache"]';
			const second = '[data-peek-trigger="surface-tokens"]';
			const card = '[data-slot="hover-peek-card-content"]';

			await d.wait(400);
			// Hover the first inline pill so the preview card lifts out of it.
			await d.move(first, 620, { x: 0.5, y: 0.5 });
			await d.wait(650);
			// Drift smoothly onto the open card to show the safe bridge and subtle sheen.
			await d.move(card, 520, { x: 0.72, y: 0.36 });
			await d.wait(220);
			await d.move(card, 560, { x: 0.28, y: 0.52 });
			await d.wait(280);
			// Glide to the sibling pill for an instant zero-delay group handoff.
			await d.move(second, 560, { x: 0.5, y: 0.5 });
			await d.wait(900);
			// Return to rest so the card settles closed and the loop starts clean.
			await d.move(d.rest, 640);
			await d.wait(620);
		},
	},

	"range-span": {
		rest: { x: 432, y: 318 },
		async run(d) {
			const low = '[data-slot="range-span-thumb"][data-handle="low"]';
			const high = '[data-slot="range-span-thumb"][data-handle="high"]';
			// Drags a thumb through the given x offsets, then back to where it started.
			const drag = async (thumb, offsets) => {
				await d.move(thumb, 620);
				await d.wait(160);
				const from = await d.point(thumb);
				await d.down();
				for (const [dx, ms] of offsets) {
					await d.move({ x: from.x + dx, y: from.y }, ms);
					await d.wait(120);
				}
				await d.move(from, 520);
				await d.wait(120);
				await d.up();
			};

			await d.wait(400);
			// Pull the low thumb down to the floor, then up past the middle.
			await drag(low, [
				[-80, 560],
				[70, 620],
			]);
			await d.wait(280);
			// Stretch the high thumb to the ceiling, then squeeze it into the gap.
			await drag(high, [
				[80, 560],
				[-90, 640],
			]);
			await d.wait(300);
			await d.move(d.rest, 640);
			await d.wait(500);
		},
	},

	"time-ring": {
		rest: { x: 432, y: 318 },
		async run(d) {
			const dial = '[data-slot="time-ring-dial"]';
			const end = '[data-slot="time-ring-end"]';
			const box = await d.page.locator(dial).boundingBox();
			const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
			const polar = (p) => ({
				angle: Math.atan2(p.y - center.y, p.x - center.x),
				radius: Math.hypot(p.x - center.x, p.y - center.y),
			});
			const at = (angle, radius) => ({
				x: center.x + Math.cos(angle) * radius,
				y: center.y + Math.sin(angle) * radius,
			});
			// Drags along the ring from `from` through each angle offset in turn,
			// in small steps so the pointer follows the circle, not a chord.
			const sweep = async (from, offsets) => {
				const { angle, radius } = polar(from);
				let current = angle;
				await d.down();
				for (const [delta, ms] of offsets) {
					const target = angle + delta;
					const steps = 12;
					const step = (target - current) / steps;
					for (let i = 1; i <= steps; i++) {
						await d.move(
							at(current + step * i, radius),
							ms / steps,
							{},
							(t) => t,
						);
					}
					current = target;
					await d.wait(140);
				}
				await d.up();
			};

			await d.wait(400);
			// Sleep in: pull the wake-up handle two hours later, then back.
			await d.move(end, 620);
			await d.wait(160);
			const endPoint = await d.point(end);
			await sweep(endPoint, [
				[Math.PI / 6, 720],
				[0, 620],
			]);
			await d.wait(300);
			// Grab the arc's middle and shift the whole night, then return it.
			const { angle: endAngle, radius } = polar(endPoint);
			const mid = at(endAngle - Math.PI / 3, radius);
			await d.move(mid, 560);
			await d.wait(160);
			await sweep(mid, [
				[-Math.PI / 4, 760],
				[0, 680],
			]);
			await d.wait(300);
			await d.move(d.rest, 640);
			await d.wait(500);
		},
	},

	"contribution-heat": {
		rest: { x: 432, y: 318 },
		async run(d) {
			const cell = (iso) =>
				`[data-slot="contribution-heat-cell"][data-date="${iso}"]`;
			const legendLevel = (lvl) =>
				`[data-slot="contribution-heat-legend-swatch"][data-level="${lvl}"]`;

			await d.wait(450);
			// Glide into the calendar from the left and sweep across a sprint cluster.
			await d.move(cell("2026-08-14"), 640, { x: 0.5, y: 0.5 });
			await d.wait(420);
			await d.move(cell("2026-09-18"), 720, { x: 0.5, y: 0.5 });
			await d.wait(420);
			await d.move(cell("2026-10-29"), 740, { x: 0.5, y: 0.5 });
			await d.wait(450);
			await d.move(cell("2026-11-12"), 520, { x: 0.5, y: 0.5 });
			await d.wait(420);
			// Briefly preview level 4 peak days on the interactive legend.
			await d.move(legendLevel(4), 520, { x: 0.5, y: 0.5 });
			await d.wait(650);
			await d.move(d.rest, 600);
			await d.wait(500);
		},
	},

	"typing-indicator": {
		rest: { x: 430, y: 315 },
		async run(d) {
			const mode = (id) => `[data-typing-mode="${id}"]`;

			// Let the calligraphic ink stroke complete a full expressive pass.
			await d.wait(1550);
			// Switch to spring-coupled dots and multi-user presence ("Maya and Sam").
			await d.move(mode("dots"), 560, { x: 0.5, y: 0.55 });
			await d.wait(140);
			await d.click();
			await d.wait(1650);
			// Switch to rhythmic wave bars.
			await d.move(mode("wave"), 460, { x: 0.5, y: 0.55 });
			await d.wait(140);
			await d.click();
			await d.wait(1450);
			// Return to the calligraphic ink stroke so the loop matches frame 1 cleanly.
			await d.move(mode("ink"), 500, { x: 0.5, y: 0.55 });
			await d.wait(140);
			await d.click();
			await d.move(d.rest, 580);
			await d.wait(450);
		},
	},

	"date-scrub-field": {
		rest: { x: 424, y: 318 },
		async run(d) {
			const seg = (part) =>
				`[data-slot="date-scrub-segment"][data-part="${part}"]`;
			const scrub = async (part, forwardPx, returnPx, durationMs = 780) => {
				await d.move(seg(part), 520, { x: 0.5, y: 0.55 });
				await d.wait(160);
				const start = await d.point(seg(part), { x: 0.5, y: 0.55 });
				await d.down();
				await d.wait(90);
				await d.move({ x: start.x + forwardPx, y: start.y }, durationMs);
				await d.wait(260);
				await d.move(
					{ x: start.x + forwardPx - returnPx, y: start.y },
					durationMs,
				);
				await d.wait(160);
				await d.up();
				await d.wait(300);
			};

			await d.wait(450);
			// Step sizes: day 18px, month 24.3px, year 20.7px. The first ~4-7px only
			// arms the drag, and the remainder carries across the reversal, so aim
			// each leg mid-step: forward = arm + n*step + step/2, back = forward
			// travel past arming + step/2. That lands back on the start value.
			// Day forward 5 steps and back 5.
			await scrub("day", 106, 108, 820);
			// Month forward 3 steps and back 3.
			await scrub("month", 92, 97, 760);
			// Year forward 2 steps and back 2.
			await scrub("year", 59, 62, 640);
			// Blur focus so the resting frame matches frame 1 identically.
			await d.page.evaluate(() => {
				if (document.activeElement instanceof HTMLElement) {
					document.activeElement.blur();
				}
			});
			await d.move(d.rest, 580);
			await d.wait(500);
		},
	},

	"sparkline-stat": {
		rest: { x: 430, y: 326 },
		async run(d) {
			const plot = await d.page
				.locator('[data-slot="sparkline-stat-plot"]')
				.boundingBox();
			// The preview has 30 evenly spaced days across the plot.
			const xAt = (index) => plot.x + (index / 29) * plot.width;
			const y = plot.y + plot.height * 0.5;
			await d.wait(500);
			// Enter from below and scrub back through the month: the marker
			// springs point to point and the headline follows each value.
			await d.move({ x: xAt(24), y }, 700);
			await d.wait(350);
			await d.move({ x: xAt(6), y }, 1500);
			await d.wait(500);
			// Glide forward to a weekly peak and rest on it.
			await d.move({ x: xAt(16), y }, 900);
			await d.wait(700);
			// Leave the line: the marker springs home and the digits roll back
			// to today's value.
			await d.move(d.rest, 750);
			await d.wait(900);
		},
	},

	"story-reels": {
		rest: { x: 424, y: 318 },
		async run(d) {
			const stage = '[data-slot="story-reels-stage"]';
			// Opens on story two of four, its segment filling on the clock.
			await d.wait(900);
			// A tap on the right half: story three slides in and its segment starts.
			await d.move(stage, 650, { x: 0.78, y: 0.55 });
			await d.wait(120);
			await d.click();
			await d.wait(1000);
			// Press and hold: the rail and caption fade away and the fill freezes,
			// then pick up exactly where they stopped on release.
			await d.down();
			await d.wait(1300);
			await d.up();
			await d.wait(700);
			// Swipe left: the track follows the cursor and springs on to story four
			// at the release speed.
			const from = await d.point(stage, { x: 0.78, y: 0.55 });
			await d.down();
			await d.move({ x: from.x - 130, y: from.y + 6 }, 260);
			await d.up();
			await d.wait(900);
			// Two taps on the left half step back to story two, where the clip began.
			await d.move(stage, 500, { x: 0.2, y: 0.55 });
			await d.wait(100);
			await d.click();
			await d.wait(420);
			await d.click();
			await d.wait(700);
			await d.move(d.rest, 650);
			await d.wait(400);
		},
	},
	"kinetic-heading": {
		rest: { x: 420, y: 318 },
		async run(d) {
			const replay = '[data-slot="kinetic-heading-replay"]';
			// Open on the settled headline, then reach for Replay.
			await d.wait(600);
			await d.move(replay, 620, { x: 0.5, y: 0.55 });
			await d.wait(160);
			// Words drop below their masks and rise back one beat at a time.
			await d.click();
			await d.wait(1500);
			// Replay again, then interrupt mid-reveal: it restarts from hidden
			// without flashing the settled text.
			await d.click();
			await d.wait(260);
			await d.click();
			await d.wait(1500);
			await d.move(d.rest, 620);
			await d.wait(600);
		},
	},

	"step-progress": {
		rest: { x: 430, y: 330 },
		async run(d) {
			const next = '[data-slot="step-progress-next"]';
			// The first clickable step is always "Account" once it is complete.
			const account = '[data-slot="step-progress-trigger"]';
			// Opens on "Payment" with two steps complete.
			await d.wait(700);
			await d.move(next, 640, { x: 0.5, y: 0.55 });
			await d.wait(140);
			// Continue: the fill springs to "Review" and its dot pops 0.85 -> 1
			// as the fill lands, while "Payment" draws its check.
			await d.click();
			await d.wait(950);
			// Finish: every step completes and the last check draws in.
			await d.click();
			await d.wait(1100);
			// Click the completed "Account" step: the fill retracts the whole
			// rail in one spring and each dot dims as the fill leaves it.
			await d.move(account, 700, { x: 0.5, y: 0.3 });
			await d.wait(160);
			await d.click();
			await d.wait(1100);
			// Two quick Continues: the second retargets the moving fill from
			// where it is, ending back on "Payment" so the clip loops.
			await d.move(next, 700, { x: 0.5, y: 0.55 });
			await d.wait(140);
			await d.click();
			await d.wait(180);
			await d.click();
			await d.wait(1000);
			await d.move(d.rest, 620);
			await d.wait(600);
		},
	},

	"money-field": {
		rest: { x: 430, y: 322 },
		async run(d) {
			const topUp = (index) =>
				`[data-slot="money-field-preview-top-up"] >> nth=${index}`;
			const suffix = '[data-slot="money-field-suffix"]';
			await d.wait(700);
			// Top-ups: only the hundreds digit rolls (1.250 → 1.350), then the
			// tens and hundreds roll together, staggered from the right.
			await d.move(topUp(2), 650, { x: 0.5, y: 0.55 });
			await d.wait(160);
			await d.click();
			await d.wait(700);
			await d.move(topUp(1), 420, { x: 0.5, y: 0.55 });
			await d.wait(140);
			await d.click();
			await d.wait(700);
			// Pressing the euro sign focuses the amount with the caret at the end.
			await d.move(suffix, 620, { x: 0.45, y: 0.55 });
			await d.wait(160);
			await d.click();
			await d.wait(300);
			// Backspace through the cents and the decimal, then into the amount:
			// the group separator drops out and the suffix slides left to fit.
			for (let step = 0; step < 5; step++) {
				await d.key("Backspace");
				await d.wait(step < 3 ? 170 : 260);
			}
			// Type it back up: the separator returns as the amount regroups,
			// and the suffix slides right with every new digit.
			await d.type("28", 230);
			await d.type(",5", 230);
			await d.wait(500);
			// Blur pads the cents: the last digit rises in and the suffix follows.
			await d.blur();
			await d.wait(900);
			await d.move(d.rest, 620);
			await d.wait(600);
		},
	},

	"inline-convert": {
		rest: { x: 440, y: 332 },
		async run(d) {
			// Opens focused, caret after "21.1 km", with "≈ 13.1 mi" waiting.
			await d.wait(900);
			// Tab: the suggestion flies left into the quantity's place.
			await d.key("Tab");
			await d.wait(1000);
			// A new note: the duration is spotted as it is typed.
			await d.key("ControlOrMeta+a");
			await d.type("Swim 1h30", 110);
			await d.wait(700);
			// Down picks the other reading; it rolls into the suggestion.
			await d.key("ArrowDown");
			await d.wait(800);
			await d.key("Tab");
			// The capture resets to the opening frame 1.4s after the second swap.
			await d.wait(1750);
		},
	},

	"effort-picker": {
		rest: { x: 452, y: 338 },
		async run(d) {
			const face = '[data-slot="effort-picker-face"]';
			const track = await d.page
				.locator('[data-slot="effort-picker-track"]')
				.boundingBox();
			const step = track.width / 4;
			await d.wait(450);
			// Held by its lower edge, so the cursor doesn't cover the face.
			const middle = await d.point(face);
			const x = middle.x + 25;
			const y = middle.y + 26;
			await d.move({ x, y }, 600);
			await d.wait(120);
			// Down to sleep, then all the way up with a stop at each mood.
			await d.down();
			await d.wait(100);
			await d.move({ x: x - step, y: y + 2 }, 650);
			await d.wait(500);
			await d.move({ x: x + step, y }, 1000);
			await d.wait(450);
			await d.move({ x: x + step * 2, y: y - 2 }, 700);
			await d.wait(350);
			await d.up();
			await d.wait(700);
			// A tap on a label brings it back to where the clip starts.
			await d.move({ x: middle.x, y: track.y + track.height - 12 }, 700);
			await d.wait(120);
			await d.down();
			await d.wait(60);
			await d.up();
			await d.wait(500);
			await d.move(d.rest, 600);
			await d.wait(500);
		},
	},

	"card-flip-form": {
		rest: { x: 446, y: 326 },
		async run(d) {
			const field = (name) => `[data-field="${name}"] input`;
			const replace = async (text, perCharMs) => {
				await d.key("Control+A");
				await d.wait(120);
				await d.type(text, perCharMs);
			};
			await d.wait(450);
			// Another brand: new color, new grouping, and back again.
			await d.move(field("number"), 600, { x: 0.86, y: 0.6 });
			await d.click();
			await d.wait(200);
			await replace("378282246310005", 65);
			await d.wait(650);
			await replace("4242424242424242", 50);
			await d.wait(450);
			// The code is on the back.
			await d.move(field("cvv"), 450, { x: 0.8, y: 0.6 });
			await d.click();
			await d.wait(650);
			await d.type("123", 170);
			await d.wait(800);
			// Emptied and left, so the last frame matches the first.
			await d.key("Control+A");
			await d.key("Backspace");
			await d.wait(200);
			await d.blur();
			await d.move(d.rest, 600);
			await d.wait(700);
		},
	},

	"slide-to-confirm": {
		rest: { x: 452, y: 338 },
		async run(d) {
			const knob = '[data-slot="slide-to-confirm-knob"]';
			const { width } = await d.page
				.locator('[data-slot="slide-to-confirm"]')
				.boundingBox();
			await d.wait(500);
			await d.move(knob, 650);
			await d.wait(150);
			const { x, y } = await d.point(knob);
			// Halfway, then let go: the knob slides back and bounces off the wall.
			await d.down();
			await d.wait(120);
			await d.move({ x: x + width * 0.46, y: y + 2 }, 800);
			await d.wait(150);
			await d.up();
			await d.wait(750);
			// All the way: the end takes the knob, and letting go pays.
			await d.move({ x, y }, 450);
			await d.wait(120);
			await d.down();
			await d.wait(100);
			await d.move({ x: x + width * 0.74, y: y - 2 }, 950);
			await d.wait(500);
			await d.up();
			await d.wait(200);
			await d.move(d.rest, 600);
			// 1.4s of paying, 1.5s paid, then the way back to the start.
			await d.wait(3300);
		},
	},

	"event-drag-grid": {
		rest: { x: 462, y: 338 },
		async run(d) {
			const event = (label) =>
				d.page.locator(`[aria-label^="${label}"]`).boundingBox();
			const area = await d.page
				.locator('[data-slot="event-drag-grid-area"]')
				.boundingBox();
			const day = area.width / 4;
			// 5.5 hours on the grid.
			const hour = area.height / 5.5;
			await d.wait(600);
			// String trio goes to Wednesday, where the mix makes room for it.
			let box = await event("String trio");
			const grab = { x: box.x + box.width / 2, y: box.y + 18 };
			await d.move(grab, 650);
			await d.wait(140);
			await d.down();
			await d.wait(80);
			await d.move({ x: grab.x + day * 0.35, y: grab.y + hour * 0.3 }, 420);
			await d.move({ x: grab.x + day * 1.05, y: grab.y + hour * 0.75 }, 420);
			await d.wait(450);
			// Up past it: the mix takes its width back.
			await d.move({ x: grab.x + day, y: grab.y - hour * 0.5 }, 620);
			await d.wait(350);
			await d.up();
			await d.wait(450);
			// Its end stretches, slot by slot.
			box = await event("String trio");
			const edge = { x: box.x + box.width / 2, y: box.y + box.height - 2 };
			await d.move(edge, 420);
			await d.wait(120);
			await d.down();
			await d.move({ x: edge.x + 2, y: edge.y - hour * 0.5 }, 700);
			await d.wait(250);
			await d.up();
			await d.wait(300);
			// A new session is drawn on the free Tuesday.
			const start = { x: area.x + day * 1.5, y: area.y + hour * 1.05 };
			await d.move(start, 480);
			await d.wait(100);
			await d.down();
			await d.move({ x: start.x + 4, y: start.y + hour * 2.2 }, 900);
			await d.wait(200);
			await d.up();
			await d.wait(500);
			await d.move(d.rest, 600);
			await d.wait(800);
		},
	},

	"kanban-lift": {
		rest: { x: 456, y: 340 },
		async run(d) {
			const card = (label) =>
				d.page
					.locator('[data-slot="kanban-lift-card"]')
					.filter({ has: d.page.locator(`[aria-label="Move ${label}"]`) })
					.boundingBox();
			await d.wait(600);
			// Surly Straggler, held by its right side, swings over to the stand
			// and goes in above the Peugeot.
			let box = await card("Surly Straggler");
			let grab = { x: box.x + box.width - 22, y: box.y + 12 };
			const stand = await card("Peugeot PX-10");
			await d.move(grab, 650);
			await d.wait(140);
			await d.down();
			await d.wait(60);
			await d.move({ x: grab.x + 70, y: grab.y - 24 }, 420);
			await d.move(
				{ x: stand.x + stand.width - 18, y: stand.y + stand.height + 14 },
				380,
			);
			await d.wait(420);
			await d.move({ x: stand.x + stand.width - 20, y: stand.y + 8 }, 420);
			await d.wait(380);
			await d.up();
			await d.wait(750);
			// The stand is full now, so it turns the Brompton away.
			box = await card("Brompton C Line");
			grab = { x: box.x + box.width - 26, y: box.y + 14 };
			await d.move(grab, 480);
			await d.wait(120);
			await d.down();
			await d.wait(60);
			await d.move({ x: grab.x + 128, y: grab.y + 34 }, 560);
			await d.wait(700);
			await d.up();
			await d.wait(650);
			// Back to the start, so the clip loops.
			box = await card("Surly Straggler");
			const below = await card("Trek FX 2");
			grab = { x: box.x + 24, y: box.y + 12 };
			await d.move(grab, 450);
			await d.wait(120);
			await d.down();
			await d.wait(60);
			await d.move({ x: below.x + 28, y: below.y + 10 }, 620);
			await d.wait(350);
			await d.up();
			await d.wait(600);
			await d.move(d.rest, 600);
			await d.wait(500);
		},
	},

	"magnetic-dropzone": {
		rest: { x: 452, y: 336 },
		async run(d) {
			const battery = '[aria-label="Battery"]';
			const center = async (selector) => {
				const box = await d.page.locator(selector).boundingBox();
				return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
			};
			const grab = async (ms) => {
				await d.move(battery, ms);
				await d.wait(140);
				const point = await center(battery);
				await d.down();
				await d.wait(120);
				return point;
			};
			await d.wait(500);
			// Up towards the bags: both notice, Checked backs away.
			let { x, y } = await grab(650);
			await d.move({ x: x + 70, y: y - 20 }, 520);
			await d.wait(150);
			await d.move({ x: x + 168, y: y - 30 }, 520);
			await d.wait(350);
			// Carry-on reaches down and takes it.
			await d.move({ x: x + 18, y: y - 20 }, 650);
			await d.wait(450);
			await d.move({ x: x + 6, y: y - 84 }, 300);
			await d.up();
			await d.wait(950);
			// Back out: the edge holds on, then lets go.
			({ x, y } = await grab(420));
			await d.move({ x: x + 10, y: y + 116 }, 800);
			await d.wait(200);
			await d.move({ x: x + 4, y: y + 160 }, 380);
			await d.up();
			await d.wait(700);
			await d.move(d.rest, 600);
			await d.wait(500);
		},
	},

	"precision-scrub": {
		rest: { x: 440, y: 332 },
		async run(d) {
			const thumb = '[data-slot="precision-scrub-thumb"]';
			await d.wait(500);
			await d.move(thumb, 700);
			await d.wait(150);
			const { x, y } = await d.point(thumb);
			// Full speed along the track: the ruler opens and minutes fly by.
			await d.down();
			await d.wait(200);
			await d.move({ x: x + 90, y: y + 4 }, 800);
			await d.wait(200);
			// Pull away: each zone spreads the ticks and slows the value.
			await d.move({ x: x + 100, y: y + 90 }, 600);
			await d.wait(300);
			await d.move({ x: x + 40, y: y + 146 }, 700);
			await d.wait(250);
			// Fine: a wide sweep now moves only a few seconds at a time.
			await d.move({ x: x + 60, y: y + 208 }, 500);
			await d.wait(200);
			await d.move({ x: x + 150, y: y + 208 }, 1100);
			await d.wait(400);
			await d.up();
			// The scene glides back to its opening value 0.9s after the release.
			await d.move(d.rest, 700);
			await d.wait(1000);
		},
	},

	"natural-date-field": {
		rest: { x: 440, y: 332 },
		async run(d) {
			const input = '[data-slot="natural-date-field-input"]';
			const suggestion = (index) =>
				`[data-slot="natural-date-field-preview-suggestion"] >> nth=${index}`;
			await d.wait(700);
			// Into the field, caret at the end of "next Tuesday 3pm".
			await d.move(input, 700, { x: 0.9, y: 0.5 });
			await d.wait(150);
			await d.click();
			await d.wait(300);
			// Trim the time: the chip dims mid-edit, then drops the time.
			for (let step = 0; step < 3; step++) {
				await d.key("Backspace");
				await d.wait(160);
			}
			await d.wait(450);
			// A new time rolls into the same chip.
			await d.type("9:30am", 110);
			await d.wait(650);
			await d.key("Enter");
			await d.wait(700);
			// A whole new phrase: the chip pops back in and morphs as it reads.
			await d.key("ControlOrMeta+a");
			await d.type("in 2 weeks", 95);
			await d.wait(700);
			await d.key("Enter");
			await d.wait(700);
			// Something it can't read: the field shakes once and says so.
			await d.key("ControlOrMeta+a");
			await d.type("someday", 95);
			await d.wait(300);
			await d.key("Enter");
			await d.wait(1100);
			// Escape reverts to the last committed phrase.
			await d.key("Escape");
			await d.wait(700);
			// A suggestion morphs the chip back to the opening frame.
			await d.move(suggestion(2), 700, { x: 0.5, y: 0.55 });
			await d.wait(150);
			await d.click();
			await d.wait(900);
			await d.move(d.rest, 650);
			await d.wait(600);
		},
	},

	"avatar-stack": {
		// Rests below the middle face so the approach enters it first.
		rest: { x: 222, y: 330 },
		async run(d) {
			const avatar = (index) =>
				`[data-slot="avatar-stack-item"] >> nth=${index}`;
			const overflow = '[data-slot="avatar-stack-overflow"]';
			// Open on the collapsed facepile, then reach for the middle face.
			await d.wait(600);
			await d.move(avatar(2), 700, { x: 0.5, y: 0.55 });
			// The row fans apart around it, so it stays under the cursor while
			// it lifts and shows its name.
			await d.wait(700);
			// Sweep right: each face lifts in turn, then the +3 badge lists
			// the people it hides in a label aligned to its trailing edge.
			await d.move(avatar(3), 380, { x: 0.5, y: 0.55 });
			await d.wait(380);
			await d.move(avatar(4), 380, { x: 0.5, y: 0.55 });
			await d.wait(380);
			await d.move(overflow, 380, { x: 0.5, y: 0.55 });
			await d.wait(700);
			// Glide back to the first face; the springs retarget mid-move.
			await d.move(avatar(0), 760, { x: 0.5, y: 0.55 });
			await d.wait(700);
			// Leave, and the stack folds back into its overlap.
			await d.move(d.rest, 640);
			await d.wait(800);
		},
	},

	"letter-index": {
		// In the right margin beside the rail, clear of the card's corner.
		rest: { x: 462, y: 296 },
		async run(d) {
			const letter = (l) =>
				`[data-slot="letter-index-item"][data-letter="${l}"]`;
			// Glide onto the rail: a mouse previews the fisheye on hover.
			await d.wait(600);
			await d.move(letter("D"), 700);
			await d.wait(250);
			// Press and scrub down: the bubble follows and the list jumps along.
			await d.down();
			await d.wait(300);
			await d.move(letter("M"), 900);
			await d.wait(500);
			await d.move(letter("T"), 650);
			await d.wait(350);
			// Back up through the dimmed P without stopping on it.
			await d.move(letter("H"), 900);
			await d.wait(450);
			await d.up();
			await d.wait(500);
			await d.move(d.rest, 700);
			await d.wait(600);
		},
	},

	"morphing-words": {
		rest: { x: 420, y: 318 },
		async run(d) {
			const word = '[data-slot="morphing-words"]';
			// Hands off: the slot cycles designers -> developers -> founders,
			// shared letters sliding into place while new ones rise in.
			await d.wait(5200);
			// Rest the cursor on the word: hover holds it after the morph lands.
			await d.move(word, 650, { x: 0.5, y: 0.55 });
			await d.wait(2600);
			// Leave, and the rotation resumes on the next beat.
			await d.move(d.rest, 650);
			await d.wait(2900);
		},
	},

	"mention-field": {
		// Lower left, clear of the list, which opens toward the right.
		rest: { x: 84, y: 300 },
		async run(d) {
			const remove = (name) =>
				`[data-slot="mention-field-remove"][aria-label="Remove ${name}"]`;
			// The motion take starts focused, with Ada as the only pill.
			await d.wait(500);
			// "@" opens the list; the query narrows it to Grace.
			await d.type("@gr", 150);
			await d.wait(550);
			// Enter turns Grace into a pill that springs in.
			await d.key("Enter");
			await d.wait(700);
			// A bare "@" lists everyone else; the arrows slide the highlight.
			await d.type("@", 120);
			await d.wait(500);
			await d.key("ArrowDown");
			await d.wait(300);
			await d.key("ArrowDown");
			await d.wait(380);
			await d.key("Enter");
			await d.wait(750);
			// Backspace right after a pill removes it; the input slides back.
			await d.key("Backspace");
			await d.wait(650);
			// Grace's close button removes her, back to the start state.
			await d.move(remove("Grace Hopper"), 650, { x: 0.5, y: 0.5 });
			await d.wait(200);
			await d.click();
			await d.wait(500);
			await d.move(d.rest, 600);
			await d.wait(500);
		},
	},

	"coach-tour": {
		rest: { x: 440, y: 330 },
		async run(d) {
			const next = '[data-slot="coach-tour-next"]';
			const back = '[data-slot="coach-tour-back"]';
			// Open on the first spotlight, then step forward: the hole glides
			// from button to button and the card follows.
			await d.wait(700);
			await d.move(next, 620, { x: 0.5, y: 0.55 });
			await d.wait(180);
			await d.click();
			await d.wait(900);
			// Step back, sliding the content the other way.
			await d.move(back, 420, { x: 0.5, y: 0.55 });
			await d.wait(160);
			await d.click();
			await d.wait(900);
			// Two quick Nexts queue a single glide to the last step.
			await d.move(next, 420, { x: 0.5, y: 0.55 });
			await d.wait(140);
			await d.click();
			await d.wait(140);
			await d.click();
			await d.wait(1100);
			// Done fades the overlay out.
			await d.move(next, 240, { x: 0.5, y: 0.55 });
			await d.click();
			await d.wait(700);
			// Restart so the clip loops on an open tour.
			await d.move('[data-slot="coach-tour-restart"]', 620, {
				x: 0.5,
				y: 0.55,
			});
			await d.wait(160);
			await d.click();
			await d.wait(900);
			await d.move(d.rest, 620);
			await d.wait(500);
		},
	},

	"waveform-player": {
		rest: { x: 420, y: 318 },
		async run(d) {
			const toggle = '[data-slot="waveform-player-toggle"]';
			const wave = '[data-slot="waveform-player-wave"]';
			const speed = '[data-slot="waveform-player-speed"]';
			// Open mid-clip, then press play: played bars fill as the playhead moves.
			await d.wait(600);
			await d.move(toggle, 620);
			await d.wait(160);
			await d.click();
			await d.wait(1400);
			// Hover the waveform: bars lift and the preview shows the time.
			await d.move(wave, 620, { x: 0.25, y: 0.5 });
			await d.wait(400);
			// Drag scrub back near the start, then forward, and let go: playback
			// resumes. Released early enough that 2x speed doesn't reach the end.
			await d.down();
			await d.move(wave, 700, { x: 0.08, y: 0.5 });
			await d.move(wave, 600, { x: 0.4, y: 0.5 });
			await d.wait(120);
			await d.up();
			await d.wait(900);
			// Speed up to 1.5x, then 2x.
			await d.move(speed, 600);
			await d.wait(140);
			await d.click();
			await d.wait(700);
			await d.click();
			await d.wait(1100);
			// Pause and rest.
			await d.move(toggle, 700);
			await d.wait(140);
			await d.click();
			await d.wait(500);
			await d.move(d.rest, 620);
			await d.wait(600);
		},
	},

	"like-burst": {
		rest: { x: 420, y: 318 },
		async run(d) {
			const button = '[data-slot="like-burst-button"]';
			await d.wait(600);
			await d.move(button, 650, { x: 0.3, y: 0.55 });
			await d.wait(180);
			// Like: the heart overshoots, sheds its dots and the count rolls up.
			await d.click();
			await d.wait(1100);
			// Unlike: a quiet dip and the count rolls back down.
			await d.click();
			await d.wait(700);
			// Like again for the loop's last beat.
			await d.click();
			await d.wait(1100);
			// Unlike so the clip ends where it started.
			await d.click();
			await d.wait(500);
			await d.move(d.rest, 620);
			await d.wait(600);
		},
	},

	"pan-zoom-image": {
		rest: { x: 440, y: 340 },
		async run(d) {
			const stage = '[data-slot="pan-zoom-image"] [data-slot="stage"]';
			// London at fit. Glide to Tower Bridge and double-click: the photo
			// springs to 2.5x around the cursor, the bridge staying under it.
			await d.wait(700);
			await d.move(stage, 900, { x: 0.36, y: 0.8 });
			await d.wait(250);
			await d.click(90);
			await d.wait(70);
			await d.click(90);
			await d.wait(1500);
			// Drag up the Thames and let go mid-motion: the pan carries a
			// little, then settles inside the edges.
			await d.down();
			await d.move(stage, 900, { x: 0.62, y: 0.46 });
			await d.up();
			await d.wait(1400);
			// Reset in the toolbar springs back to the whole skyline.
			await d.move('[aria-label="Reset zoom"]', 800);
			await d.wait(200);
			await d.click();
			await d.wait(1500);
			await d.move(d.rest, 700);
			await d.wait(600);
		},
	},

	"inbox-popover": {
		rest: { x: 440, y: 330 },
		async run(d) {
			const card = (index) =>
				`[data-slot="inbox-popover-card"] >> nth=${index} >> [data-slot="inbox-popover-card-trigger"]`;
			await d.wait(400);
			// Ring the bell: the inbox scales out of it on a spring and the
			// cards drop onto the stack 40 ms apart.
			await d.move('[data-slot="inbox-popover-trigger"]', 700);
			await d.wait(120);
			await d.click();
			await d.wait(900);
			// Point at the stack and it fans out into a list.
			await d.move(card(0), 650, { x: 0.45, y: 0.5 });
			await d.wait(900);
			// Press the second card: it opens in place on the actions, and the
			// cards below glide down to make room.
			await d.move(card(1), 450, { x: 0.45, y: 0.35 });
			await d.wait(150);
			await d.click();
			await d.wait(1300);
			// Fling the top card away to the left; the rest close the gap.
			await d.move(card(0), 450, { x: 0.7, y: 0.5 });
			await d.wait(150);
			await d.down();
			await d.move(card(0), 260, { x: -0.25, y: 0.5 }, (t) => t);
			await d.up();
			await d.wait(1000);
			// Close the open card, then leave the list: it folds back into a stack.
			await d.move(card(0), 500, { x: 0.45, y: 0.25 });
			await d.wait(120);
			await d.click();
			await d.wait(800);
			await d.move({ x: 24, y: 200 }, 600);
			await d.wait(1000);
			// The bell closes it again, scaling back into the trigger.
			await d.move('[data-slot="inbox-popover-trigger"]', 650);
			await d.wait(120);
			await d.click();
			await d.wait(700);
			await d.move(d.rest, 700);
			await d.wait(500);
		},
	},

	"presence-pills": {
		rest: { x: 430, y: 320 },
		async run(d) {
			const maya = '[data-capture-row="0"]';
			// Rest on the card: Maya's halo breathes, Theo and Sofia stay still.
			await d.wait(1500);
			await d.move(maya, 700, { x: 0.5, y: 0.55 });
			await d.wait(220);
			// Online to away: the halo fades and a crescent bites into the dot
			// as the pill cross-fades to amber and the last-seen time slides in.
			await d.click();
			await d.wait(1300);
			// Away to offline: the bite slides to the centre and hollows the dot
			// into a ring as the pill settles to neutral grey.
			await d.click();
			await d.wait(1300);
			// Offline to online: the ring fills back in and the halo breathes
			// again, so the clip ends where it started.
			await d.click();
			await d.wait(900);
			await d.move(d.rest, 700);
			await d.wait(1400);
		},
	},

	"signature-stroke": {
		rest: { x: 440, y: 330 },
		async run(d) {
			// The same "Mira" and flourish the docs preview replays, in the
			// pad's 300x120 box (see signature-stroke-preview.tsx).
			const paths = [
				"M38 88C44 70 50 44 54 36C58 30 60 40 60 52C60 64 60 76 62 84C64 70 70 44 76 38C82 32 84 44 84 56C84 68 84 78 88 86C92 92 98 84 102 74C104 68 104 78 108 84C112 88 118 82 122 72C124 66 126 60 128 60C130 66 132 68 138 66C141 65 142 72 142 80C146 70 154 66 160 70C166 74 160 88 152 88C144 88 148 72 162 72C164 80 164 88 172 88C180 88 188 80 194 74",
				"M105 58L107 56",
				"M44 104C100 101 170 99 236 93C252 91 266 87 262 81",
			];
			const strokes = await d.page.evaluate(
				({ paths, selector }) => {
					const box = document.querySelector(selector).getBoundingClientRect();
					const svg = document.createElementNS(
						"http://www.w3.org/2000/svg",
						"svg",
					);
					document.body.append(svg);
					const result = paths.map((def) => {
						const path = document.createElementNS(
							"http://www.w3.org/2000/svg",
							"path",
						);
						path.setAttribute("d", def);
						svg.append(path);
						const length = path.getTotalLength();
						const points = [];
						for (let i = 0; i <= 120; i++) {
							const p = path.getPointAtLength((length * i) / 120);
							points.push({
								x: box.left + (p.x / 300) * box.width,
								y: box.top + (p.y / 120) * box.height,
							});
						}
						return { length, points };
					});
					svg.remove();
					return result;
				},
				{ paths, selector: '[data-slot="signature-stroke-pad"]' },
			);
			const frame = 1000 / 60;
			const linear = (t) => t;
			const sign = async ({ length, points }, speed) => {
				// Handwriting pace, eased in and out, in box units per ms.
				const frames = Math.max(2, Math.round(length / speed / frame));
				for (let f = 1; f <= frames; f++) {
					const t = f / frames;
					const eased = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
					const at = eased * (points.length - 1);
					const i = Math.floor(at);
					const a = points[i];
					const b = points[Math.min(i + 1, points.length - 1)];
					await d.move(
						{
							x: a.x + (b.x - a.x) * (at - i),
							y: a.y + (b.y - a.y) * (at - i),
						},
						frame,
						{},
						linear,
					);
				}
			};
			// A blank pad. Sign: the ink trails the pen, thins on fast
			// strokes, and each stroke settles a beat after the pen lifts.
			await d.wait(600);
			await d.move(strokes[0].points[0], 800);
			// The flourish is quick, so it lands thin.
			const speeds = [0.32, 0.32, 0.6];
			for (const [index, stroke] of strokes.entries()) {
				await d.move(stroke.points[0], index === 0 ? frame : 260);
				await d.down();
				await sign(stroke, speeds[index]);
				await d.up();
				await d.wait(120);
			}
			await d.wait(700);
			// Confirm swaps to "Signed" with a check.
			await d.move('[data-slot="signature-stroke-confirm"]', 750);
			await d.wait(150);
			await d.click();
			await d.wait(1300);
			// Clear fades the ink out and the pad resets.
			await d.move('[data-slot="signature-stroke-clear"]', 650);
			await d.wait(150);
			await d.click();
			await d.wait(1000);
			await d.move(d.rest, 700);
			await d.wait(600);
		},
	},

	"reaction-bar": {
		rest: { x: 430, y: 320 },
		async run(d) {
			const heart = '[data-slot="reaction-bar-option"][data-emoji="❤️"]';
			const laugh = '[data-slot="reaction-bar-option"][data-emoji="😂"]';
			// Rest: the bar sits open above Maya's message, two reactions stacked.
			await d.wait(1200);
			await d.move(heart, 700);
			await d.wait(200);
			// The heart presses down, pops to 1.35 and springs onto the stack.
			await d.click(140);
			await d.wait(1100);
			await d.move(laugh, 500);
			await d.wait(150);
			await d.click(140);
			await d.wait(1100);
			// Un-react both: each flies back off the stack into the bar, so the
			// clip ends where it started.
			await d.click(140);
			await d.wait(900);
			await d.move(heart, 450);
			await d.wait(120);
			await d.click(140);
			await d.wait(1000);
			await d.move(d.rest, 700);
			await d.wait(1200);
		},
	},

	"voice-wave-input": {
		// The cursor rests on the mic, which the scene holds down from the first
		// frame, so the clip opens (and loops back) mid-dictation.
		rest: { x: 417, y: 164 },
		async run(d) {
			const mic = '[data-slot="voice-wave-input-mic"]';
			const remove = (index) =>
				`[data-slot="voice-wave-input-chip"] >> nth=${index} >> button[aria-label="Remove transcript"]`;
			// Speaking: the wave grows from under the caret after "café".
			await d.wait(1500);
			// Release: the bars collapse and the transcript chip drops in. The
			// press only takes over the scene's hold, so the release lands it.
			await d.down();
			await d.up();
			await d.wait(1500);
			// Hold again for a second phrase, then let go.
			await d.down();
			await d.wait(1900);
			await d.up();
			await d.wait(1500);
			// Hold, then slide away: the mic turns red, and letting go there
			// cancels with the wave sliding off to the left.
			await d.down();
			await d.wait(1000);
			await d.move({ x: 330, y: 250 }, 420);
			await d.wait(650);
			await d.up();
			await d.wait(1000);
			// Clear both chips so the field reads "Find a quiet café" again.
			await d.move(remove(1), 650);
			await d.wait(150);
			await d.click();
			await d.wait(550);
			await d.move(remove(0), 450);
			await d.wait(150);
			await d.click();
			await d.wait(600);
			// Back on the mic and holding, as in the first frame.
			await d.move(mic, 700);
			await d.wait(150);
			await d.down();
			await d.wait(1200);
		},
	},

	"tag-merge-input": {
		rest: { x: 400, y: 300 },
		async run(d) {
			const tag = (id) =>
				`[data-slot="tag-merge-input-tag"][data-tag-id="${id}"]`;
			// Rest: five article tags, two pairs of near-duplicates.
			await d.wait(900);
			// Pick up "front-end" and drag it onto "Frontend": it lifts, the
			// target lights up and pulses, then the source collapses into it and
			// the count rolls from 15 to 18.
			await d.move(tag("front-end"), 700, { x: 0.35 });
			await d.down();
			await d.wait(150);
			await d.move(tag("frontend"), 900, { x: 0.7, y: 1 });
			await d.wait(350);
			await d.up();
			await d.wait(1200);
			// Same again: "Design" into "UI" (8 + 12 = 20).
			await d.move(tag("design"), 650, { x: 0.35 });
			await d.down();
			await d.wait(150);
			await d.move(tag("ui"), 800, { x: 0.6, y: 1 });
			await d.wait(300);
			await d.up();
			await d.wait(900);
			await d.move(d.rest, 700);
			// The scene restores the original tags, so the clip loops.
			await d.wait(2200);
		},
	},

	"swatch-loupe": {
		rest: { x: 400, y: 310 },
		async run(d) {
			const swatch = (label) =>
				`[data-slot="swatch-loupe-swatch"][aria-label="${label}"]`;
			// Rest: eight swatches, Cobalt selected.
			await d.wait(900);
			// Press on Cobalt and scrub left: the loupe lifts and trails the
			// pointer, magnifying each swatch it passes, then settles on
			// Sunflower. Release commits it and the ring slides over.
			await d.move(swatch("Cobalt"), 700);
			await d.down();
			await d.wait(120);
			await d.move(swatch("Fern"), 650);
			await d.wait(200);
			await d.move(swatch("Sunflower"), 450);
			await d.wait(500);
			await d.up();
			await d.wait(900);
			// Scrub right past the end: near the edge the label flips to the
			// loupe's other side. Back to Cobalt so the clip loops.
			await d.move(swatch("Sunflower"), 300);
			await d.down();
			await d.wait(120);
			await d.move(swatch("Chalk"), 1100);
			await d.wait(450);
			await d.move(swatch("Cobalt"), 650);
			await d.wait(450);
			await d.up();
			await d.wait(700);
			await d.move(d.rest, 700);
			await d.wait(900);
		},
	},

	"jiggle-mode": {
		rest: { x: 410, y: 320 },
		async run(d) {
			const tile = (label) =>
				`[data-slot="jiggle-mode-item"][aria-label="${label}"]`;
			const icon = { x: 0.5, y: 0.35 };
			// Rest: six apps already wiggling, out of step, with badges.
			await d.wait(1100);
			// Pick up Music and carry it to Calendar's slot: it lifts, stops
			// wiggling, and Maps and Calendar slide back to make room.
			await d.move(tile("Music"), 700, icon);
			await d.down();
			await d.wait(160);
			await d.move(tile("Calendar"), 950, icon);
			await d.wait(450);
			await d.up();
			await d.wait(750);
			// Delete Camera: it shrinks away, the grid reflows, the undo bar rises.
			await d.move('[aria-label="Delete Camera"]', 650);
			await d.wait(150);
			await d.click();
			await d.wait(1000);
			// Undo puts it back in its slot.
			await d.move('[data-slot="jiggle-mode-undo-button"]', 650);
			await d.wait(150);
			await d.click();
			await d.wait(900);
			// Carry Music back to where it started, so the clip loops.
			await d.move(tile("Music"), 650, icon);
			await d.down();
			await d.wait(160);
			await d.move(tile("Maps"), 900, icon);
			await d.wait(400);
			await d.up();
			await d.wait(600);
			await d.move(d.rest, 700);
			await d.wait(900);
		},
	},

	"swipe-cards": {
		rest: { x: 452, y: 330 },
		async run(d) {
			const top = '[data-slot="swipe-cards-layer"][data-top]';
			const undo = '[data-slot="swipe-cards-undo"]';
			// Grab the top card a third of the way down and drag it `dx` in `ms`.
			const drag = async (dx, ms, holdMs = 0) => {
				const box = await d.page.locator(top).boundingBox();
				const x = box.x + box.width * 0.5;
				const y = box.y + box.height * 0.32;
				await d.move({ x, y }, 650);
				await d.wait(150);
				await d.down();
				await d.move({ x: x + dx, y: y - Math.abs(dx) * 0.12 }, ms);
				await d.wait(holdMs);
				await d.up();
			};
			await d.wait(1200);
			// A hesitant drag right, short of the threshold: the card tilts, LIKE fades in, the
			// next card swells, then it all settles back without overshoot.
			await drag(50, 700, 250);
			await d.wait(800);
			// A quick flick right flings Lago di Braies off along its velocity.
			await drag(150, 260);
			await d.wait(900);
			// And a firm drag left sends Moab off with NOPE.
			await drag(-170, 520);
			await d.wait(900);
			// Undo twice: each card flicks back onto the stack from the side
			// it left, so the clip ends where it started.
			await d.move(undo, 700);
			await d.wait(150);
			await d.click(120);
			await d.wait(650);
			await d.click(120);
			await d.wait(1000);
			await d.move(d.rest, 700);
			await d.wait(900);
		},
	},

	"reorder-list": {
		rest: { x: 452, y: 330 },
		async run(d) {
			const row = (i) =>
				d.page.locator('[data-slot="reorder-list-item"]').nth(i).boundingBox();
			// Grab row `from` on the left of its title and carry it to where row
			// `to` sits (a few px past its middle, so the slot counts for sure),
			// over `ms`, then let go. Rows are equal height, so slots line up.
			const carry = async (from, to, ms) => {
				const a = await row(from);
				const b = await row(to);
				const start = { x: a.x + a.width * 0.3, y: a.y + a.height / 2 };
				const end = b.y + b.height / 2 + (to > from ? 8 : -8);
				await d.move(start, 650);
				await d.wait(160);
				await d.down();
				await d.wait(220);
				await d.move({ x: start.x + 6, y: end }, ms);
				await d.wait(380);
				await d.up();
			};
			await d.wait(1000);
			// Book flights goes to the bottom: it lifts, tilts with the drag,
			// and Renew passport and Call the plumber squash up out of its way.
			await carry(2, 4, 900);
			await d.wait(900);
			// A quicker drag back up tilts it the other way and puts the list
			// back in its starting order, so the clip loops.
			await carry(4, 2, 600);
			await d.wait(900);
			await d.move(d.rest, 700);
			await d.wait(900);
		},
	},

	"dust-delete": {
		rest: { x: 452, y: 330 },
		async run(d) {
			const row = '[data-slot="dust-delete"]:nth-child(2)';
			await d.wait(700);
			// Delete "hero-final-v3.png": it erodes from the left into dust that
			// drifts up and away, then the slot closes to the Undo pill.
			await d.move(`${row} [data-slot="dust-delete-trigger"]`, 700);
			await d.wait(160);
			await d.click();
			await d.wait(1500);
			// Undo: the dust flies back and the row reassembles in place.
			await d.move(`${row} [data-slot="dust-delete-undo-button"]`, 420);
			await d.wait(220);
			await d.click();
			await d.wait(1000);
			await d.move(d.rest, 650);
			await d.wait(350);
		},
	},

	"stream-text": {
		async run(d) {
			// Nothing to click: the answer streams on its own.
			d.hideCursor();
			await d.wait(600);
			// The scene streams two words every 110 ms on the virtual clock:
			// words fade up, the list and the code fence build in place, the
			// caret hides when it's done, then the scene clears for the loop.
			await d.page.evaluate(() =>
				window.dispatchEvent(new Event("stream-text-capture")),
			);
			// ~2 s of streaming, a 2.2 s hold on the answer, then the reset; end just after it.
			await d.wait(4700);
		},
	},
};
