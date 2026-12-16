import { readFileSync, renameSync, rmSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { createSchema, importTranslation, type Translation } from "../src/import.ts";

// To add a translation, put its text in data/ and list it here.
const TRANSLATIONS: (Translation & { file: string })[] = [
  {
    id: "nasb95",
    name: "New American Standard Bible (1995)",
    copyright:
      "New American Standard Bible®, Copyright © 1960, 1971, 1977, 1995 by The Lockman Foundation. All rights reserved.",
    file: "nasb95.txt",
  },
];

const dataDir = `${import.meta.dirname}/../data`;
const target = `${dataDir}/bible.db`;
const temp = `${target}.tmp`;

// Build beside the live file and swap, so a failed import never leaves a partial database.
rmSync(temp, { force: true });
const db = new DatabaseSync(temp);
createSchema(db);
for (const { file, ...translation } of TRANSLATIONS) {
  const count = importTranslation(db, translation, readFileSync(`${dataDir}/${file}`, "utf8"));
  console.log(`${translation.id}: ${count} verses`);
}
db.close();
renameSync(temp, target);
