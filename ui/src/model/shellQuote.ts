const safeShellWord = /^[A-Za-z0-9_.,:/@=+%-]+$/;

export function shellQuote(word: string): string {
  if (word.length > 0 && safeShellWord.test(word)) {
    return word;
  }
  return `'${word.replaceAll("'", "'\\''")}'`;
}
