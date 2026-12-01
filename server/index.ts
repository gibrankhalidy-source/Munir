import { app } from "./app.ts";
import { getDb } from "./db.ts";

const port = Number(process.env.API_PORT) || 8787;

getDb();

const server = Bun.serve({
  port,
  hostname: "127.0.0.1",
  fetch: app.fetch,
  maxRequestBodySize: 32 * 1024 * 1024,
});

console.log(`[penelitian] server berjalan pada http://127.0.0.1:${server.port}`);
