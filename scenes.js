/**
 * Two 3D point-cloud scenes rendered in the exact 5x7 glyph-cell style of
 * itsdragonfruitmc/Christmas-tree:
 *   1. IntroAuroraGiftScene: Flowing aurora borealis -> swirls & forms a
 *      spinning 3D red gift box with yellow/gold crossed ribbons & bow ->
 *      interactive burst on click.
 *   2. ChristmasTreeScene: Faithful recreation of christmas_tree.py with
 *      ground disc, trunk, 5-tier tree, garland spiral, 20 baubles, star,
 *      6 presents, and falling snow.
 */
(function (global) {
  const { createRNG, boxSurface, easeOutCubic, easeInOutCubic, CW, CH } = global.GlyphEngine;

  const GOLD = [255, 205, 70];
  const RED = [230, 45, 50];

  function makeSpherePoints(rng, cx, cy, cz, radius, n) {
    const out = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      let x = rng.normal();
      let y = rng.normal();
      let z = rng.normal();
      const len = Math.hypot(x, y, z) || 1;
      x /= len;
      y /= len;
      z /= len;
      const i3 = i * 3;
      out[i3] = cx + x * radius;
      out[i3 + 1] = cy + y * radius;
      out[i3 + 2] = cz + z * radius;
    }
    return out;
  }

  /**
   * Build a lush 3D bow loop centered near top of the gift box.
   */
  function makeBowLoop(rng, side, count, baseY, loopW, loopH, tubeR) {
    const pts = new Float32Array(count * 3);
    const angleYaw = side < 2 ? 0.35 : 0.35 + Math.PI / 2;
    const sign = side % 2 === 0 ? 1 : -1;
    const cy = Math.cos(angleYaw);
    const sy = Math.sin(angleYaw);
    for (let i = 0; i < count; i++) {
      const u = rng.random() * Math.PI * 2;
      const v = rng.random() * Math.PI * 2;
      // Tilted teardrop/torus bow loop
      const rx = sign * (0.14 + (1 - Math.cos(u)) * loopW * 0.5);
      const ry = baseY + Math.sin(u) * loopH * 0.55 + Math.abs(rx) * 0.34;
      const rz = Math.cos(v) * tubeR * 0.85;
      const oy = ry + Math.sin(v) * tubeR * 0.65;
      const i3 = i * 3;
      pts[i3] = rx * cy - rz * sy;
      pts[i3 + 1] = oy;
      pts[i3 + 2] = rx * sy + rz * cy;
    }
    return pts;
  }

  /**
   * Helper: aurora color palette blending emerald -> cyan -> soft violet.
   */
  function auroraColor(u, v) {
    // u: horizontal ribbon param (0..1), v: vertical height param (0..1)
    const wave = 0.5 + 0.5 * Math.sin(u * Math.PI * 3.0);
    let r, g, b;
    if (v < 0.45) {
      // Bright emerald-green lower edge
      const k = v / 0.45;
      r = 25 + 25 * k + wave * 18;
      g = 235 - 10 * k;
      b = 125 + 95 * k;
    } else {
      // Transitions up into cyan-teal then soft violet/magenta
      const k = (v - 0.45) / 0.55;
      r = 50 + 135 * k;
      g = 225 - 130 * k;
      b = 220 + 35 * k;
    }
    return [r, g, b];
  }

  /* ========================================================================
   *  SCENE 1: Aurora Borealis -> Red Gift Box with Yellow Ribbon
   * ======================================================================== */
  class IntroAuroraGiftScene {
    constructor() {
      const rng = createRNG(2026);
      this.rng = rng;

      this.camDist = 8.4;
      this.tilt = 0.25;
      this.t = 0;
      this.angle = 0.42;
      this.hovered = false;
      this.opening = false;
      this.openT = 0;
      this.readyToOpen = false;

      // Ambient twinkling stars (screen-space normalized coords)
      const nStars = 110;
      this.starX = new Float32Array(nStars);
      this.starY = new Float32Array(nStars);
      this.starPhase = new Float32Array(nStars);
      this.starBright = new Float32Array(nStars);
      this.starGlyph = new Uint8Array(nStars);
      for (let i = 0; i < nStars; i++) {
        this.starX[i] = rng.random();
        this.starY[i] = rng.random() * 0.88;
        this.starPhase[i] = rng.random() * Math.PI * 2;
        this.starBright[i] = rng.uniform(0.35, 1.0);
        this.starGlyph[i] = (i % 2 === 0 ? 6 : 7); // '*' or '+'
      }

      // Build background flowing aurora curtain particles (persists softly)
      const nAuroraBg = 5200;
      this.auU = new Float32Array(nAuroraBg);
      this.auV = new Float32Array(nAuroraBg);
      this.auBand = new Uint8Array(nAuroraBg);
      this.auSeed = new Float32Array(nAuroraBg);
      this.auGlyph = new Uint8Array(nAuroraBg);
      for (let i = 0; i < nAuroraBg; i++) {
        this.auU[i] = rng.random();
        // Concentrate slightly brighter near the bottom curtain edge
        this.auV[i] = Math.pow(rng.random(), 1.35);
        this.auBand[i] = i % 3;
        this.auSeed[i] = rng.random() * Math.PI * 2;
        this.auGlyph[i] = i % 10;
      }

      // Build the HERO 3D Red Gift Box with Yellow/Gold crossed ribbons + lid + bow
      const tmpPos = [];
      const tmpCol = [];
      const tmpPart = []; // 0 = base body, 1 = lid/bow (pops up on open)
      const tmpIsRibbon = [];
      const tmpGlyph = [];

      const pushPts = (pts, baseCol, part, isRibbon, shadeMin, shadeMax) => {
        const count = pts.length / 3;
        for (let i = 0; i < count; i++) {
          const i3 = i * 3;
          tmpPos.push(pts[i3], pts[i3 + 1], pts[i3 + 2]);
          const s = rng.uniform(shadeMin, shadeMax);
          tmpCol.push(
            Math.min(255, baseCol[0] * s),
            Math.min(255, baseCol[1] * s),
            Math.min(255, baseCol[2] * s)
          );
          tmpPart.push(part);
          tmpIsRibbon.push(isRibbon ? 1 : 0);
          tmpGlyph.push(Math.floor(rng.random() * 10));
        }
      };

      // 1) Box Body (rich red with vertical & horizontal golden yellow ribbon cross)
      const bsx = 1.62, bsy = 1.24, bsz = 1.62;
      const bodyY = -0.22;
      const body = boxSurface(rng, bsx, bsy, bsz, 10800);
      const ribW = 0.21;
      for (let i = 0; i < 10800; i++) {
        const i3 = i * 3;
        const x = body.pts[i3];
        const y = body.pts[i3 + 1];
        const z = body.pts[i3 + 2];
        const nx = body.nrm[i3];
        const ny = body.nrm[i3 + 1];
        const nz = body.nrm[i3 + 2];

        const onVertRib = (Math.abs(x) < ribW && nx === 0) || (Math.abs(z) < ribW && nz === 0);
        // Subtle horizontal side band for extra classic gift wrap charm
        const onHorizRib = Math.abs(y) < 0.08 && ny === 0;
        const isRib = onVertRib || onHorizRib;

        // Slight edge highlight to make the 3D cube silhouette razor-sharp
        const nearEdge =
          (Math.abs(Math.abs(x) - bsx / 2) < 0.06 && nx === 0) ||
          (Math.abs(Math.abs(y) - bsy / 2) < 0.06 && ny === 0) ||
          (Math.abs(Math.abs(z) - bsz / 2) < 0.06 && nz === 0);

        const base = isRib ? GOLD : RED;
        const s = rng.uniform(nearEdge ? 1.02 : 0.84, nearEdge ? 1.15 : 1.08);
        tmpPos.push(x, y + bodyY, z);
        tmpCol.push(
          Math.min(255, base[0] * s),
          Math.min(255, base[1] * s),
          Math.min(255, base[2] * s)
        );
        tmpPart.push(0);
        tmpIsRibbon.push(isRib ? 1 : 0);
        tmpGlyph.push(i % 10);
      }

      // 2) Slightly overhanging Lid (red with crossed yellow ribbon on sides & top)
      const lsx = 1.76, lsy = 0.34, lsz = 1.76;
      const lidY = bodyY + bsy / 2 + lsy / 2 - 0.08;
      const lid = boxSurface(rng, lsx, lsy, lsz, 5400);
      const lRibW = 0.22;
      for (let i = 0; i < 5400; i++) {
        const i3 = i * 3;
        const x = lid.pts[i3];
        const y = lid.pts[i3 + 1];
        const z = lid.pts[i3 + 2];
        const nx = lid.nrm[i3];
        const nz = lid.nrm[i3 + 2];
        const isRib = (Math.abs(x) < lRibW && nx === 0) || (Math.abs(z) < lRibW && nz === 0);
        const base = isRib ? GOLD : [242, 52, 58];
        const s = rng.uniform(0.88, 1.12);
        tmpPos.push(x, y + lidY, z);
        tmpCol.push(
          Math.min(255, base[0] * s),
          Math.min(255, base[1] * s),
          Math.min(255, base[2] * s)
        );
        tmpPart.push(1);
        tmpIsRibbon.push(isRib ? 1 : 0);
        tmpGlyph.push((i + 3) % 10);
      }

      // 3) Lush golden-yellow 3D bow on top of the lid
      const bowBaseY = lidY + lsy / 2 + 0.02;
      // Central knot
      pushPts(makeSpherePoints(rng, 0, bowBaseY + 0.1, 0, 0.17, 520), GOLD, 1, true, 0.94, 1.15);
      // 4 flowing bow loops
      for (let s = 0; s < 4; s++) {
        pushPts(makeBowLoop(rng, s, 720, bowBaseY + 0.06, 0.56, 0.52, 0.105), GOLD, 1, true, 0.90, 1.18);
      }
      // 2 delicate ribbon tails draping slightly across the lid top
      for (const side of [-1, 1]) {
        const tailN = 280;
        const tailPts = new Float32Array(tailN * 3);
        for (let i = 0; i < tailN; i++) {
          const k = i / (tailN - 1);
          const i3 = i * 3;
          tailPts[i3] = side * (0.14 + k * 0.62) + (rng.random() - 0.5) * 0.08;
          tailPts[i3 + 1] = bowBaseY + 0.04 + Math.sin(k * Math.PI) * 0.09 - k * 0.08;
          tailPts[i3 + 2] = side * 0.16 * k + (rng.random() - 0.5) * 0.10;
        }
        pushPts(tailPts, GOLD, 1, true, 0.9, 1.12);
      }

      // Finalize gift box typed arrays
      const count = tmpPart.length;
      this.count = count;
      this.targetPos = new Float32Array(tmpPos);
      this.targetCol = new Float32Array(tmpCol);
      this.part = new Uint8Array(tmpPart);
      this.isRibbon = new Uint8Array(tmpIsRibbon);
      this.glyph = new Uint8Array(tmpGlyph);

      // Assign each gift particle an origin point inside the flowing aurora ribbons
      // so the aurora literally swirls & coalesces into the red/gold gift box!
      this.srcU = new Float32Array(count);
      this.srcV = new Float32Array(count);
      this.srcBand = new Uint8Array(count);
      this.srcCol = new Float32Array(count * 3);
      this.delay = new Float32Array(count);
      this.swirl = new Float32Array(count);
      this.burstVel = new Float32Array(count * 3);
      this.burstSpin = new Float32Array(count);

      for (let i = 0; i < count; i++) {
        const i3 = i * 3;
        const u = rng.random();
        const v = Math.pow(rng.random(), 1.15);
        this.srcU[i] = u;
        this.srcV[i] = v;
        this.srcBand[i] = i % 3;
        const ac = auroraColor(u, v);
        this.srcCol[i3] = ac[0];
        this.srcCol[i3 + 1] = ac[1];
        this.srcCol[i3 + 2] = ac[2];

        // Ribbon & bow form right after the red box walls lock in
        const yNorm = (this.targetPos[i3 + 1] + 0.95) / 2.2;
        const baseDelay = this.isRibbon[i] ? 2.55 : 1.75;
        this.delay[i] = baseDelay + Math.max(0, Math.min(1, yNorm)) * 0.95 + rng.random() * 0.55;
        this.swirl[i] = (rng.random() * 2 - 1) * 2.2;

        // Explosion velocity for opening the gift
        const tx = this.targetPos[i3];
        const ty = this.targetPos[i3 + 1];
        const tz = this.targetPos[i3 + 2];
        const len = Math.hypot(tx, ty, tz) || 1;
        const speed = this.part[i] === 1 ? rng.uniform(2.8, 6.4) : rng.uniform(2.0, 5.4);
        this.burstVel[i3] = (tx / len + rng.uniform(-0.35, 0.35)) * speed;
        this.burstVel[i3 + 1] = (ty / len + (this.part[i] === 1 ? 1.15 : 0.45)) * speed;
        this.burstVel[i3 + 2] = (tz / len + rng.uniform(-0.35, 0.35)) * speed;
        this.burstSpin[i] = rng.uniform(-3.0, 3.0);
      }

      // Gentle floating snowflakes & orbit sparkles
      this.nSnow = 180;
      this.snowX = new Float32Array(this.nSnow);
      this.snowY = new Float32Array(this.nSnow);
      this.snowZ = new Float32Array(this.nSnow);
      this.snowFall = new Float32Array(this.nSnow);
      this.snowPhase = new Float32Array(this.nSnow);
      for (let i = 0; i < this.nSnow; i++) {
        this.snowX[i] = rng.uniform(-5.5, 5.5);
        this.snowY[i] = rng.uniform(-2.6, 3.4);
        this.snowZ[i] = rng.uniform(-3.0, 3.0);
        this.snowFall[i] = rng.uniform(0.22, 0.62);
        this.snowPhase[i] = rng.uniform(0, Math.PI * 2);
      }

      // Orbiting sparkles around the formed gift box
      this.nOrbit = 160;
      this.orbAngle = new Float32Array(this.nOrbit);
      this.orbRad = new Float32Array(this.nOrbit);
      this.orbY = new Float32Array(this.nOrbit);
      this.orbSpeed = new Float32Array(this.nOrbit);
      this.orbGold = new Uint8Array(this.nOrbit);
      for (let i = 0; i < this.nOrbit; i++) {
        this.orbAngle[i] = rng.uniform(0, Math.PI * 2);
        this.orbRad[i] = rng.uniform(1.35, 2.35);
        this.orbY[i] = rng.uniform(-0.95, 1.35);
        this.orbSpeed[i] = rng.uniform(0.35, 0.95) * (i % 2 ? 1 : -1);
        this.orbGold[i] = i % 3 === 0 ? 0 : 1; // mostly gold, some aurora teal
      }
    }

    reset() {
      this.t = 0;
      this.angle = 0.42;
      this.opening = false;
      this.openT = 0;
      this.readyToOpen = false;
    }

    triggerOpen() {
      if (this.opening) return false;
      this.opening = true;
      this.openT = 0;
      return true;
    }

    auroraWorldPos(u, v, band, time, out) {
      // Sweeping S-curve aurora curtains flowing right across the main viewport
      const x = (u - 0.5) * 9.2;
      const bandOffset = (band - 1) * 0.85;
      const sCurve = Math.sin(u * Math.PI * 2.15 + time * 0.55 + band * 1.15) * 0.52;
      const ripple = Math.cos(u * 10.5 - time * 0.62 + band * 1.8) * 0.24;
      const arch = Math.sin(u * Math.PI) * 0.45 - 0.15;
      // Vertically spans from mid-lower sky (-0.85) up to upper sky (+1.85)
      // so emerald base -> cyan mid -> violet upper tips all shine clearly!
      const y = -0.82 + arch + sCurve * 0.65 + v * 2.15 + bandOffset * 0.36;
      const z = -1.9 + sCurve * 1.35 + ripple + bandOffset * 0.9;
      out[0] = x;
      out[1] = y;
      out[2] = z;
    }

    update(dt) {
      this.t += dt;
      const spinSpeed = this.hovered && !this.opening ? 0.95 : 0.48;
      this.angle += dt * spinSpeed;

      if (this.t >= 4.4 && !this.readyToOpen) {
        this.readyToOpen = true;
      }

      if (this.opening) {
        this.openT += dt;
      }

      // Snow drift
      for (let i = 0; i < this.nSnow; i++) {
        this.snowY[i] -= this.snowFall[i] * dt;
        this.snowX[i] += Math.sin(this.t * 1.15 + this.snowPhase[i]) * 0.16 * dt;
        if (this.snowY[i] < -2.6) {
          this.snowY[i] = 3.4;
          this.snowX[i] = this.rng.uniform(-5.5, 5.5);
        }
      }
    }

    render(grid) {
      grid.clear();
      const W = grid.width;
      const H = grid.height;
      const cols = grid.cols;
      const rows = grid.rows;
      const minDim = Math.min(W, H);
      const focal = minDim * 1.92;
      const camDist = this.camDist;
      const cT = Math.cos(this.tilt);
      const sT = Math.sin(this.tilt);

      const t = this.t;
      const morphOverall = Math.max(0, Math.min(1, (t - 1.5) / 3.8));
      const boxReadyFade = easeOutCubic(Math.max(0, Math.min(1, (t - 3.6) / 1.6)));

      // 1) Twinkling stars in the night sky
      for (let i = 0; i < this.starX.length; i++) {
        const twinkle = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * 2.3 + this.starPhase[i]));
        const v = Math.floor(215 * this.starBright[i] * twinkle);
        if (v < 45) continue;
        const cx = Math.floor(this.starX[i] * cols);
        const cy = Math.floor(this.starY[i] * rows);
        grid.setCell(cx, cy, -50, v, v, Math.min(255, v + 22), this.starGlyph[i]);
      }

      // 2) Flowing background Aurora Borealis curtains (fade softly as box takes center stage)
      const auAppear = easeOutCubic(Math.min(1, t / 1.1));
      const auDim = 1.0 - 0.64 * morphOverall;
      const burstFade = this.opening ? Math.max(0, 1 - this.openT / 1.25) : 1.0;
      const auAlpha = auAppear * auDim * burstFade;

      if (auAlpha > 0.04) {
        const tmpP = this._tmpP || (this._tmpP = new Float32Array(3));
        const shiftT = 0.06 * Math.sin(t * 0.4);
        const gShift = (t * 2.5) | 0;
        for (let i = 0; i < this.auU.length; i++) {
          const u = this.auU[i];
          const v = this.auV[i];
          const band = this.auBand[i];
          this.auroraWorldPos(u, v, band, t, tmpP);
          // Slight perspective projection
          const y1 = tmpP[1] * cT - tmpP[2] * sT;
          const z1 = tmpP[1] * sT + tmpP[2] * cT;
          const k = focal / (camDist - z1);
          if (k <= 0) continue;
          const px = W * 0.5 + tmpP[0] * k;
          const py = H * 0.49 - y1 * k;

          // Curtain vertical shimmer & ribbon fold brightness
          const shimmer = 0.6 + 0.4 * Math.sin(u * 22.0 + t * 1.85 + this.auSeed[i]);
          const edgeFade = Math.pow(Math.sin(u * Math.PI), 0.7) * (1.0 - v * 0.52);
          const intensity = Math.max(0, Math.min(1.25, shimmer * edgeFade * 1.45 * auAlpha));
          if (intensity < 0.09) continue;

          const uu = u + shiftT;
          const wave = 0.5 + 0.5 * Math.sin(uu * Math.PI * 3.0);
          let ar, ag, ab;
          if (v < 0.45) {
            const vk = v / 0.45;
            ar = 25 + 25 * vk + wave * 18;
            ag = 235 - 10 * vk;
            ab = 125 + 95 * vk;
          } else {
            const vk = (v - 0.45) / 0.55;
            ar = 50 + 135 * vk;
            ag = 225 - 130 * vk;
            ab = 220 + 35 * vk;
          }
          grid.plotAdditiveCell(
            px,
            py,
            z1 - 12,
            (ar * intensity) | 0,
            (ag * intensity) | 0,
            (ab * intensity) | 0,
            (this.auGlyph[i] + gShift) % 10
          );
        }
      }

      // 3) Compute Gift Box animation transforms
      let shakeX = 0, shakeY = 0, scale = 1.0;
      let bobY = Math.sin(t * 2.1) * 0.06 * boxReadyFade;
      let burstT = 0;
      let lidLift = 0;
      let lidTilt = 0;

      if (this.hovered && !this.opening && this.readyToOpen) {
        shakeX = Math.sin(t * 22) * 0.025;
        shakeY = Math.abs(Math.sin(t * 11)) * 0.035;
        scale = 1.055;
      }

      if (this.opening) {
        if (this.openT < 0.18) {
          // Anticipation wiggle!
          const w = this.openT / 0.18;
          shakeX = Math.sin(this.openT * 85) * 0.09 * (0.5 + w);
          scale = 1.0 + w * 0.08;
        } else {
          burstT = this.openT - 0.18;
          lidLift = burstT * 2.9;
          lidTilt = burstT * 1.65;
        }
      }

      const cA = Math.cos(this.angle);
      const sA = Math.sin(this.angle);
      const boxCenterY = H * 0.50;

      // 4) Draw Gift Box particles morphing FROM the Aurora ribbons!
      const count = this.count;
      const tPos = this.targetPos;
      const tCol = this.targetCol;
      const sCol = this.srcCol;
      const partArr = this.part;
      const ribArr = this.isRibbon;
      const delayArr = this.delay;
      const swirlArr = this.swirl;
      const glyphArr = this.glyph;
      const bVel = this.burstVel;
      const bSpin = this.burstSpin;

      for (let i = 0; i < count; i++) {
        const i3 = i * 3;
        const pTime = t - delayArr[i];
        // Particle stays in aurora ribbon before its morph delay begins
        const localP = Math.max(0, Math.min(1, pTime / 1.45));
        const easeP = easeInOutCubic(localP);

        // Rotate target box position
        let tx = tPos[i3] * scale;
        let ty = tPos[i3 + 1] * scale + bobY;
        let tz = tPos[i3 + 2] * scale;

        if (burstT > 0) {
          // Lid pops upward and spins while all particles burst outward
          if (partArr[i] === 1) {
            ty += lidLift;
            const ct = Math.cos(lidTilt);
            const st = Math.sin(lidTilt);
            const nty = ty * ct - tz * st;
            const ntz = ty * st + tz * ct;
            ty = nty;
            tz = ntz;
          }
          const drag = 1 - Math.exp(-burstT * 1.35);
          tx += bVel[i3] * drag * 1.65;
          ty += bVel[i3 + 1] * drag * 1.55 - burstT * burstT * 1.45;
          tz += bVel[i3 + 2] * drag * 1.65;
        }

        const rx = tx * cA + tz * sA + shakeX;
        const ry = ty + shakeY;
        const rz = -tx * sA + tz * cA;

        let wx, wy, wz;
        let cr, cg, cb;

        if (easeP >= 0.999) {
          // Fully formed gift box (or bursting)
          wx = rx;
          wy = ry;
          wz = rz;
          cr = tCol[i3];
          cg = tCol[i3 + 1];
          cb = tCol[i3 + 2];

          // Subtle rotating shimmer along the golden yellow ribbon
          if (ribArr[i] === 1 && burstT === 0) {
            const glint = Math.pow(0.5 + 0.5 * Math.sin(wy * 4.5 + this.angle * 2.5 - t * 3.0), 6);
            cr += glint * 45;
            cg += glint * 45;
            cb += glint * 38;
          }
        } else {
          // Aurora ribbon position -> helical swirl inward -> red/gold gift box!
          const ap = this._tmpP || (this._tmpP = new Float32Array(3));
          this.auroraWorldPos(this.srcU[i], this.srcV[i], this.srcBand[i], t, ap);
          if (easeP <= 0.001) {
            // Still part of the shimmering aurora stream
            if (t < 0.25) continue;
            const appear = easeOutCubic(Math.min(1, t / 1.1));
            const sFade = Math.sin(this.srcU[i] * Math.PI) * (1 - this.srcV[i] * 0.55) * appear;
            wx = ap[0];
            wy = ap[1];
            wz = ap[2];
            cr = sCol[i3] * sFade;
            cg = sCol[i3 + 1] * sFade;
            cb = sCol[i3 + 2] * sFade;
          } else {
            const arc = Math.sin(easeP * Math.PI);
            const swirlAng = swirlArr[i] * arc * 1.45;
            const lx = ap[0] + (rx - ap[0]) * easeP;
            const ly = ap[1] + (ry - ap[1]) * easeP + arc * 0.42;
            const lz = ap[2] + (rz - ap[2]) * easeP;

            const caS = Math.cos(swirlAng);
            const saS = Math.sin(swirlAng);
            wx = lx * caS - lz * saS;
            wy = ly;
            wz = lx * saS + lz * caS;

            // Cross-fade color from aurora emerald/cyan/violet to red/yellow gift box
            const colBlend = Math.min(1, Math.pow(easeP, 1.35));
            cr = sCol[i3] + (tCol[i3] - sCol[i3]) * colBlend;
            cg = sCol[i3 + 1] + (tCol[i3 + 1] - sCol[i3 + 1]) * colBlend;
            cb = sCol[i3 + 2] + (tCol[i3 + 2] - sCol[i3 + 2]) * colBlend;

            // Brief golden flash as each particle locks into place
            if (easeP > 0.78 && easeP < 0.99) {
              const flash = Math.sin(((easeP - 0.78) / 0.21) * Math.PI) * 55;
              cr += flash;
              cg += flash * 0.85;
              cb += flash * 0.45;
            }
          }
        }

        const y1 = wy * cT - wz * sT;
        const z1 = wy * sT + wz * cT;
        const k = focal / (camDist - z1);
        if (k <= 0) continue;

        const px = W * 0.5 + wx * k;
        const py = boxCenterY - y1 * k;

        // Same depth shading formula feel as christmas_tree.py
        let shade = 0.46 + 0.58 * (z1 + 1.8) / 3.6;
        if (shade < 0.46) shade = 0.46;
        if (shade > 1.12) shade = 1.12;
        if (this.hovered && !this.opening) shade *= 1.14;
        if (burstT > 0) {
          const fadeOut = Math.max(0, 1 - burstT / 1.15);
          shade *= fadeOut;
          if (fadeOut < 0.04) continue;
        }

        const gIdx = burstT > 0 ? (glyphArr[i] + ((burstT * 8 + bSpin[i]) | 0) + 20) % 10 : glyphArr[i];
        grid.plotCell(px, py, z1, cr * shade, cg * shade, cb * shade, gIdx);
      }

      // 5) Orbiting golden & aurora sparkles once box is forming/ready
      if (boxReadyFade > 0.05 && burstT < 0.9) {
        const hoverBoost = this.hovered ? 1.35 : 1.0;
        const oAlpha = boxReadyFade * (burstT > 0 ? Math.max(0, 1 - burstT / 0.85) : 1.0);
        for (let i = 0; i < this.nOrbit; i++) {
          const a = this.orbAngle[i] + t * this.orbSpeed[i] * hoverBoost;
          const r = this.orbRad[i] * (1 + burstT * 1.45);
          const wx = Math.cos(a) * r;
          const wy = this.orbY[i] + Math.sin(t * 2.2 + i) * 0.12 + burstT * 1.2;
          const wz = Math.sin(a) * r;
          const y1 = wy * cT - wz * sT;
          const z1 = wy * sT + wz * cT;
          const k = focal / (camDist - z1);
          if (k <= 0) continue;
          const twinkle = (0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 4.5 + i * 1.7))) * oAlpha;
          if (twinkle < 0.18) continue;
          const px = W * 0.5 + wx * k;
          const py = boxCenterY - y1 * k;
          const c = this.orbGold[i] ? GOLD : [60, 235, 195];
          grid.plotCell(px, py, z1 + 0.2, c[0] * twinkle, c[1] * twinkle, c[2] * twinkle, 6);
        }
      }

      // Expand 5x7 glyph cells to full pixel buffer
      grid.flushCells();

      // 6) Draw subtle falling white snow dots on top
      const snowAlpha = burstT > 0 ? Math.max(0.2, 1 - burstT * 0.4) : 1;
      for (let i = 0; i < this.nSnow; i++) {
        const wx = this.snowX[i];
        const wy = this.snowY[i];
        const wz = this.snowZ[i];
        const y1 = wy * cT - wz * sT;
        const z1 = wy * sT + wz * cT;
        const k = focal / (camDist - z1);
        if (k <= 0) continue;
        const px = W * 0.5 + wx * k;
        const py = boxCenterY - y1 * k;
        const sVal = Math.max(0.5, Math.min(1.0, 0.5 + 0.5 * (z1 + 2.2) / 4.4));
        const v = Math.floor(245 * sVal * snowAlpha);
        grid.drawSnowDot(px, py, v);
      }

      grid.commit();
    }
  }

  /* ========================================================================
   *  SCENE 2: Faithful 3D Point-Cloud Christmas Tree (from christmas_tree.py)
   * ======================================================================== */
  class ChristmasTreeScene {
    constructor() {
      const rng = createRNG(7); // Same seed as christmas_tree.py!
      this.rng = rng;

      // Exact geometry constants from christmas_tree.py
      this.TREE_H = 2.5;
      this.TREE_R = 1.15;
      this.BASE_Y = -1.2;
      this.TIERS = 5;
      this.CAM_DIST = 9.0;
      this.FOCAL_BASE = 2250.0 * 805 / 900;
      this.TILT = 0.22;
      this.goldMode = false;

      const BAUBLES = [
        RED,
        GOLD,
        [70, 130, 255],
        [255, 125, 190],
        [255, 150, 40],
        [170, 90, 230]
      ];

      // Exact GIFTS array from christmas_tree.py
      const GIFTS = [
        [200, 1.20, [0.55, 0.42, 0.50], 25, [150, 100, 210], GOLD, 0.00],
        [250, 1.05, [0.42, 0.55, 0.42], -15, [60, 170, 90], RED, 0.25],
        [320, 1.30, [0.60, 0.40, 0.50], 40, RED, GOLD, 0.50],
        [10, 1.20, [0.45, 0.35, 0.45], 10, [60, 100, 230], RED, 0.75],
        [80, 1.25, [0.50, 0.45, 0.50], -30, [235, 120, 40], GOLD, 1.00],
        [140, 1.10, [0.38, 0.30, 0.38], 20, RED, GOLD, 1.25]
      ];

      const treeRadius = (h) => {
        const frac = (h * this.TIERS) % 1.0;
        return this.TREE_R * (1 - h) * (0.62 + 0.38 * (1 - frac));
      };

      const pList = [];
      const cList = [];
      const tList = [];
      const push = (x, y, z, r, g, b, t0) => {
        pList.push(x, y, z);
        cList.push(
          r < 0 ? 0 : r > 255 ? 255 : r,
          g < 0 ? 0 : g > 255 ? 255 : g,
          b < 0 ? 0 : b > 255 ? 255 : b
        );
        tList.push(t0);
      };

      // 1. Ground disc (snowy white) - 34,000 pts
      for (let i = 0; i < 34000; i++) {
        const r = 1.8 * Math.sqrt(rng.random());
        const a = rng.random() * 2 * Math.PI;
        const shade = 190 + rng.random() * 60;
        push(r * Math.cos(a), this.BASE_Y - 0.02, r * Math.sin(a), shade * 0.85, shade * 0.93, shade, r * 0.35);
      }

      // 2. Trunk - 120 pts
      for (let i = 0; i < 120; i++) {
        const a = rng.random() * 2 * Math.PI;
        push(0.13 * Math.cos(a), this.BASE_Y + rng.random() * 0.3, 0.13 * Math.sin(a), 110, 70, 40, 0.2);
      }

      // 3. Tree body (drooping 5 tiers, grows bottom up) - 22,000 pts
      this.treeBodyStart = pList.length / 3;
      for (let i = 0; i < 22000; i++) {
        const h = Math.pow(rng.random(), 0.85);
        const a = rng.random() * 2 * Math.PI;
        const r = treeRadius(h) * (1 - Math.pow(rng.random(), 3) * 0.85);
        const k = rng.random();
        push(
          r * Math.cos(a),
          this.BASE_Y + h * this.TREE_H,
          r * Math.sin(a),
          15 + 35 * k,
          105 + 125 * k,
          25 + 40 * k,
          0.4 + h * 2.8 + rng.random() * 0.25
        );
      }
      this.treeBodyEnd = pList.length / 3;

      // 4. Red garland spiral - 3,500 pts
      const garH = new Float32Array(3500);
      for (let i = 0; i < 3500; i++) garH[i] = rng.uniform(0.07, 0.90);
      garH.sort();
      for (let i = 0; i < 3500; i++) {
        const h = garH[i];
        const ang = h * 5.5 * 2 * Math.PI;
        const r = treeRadius(h) * 1.04;
        const s = rng.uniform(0.8, 1.1);
        push(
          r * Math.cos(ang),
          this.BASE_Y + h * this.TREE_H + rng.uniform(-0.02, 0.02),
          r * Math.sin(ang),
          RED[0] * s,
          RED[1] * s,
          RED[2] * s,
          3.4 + (h - 0.07) * 2.2
        );
      }

      // 5. Baubles - 20 x 260 pts
      for (let i = 0; i < 20; i++) {
        const h = rng.uniform(0.08, 0.85);
        const a = rng.uniform(0, 2 * Math.PI);
        const r = treeRadius(h) * 0.97;
        const cx = r * Math.cos(a);
        const cy = this.BASE_Y + h * this.TREE_H - 0.03;
        const cz = r * Math.sin(a);
        const col = BAUBLES[i % BAUBLES.length];
        const sPts = makeSpherePoints(rng, cx, cy, cz, 0.1, 260);
        const t0 = 4.6 + i * 0.12;
        for (let j = 0; j < 260; j++) {
          const j3 = j * 3;
          push(sPts[j3], sPts[j3 + 1], sPts[j3 + 2], col[0], col[1], col[2], t0);
        }
      }

      // 6. Star on top - 800 pts
      const starCy = this.BASE_Y + this.TREE_H + 0.13;
      let starCount = 0;
      while (starCount < 800) {
        const x = rng.uniform(-1, 1);
        const y = rng.uniform(-1, 1);
        const ang = Math.atan2(y, x);
        const rad = Math.hypot(x, y);
        const sector = (2 * Math.PI) / 5;
        let mod = (ang - Math.PI / 2 + Math.PI / 5) % sector;
        if (mod < 0) mod += sector;
        const d = Math.abs(mod - Math.PI / 5);
        if (rad <= 1.0 + (0.42 - 1.0) * d / (Math.PI / 5)) {
          push(x * 0.19, starCy + y * 0.19, rng.uniform(-0.04, 0.04), 255, 215, 80, 4.2);
          starCount++;
        }
      }

      // 7. Gifts around the base - 6 boxes with crossed ribbons & bows
      for (const [deg, dist, size, yaw, color, rib, delay] of GIFTS) {
        const a = (deg * Math.PI) / 180;
        const yRad = (yaw * Math.PI) / 180;
        const cy = Math.cos(yRad);
        const syYaw = Math.sin(yRad);
        const [sx, sy, sz] = size;
        const bx = dist * Math.cos(a);
        const by = this.BASE_Y + sy / 2;
        const bz = dist * Math.sin(a);
        const box = boxSurface(rng, sx, sy, sz, 3200);
        const w = 0.06 * (sx + sz);
        for (let i = 0; i < 3200; i++) {
          const i3 = i * 3;
          const x = box.pts[i3];
          const y = box.pts[i3 + 1];
          const z = box.pts[i3 + 2];
          const nx = box.nrm[i3];
          const nz = box.nrm[i3 + 2];
          const isRib = (Math.abs(x) < w && nx === 0) || (Math.abs(z) < w && nz === 0);
          const col = isRib ? rib : color;
          const s = rng.uniform(0.85, 1.1);
          const rx = x * cy + z * syYaw + bx;
          const ry = y + by;
          const rz = -x * syYaw + z * cy + bz;
          const t0 = 5.4 + delay + (y / sy + 0.5) * 0.4 + (isRib ? 0.35 : 0);
          push(rx, ry, rz, col[0] * s, col[1] * s, col[2] * s, t0);
        }
        for (const sgn of [-1, 1]) {
          const bowPts = makeSpherePoints(rng, sgn * 0.07, sy / 2 + 0.03, 0, 0.055, 40);
          for (let j = 0; j < 40; j++) {
            const j3 = j * 3;
            const x = bowPts[j3];
            const y = bowPts[j3 + 1];
            const z = bowPts[j3 + 2];
            push(x * cy + z * syYaw + bx, y + by, -x * syYaw + z * cy + bz, rib[0], rib[1], rib[2], 6.6 + delay);
          }
        }
      }

      this.count = tList.length;
      this.pos = new Float32Array(pList);
      this.col = new Uint8Array(cList);
      this.t0 = new Float32Array(tList);

      // Ambient twinkling sky stars for wider viewports
      this.nStars = 95;
      this.starX = new Float32Array(this.nStars);
      this.starY = new Float32Array(this.nStars);
      this.starP = new Float32Array(this.nStars);
      for (let i = 0; i < this.nStars; i++) {
        this.starX[i] = rng.random();
        this.starY[i] = rng.random() * 0.72;
        this.starP[i] = rng.random() * Math.PI * 2;
      }

      // Falling snow (3D cloud + wide ambient flakes)
      this.nSnow = 460;
      this.snowX = new Float32Array(this.nSnow);
      this.snowY = new Float32Array(this.nSnow);
      this.snowZ = new Float32Array(this.nSnow);
      this.snowFall = new Float32Array(this.nSnow);
      this.snowPhase = new Float32Array(this.nSnow);
      for (let i = 0; i < this.nSnow; i++) {
        const wide = i >= 380;
        this.snowX[i] = wide ? rng.uniform(-6.2, 6.2) : rng.uniform(-3.0, 3.0);
        this.snowY[i] = rng.uniform(this.BASE_Y - 0.3, 2.7);
        this.snowZ[i] = rng.uniform(-3.0, 3.0);
        this.snowFall[i] = rng.uniform(0.25, 0.7);
        this.snowPhase[i] = rng.uniform(0, 6.28);
      }

      this.t = 0;
      this.angle = 0;
      this.paused = false;
    }

    reset() {
      this.t = 0;
      this.angle = 0;
    }

    update(dt) {
      if (this.paused) return;
      this.t += dt;
      this.angle += dt * 0.5;

      for (let i = 0; i < this.nSnow; i++) {
        this.snowY[i] -= this.snowFall[i] * dt;
        this.snowX[i] += Math.sin(this.t * 1.3 + this.snowPhase[i]) * 0.15 * dt;
        if (this.snowY[i] < this.BASE_Y - 0.3) {
          this.snowY[i] = 2.6;
          this.snowX[i] = i >= 380 ? this.rng.uniform(-6.2, 6.2) : this.rng.uniform(-3.0, 3.0);
        }
      }
    }

    render(grid) {
      grid.clear();
      const W = grid.width;
      const H = grid.height;
      const cols = grid.cols;
      const rows = grid.rows;

      // Keep tree scale proportional with clean margin top & bottom for caption & scroll cue
      const refSize = Math.min(H * 0.88, W * 0.90);
      const focal = this.FOCAL_BASE * (refSize / 805);
      const camDist = this.CAM_DIST;
      const cT = Math.cos(this.TILT);
      const sT = Math.sin(this.TILT);
      const cA = Math.cos(this.angle);
      const sA = Math.sin(this.angle);
      const halfW = W * 0.5;
      const halfH = H * 0.5;

      // Subtle twinkling distant stars (kept very faint so the tree stays hero)
      for (let i = 0; i < this.nStars; i++) {
        const tw = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(this.t * 1.8 + this.starP[i]));
        const v = (115 * tw) | 0;
        if (v < 30) continue;
        grid.setCell((this.starX[i] * cols) | 0, (this.starY[i] * rows) | 0, -50, v, v, Math.min(255, v + 18), 6);
      }

      // Main 3D tree point cloud
      const t = this.t;
      const pos = this.pos;
      const col = this.col;
      const t0 = this.t0;
      const count = this.count;

      for (let i = 0; i < count; i++) {
        if (t0[i] > t) continue;
        const i3 = i * 3;
        const x0 = pos[i3];
        const y0 = pos[i3 + 1];
        const z0 = pos[i3 + 2];

        // rot_y
        const rx = x0 * cA + z0 * sA;
        const rz = -x0 * sA + z0 * cA;

        // camera tilt
        const y1 = y0 * cT - rz * sT;
        const z1 = y0 * sT + rz * cT;

        const k = focal / (camDist - z1);
        const px = halfW + rx * k;
        const py = halfH - y1 * k;

        let shade = 0.45 + 0.55 * (z1 + 2.2) / 4.4;
        if (shade < 0.45) shade = 0.45;
        else if (shade > 1.0) shade = 1.0;

        let r = col[i3];
        let g = col[i3 + 1];
        let b = col[i3 + 2];
        if (this.goldMode && i >= this.treeBodyStart && i < this.treeBodyEnd) {
          const shimmer = 0.82 + 0.18 * (0.5 + 0.5 * Math.sin(this.t * 3.2 + y0 * 8 + x0 * 5));
          r = (Math.min(255, 226 + g * 0.12) * shimmer) | 0;
          g = (112 + g * 0.34) * shimmer;
          b = (18 + g * 0.16) * shimmer;
        }

        grid.plotCell(px, py, z1, (r * shade) | 0, (g * shade) | 0, (b * shade) | 0, i % 10);
      }

      grid.flushCells();

      // Falling snow dots on top
      for (let i = 0; i < this.nSnow; i++) {
        const x0 = this.snowX[i];
        const y0 = this.snowY[i];
        const z0 = this.snowZ[i];
        const rx = x0 * cA + z0 * sA;
        const rz = -x0 * sA + z0 * cA;
        const y1 = y0 * cT - rz * sT;
        const z1 = y0 * sT + rz * cT;
        const k = focal / (camDist - z1);
        const px = halfW + rx * k;
        const py = halfH - y1 * k;
        let sv = 0.5 + 0.5 * (z1 + 2.2) / 4.4;
        if (sv < 0.5) sv = 0.5;
        else if (sv > 1.0) sv = 1.0;
        grid.drawSnowDot(px, py, (255 * sv) | 0);
      }

      grid.commit();
    }
  }

  global.ChristmasScenes = {
    IntroAuroraGiftScene,
    ChristmasTreeScene
  };
})(window);
