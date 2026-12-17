import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

// Bulk IBAN checksum validator.
// One pass over the input bytes: spaces are skipped, a-z is upper-cased
// on the fly, and the mod-97 remainder is accumulated incrementally.
// The rearrangement (first 4 chars moved to the end) is handled by
// feeding characters from position 4 onward into the remainder as they
// arrive and appending the first four characters at the end of the line.

function solve(buf) {
  const n = buf.length;
  // Output is at most 11 bytes per line; grow if empty lines dominate.
  let cap = n + 64;
  let out = Buffer.allocUnsafe(cap);
  let o = 0;

  let i = 0;
  while (i < n) {
    // Per-line state.
    let pos = 0;        // non-space characters seen
    let c0 = 0, c1 = 0, c2 = 0, c3 = 0; // first four upper-cased chars
    let rem = 0;        // running remainder for chars from pos 4 on
    let bad = false;    // pattern violation

    while (i < n) {
      let b = buf[i++];
      if (b === 10) break;          // LF ends the line
      if (b === 32) continue;       // strip spaces
      if (b >= 97 && b <= 122) b -= 32; // upper-case a-z

      if (pos === 0) c0 = b;
      else if (pos === 1) c1 = b;
      else if (pos === 2) c2 = b;
      else if (pos === 3) c3 = b;
      else {
        // Positions >= 4 must be A-Z or 0-9.
        if (b >= 65 && b <= 90) {
          rem = rem * 100 + (b - 55); // A=10 .. Z=35
        } else if (b >= 48 && b <= 57) {
          rem = rem * 10 + (b - 48);
        } else {
          bad = true;
        }
        // Reduce rarely: rem <= 9e13 before a step keeps rem*100+35
        // below 2^53, so every intermediate stays an exact integer.
        if (rem > 90000000000000) rem %= 97;
      }
      pos++;
    }

    const ccOk = c0 >= 65 && c0 <= 90 && c1 >= 65 && c1 <= 90;
    let valid = false;
    if (ccOk && !bad && pos >= 15 && pos <= 34 &&
        c2 >= 48 && c2 <= 57 && c3 >= 48 && c3 <= 57) {
      // Append the first four characters: CC then the check digits.
      rem %= 97;
      rem = (rem * 100 + (c0 - 55)) % 97;
      rem = (rem * 100 + (c1 - 55)) % 97;
      rem = (rem * 10 + (c2 - 48)) % 97;
      rem = (rem * 10 + (c3 - 48)) % 97;
      valid = rem === 1;
    }

    if (o + 11 > cap) {
      const bigger = Buffer.allocUnsafe(cap * 2);
      out.copy(bigger, 0, 0, o);
      out = bigger;
      cap *= 2;
    }
    out[o++] = ccOk ? c0 : 88; // 'X'
    out[o++] = ccOk ? c1 : 88;
    out[o++] = 32;
    if (valid) {
      out[o++] = 86; out[o++] = 65; out[o++] = 76; out[o++] = 73; out[o++] = 68;
    } else {
      out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
      out[o++] = 76; out[o++] = 73; out[o++] = 68;
    }
    out[o++] = 10;
  }
  return out.subarray(0, o);
}

const inDir = process.env.MAKEFUN_INPUT_DIR;
const outDir = process.env.MAKEFUN_OUTPUT_DIR;
if (inDir && outDir) {
  const name = readdirSync(inDir).find((f) => f.endsWith('.in'));
  const data = readFileSync(inDir + '/' + name);
  writeFileSync(outDir + '/' + name.slice(0, -3) + '.out', solve(data));
} else {
  let names = null;
  try { names = readdirSync('/input'); } catch { names = null; }
  const name = names && names.find((f) => f.endsWith('.in'));
  if (name) {
    writeFileSync('/output/' + name.slice(0, -3) + '.out',
      solve(readFileSync('/input/' + name)));
  } else {
    writeFileSync(1, solve(readFileSync(0)));
  }
}
