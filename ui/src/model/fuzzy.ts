function termsOf(query: string): string[] {
  return query
    .trim()
    .toLocaleLowerCase()
    .split(/\s+/)
    .filter((term) => term !== "");
}

export function fuzzyScore(query: string, candidate: string): number | null {
  const terms = termsOf(query);
  const haystack = Array.from(candidate.toLocaleLowerCase());
  let total = 0;
  for (const term of terms) {
    const score = termScore(term, haystack);
    if (score === null) {
      return null;
    }
    total += score;
  }
  return total;
}

const wordBreak = /[^\p{L}\p{N}]+/u;

export function startsWords(query: string, candidate: string): boolean {
  const words = candidate.toLocaleLowerCase().split(wordBreak);
  return termsOf(query).every((term) => words.some((word) => word.startsWith(term)));
}

function termScore(term: string, haystack: string[]): number | null {
  let score = 0;
  let cursor = 0;
  let previous = -2;
  for (const char of Array.from(term)) {
    const found = haystack.indexOf(char, cursor);
    if (found === -1) {
      return null;
    }
    score += 1;
    if (found === previous + 1) {
      score += 2;
    }
    if (found === 0 || haystack[found - 1] === " ") {
      score += 3;
    }
    previous = found;
    cursor = found + 1;
  }
  return score;
}

export function filterByQuery<T>(items: T[], query: string, labelOf: (item: T) => string): T[] {
  return filterByFields(items, query, (item) => [labelOf(item)]);
}

export function filterByFields<T>(items: T[], query: string, fieldsOf: (item: T) => string[]): T[] {
  return items
    .flatMap((item, index) => {
      const score = bestScore(query, fieldsOf(item));
      return score === null ? [] : [{ item, index, score }];
    })
    .sort((left, right) => right.score - left.score || left.index - right.index)
    .map((ranked) => ranked.item);
}

export function bestScore(query: string, fields: string[]): number | null {
  let best: number | null = null;
  for (const field of fields) {
    const score = fuzzyScore(query, field);
    if (score !== null && (best === null || score > best)) {
      best = score;
    }
  }
  return best;
}
