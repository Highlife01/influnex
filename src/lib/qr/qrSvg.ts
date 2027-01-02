/**
 * Pure TypeScript ISO/IEC 18004 QR Code SVG generator (Byte mode, EC Level M, Versions 1–10).
 * Zero external dependencies and zero runtime overhead.
 */

interface QrVersionSpec {
  version: number;
  dataCodewords: number;
  ecPerBlock: number;
  blocks: Array<{ count: number; dataCodewords: number }>;
  alignments: number[];
}

const VERSION_SPECS_M: QrVersionSpec[] = [
  { version: 1, dataCodewords: 16, ecPerBlock: 10, blocks: [{ count: 1, dataCodewords: 16 }], alignments: [] },
  { version: 2, dataCodewords: 28, ecPerBlock: 16, blocks: [{ count: 1, dataCodewords: 28 }], alignments: [6, 18] },
  { version: 3, dataCodewords: 44, ecPerBlock: 26, blocks: [{ count: 1, dataCodewords: 44 }], alignments: [6, 22] },
  { version: 4, dataCodewords: 64, ecPerBlock: 18, blocks: [{ count: 2, dataCodewords: 32 }], alignments: [6, 26] },
  { version: 5, dataCodewords: 86, ecPerBlock: 24, blocks: [{ count: 2, dataCodewords: 43 }], alignments: [6, 30] },
  { version: 6, dataCodewords: 108, ecPerBlock: 16, blocks: [{ count: 4, dataCodewords: 27 }], alignments: [6, 34] },
  { version: 7, dataCodewords: 124, ecPerBlock: 18, blocks: [{ count: 4, dataCodewords: 31 }], alignments: [6, 22, 38] },
  { version: 8, dataCodewords: 154, ecPerBlock: 22, blocks: [{ count: 2, dataCodewords: 38 }, { count: 2, dataCodewords: 39 }], alignments: [6, 24, 42] },
  { version: 9, dataCodewords: 182, ecPerBlock: 22, blocks: [{ count: 3, dataCodewords: 36 }, { count: 2, dataCodewords: 37 }], alignments: [6, 26, 46] },
  { version: 10, dataCodewords: 216, ecPerBlock: 26, blocks: [{ count: 4, dataCodewords: 43 }, { count: 1, dataCodewords: 44 }], alignments: [6, 28, 50] },
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255] ?? 0;
  }
})();

function byteAt(buf: ArrayLike<number>, index: number): number {
  return buf[index] ?? 0;
}

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return byteAt(GF_EXP, byteAt(GF_LOG, a) + byteAt(GF_LOG, b));
}

export function computeReedSolomonEc(data: Uint8Array, ecCount: number): Uint8Array {
  let gen = [1];
  for (let i = 0; i < ecCount; i += 1) {
    const next = new Array<number>(gen.length + 1).fill(0);
    const factor = byteAt(GF_EXP, i);
    for (let j = 0; j < gen.length; j += 1) {
      const gj = byteAt(gen, j);
      next[j] = byteAt(next, j) ^ gj;
      next[j + 1] = byteAt(next, j + 1) ^ gfMul(gj, factor);
    }
    gen = next;
  }
  const rem = new Uint8Array(data.length + ecCount);
  rem.set(data);
  for (let i = 0; i < data.length; i += 1) {
    const coef = byteAt(rem, i);
    if (coef !== 0) {
      for (let j = 1; j < gen.length; j += 1) {
        rem[i + j] = byteAt(rem, i + j) ^ gfMul(byteAt(gen, j), coef);
      }
    }
  }
  return rem.slice(data.length);
}

function selectVersionSpec(byteLen: number): QrVersionSpec {
  for (const spec of VERSION_SPECS_M) {
    const countBits = spec.version <= 9 ? 8 : 16;
    const totalBitsNeeded = 4 + countBits + byteLen * 8;
    if (totalBitsNeeded <= spec.dataCodewords * 8) {
      return spec;
    }
  }
  throw new Error(`QR içeriği çok uzun (${byteLen} bayt, maks 213).`);
}

function encodeDataCodewords(bytes: Uint8Array, spec: QrVersionSpec): Uint8Array {
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i -= 1) {
      bits.push((val >>> i) & 1);
    }
  };
  pushBits(0b0100, 4);
  pushBits(bytes.length, spec.version <= 9 ? 8 : 16);
  for (let i = 0; i < bytes.length; i += 1) {
    pushBits(byteAt(bytes, i), 8);
  }
  const maxBits = spec.dataCodewords * 8;
  const termLen = Math.min(4, maxBits - bits.length);
  for (let i = 0; i < termLen; i += 1) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const out = new Uint8Array(spec.dataCodewords);
  let byteIdx = 0;
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j += 1) b = (b << 1) | byteAt(bits, i + j);
    out[byteIdx++] = b;
  }
  const pads = [0xec, 0x11];
  let padIdx = 0;
  while (byteIdx < spec.dataCodewords) {
    out[byteIdx++] = byteAt(pads, padIdx++ & 1);
  }
  return out;
}

