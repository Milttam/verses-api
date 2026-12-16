import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { createSchema, importTranslation, parseVerses } from "../src/import.ts";

const translation = { id: "t", name: "Test", copyright: "" };

function emptyDb() {
  const db = new DatabaseSync(":memory:");
  createSchema(db);
  return db;
}

test("keeps dashes inside verse text", () => {
  assert.deepEqual(
    [...parseVerses("grace--yes, grace -- 1 john 2:3\n.\n")],
    [{ text: "grace--yes, grace", book: "1 john", chapter: 2, verse: 3 }],
  );
});

test("reports the line number of malformed input", () => {
  assert.throws(() => [...parseVerses("ok -- john 1:1\n.\nno reference")], /Line 3/);
});

test("a failed import leaves nothing behind", () => {
  const db = emptyDb();
  assert.throws(
    () => importTranslation(db, translation, "a -- john 1:1\n.\nb -- nowhere 1:1"),
    /Unknown book "nowhere"/,
  );
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM verses").get()!.n, 0);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM translations").get()!.n, 0);
});

test("the NASB source imports completely", () => {
  const db = emptyDb();
  const source = readFileSync(`${import.meta.dirname}/../data/nasb95.txt`, "utf8");
  assert.equal(importTranslation(db, translation, source), 31102);
  const totals = db
    .prepare("SELECT COUNT(DISTINCT book_id) AS books, COUNT(DISTINCT book_id * 1000 + chapter) AS chapters FROM verses")
    .get()!;
  assert.deepEqual({ ...totals }, { books: 66, chapters: 1189 });
});
