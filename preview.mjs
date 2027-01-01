import { chromium } from "playwright";
import sharp from "sharp";
import { mkdirSync } from "node:fs";
mkdirSync("test-results", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage();
  page.on("pageerror", console.error);
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 150));
  });
  await page.goto("http://localhost:3000", { waitUntil: "networkidle" });
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(700);
    console.log(
      await page.evaluate(() => [
        document.body.scrollWidth,
        document.body.innerText.slice(250, 420),
      ]),
    );
    await sharp(await page.screenshot())
      .resize(width > 500 ? 900 : 320)
      .png()
      .toFile("test-results/" + width + ".png");
  }
  await page.getByText("View room").first().click({ timeout: 6000 });
  await page.getByText("Reserve for", { exact: false }).click();
  await page.getByLabel("Full name").fill("Demo Guest");
  console.log("Checkout visible");
} finally {
  await browser.close();
}
