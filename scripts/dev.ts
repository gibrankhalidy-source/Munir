export {};

const api = Bun.spawn(["bun", "run", "--hot", "server/index.ts"], {
  stdout: "inherit",
  stderr: "inherit",
  env: { ...process.env },
});

const web = Bun.spawn(
  [process.execPath, "run", "vite", "--host", "127.0.0.1", "--port", "5173"],
  { stdout: "inherit", stderr: "inherit", env: { ...process.env } },
);

const shutdown = () => {
  api.kill();
  web.kill();
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

await Promise.all([api.exited, web.exited]);
