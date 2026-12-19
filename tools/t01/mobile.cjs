const stageDir = require('node:path').resolve(__dirname, '../../docs/stages/t01')
// Optional smoke test. Uses an installed Chrome and Playwright, never intercepts the model API.
const { chromium } = require("playwright");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const profiles = new Map(
	(process.env.PIP_SEATS || "")
		.split(",")
		.filter(Boolean)
		.map((pair) => pair.split("=")),
);
const seats = profiles.size
	? [...profiles.keys()]
	: [process.env.PIP_SEAT || "ai0"];
const output = process.env.PIP_OUTPUT || stageDir;
fs.mkdirSync(output, { recursive: true });
const origin = process.env.PIP_ORIGIN || "http://127.0.0.1:8788";
async function run() {
	const browser = await chromium.launch({ channel: "chrome", headless: true });
	const page = await browser.newPage({
		viewport: { width: 390, height: 844 },
		deviceScaleFactor: 2,
		isMobile: true,
		hasTouch: true,
	});
	const rows = [],
		errors = [];
	let requests = 0,
		completed = 0,
		captured = false;
	page.on("console", (msg) => {
		if (msg.text().startsWith("[pip-ai] ")) {
			const row = JSON.parse(msg.text().slice(9));
			rows.push(row);
			console.log(row);
		}
	});
	page.on("pageerror", (e) => errors.push(e.message));
	page.on("request", (req) => {
		if (req.url() !== origin + "/api/decision") return;
		requests++;
		const v = req.postDataJSON();
		if (
			"deck" in v ||
			v.players.some((p) => "hole" in p || "name" in p) ||
			v.hole.length !== 2
		)
			errors.push("private state in request");
	});
	try {
		await page.goto(origin + "/welcome");
		await page.getByRole("button", { name: "Next", exact: true }).click();
		await page.waitForURL("**/welcome?step=ready");
		await page.goto(origin + "/play/garage");
		const end = Date.now() + 110000;
		let postflop = false;
		while (Date.now() < end && completed < 3) {
			await page.waitForTimeout(450);
			const text = await page.locator("body").innerText();

			const next = page.getByRole("button", { name: /^Next hand/i }).first();
			if ((await next.isVisible()) && (await next.isEnabled())) {
				completed++;
				if (completed === 3) break;
				await next.click();
				await page.waitForTimeout(650);
				continue;
			}
			const action = page
				.getByRole("button", { name: /^(Check$|Call\b)/i })
				.first();
			if ((await action.isVisible()) && (await action.isEnabled())) {
				await page.waitForTimeout(1100);
				if (!postflop && /\b(flop|turn|river)\b/i.test(text)) {
					await page.screenshot({ path: output + "/postflop.png" });
					postflop = true;
				}
				if (!captured && rows.length) {
					await page.screenshot({ path: output + "/portrait.png" });
					captured = true;
				}
				const cost = Number((await action.innerText()).match(/\d+/)?.[0] || 0);
				const move =
					cost > 6
						? page.getByRole("button", { name: "Fold", exact: true })
						: action;
				await move.click({ timeout: 3000 });
				await page.waitForTimeout(650);
			}
		}
		const decisions = rows.filter((r) =>
			["fallback", "llm"].includes(r.source),
		);
		const success = decisions.filter((r) => r.source === "llm");
		const summary = {
			completed,
			requests,
			classic: rows.filter((r) => r.source === "classic").length,
			fallback: decisions.length - success.length,
			llm: success.length,
			seatLlmRate: decisions.length ? success.length / decisions.length : null,
			meanSuccessMs: success.length
				? success.reduce((s, r) => s + r.ms, 0) / success.length
				: null,
			errors,
		};
		console.log(summary);
		assert.equal(completed, 3);
		assert(captured);
		assert.equal(errors.length, 0);
		assert.equal(requests, decisions.length);
		assert(
			decisions.length > 0 &&
				decisions.every(
					(r) =>
						seats.includes(r.seat) &&
						(!profiles.size || profiles.get(r.seat) === r.profile),
				),
		);
		if (seats.length === 1) assert(summary.classic > 0);
		for (const seat of seats)
			assert(
				decisions.some((r) => r.seat === seat),
				"No request for " + seat,
			);
		if (process.env.REQUIRE_LLM === "1")
			for (const seat of seats)
				assert(
					success.some((r) => r.seat === seat),
					"No accepted LLM decision for " + seat,
				);
		fs.writeFileSync(
			output + "/mobile-results.json",
			JSON.stringify({ summary, rows }, null, 2) + "\n",
		);
	} finally {
		await browser.close();
	}
}
run().catch((e) => {
	console.error(e);
	process.exitCode = 1;
});
