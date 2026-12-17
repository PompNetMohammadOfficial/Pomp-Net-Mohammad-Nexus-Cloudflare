import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const worker = readFileSync("nahan/_worker.js", "utf8");

assert.match(worker, /const secretFields = \["masterKey", "tgToken", "tgChatId", "tgAdminId", "cfApiToken", "cfAccountId", "syncApiKey", "panelApiKeys"\]/, "Login response must exclude stored secrets.");
assert.match(worker, /\.\.\.publicConfigForPanel\(sysConfig\)/, "Login must return only the sanitized public config.");
assert.doesNotMatch(worker, /const passTxt = sysConfig\.masterKey/, "Telegram settings must not display the administrator password.");
assert.doesNotMatch(worker, /tg_current_val"\)\}: \\`\$\{sysConfig\.masterKey\}\\`/, "Telegram password prompt must not reveal the current password.");
assert.match(worker, /رمز مدیر تغییر کرد\. مقدار رمز در پیام نمایش داده نمی‌شود\./, "Password-change confirmation must not echo the new password.");
assert.match(worker, /sysConfig\.githubRepo \|\| "PompNetMohammadOfficial\/Pomp-Net-Mohammad-Nexus-Cloudflare"/, "Update fallback must point to the POMP NET MOHAMMAD repository.");

console.log("Security and branding regression checks passed.");