function interleaveCodewords(rawData: Uint8Array, spec: QrVersionSpec): Uint8Array {
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let offset = 0;
  for (const grp of spec.blocks) {
    for (let i = 0; i < grp.count; i += 1) {
      const slice = rawData.slice(offset, offset + grp.dataCodewords);
      offset += grp.dataCodewords;
      dataBlocks.push(slice);
      ecBlocks.push(computeReedSolomonEc(slice, spec.ecPerBlock));
    }
  }
  const totalLen = spec.dataCodewords + dataBlocks.length * spec.ecPerBlock;
  const result = new Uint8Array(totalLen);
  let pos = 0;
  const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
  for (let i = 0; i < maxDataLen; i += 1) {
    for (const blk of dataBlocks) {
      if (i < blk.length) result[pos++] = byteAt(blk, i);
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i += 1) {
    for (const blk of ecBlocks) {
      result[pos++] = byteAt(blk, i);
    }
  }
  return result;
}

function bitLen(val: number): number {
  return val === 0 ? 0 : 32 - Math.clz32(val);
}

function bchRemainder(val: number, poly: number, polyDeg: number): number {
  let rem = val;
  while (bitLen(rem) > polyDeg) {
    rem ^= poly << (bitLen(rem) - polyDeg - 1);
  }
  return rem;
}

function computeFormatBits(mask: number): number {
  const data = (0b00 << 3) | mask;
  const shifted = data << 10;
  return (shifted | bchRemainder(shifted, 0b10100110111, 10)) ^ 0b101010000010010;
}

function computeVersionBits(version: number): number {
  const shifted = version << 12;
  return shifted | bchRemainder(shifted, 0b1111100100101, 12);
}

function maskMatches(mask: number, r: number, c: number): boolean {
  switch (mask) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
  }
}

function cell(grid: Uint8Array, size: number, r: number, c: number): number {
  return grid[r * size + c] ?? 0;
}

function penaltyScore(grid: Uint8Array, size: number): number {
  let score = 0;
  for (let i = 0; i < size; i += 1) {
    let runH = 1;
    let runV = 1;
    for (let j = 1; j < size; j += 1) {
      if (cell(grid, size, i, j) === cell(grid, size, i, j - 1)) runH += 1;
      else { if (runH >= 5) score += 3 + (runH - 5); runH = 1; }
      if (cell(grid, size, j, i) === cell(grid, size, j - 1, i)) runV += 1;
      else { if (runV >= 5) score += 3 + (runV - 5); runV = 1; }
    }
    if (runH >= 5) score += 3 + (runH - 5);
    if (runV >= 5) score += 3 + (runV - 5);
  }
  for (let r = 0; r < size - 1; r += 1) {
    for (let c = 0; c < size - 1; c += 1) {
      const v = cell(grid, size, r, c);
      if (
        v === cell(grid, size, r, c + 1) &&
        v === cell(grid, size, r + 1, c) &&
        v === cell(grid, size, r + 1, c + 1)
      ) {
        score += 3;
      }
    }
  }
  let dark = 0;
  for (let idx = 0; idx < grid.length; idx += 1) {
    dark += grid[idx] ?? 0;
  }
  const pct = (dark * 100) / (size * size);
  score += Math.floor(Math.abs(pct - 50) / 5) * 10;
  return score;
}

