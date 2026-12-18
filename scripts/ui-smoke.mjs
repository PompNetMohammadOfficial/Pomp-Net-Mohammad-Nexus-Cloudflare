import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = process.env.POMP_UI_BASE;
const adminUsername = process.env.POMP_ADMIN_USERNAME;
const adminPassword = process.env.POMP_ADMIN_KEY;
assert.ok(base && adminUsername && adminPassword, "Missing UI smoke-test environment");
const browser = await chromium.launch({ headless: true });
try {
  // Test the real standalone customer portal, not the hidden customer widget
  // embedded in the administrator dashboard.
  const portal = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await portal.goto(base + "/portal", { waitUntil: "domcontentloaded" });
  await portal.locator("#authForm").waitFor({ state: "visible" });
  const customer = "pompui" + Date.now().toString(36);
  const customerPassword = "PompNet-UI-2026-Valid";
  await portal.locator("#username").fill(customer);
  await portal.locator("#password").fill(customerPassword);
  await portal.locator("#submit").click();
  await portal.locator("#account").waitFor({ state: "visible", timeout: 20000 });
  const accountText = await portal.locator("#accountInfo").innerText();
  assert.ok(accountText.includes(customer), "Customer account name was not rendered");
  assert.match(accountText, /در انتظار/, "Pending approval status was not rendered");

  // Remove only the disposable account created by this smoke test.
  const cleanup = await portal.evaluate(async () => {
    const response = await fetch("/portal/api/account?action=delete", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: "{}"
    });
    return response.status;
  });
  assert.equal(cleanup, 200, "UI smoke customer cleanup failed");
  await portal.close();

  // The administrator page is a separate route and must reject a wrong username,
  // then accept the configured credentials and expose the dashboard.
  const admin = await browser.newPage({ viewport: { width: 1365, height: 900 } });
  await admin.goto(base, { waitUntil: "domcontentloaded" });
  await admin.locator("#admin-username").waitFor({ state: "visible" });
  await admin.locator("#admin-username").fill("wrong-pomp-admin");
  await admin.locator("#pwd").fill(adminPassword);
  admin.on("pageerror", error => console.log("BROWSER_PAGE_ERROR=" + error.message));
  admin.on("console", message => { if (message.type() === "error") console.log("BROWSER_CONSOLE_ERROR=" + message.text()); });
  const [wrongResponse] = await Promise.all([
    admin.waitForResponse(response => response.url().includes("/api/auth") && response.request().method() === "POST"),
    admin.locator('button[onclick="doLogin()"]').click()
  ]);
  console.log("BROWSER_WRONG_ADMIN_HTTP=" + wrongResponse.status());
  const wrongBody = await wrongResponse.json();
  console.log("BROWSER_WRONG_ADMIN_SUCCESS=" + String(wrongBody.success));
  await admin.waitForFunction(() => {
    const box = document.getElementById("err-msg");
    return box && !box.classList.contains("hidden") && box.innerText.trim().length > 0;
  }, { timeout: 10000 });
  assert.equal(wrongResponse.status(), 401, "Wrong administrator username must be rejected");
  assert.match(await admin.locator("#err-msg").innerText(), /نام کاربری مدیر یا رمز عبور اشتباه است/);

  await admin.locator("#admin-username").fill(adminUsername);
  await admin.locator("#pwd").fill(adminPassword);
  await admin.locator('button[onclick="doLogin()"]').click();
  await admin.waitForFunction(() => {
    const box = document.getElementById("dash-box");
    return box && !box.classList.contains("hidden");
  }, { timeout: 20000 });
  console.log("BROWSER_CUSTOMER_REGISTER_AUTOLOGIN=PASS");
  console.log("BROWSER_CUSTOMER_DELETE_CLEANUP=PASS");
  console.log("BROWSER_WRONG_ADMIN_FEEDBACK=PASS");
  console.log("BROWSER_REAL_ADMIN_LOGIN_DASHBOARD=PASS");
} finally {
  await browser.close();
}
