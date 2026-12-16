import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = readdirSync(inDir)[0];
// The three patterns name only ASCII characters, and every byte of a
// multi-byte UTF-8 sequence is >= 0x80, so no match can start, end or
// pass through such a byte. Reading and writing as latin1 therefore
// gives the same matches as working on the decoded text, while every
// unmatched byte round-trips exactly.
let text = readFileSync(inDir + '/' + name, 'latin1');
if (text.includes('_')) {
  text = text.replace(/(?:sk|pk|mfk)_[A-Za-z0-9_-]{12,}/g, '[KEY]');
}
text = maskEmails(text);
text = text.replace(/\b(?:\d{4}[- ]?){3}\d{4}\b/g, '[CARD]');
writeFileSync(outDir + '/' + name.replace(/\.in$/, '.out'), text, 'latin1');

// Equivalent to s.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
// '[EMAIL]'), but anchored on '@' instead of trying every position.
// A match holds exactly one '@' (neither side's character class allows
// one), its local part is the whole run of local-part characters right
// before that '@' (a shorter local part would face the same domain, so
// the leftmost match for a given '@' starts at the run's first
// character), and the search resumes right after each match. Trying
// the pattern, sticky, at each run start therefore finds the same
// leftmost, non-overlapping matches in the same order.
function maskEmails(s: string): string {
  let at = s.indexOf('@');
  if (at < 0) return s;
  const local = new Uint8Array(256);
  const localChars =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789._%+-';
  for (let i = 0; i < localChars.length; i++) {
    local[localChars.charCodeAt(i)] = 1;
  }
  const pattern = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/y;
  let out = '';
  let copied = 0;
  let searchFrom = 0;
  let found = false;
  while (at >= 0) {
    let start = at;
    while (start > searchFrom && local[s.charCodeAt(start - 1)]) start--;
    if (start < at) {
      pattern.lastIndex = start;
      const m = pattern.exec(s);
      if (m) {
        out += s.slice(copied, start) + '[EMAIL]';
        copied = searchFrom = start + m[0].length;
        found = true;
        at = s.indexOf('@', searchFrom);
        continue;
      }
    }
    at = s.indexOf('@', at + 1);
  }
  return found ? out + s.slice(copied) : s;
}
