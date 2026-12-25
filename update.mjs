// Sends one tiny message through Anthropic's own command-line tool, reads how full the account's two usage windows are,
// adds the difference since the last run to today's total, and writes water.json for the phone widget.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const FILE = process.env.WATER_FILE ?? "water.json", ZONE = process.env.ZONE || "UTC";   // the time zone of the days: the secret ZONE
const now = process.env.TEST_NOW ? new Date(process.env.TEST_NOW) : new Date();
const token = (process.env.CLAUDE_CODE_OAUTH_TOKEN ?? "").replace(/\s+/g, "");
const stop = words => { console.log("::warning::" + words); process.exit(0); };   // no reading: the last one stays, and the widget shows its time
if (!token) stop("The secret CLAUDE_CODE_OAUTH_TOKEN is not saved yet.");

const run = spawnSync("claude", ["-p", "Reply with: ok", "--model", "haiku", "--output-format", "stream-json", "--verbose", "--safe-mode",
  "--tools", "", "--strict-mcp-config", "--system-prompt", "Reply with: ok", "--no-session-persistence"],
  { encoding: "utf8", timeout: 120000, env: { ...process.env, CLAUDE_CODE_OAUTH_TOKEN: token } });
const events = (run.stdout ?? "").split("\n").flatMap(line => { try { return [JSON.parse(line)]; } catch { return []; } });
const win = events.filter(e => e.type === "rate_limit_event").map(e => e.rate_limit_info?.unifiedWindows).filter(w => typeof w?.five_hour?.utilization === "number").at(-1);
if (!win) stop("No usage in the answer: " + String(events.findLast(e => e.type === "result")?.result ?? run.error?.message ?? "no reply").slice(0, 200));

// What this check itself cost, so that anyone can see it in the run's log. It counts only tokens.
const cost = events.findLast(e => e.type === "result"), models = Object.entries(cost?.modelUsage ?? {});
for (const [name, u] of models) console.log(`this check: ${name}, ${u.inputTokens} in, ${u.cacheCreationInputTokens} cache write, ${u.cacheReadInputTokens} cache read, ${u.outputTokens} out, worth $${u.costUSD}`);

const old = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : null;
const day = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE }).format(now);
const { utilization: used, resetsAt } = win.five_hour;
const same = old && Math.abs(old.resetsAt - resetsAt) < 600;          // still the same 5-hour session as last time
const added = same ? Math.max(0, used - old.used) : used;              // a new session starts from 0
const days = { ...(old?.days ?? {}) };
days[day] = Math.round(((days[day] ?? 0) + added) * 10000) / 10000;
const kept = Object.fromEntries(Object.entries(days).sort().slice(-40));
writeFileSync(FILE, JSON.stringify({ at: now.toISOString(), used, resetsAt, week: win.seven_day?.utilization ?? null, weekResetsAt: win.seven_day?.resetsAt ?? null, days: kept }) + "\n");
console.log(`${day}: session ${Math.round(used * 100)}%, added ${added.toFixed(2)}, today ${kept[day]} sessions`);
