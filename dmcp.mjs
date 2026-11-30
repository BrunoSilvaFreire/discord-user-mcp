#!/usr/bin/env node
// dmcp - thin CLI driver for the discord-user-mcp MCP server over stdio.
// Reads the Discord user token from ~/.secrets/discord_token (never printed).
// Usage: node dmcp.mjs <tool> '<json-args>'
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const token = readFileSync(process.env.DISCORD_TOKEN_FILE || "/home/brunorbsf/.secrets/discord_token", "utf8").trim();

const tool = process.argv[2];
let args = {};
if (process.argv[3]) {
  try { args = JSON.parse(process.argv[3]); }
  catch (e) { console.error("bad JSON args:", e.message); process.exit(2); }
}

const transport = new StdioClientTransport({
  command: "node",
  args: [join(here, "dist", "index.js")],
  env: { ...process.env, DISCORD_TOKEN: token },
});
const client = new Client({ name: "dmcp-driver", version: "1.0.0" });
await client.connect(transport);

if (!tool || tool === "list") {
  const { tools } = await client.listTools();
  for (const t of tools) console.log(`${t.name}\t${(t.description || "").split("\n")[0]}`);
  await client.close();
  process.exit(0);
}

const res = await client.callTool({ name: tool, arguments: args });
for (const c of res.content ?? []) {
  if (c.type === "text") process.stdout.write(c.text + "\n");
  else process.stdout.write(JSON.stringify(c) + "\n");
}
if (res.isError) process.exitCode = 1;
await client.close();
