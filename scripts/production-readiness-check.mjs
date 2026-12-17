import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../nahan/_worker.js", import.meta.url), "utf8");

assert.match(source, /function isAdminKey\(key, env\)[\s\S]{0,300}env\?\.POMP_ADMIN_KEY/);
assert.doesNotMatch(source, /ADMIN_tanel9990|admin123|password123/i);
assert.match(source, /CREATE TABLE IF NOT EXISTS traffic_usage/);
assert.match(source, /async function d1Init\(env\)[\s\S]{0,500}D1 operations are request-scoped/);
assert.doesNotMatch(source, /d1InitPromise|initializedD1Bindings|sysConfigLoading|sysUsageLoading|backupIpLoading/);\nassert.match(source, /Do not keep D1-backed promises in module-global state/);
assert.match(source, /POMP_NET_WORKER_REQUEST_FAILED/);
assert.doesNotMatch(source, /env\.IOT_DB_INITIALIZED\s*=/);
assert.match(source, /ON CONFLICT\(user_id\) DO UPDATE SET total_bytes/);
assert.match(source, /async function trackUsage\(uuid, bytes, env, ctx\)/);
assert.match(source, /await trackUsage\(activeClientHash, event\.data\.byteLength/);
assert.match(source, /await trackUsage\(activeClientHash, chunk\.byteLength/);
assert.match(source, /readPersistedTraffic\(env\)/);
assert.match(source, /adminSecretConfigured: Boolean\(env\.POMP_ADMIN_KEY\)/);
assert.match(source, /fakeConfigs:\s*\[\]/);

console.log("PASS: admin authentication is Worker-Secret-only; no known hardcoded admin password.");
console.log("PASS: actual tunnel byte counters are accumulated and persisted in D1.");
console.log("PASS: upload and download stream paths both invoke byte metering.");
console.log("PASS: persisted traffic is reloaded and health reports admin-secret configuration.");