export function buildQrMatrix(text: string): boolean[][] {
  const bytes = new TextEncoder().encode(text);
  const spec = selectVersionSpec(bytes.length);
  const size = 17 + spec.version * 4;
  const raw = encodeDataCodewords(bytes, spec);
  const stream = interleaveCodewords(raw, spec);

  const isFunc = new Uint8Array(size * size);
  const base = new Uint8Array(size * size);

  const setCell = (grid: Uint8Array, r: number, c: number, val: number) => {
    grid[r * size + c] = val;
  };

  const setFunc = (r: number, c: number, dark: boolean) => {
    if (r < 0 || c < 0 || r >= size || c >= size) return;
    setCell(isFunc, r, c, 1);
    setCell(base, r, c, dark ? 1 : 0);
  };

  const drawFinder = (top: number, left: number) => {
    for (let dr = -1; dr <= 7; dr += 1) {
      for (let dc = -1; dc <= 7; dc += 1) {
        const inside = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const border = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const center = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFunc(top + dr, left + dc, inside && (border || center));
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  const aligns = spec.alignments;
  const lastAlign = byteAt(aligns, aligns.length - 1);
  for (let i = 0; i < aligns.length; i += 1) {
    for (let j = 0; j < aligns.length; j += 1) {
      const ar = byteAt(aligns, i);
      const ac = byteAt(aligns, j);
      const overlapsFinder =
        (ar === 6 && ac === 6) ||
        (ar === 6 && ac === lastAlign) ||
        (ar === lastAlign && ac === 6);
      if (overlapsFinder) continue;
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setFunc(ar + dr, ac + dc, dark);
        }
      }
    }
  }

  for (let i = 8; i < size - 8; i += 1) {
    setFunc(6, i, i % 2 === 0);
    setFunc(i, 6, i % 2 === 0);
  }
  setFunc(size - 8, 8, true);

  for (let i = 0; i < 9; i += 1) {
    if (i !== 6) {
      setCell(isFunc, 8, i, 1);
      setCell(isFunc, i, 8, 1);
    }
  }
  for (let i = 0; i < 8; i += 1) {
    setCell(isFunc, 8, size - 1 - i, 1);
    if (i < 7) setCell(isFunc, size - 1 - i, 8, 1);
  }

  if (spec.version >= 7) {
    const vBits = computeVersionBits(spec.version);
    for (let i = 0; i < 18; i += 1) {
      const bit = ((vBits >>> i) & 1) === 1;
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      setFunc(a, b, bit);
      setFunc(b, a, bit);
    }
  }

  let bitIdx = 0;
  const totalDataBits = stream.length * 8;
  let upward = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col -= 1;
    for (let step = 0; step < size; step += 1) {
      const r = upward ? size - 1 - step : step;
      for (let dc = 0; dc < 2; dc += 1) {
        const c = col - dc;
        if (cell(isFunc, size, r, c)) continue;
        let dark = false;
        if (bitIdx < totalDataBits) {
          dark = ((byteAt(stream, bitIdx >>> 3) >>> (7 - (bitIdx & 7))) & 1) === 1;
          bitIdx += 1;
        }
        setCell(base, r, c, dark ? 1 : 0);
      }
    }
    upward = !upward;
  }

  const writeFormat = (grid: Uint8Array, mask: number) => {
    const fBits = computeFormatBits(mask);
    for (let i = 0; i <= 5; i += 1) setCell(grid, 8, i, (fBits >>> (14 - i)) & 1);
    setCell(grid, 8, 7, (fBits >>> 8) & 1);
    setCell(grid, 8, 8, (fBits >>> 7) & 1);
    setCell(grid, 7, 8, (fBits >>> 6) & 1);
    for (let i = 9; i < 15; i += 1) setCell(grid, 14 - i, 8, (fBits >>> (14 - i)) & 1);
    for (let i = 0; i < 8; i += 1) setCell(grid, 8, size - 1 - i, (fBits >>> i) & 1);
    for (let i = 0; i < 7; i += 1) setCell(grid, size - 1 - i, 8, (fBits >>> (14 - i)) & 1);
  };

  let bestScore = Number.POSITIVE_INFINITY;
  let bestGrid: Uint8Array = base;

  for (let mask = 0; mask < 8; mask += 1) {
    const candidate = base.slice();
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        if (!cell(isFunc, size, r, c) && maskMatches(mask, r, c)) {
          setCell(candidate, r, c, cell(candidate, size, r, c) ^ 1);
        }
      }
    }
    writeFormat(candidate, mask);
    const sc = penaltyScore(candidate, size);
    if (sc < bestScore) {
      bestScore = sc;
      bestGrid = candidate;
    }
  }

  const matrix: boolean[][] = [];
  for (let r = 0; r < size; r += 1) {
    const row: boolean[] = [];
    for (let c = 0; c < size; c += 1) {
      row.push(cell(bestGrid, size, r, c) === 1);
    }
    matrix.push(row);
  }
  return matrix;
}

export function renderQrSvg(
  text: string,
  options?: { size?: number; margin?: number; darkColor?: string; lightColor?: string },
): string {
  const matrix = buildQrMatrix(text);
  const margin = Math.max(2, Math.min(8, options?.margin ?? 4));
  const moduleCount = matrix.length;
  const viewSize = moduleCount + margin * 2;
  const px = Math.max(120, Math.min(1024, options?.size ?? 280));
  const dark = /^#[0-9a-f]{3,8}$/i.test(options?.darkColor ?? "") ? options!.darkColor! : "#0f172a";
  const light = /^#[0-9a-f]{3,8}$/i.test(options?.lightColor ?? "") ? options!.lightColor! : "#ffffff";

  let path = "";
  for (let r = 0; r < moduleCount; r += 1) {
    const row = matrix[r] ?? [];
    for (let c = 0; c < moduleCount; c += 1) {
      if (row[c]) {
        path += `M${c + margin},${r + margin}h1v1h-1z`;
      }
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 ${viewSize} ${viewSize}" shape-rendering="crispEdges" role="img" aria-label="InfluNex QR Kartvizit">
  <rect width="100%" height="100%" fill="${light}"/>
  <path d="${path}" fill="${dark}"/>
</svg>`;
}
