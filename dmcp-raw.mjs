#!/usr/bin/env node
// dmcp-raw - read-only raw JSON helper for research, reusing the MCP server's
// own DiscordClient (dist/client.js). No writes. Token from ~/.secrets/discord_token.
import { DiscordClient } from "./dist/client.js";
import { readFileSync, writeFileSync } from "node:fs";

const token = readFileSync(process.env.DISCORD_TOKEN_FILE || "/home/brunorbsf/.secrets/discord_token", "utf8").trim();
const client = new DiscordClient(token);

const [cmd, ...rest] = process.argv.slice(2);
const flags = {};
const pos = [];
for (const a of rest) {
  const m = /^--([^=]+)=(.*)$/.exec(a);
  if (m) flags[m[1]] = m[2]; else pos.push(a);
}

function out(obj) {
  const s = JSON.stringify(obj, null, flags.pretty ? 2 : 0);
  if (flags.out) writeFileSync(flags.out, s);
  else process.stdout.write(s + "\n");
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

if (cmd === "search") {
  const guild = pos[0];
  const content = pos[1];
  const pages = parseInt(flags.pages || "1", 10);
  const per = 25;
  const all = [];
  let totalResults = 0;
  let offset = parseInt(flags.offset || "0", 10);
  for (let p = 0; p < pages; p++) {
    const q = {
      content,
      channel_id: flags.channel,
      author_id: flags.author,
      has: flags.has,
      min_id: flags.min_id,
      max_id: flags.max_id,
    };
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(q)) if (v) params.set(k, v);
    params.set("offset", String(offset));
    const res = await client.request("GET", `/guilds/${guild}/messages/search?${params}`);
    if (p === 0) totalResults = res.total_results ?? 0;
    for (const group of res.messages || []) {
      const hit = group.find(m => m.hit) || group[Math.floor(group.length / 2)];
      if (hit) all.push(hit);
    }
    if ((res.messages || []).length < per) break;
    offset += per;
    await sleep(parseInt(flags.delay || "600", 10));
  }
  out({ total_results: totalResults, returned: all.length, messages: all });
} else if (cmd === "messages") {
  const ch = pos[0];
  const res = await client.getMessages(ch, {
    limit: parseInt(flags.limit || "100", 10),
    before: flags.before,
    after: flags.after,
  });
  out(res);
} else if (cmd === "threads") {
  const ch = pos[0];
  const q = flags.before ? `?before=${encodeURIComponent(flags.before)}` : "";
  const res = await client.request("GET", `/channels/${ch}/threads/archived/public${q}`);
  out(res);
} else if (cmd === "thread") {
  const ch = pos[0];
  out(await client.getChannel(ch));
} else if (cmd === "channel") {
  out(await client.getChannel(pos[0]));
} else if (cmd === "guild") {
  out(await client.getGuild(pos[0]));
} else if (cmd === "member") {
  out(await client.getGuildMember(pos[0], pos[1]));
} else {
  console.error("usage: dmcp-raw <search|messages|threads|thread|channel|guild|member> ...");
  process.exit(2);
}
