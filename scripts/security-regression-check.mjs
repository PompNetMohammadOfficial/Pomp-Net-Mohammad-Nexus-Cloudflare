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
assert.match(worker, /CREATE TABLE IF NOT EXISTS traffic_usage/, "Byte totals must have a durable per-user D1 table.");
assert.match(worker, /total_bytes = traffic_usage\.total_bytes \+ excluded\.total_bytes/, "Concurrent isolates must increment byte totals atomically.");
assert.match(worker, /await loadTrafficUsage\(env\)/, "Persisted atomic totals must be reloaded into panel usage.");
assert.match(worker, /await resetTrafficUsage\(env, uuidClean\)/, "All traffic reset paths must clear the atomic byte store.");
assert.match(worker, /const deltaKey = uuid \+ '\|' \+ today/, "Pending usage deltas must be separated by user and UTC day.");
assert.match(worker, /sort\(\(a, b\) => a\[1\]\.day\.localeCompare\(b\[1\]\.day\)\)/, "Date buckets must flush in chronological order.");
assert.match(worker, /CREATE TABLE IF NOT EXISTS panel_sessions/, "Admin sessions must be stored server-side in D1.");
assert.match(worker, /async function isValidAdminSession\(/, "Every admin API request must be able to validate an opaque session.");
assert.match(worker, /sessionToken, sessionExpiresAt/, "Login must return a short-lived session token instead of asking the browser to retain the password.");
assert.match(worker, /sessionKey = data\.sessionToken \|\| pass/, "The browser must store the issued session token.");
assert.doesNotMatch(worker, /localStorage\.setItem\(\x27nahan_session\x27, JSON\.stringify\(\{ key: pass/, "The raw administrator password must not be persisted in localStorage.");
assert.match(worker, /action: \x27logout\x27/, "Logout must revoke the server-side session.");
console.log("Security, session, branding and atomic byte-metering regression checks passed.");
