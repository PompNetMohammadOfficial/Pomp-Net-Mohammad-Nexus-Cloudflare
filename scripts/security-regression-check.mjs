import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const worker = readFileSync("nahan/_worker.js", "utf8");

assert.match(worker, /const secretFields = \["masterKey", "tgToken", "tgChatId", "tgAdminId", "cfApiToken", "cfAccountId", "syncApiKey", "panelApiKeys"\]/, "Login response must exclude stored secrets.");
assert.match(worker, /\.\.\.publicConfigForPanel\(sysConfig\)/, "Login must return only the sanitized public config.");
assert.doesNotMatch(worker, /const passTxt = sysConfig\.masterKey/, "Telegram settings must not display the administrator password.");
assert.doesNotMatch(worker, /tg_current_val"\)\}: \\`\$\{sysConfig\.masterKey\}\\`/, "Telegram password prompt must not reveal the current password.");
assert.match(worker, /رمز مدیر تغییر کرد\. مقدار رمز در پیام نمایش داده نمی‌شود\./, "Password-change confirmation must not echo the new password.");
assert.match(worker, /sysConfig\.githubRepo \|\| "PompNetMohammadOfficial\/Pomp-Net-Mohammad-Nexus-Cloudflare"/, "Update fallback must point to the POMP NET MOHAMMAD repository.");


assert.match(worker, /usage\.bytesTotal \+= transferred/, "Tunnel upload and download bytes must be accumulated as real byte counts.");
assert.match(worker, /usage\.bytesDaily \+= transferred/, "Daily usage must be measured in bytes.");
assert.match(worker, /trackUsage\(activeClientHash, event\.data\.byteLength/, "Client-to-server payload bytes must be counted.");
assert.match(worker, /trackUsage\(activeClientHash, chunk\.byteLength/, "Server-to-client payload bytes must be counted.");
assert.match(worker, /getTrafficLimitBytes\(u, true\)/, "Daily byte quotas must be enforced.");
assert.match(worker, /traffic: \{ totalBytes: totalTrafficReqs/, "Stats API must report measured bytes rather than request estimates.");

assert.doesNotMatch(worker, /masterKey: "ADMIN_tanel9990"/, "Fresh installations must not ship with a hardcoded administrator password.");
assert.match(worker, /function isAdminKey\(key, env\)[\s\S]*env\.POMP_ADMIN_KEY/, "Administrator authentication must support a Cloudflare Worker secret override.");
assert.match(worker, /function getTrafficLimitBytes\(/, "Traffic limits must be stored and evaluated as bytes.");
console.log("Security, branding and byte-metering regression checks passed.");
