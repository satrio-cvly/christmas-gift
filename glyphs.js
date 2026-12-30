/**
 * Shared 5x7 character-cell glyph renderer & deterministic RNG,
 * matching the exact visual style of itsdragonfruitmc/Christmas-tree.
 */
(function (global) {
  const CW = 5;
  const CH = 7;

  // Exact glyph definitions from christmas_tree.py ("01#$%&*+=@")
  const GLYPH_CHARS = "01#$%&*+=@";
  const GLYPH_ROWS = {
    "0": [".###.", "#...#", "#..##", "#.#.#", "##..#", "#...#", ".###."],
    "1": ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
    "#": [".#.#.", ".#.#.", "#####", ".#.#.", "#####", ".#.#.", ".#.#."],
    "$": ["..#..", ".####", "#.#..", ".###.", "..#.#", "####.", "..#.."],
    "%": ["##..#", "##..#", "...#.", "..#..", ".#...", "#..##", "#..##"],
    "&": [".##..", "#..#.", "#.#..", ".#...", "#.#.#", "#..#.", ".##.#"],
    "*": [".....", "#.#.#", ".###.", "#####", ".###.", "#.#.#", "....."],
    "+": [".....", "..#..", "..#..", "#####", "..#..", "..#..", "....."],
    "=": [".....", ".....", "#####", ".....", "#####", ".....", "....."],
    "@": [".###.", "#...#", "#.###", "#.#.#", "#.###", "#....", ".###."]
  };

  // Precompute flat 35-element lookup table (1 = bright stroke, 0 = dark bg)
  const GLYPH_MASKS = new Uint8Array(10 * CW * CH);
  for (let g = 0; g < 10; g++) {
    const rows = GLYPH_ROWS[GLYPH_CHARS[g]];
    const base = g * CW * CH;
    for (let py = 0; py < CH; py++) {
      const row = rows[py];
      for (let px = 0; px < CW; px++) {
        GLYPH_MASKS[base + py * CW + px] = row.charCodeAt(px) === 35 ? 1 : 0; // '#'
      }
    }
  }

  // Deterministic PRNG (Mulberry32) so the tree & box look identical every reload
  function createRNG(seed) {
    let a = seed >>> 0;
    function next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    return {
      random: next,
      uniform(min, max) {
        return min + (max - min) * next();
      },
      normal() {
        const u1 = Math.max(1e-7, next());
        const u2 = next();
        return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
      }
    };
  }

  /**
   * High-speed O(N) z-buffered 5x7 glyph cell rasterizer.
   * Uses Uint32Array writes directly into ImageData for crisp 30-60 fps rendering.
   */
  class GlyphGrid {
    constructor(canvas, cols, rows) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d", { alpha: false });
      this.resize(cols, rows);
    }

    resize(cols, rows) {
      this.cols = Math.max(40, cols | 0);
      this.rows = Math.max(30, rows | 0);
      this.width = this.cols * CW;
      this.height = this.rows * CH;
      this.canvas.width = this.width;
      this.canvas.height = this.height;

      const count = this.cols * this.rows;
      this.zbuf = new Float32Array(count);
      this.gid = new Int8Array(count);
      this.r = new Uint8Array(count);
      this.g = new Uint8Array(count);
      this.b = new Uint8Array(count);

      this.imgData = this.ctx.createImageData(this.width, this.height);
      this.buf32 = new Uint32Array(this.imgData.data.buffer);
      // Pre-pack opaque black (ABGR little-endian)
      this.clear();
    }

    clear() {
      this.zbuf.fill(-1e9);
      this.gid.fill(-1);
      // No need to zero r/g/b because gid === -1 draws black
    }

    /**
     * Plot a point into its 5x7 character cell using a nearest-wins z-buffer.
     */
    plotCell(px, py, z, r, g, b, glyphIdx) {
      const cx = (px / CW) | 0;
      const cy = (py / CH) | 0;
      if (px < 0 || py < 0 || cx >= this.cols || cy >= this.rows) return;
      const cell = cy * this.cols + cx;
      if (z >= this.zbuf[cell]) {
        this.zbuf[cell] = z;
        this.gid[cell] = glyphIdx % 10;
        this.r[cell] = r < 0 ? 0 : r > 255 ? 255 : r;
        this.g[cell] = g < 0 ? 0 : g > 255 ? 255 : g;
        this.b[cell] = b < 0 ? 0 : b > 255 ? 255 : b;
      }
    }

    /**
     * Additive / brighter-wins glow plot (ideal for aurora curtains and sparkles).
     */
    plotAdditiveCell(px, py, z, r, g, b, glyphIdx) {
      const cx = (px / CW) | 0;
      const cy = (py / CH) | 0;
      if (px < 0 || py < 0 || cx >= this.cols || cy >= this.rows) return;
      const cell = cy * this.cols + cx;
      if (this.gid[cell] === -1) {
        this.zbuf[cell] = z;
        this.gid[cell] = glyphIdx % 10;
        this.r[cell] = r < 0 ? 0 : r > 255 ? 255 : r;
        this.g[cell] = g < 0 ? 0 : g > 255 ? 255 : g;
        this.b[cell] = b < 0 ? 0 : b > 255 ? 255 : b;
      } else {
        const nr = this.r[cell] + r;
        const ng = this.g[cell] + g;
        const nb = this.b[cell] + b;
        this.r[cell] = nr > 255 ? 255 : nr;
        this.g[cell] = ng > 255 ? 255 : ng;
        this.b[cell] = nb > 255 ? 255 : nb;
        if (z > this.zbuf[cell]) {
          this.zbuf[cell] = z;
          this.gid[cell] = glyphIdx % 10;
        }
      }
    }

    /**
     * Direct cell coordinate plot (cx, cy).
     */
    setCell(cx, cy, z, r, g, b, glyphIdx) {
      if (cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows) return;
      const cell = cy * this.cols + cx;
      if (z >= this.zbuf[cell]) {
        this.zbuf[cell] = z;
        this.gid[cell] = glyphIdx % 10;
        this.r[cell] = r < 0 ? 0 : r > 255 ? 255 : r;
        this.g[cell] = g < 0 ? 0 : g > 255 ? 255 : g;
        this.b[cell] = b < 0 ? 0 : b > 255 ? 255 : b;
      }
    }

    /**
     * Expand all 5x7 glyph cells into pixels.
     * Matches christmas_tree.py: stroke = 256/256 brightness, cell bg = 97/256 (~38%) brightness.
     */
    flushCells() {
      const cols = this.cols;
      const rows = this.rows;
      const w = this.width;
      const buf = this.buf32;
      const gidArr = this.gid;
      const rArr = this.r;
      const gArr = this.g;
      const bArr = this.b;
      const BLACK = 0xff000000;

      for (let cy = 0; cy < rows; cy++) {
        const cellRowOffset = cy * cols;
        const pyBase = cy * CH;
        for (let cx = 0; cx < cols; cx++) {
          const cell = cellRowOffset + cx;
          const gIdx = gidArr[cell];
          const pxBase = cx * CW;
          if (gIdx < 0) {
            for (let sy = 0; sy < CH; sy++) {
              const rowStart = (pyBase + sy) * w + pxBase;
              buf[rowStart] = BLACK;
              buf[rowStart + 1] = BLACK;
              buf[rowStart + 2] = BLACK;
              buf[rowStart + 3] = BLACK;
              buf[rowStart + 4] = BLACK;
            }
          } else {
            const cr = rArr[cell];
            const cg = gArr[cell];
            const cb = bArr[cell];
            // Full brightness ABGR
            const fg = 0xff000000 | (cb << 16) | (cg << 8) | cr;
            // Background at 97/256 brightness, matching christmas_tree.py line 214
            const dr = (cr * 97) >> 8;
            const dg = (cg * 97) >> 8;
            const db = (cb * 97) >> 8;
            const bg = 0xff000000 | (db << 16) | (dg << 8) | dr;

            const maskBase = gIdx * 35;
            for (let sy = 0; sy < CH; sy++) {
              const rowStart = (pyBase + sy) * w + pxBase;
              const mRow = maskBase + sy * CW;
              buf[rowStart] = GLYPH_MASKS[mRow] ? fg : bg;
              buf[rowStart + 1] = GLYPH_MASKS[mRow + 1] ? fg : bg;
              buf[rowStart + 2] = GLYPH_MASKS[mRow + 2] ? fg : bg;
              buf[rowStart + 3] = GLYPH_MASKS[mRow + 3] ? fg : bg;
              buf[rowStart + 4] = GLYPH_MASKS[mRow + 4] ? fg : bg;
            }
          }
        }
      }
    }

    /**
     * Draw a 2x2 falling snow dot on top of the expanded pixel buffer.
     */
    drawSnowDot(px, py, v) {
      const ix = px | 0;
      const iy = py | 0;
      const w = this.width;
      const h = this.height;
      const col = 0xff000000 | (v << 16) | (v << 8) | v;
      const buf = this.buf32;
      if (ix >= 0 && ix < w && iy >= 0 && iy < h) buf[iy * w + ix] = col;
      if (ix + 1 >= 0 && ix + 1 < w && iy >= 0 && iy < h) buf[iy * w + ix + 1] = col;
      if (ix >= 0 && ix < w && iy + 1 >= 0 && iy + 1 < h) buf[(iy + 1) * w + ix] = col;
      if (ix + 1 >= 0 && ix + 1 < w && iy + 1 >= 0 && iy + 1 < h) buf[(iy + 1) * w + ix + 1] = col;
    }

    commit() {
      this.ctx.putImageData(this.imgData, 0, 0);
    }
  }

  function boxSurface(rng, sx, sy, sz, n) {
    const aX = sy * sz;
    const aY = sx * sz;
    const aZ = sx * sy;
    const total = 2 * (aX + aY + aZ);
    const probs = [aX, aX, aY, aY, aZ, aZ].map((a) => a / total);
    const cdf = [];
    let acc = 0;
    for (let i = 0; i < 6; i++) {
      acc += probs[i];
      cdf.push(acc);
    }
    const pts = new Float32Array(n * 3);
    const nrm = new Int8Array(n * 3);
    const dims = [sx, sy, sz];
    for (let i = 0; i < n; i++) {
      const r = rng.random();
      let f = 5;
      for (let k = 0; k < 6; k++) {
        if (r <= cdf[k]) {
          f = k;
          break;
        }
      }
      const x = (rng.random() - 0.5) * sx;
      const y = (rng.random() - 0.5) * sy;
      const z = (rng.random() - 0.5) * sz;
      const i3 = i * 3;
      pts[i3] = x;
      pts[i3 + 1] = y;
      pts[i3 + 2] = z;
      const axis = f >> 1;
      const sign = f % 2 ? 1 : -1;
      pts[i3 + axis] = (sign * dims[axis]) / 2;
      nrm[i3 + axis] = sign;
    }
    return { pts, nrm };
  }

  function easeOutCubic(x) {
    const t = Math.max(0, Math.min(1, x));
    return 1 - Math.pow(1 - t, 3);
  }

  function easeInOutCubic(x) {
    const t = Math.max(0, Math.min(1, x));
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  global.GlyphEngine = {
    CW,
    CH,
    createRNG,
    GlyphGrid,
    boxSurface,
    easeOutCubic,
    easeInOutCubic
  };
})(window);
