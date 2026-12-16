export interface Book {
  slug: string;
  name: string;
  aliases: string[];
}

// Canonical order. Slugs and names always resolve; aliases are extra spellings.
const BOOKS_SOURCE: [name: string, ...aliases: string[]][] = [
  ["Genesis", "gen", "gn"],
  ["Exodus", "exod", "ex"],
  ["Leviticus", "lev", "lv"],
  ["Numbers", "num", "nm"],
  ["Deuteronomy", "deut", "dt"],
  ["Joshua", "josh"],
  ["Judges", "judg", "jdg"],
  ["Ruth", "ru"],
  ["1 Samuel", "1sam", "1sm"],
  ["2 Samuel", "2sam", "2sm"],
  ["1 Kings", "1kgs", "1ki"],
  ["2 Kings", "2kgs", "2ki"],
  ["1 Chronicles", "1chron", "1chr"],
  ["2 Chronicles", "2chron", "2chr"],
  ["Ezra", "ezr"],
  ["Nehemiah", "neh"],
  ["Esther", "esth", "est"],
  ["Job", "jb"],
  ["Psalms", "psalm", "ps"],
  ["Proverbs", "prov", "prv"],
  ["Ecclesiastes", "eccles", "eccl", "ecc"],
  ["Song of Solomon", "song of songs", "song", "sos"],
  ["Isaiah", "isa", "is"],
  ["Jeremiah", "jer"],
  ["Lamentations", "lam"],
  ["Ezekiel", "ezek", "ezk"],
  ["Daniel", "dan", "dn"],
  ["Hosea", "hos"],
  ["Joel", "jl"],
  ["Amos", "am"],
  ["Obadiah", "obad", "ob"],
  ["Jonah", "jon"],
  ["Micah", "mic"],
  ["Nahum", "nah"],
  ["Habakkuk", "hab"],
  ["Zephaniah", "zeph"],
  ["Haggai", "hag"],
  ["Zechariah", "zech"],
  ["Malachi", "mal"],
  ["Matthew", "matt", "mt"],
  ["Mark", "mk"],
  ["Luke", "lk"],
  ["John", "jn"],
  ["Acts"],
  ["Romans", "rom"],
  ["1 Corinthians", "1cor"],
  ["2 Corinthians", "2cor"],
  ["Galatians", "gal"],
  ["Ephesians", "eph"],
  ["Philippians", "phil"],
  ["Colossians", "col"],
  ["1 Thessalonians", "1thess", "1thes"],
  ["2 Thessalonians", "2thess", "2thes"],
  ["1 Timothy", "1tim"],
  ["2 Timothy", "2tim"],
  ["Titus", "tit"],
  ["Philemon", "philem", "phlm"],
  ["Hebrews", "heb"],
  ["James", "jas"],
  ["1 Peter", "1pet"],
  ["2 Peter", "2pet"],
  ["1 John", "1jn"],
  ["2 John", "2jn"],
  ["3 John", "3jn"],
  ["Jude", "jud"],
  ["Revelation", "rev"],
];

/** Makes "1 John", "1-john" and "1JOHN" compare equal. */
export function normalizeBook(value: string): string {
  return value.toLowerCase().replace(/[\s._-]+/g, "");
}

export const BOOKS: Book[] = BOOKS_SOURCE.map(([name, ...aliases]) => ({
  slug: name.toLowerCase().replaceAll(" ", "-"),
  name,
  aliases: [name, ...aliases].map(normalizeBook),
}));
