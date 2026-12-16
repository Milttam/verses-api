import type { DatabaseSync } from "node:sqlite";
import { BOOKS, normalizeBook } from "./books.ts";

export interface Translation {
  id: string;
  name: string;
  copyright: string;
}

interface ParsedVerse {
  book: string;
  chapter: number;
  verse: number;
  text: string;
}

const SCHEMA = `
  CREATE TABLE translations (
    id        TEXT PRIMARY KEY,
    name      TEXT NOT NULL,
    copyright TEXT NOT NULL
  ) STRICT;

  -- id doubles as canonical order
  CREATE TABLE books (
    id   INTEGER PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL
  ) STRICT;

  CREATE TABLE book_aliases (
    alias   TEXT PRIMARY KEY,
    book_id INTEGER NOT NULL REFERENCES books (id)
  ) STRICT;

  CREATE TABLE verses (
    translation_id TEXT NOT NULL REFERENCES translations (id),
    book_id        INTEGER NOT NULL REFERENCES books (id),
    chapter        INTEGER NOT NULL,
    verse          INTEGER NOT NULL,
    text           TEXT NOT NULL,
    PRIMARY KEY (translation_id, book_id, chapter, verse)
  ) STRICT, WITHOUT ROWID;
`;

export function createSchema(db: DatabaseSync): void {
  db.exec(SCHEMA);
  const insertBook = db.prepare("INSERT INTO books (id, slug, name) VALUES (?, ?, ?)");
  const insertAlias = db.prepare("INSERT INTO book_aliases (alias, book_id) VALUES (?, ?)");
  BOOKS.forEach((book, index) => {
    const id = index + 1;
    insertBook.run(id, book.slug, book.name);
    for (const alias of book.aliases) insertAlias.run(alias, id);
  });
}

/** Parses "<text> -- <book> <chapter>:<verse>" lines separated by "." lines. */
export function* parseVerses(source: string): Generator<ParsedVerse> {
  for (const [index, rawLine] of source.split("\n").entries()) {
    const line = rawLine.trim();
    if (line === "" || line === ".") continue;

    // Greedy first group: verse text may itself contain "--".
    const match = /^(.+)--\s*(.+) (\d+):(\d+)$/.exec(line);
    if (!match) throw new Error(`Line ${index + 1}: expected "<text> -- <book> <chapter>:<verse>"`);
    const [, text, book, chapter, verse] = match as unknown as string[];
    yield { text: text!.trim(), book: book!, chapter: Number(chapter), verse: Number(verse) };
  }
}

/** Returns the number of verses imported. All-or-nothing. */
export function importTranslation(db: DatabaseSync, translation: Translation, source: string): number {
  const findBook = db.prepare("SELECT book_id FROM book_aliases WHERE alias = ?");
  const insertVerse = db.prepare(
    "INSERT INTO verses (translation_id, book_id, chapter, verse, text) VALUES (?, ?, ?, ?, ?)",
  );

  let count = 0;
  db.exec("BEGIN");
  try {
    db.prepare("INSERT INTO translations (id, name, copyright) VALUES (?, ?, ?)").run(
      translation.id,
      translation.name,
      translation.copyright,
    );
    for (const { book, chapter, verse, text } of parseVerses(source)) {
      const row = findBook.get(normalizeBook(book));
      if (!row) throw new Error(`Unknown book "${book}"`);
      insertVerse.run(translation.id, row.book_id as number, chapter, verse, text);
      count++;
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  return count;
}
