import { existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { createApp } from "./app.ts";
import { createBible } from "./bible.ts";
import { loadConfig } from "./config.ts";

const config = loadConfig();
if (!existsSync(config.databasePath)) {
  console.error(`No database at ${config.databasePath}. Run "npm run db:build" first.`);
  process.exit(1);
}

const db = new DatabaseSync(config.databasePath, { readOnly: true });
const server = createApp(createBible(db), config).listen(config.port, (error?: Error) => {
  if (error) throw error;
  console.log(`Listening on port ${config.port}`);
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    server.close(() => db.close());
  });
}
