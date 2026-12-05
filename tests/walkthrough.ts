/*
 * A browser walk through the main screens against the production build, with the stand-in
 * cloud services. Saves screenshots and fails on any page error or broken step.
 *
 *   npm run build && npx tsx tests/walkthrough.ts [output-folder]
 *
 * Needs Playwright with Chromium on the machine. It is not a dependency of the app, so this
 * file is left out of the project's type check (see tsconfig.json).
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { startApp } from "./helpers/app";
import { startCloud } from "./helpers/cloud";

const out = process.argv[2] || "walkthrough";
const KEY = "walkthrough-studio-key";

async function main() {
  mkdirSync(out, { recursive: true });
  const cloud = await startCloud();
  const app = await startApp({ ...cloud.env, STUDIO_LOCAL_KEY: KEY, AI_DAILY_LIMIT_GUEST: "50" });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 412, height: 880 }, deviceScaleFactor: 2 });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`page error: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error" && !/Failed to load resource|favicon/.test(m.text())) errors.push(`console: ${m.text()}`);
  });
  const shot = (name: string) => page.screenshot({ path: join(out, `${name}.png`) });
  const step = async (name: string, run: (p: Page) => Promise<void>) => {
    try {
      await run(page);
      await shot(name);
      console.log(`ok   ${name}`);
    } catch (e) {
      await shot(`${name}-FAILED`).catch(() => {});
      errors.push(`${name}: ${(e as Error).message.split("\n")[0]}`);
      console.log(`FAIL ${name}: ${(e as Error).message.split("\n")[0]}`);
    }
  };

  try {
    await step("01-welcome", async (p) => {
      await p.goto(`${app.url}/welcome`);
      await p.getByText("Continue as Guest").click();
      await p.waitForURL((u) => !u.pathname.startsWith("/welcome"));
    });
    await step("02-explore", async (p) => {
      await p.goto(`${app.url}/explore`);
      await p.getByText("North", { exact: false }).first().waitFor();
    });
    await step("03-search-existing", async (p) => {
      await p.getByRole("searchbox").or(p.locator("input").first()).first().fill("biriyani");
      await p.getByText(/Biryani/).first().waitFor();
    });
    await step("04-recipe-from-library", async (p) => {
      await p.getByText(/Biryani/).first().click();
      await p.waitForURL(/\/recipe\//);
      await p.getByText(/Ingredients/i).first().waitFor();
    });
    const aiBefore = cloud.stats.ai;
    await step("05-missing-dish-discovered", async (p) => {
      await p.goto(`${app.url}/explore`);
      const box = p.getByRole("searchbox").or(p.locator("input").first()).first();
      await box.fill("Burmese Khow Suey");
      await box.press("Enter");
      await p.getByText(/AWAITING REVIEW/i).first().waitFor({ timeout: 30000 });
    });
    if (cloud.stats.ai !== aiBefore + 1) errors.push(`expected one AI call for the missing dish, saw ${cloud.stats.ai - aiBefore}`);
    await step("06-discovered-recipe", async (p) => {
      // The app opens the new recipe straight away; its sources are on the last tab.
      await p.waitForURL(/\/recipe\//);
      await p.getByText("Tips & nutrition").click();
      await p.getByText(/Written from these recipes/i).first().waitFor();
    });
    await step("07-studio-locked", async (p) => {
      await p.goto(`${app.url}/studio`);
      await p.locator("input").first().waitFor();
    });
    await step("08-studio-review", async (p) => {
      await p.locator("input").first().fill(KEY);
      await p.locator("input").first().press("Enter");
      await p.getByText(/Khow Suey/i).first().waitFor({ timeout: 15000 });
    });
    await step("09-studio-editor", async (p) => {
      await p.getByText(/Khow Suey/i).first().click();
      await p.getByText(/Approve/i).first().waitFor();
    });
    await step("10-studio-approved", async (p) => {
      await p.getByText(/Approve/i).first().click();
      await p.waitForTimeout(1500);
    });
    const aiAfterApprove = cloud.stats.ai;
    await step("11-approved-in-search", async (p) => {
      await p.goto(`${app.url}/explore`);
      await p.getByRole("searchbox").or(p.locator("input").first()).first().fill("khow suey");
      await p.getByText(/Khow Suey/i).first().waitFor();
      await p.getByText(/AI-DISCOVERED/i).first().waitFor();
    });
    if (cloud.stats.ai !== aiAfterApprove) errors.push("searching for the approved recipe called the AI");
    await step("12-ai-down-missing-dish", async (p) => {
      cloud.mode.ai = "down";
      await p.goto(`${app.url}/explore`);
      const box = p.getByRole("searchbox").or(p.locator("input").first()).first();
      await box.fill("Pad Thai");
      await box.press("Enter");
      await p.getByText(/try again/i).first().waitFor({ timeout: 30000 });
    });
    await step("13-cookbook", async (p) => {
      await p.goto(`${app.url}/cookbook`);
      await p.waitForLoadState("networkidle");
    });
  } finally {
    await browser.close();
    await app.stop();
    await cloud.close();
  }
  console.log(`AI calls ${cloud.stats.ai}, searches ${cloud.stats.search}, photo lookups ${cloud.stats.photo}`);
  if (errors.length) {
    console.error(`\n${errors.length} problem(s):\n${errors.join("\n")}`);
    process.exit(1);
  }
  console.log("Walkthrough clean.");
}

main();
