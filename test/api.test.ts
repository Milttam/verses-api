import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { DatabaseSync } from "node:sqlite";
import { after, before, test } from "node:test";
import { createApp } from "../src/app.ts";
import { createBible } from "../src/bible.ts";
import { createSchema, importTranslation } from "../src/import.ts";

const SOURCE = `
Gen one one -- genesis 1:1
.
Gen two one -- genesis 2:1
.
Rom one -- romans 8:1
.
Rom two -- romans 8:2
.
Rom three -- romans 8:3
.
First John -- 1 john 1:1
`;

const servers: Server[] = [];

async function serve(rateLimitPerMinute: number): Promise<string> {
  const db = new DatabaseSync(":memory:");
  createSchema(db);
  importTranslation(db, { id: "test", name: "Test Bible", copyright: "None" }, SOURCE);
  const app = createApp(createBible(db), { rateLimitPerMinute, trustProxyHops: 0 });
  const server = app.listen(0);
  servers.push(server);
  await new Promise((resolve) => server.once("listening", resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

let base: string;
before(async () => {
  base = await serve(1000);
});
after(() => servers.forEach((server) => server.close()));

async function get(path: string, origin = base) {
  const response = await fetch(origin + path);
  return { status: response.status, body: (await response.json()) as any };
}

test("returns a single verse", async () => {
  assert.deepEqual(await get("/v1/test/romans/8/2"), {
    status: 200,
    body: {
      reference: "Romans 8:2",
      translation: "test",
      book: "romans",
      chapter: 8,
      verses: [{ verse: 2, text: "Rom two" }],
      copyright: "None",
    },
  });
});

test("returns a range, cut short at the end of the chapter", async () => {
  const { body } = await get("/v1/test/romans/8/2-50");
  assert.equal(body.reference, "Romans 8:2-3");
  assert.deepEqual(body.verses.map((v: any) => v.verse), [2, 3]);
});

test("returns a whole chapter", async () => {
  const { body } = await get("/v1/test/romans/8");
  assert.equal(body.reference, "Romans 8");
  assert.equal(body.verses.length, 3);
});

test("accepts different spellings of a book", async () => {
  for (const book of ["1-john", "1%20John", "1JN"]) {
    assert.equal((await get(`/v1/test/${book}/1/1`)).body.book, "1-john", book);
  }
});

test("lists books in canonical order with chapter counts", async () => {
  const { body } = await get("/v1/test/books");
  assert.deepEqual(body.books, [
    { slug: "genesis", name: "Genesis", chapters: 2 },
    { slug: "romans", name: "Romans", chapters: 1 },
    { slug: "1-john", name: "1 John", chapters: 1 },
  ]);
});

test("lists translations", async () => {
  const { body } = await get("/v1/translations");
  assert.deepEqual(body.translations, [{ id: "test", name: "Test Bible", copyright: "None" }]);
});

test("returns 404 for things that do not exist", async () => {
  for (const path of [
    "/v1/nope/romans/8",
    "/v1/nope/books",
    "/v1/test/nope/8",
    "/v1/test/romans/99",
    "/v1/test/romans/8/99",
    "/nope",
  ]) {
    const { status, body } = await get(path);
    assert.equal(status, 404, path);
    assert.equal(typeof body.error, "string", path);
  }
});

test("returns 400 for malformed input", async () => {
  for (const path of [
    "/v1/test/romans/abc",
    "/v1/test/romans/0",
    "/v1/test/romans/8/x",
    "/v1/test/romans/8/3-1",
    "/v1/test/romans/8/1-",
    "/v1/test/%E0%A4%A/8",
  ]) {
    const { status, body } = await get(path);
    assert.equal(status, 400, path);
    assert.equal(typeof body.error, "string", path);
  }
});

test("rate limits by client but leaves /health open", async () => {
  const limited = await serve(2);
  await get("/v1/translations", limited);
  await get("/v1/translations", limited);
  const { status, body } = await get("/v1/translations", limited);
  assert.equal(status, 429);
  assert.match(body.error, /Too many requests/);
  assert.equal((await get("/health", limited)).status, 200);
});
