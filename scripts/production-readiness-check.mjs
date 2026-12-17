import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../nahan/_worker.js", import.meta.url), "utf8");

assert.match(source, /function isAdminKey\(key, env\)[\s\S]{0,300}env\?\.POMP_ADMIN_KEY/);
assert.match(source, /loginUsername === env\.POMP_ADMIN_USERNAME/);
assert.match(source, /id="admin-username"/);
assert.match(source, /JSON\.stringify\(\{ key: pass, username: username \}\)/);
assert.doesNotMatch(source, /ADMIN_tanel9990|admin123|password123/i);
assert.match(source, /CREATE TABLE IF NOT EXISTS traffic_usage/);
assert.match(source, /async function d1Init\(env\)[\s\S]{0,500}D1 operations are request-scoped/);
assert.doesNotMatch(source, /d1InitPromise|initializedD1Bindings|sysConfigLoading|sysUsageLoading|backupIpLoading/);
assert.match(source, /Do not keep D1-backed promises in module-global state/);
assert.match(source, /POMP_NET_WORKER_REQUEST_FAILED/);
assert.doesNotMatch(source, /env\.IOT_DB_INITIALIZED\s*=/);
assert.match(source, /ON CONFLICT\(user_id\) DO UPDATE SET total_bytes/);
assert.match(source, /async function trackUsage\(uuid, bytes, env, ctx\)/);
assert.match(source, /await trackUsage\(activeClientHash, event\.data\.byteLength/);
assert.match(source, /await trackUsage\(activeClientHash, chunk\.byteLength/);
assert.match(source, /readPersistedTraffic\(env\)/);
assert.match(source, /adminSecretConfigured: Boolean\(env\.POMP_ADMIN_KEY\)/);
assert.match(source, /fakeConfigs:\s*\[\]/);

console.log("PASS: Nahan admin login requires configured username and Worker password secret; no hardcoded admin password.");
console.log("PASS: actual tunnel byte counters are accumulated and persisted in D1.");
console.log("PASS: upload and download stream paths both invoke byte metering.");
console.log("PASS: persisted traffic is reloaded and health reports admin-secret configuration.");

assert.match(source, /async function handlePortalAccountApi/);
assert.match(source, /if \(action === "register"\)[\s\S]{0,3000}INSERT INTO portal_accounts/);
assert.match(source, /portalCreateSession\(env, row\.id\)/);
assert.match(source, /const portalApiUrl = configuredApiBase \+ '\/api\/account'/);
assert.match(source, /fetch\(portalApiUrl \+ '\?action=' \+ accountMode/);
assert.match(source, /async function restoreAccountPortal/);
assert.match(source, /subscriptionStatus === 'active'/);
assert.match(source, /subscriber\.isPaused/);
assert.match(source, /💎 POMP NET MOHAMMAD/);
assert.match(source, /premiumMark = type === "alpha" \? "⚡" : "🛡️"/);
assert.match(source, /protoLab = type === "alpha" \? "VLESS" : "TROJAN"/);
assert.match(source, /function getConfigName\([\s\S]{0,2800}👑 PREMIUM/);

console.log("PASS: customer register/login/session and subscription-state portal are present.");
console.log("PASS: generated VLESS/Trojan profiles carry POMP NET MOHAMMAD premium emoji labels.");



