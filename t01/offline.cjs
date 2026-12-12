// Real browser offline mode, no mocked responses. Compare only the public action log.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const origin = process.env.PIP_ORIGIN || "http://127.0.0.1:8788";
async function run() {
	const browser = await chromium.launch({ channel: "chrome" });
	try {
		const page = await browser.newPage({
			viewport: { width: 390, height: 844 },
			isMobile: true,
			hasTouch: true,
		});
		const rows = [];
		page.on("console", (m) => {
			if (m.text().startsWith("[pip-ai] "))
				rows.push(JSON.parse(m.text().slice(9)));
		});
		await page.goto(origin + "/welcome");
		await page.getByRole("button", { name: "Next", exact: true }).click();
		await page.waitForURL("**/welcome?step=ready");
		await page.goto(origin + "/play/garage", { waitUntil: "domcontentloaded" });
		await page.waitForFunction(
			() =>
				JSON.parse(localStorage.getItem("pip.table"))?.live?.hand?.actions
					.length === 0,
		);
		await page.context().setOffline(true);
		await page.waitForFunction(
			() =>
				JSON.parse(localStorage.getItem("pip.table"))?.live?.hand?.actions
					.length === 1,
		);
		const actions = () =>
			page.evaluate(
				() => JSON.parse(localStorage.getItem("pip.table")).live.hand.actions,
			);
		const before = await actions();
		assert.equal(rows.length, 1);
		assert.equal(rows[0].seat, "ai0");
		assert.equal(rows[0].source, "fallback");
		assert.equal(rows[0].reason, "network");
		await page.context().setOffline(false);
		await page.reload();
		await page.getByRole("button", { name: "Fold", exact: true }).waitFor();
		await page.waitForTimeout(1800);
		assert.deepEqual(await actions(), before);
		assert.equal(rows.length, 1);
		console.log(
			JSON.stringify({
				offline: rows[0],
				restored: true,
				actionCount: before.length,
			}),
		);
	} finally {
		await browser.close();
	}
}
run().catch((e) => {
	console.error(e);
	process.exitCode = 1;
});
