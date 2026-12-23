// The quantity extractor of the Tailoring check: docs/SPEC.md section 8.
//
// A quantity is any digit token, or a word from the fixed lists below. The
// lists hold the words the spec names and, written out, their inflected and
// multiplier forms. A word is matched whole, so nothing is derived at run
// time and a word that only contains a listed one is not a quantity. The
// lists change by pull request, and nothing else decides what counts.
//
// The Case Study number check reuses this extractor with `numberWords` off:
// digits and magnitude words are quantities there, the words two through
// twelve and their forms are not (docs/SPEC.md section 14).

/** The words two through twelve, each with its plural and its -fold form. */
export const numberWords = [
  ...["two", "twos", "twofold"],
  ...["three", "threes", "threefold"],
  ...["four", "fours", "fourfold"],
  ...["five", "fives", "fivefold"],
  ...["six", "sixes", "sixfold"],
  ...["seven", "sevens", "sevenfold"],
  ...["eight", "eights", "eightfold"],
  ...["nine", "nines", "ninefold"],
  ...["ten", "tens", "tenfold"],
  ...["eleven", "elevens", "elevenfold"],
  ...["twelve", "twelves", "twelvefold"],
];

/** The magnitude words, each with its forms, and the multipliers. */
export const magnitudeWords = [
  ...["dozen", "dozens"],
  ...["hundred", "hundreds", "hundredfold"],
  ...["thousand", "thousands", "thousandfold"],
  ...["million", "millions", "millionfold"],
  ...["billion", "billions", "billionfold"],
  ...["half", "halves", "halve", "halved", "halving"],
  ...["double", "doubles", "doubled", "doubling"],
  ...["triple", "triples", "tripled", "tripling"],
  ...["quadruple", "quadruples", "quadrupled", "quadrupling"],
  ...["percent", "percents"],
  ...["twice", "thrice"],
];

/** One token of a text, and where it starts. */
export interface Token {
  /**
   * `digit`: a run of characters that holds a digit, taken whole, such as
   * `30%`, `1,200`, `p99` or `$5M`. `word`: a run of letters.
   */
  kind: "digit" | "word";
  text: string;
  start: number;
}

// A run ends at white space, and at an em dash or an en dash.
const run = /[^\s\u2013\u2014]+/gu;
// What surrounds a token without being part of it: quotes, brackets,
// sentence punctuation and the marks of markdown emphasis.
const edge = "[\"'\u2018\u2019\u201C\u201D()\\[\\]{}.,;:!?*_]";
const leading = new RegExp(`^${edge}+`, "u");
const trailing = new RegExp(`${edge}+$`, "u");

/**
 * The digit tokens and the words of a text, in the order it writes them. A
 * run that holds a digit is one digit token, with the punctuation around it
 * dropped and what is inside it kept. Any other run gives its words.
 */
export function tokens(text: string): Token[] {
  const found: Token[] = [];
  for (const match of text.matchAll(run)) {
    const [whole] = match;
    if (/\p{Nd}/u.test(whole)) {
      const skipped = leading.exec(whole)?.[0].length ?? 0;
      found.push({
        kind: "digit",
        text: whole.slice(skipped).replace(trailing, ""),
        start: match.index + skipped,
      });
      continue;
    }
    for (const word of whole.matchAll(/\p{L}+/gu)) {
      found.push({
        kind: "word",
        text: word[0],
        start: match.index + word.index,
      });
    }
  }
  return found;
}

/**
 * Every quantity of a text, in the order it writes them: a digit token as
 * written, a listed word in lowercase.
 */
export function quantities(
  text: string,
  options: { numberWords?: boolean } = {},
): string[] {
  const words =
    options.numberWords === false
      ? magnitudeWords
      : [...numberWords, ...magnitudeWords];
  return tokens(text).flatMap((token) => {
    if (token.kind === "digit") return [token.text];
    const word = token.text.toLowerCase();
    return words.includes(word) ? [word] : [];
  });
}
