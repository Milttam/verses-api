import type { DatabaseSync } from "node:sqlite";
import { normalizeBook } from "./books.ts";
import type { Translation } from "./import.ts";

export interface BookRef {
  id: number;
  slug: string;
  name: string;
}

export interface BookSummary {
  slug: string;
  name: string;
  chapters: number;
}

export interface Verse {
  verse: number;
  text: string;
}

export type Bible = ReturnType<typeof createBible>;

/** Read-only queries over the database produced by `npm run db:build`. */
export function createBible(db: DatabaseSync) {
  const translations = db.prepare("SELECT id, name, copyright FROM translations ORDER BY id");
  const translation = db.prepare("SELECT id, name, copyright FROM translations WHERE id = ?");
  const book = db.prepare(`
    SELECT b.id, b.slug, b.name
    FROM book_aliases a JOIN books b ON b.id = a.book_id
    WHERE a.alias = ?
  `);
  const books = db.prepare(`
    SELECT b.slug, b.name, COUNT(DISTINCT v.chapter) AS chapters
    FROM verses v JOIN books b ON b.id = v.book_id
    WHERE v.translation_id = ?
    GROUP BY b.id
    ORDER BY b.id
  `);
  const verses = db.prepare(`
    SELECT verse, text FROM verses
    WHERE translation_id = ? AND book_id = ? AND chapter = ? AND verse BETWEEN ? AND ?
    ORDER BY verse
  `);

  return {
    listTranslations: () => translations.all() as unknown as Translation[],
    findTranslation: (id: string) => translation.get(id.toLowerCase()) as unknown as Translation | undefined,
    findBook: (name: string) => book.get(normalizeBook(name)) as unknown as BookRef | undefined,
    listBooks: (translationId: string) => books.all(translationId) as unknown as BookSummary[],
    getVerses: (translationId: string, bookId: number, chapter: number, from: number, to: number) =>
      verses.all(translationId, bookId, chapter, from, to) as unknown as Verse[],
  };
}
