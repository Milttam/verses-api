import express, { type ErrorRequestHandler } from "express";
import { rateLimit } from "express-rate-limit";
import type { Bible, Verse } from "./bible.ts";

export interface AppOptions {
  rateLimitPerMinute: number;
  trustProxyHops: number;
}

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const MAX_VERSE = 999;

function parseChapter(value: string): number {
  if (!/^[1-9]\d{0,2}$/.test(value)) {
    throw new HttpError(400, `Invalid chapter "${value}": expected a number such as 8`);
  }
  return Number(value);
}

function parseVerseRange(value: string): [from: number, to: number] {
  const match = /^([1-9]\d{0,2})(?:-([1-9]\d{0,2}))?$/.exec(value);
  const from = Number(match?.[1]);
  const to = Number(match?.[2] ?? match?.[1]);
  if (!match || from > to) {
    throw new HttpError(400, `Invalid verses "${value}": expected a verse such as 28 or a range such as 28-30`);
  }
  return [from, to];
}

function formatRange(verses: Verse[]): string {
  const first = verses[0]!.verse;
  const last = verses.at(-1)!.verse;
  return first === last ? `${first}` : `${first}-${last}`;
}

export function createApp(bible: Bible, options: AppOptions) {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", options.trustProxyHops);

  function requireTranslation(id: string) {
    const translation = bible.findTranslation(id);
    if (!translation) throw new HttpError(404, `Unknown translation "${id}"`);
    return translation;
  }

  function getPassage(params: { translation: string; book: string; chapter: string; verses?: string }) {
    const translation = requireTranslation(params.translation);
    const book = bible.findBook(params.book);
    if (!book) throw new HttpError(404, `Unknown book "${params.book}"`);
    const chapter = parseChapter(params.chapter);
    const [from, to] = params.verses === undefined ? [1, MAX_VERSE] : parseVerseRange(params.verses);

    const verses = bible.getVerses(translation.id, book.id, chapter, from, to);
    const requested = `${book.name} ${chapter}${params.verses === undefined ? "" : `:${params.verses}`}`;
    if (verses.length === 0) throw new HttpError(404, `${requested} not found`);

    return {
      // Describes what is returned: a range past the end of a chapter is cut short.
      reference: params.verses === undefined ? requested : `${book.name} ${chapter}:${formatRange(verses)}`,
      translation: translation.id,
      book: book.slug,
      chapter,
      verses,
      copyright: translation.copyright,
    };
  }

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use(
    rateLimit({
      windowMs: 60_000,
      limit: options.rateLimitPerMinute,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      handler: () => {
        throw new HttpError(429, "Too many requests, try again in a minute");
      },
    }),
  );

  app.get("/", (_req, res) => {
    res.json({ name: "verses-api", example: "/v1/nasb95/romans/8/28-30" });
  });

  app.get("/v1/translations", (_req, res) => {
    res.json({ translations: bible.listTranslations() });
  });

  app.get("/v1/:translation/books", (req, res) => {
    const translation = requireTranslation(req.params.translation);
    res.json({ translation: translation.id, books: bible.listBooks(translation.id) });
  });

  app.get("/v1/:translation/:book/:chapter", (req, res) => {
    res.json(getPassage(req.params));
  });

  app.get("/v1/:translation/:book/:chapter/:verses", (req, res) => {
    res.json(getPassage(req.params));
  });

  app.use((req) => {
    throw new HttpError(404, `No route for ${req.method} ${req.path}`);
  });

  const handleError: ErrorRequestHandler = (error, _req, res, next) => {
    if (res.headersSent) return next(error);
    // Express sets a 4xx status on its own client errors, such as a malformed URL.
    const status = error?.status >= 400 && error?.status < 500 ? error.status : 500;
    if (status === 500) console.error(error);
    res.status(status).json({ error: status === 500 ? "Internal server error" : error.message });
  };
  app.use(handleError);

  return app;
}
