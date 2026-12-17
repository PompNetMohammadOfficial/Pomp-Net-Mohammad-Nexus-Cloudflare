import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = process.env.POMP_UI_BASE;
const adminUsername = process.env.POMP_ADMIN_USERNAME;
const adminPassword = process.env.POMP_ADMIN_KEY;
assert.ok(base && adminUsername && adminPassword, "Missing UI smoke-test environment");
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1365, height: 900 } });
try {
  await page.goto(base, { waitUntil: "domcontentloaded" });
  await page.locator("#admin-username").waitFor({ state: "visible" });

  // Real customer registration button must create a session and open the account view.
  await page.locator('button[onclick="openAccountPortal()"]').click();
  await page.locator("#account-auth-card").waitFor({ state: "visible" });
  await page.locator("#account-tab-register").click();
  const customer = "pompui" + Date.now().toString(36);
  const customerPassword = "PompNet-UI-2026-Valid";
  await page.locator("#account-username").fill(customer);
  await page.locator("#account-password").fill(customerPassword);
  await page.locator("#account-confirm").fill(customerPassword);
  await page.locator("#account-submit").click();
  await page.locator("#account-portal").waitFor({ state: "visible", timeout: 20000 });
  assert.equal(await page.locator("#account-display-name").innerText(), customer);
  assert.match(await page.locator("#account-sub-status").innerText(), /در انتظار/);

  const cleanup = await page.evaluate(async () => {
    const response = await fetch("/sync/api/account?action=delete", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: "{}"
    });
    return response.status;
  });
  assert.equal(cleanup, 200, "UI smoke customer cleanup failed");

  // A bad admin username must show a visible, specific error; correct credentials must open dashboard.
  await page.locator("#admin-username").fill("wrong-pomp-admin");
  await page.locator("#pwd").fill(adminPassword);
  await page.locator('button[onclick="doLogin()"]').click();
  await page.locator("#err-msg:not(.hidden)").waitFor({ state: "visible", timeout: 15000 });
  assert.match(await page.locator("#err-msg").innerText(), /نام کاربری مدیر یا رمز عبور اشتباه است/);

  await page.locator("#admin-username").fill(adminUsername);
  await page.locator("#pwd").fill(adminPassword);
  await page.locator('button[onclick="doLogin()"]').click();
  await page.waitForFunction(() => {
    const box = document.getElementById("dash-box");
    return box && !box.classList.contains("hidden");
  }, { timeout: 20000 });
  console.log("BROWSER_CUSTOMER_REGISTER_AUTOLOGIN=PASS");
  console.log("BROWSER_WRONG_ADMIN_FEEDBACK=PASS");
  console.log("BROWSER_REAL_ADMIN_LOGIN_DASHBOARD=PASS");
} finally {
  await browser.close();
}
