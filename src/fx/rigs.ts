// Hand-cut idle animations for the two prototype drawings. Each is tied to one exact image, so it is
// only used while that image is in place (see fighter.ts). New artwork gets the generic idle instead.
type Ctx = CanvasRenderingContext2D;
export type Rig = (g: Ctx, t: number) => void;
type Draw = (g: Ctx) => void;

const { sin, cos, atan2, hypot, PI } = Math;

/** A blink or glance that rises, holds and falls once per period. */
function beat(t: number, period: number, start: number, rise: number, hold: number, fall: number) {
  const q = (t + period - start) % period;
  if (q > rise + hold + fall) return 0;
  const phase = q < rise ? q / rise : q < rise + hold ? 1 : (rise + hold + fall - q) / fall;
  return 0.5 - 0.5 * cos(PI * phase);
}
/** Cuts one rigid piece out of the image, in the original atlas coordinates. */
const cutter = (img: CanvasImageSource, ox: number, oy: number) => (x: number, y: number, w: number, h: number, path: string): Draw => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.translate(-x, -y);
  g.clip(new Path2D(`${path}Z`));
  g.drawImage(img, ox, oy);
  return ctx => ctx.drawImage(c, x, y);
};
function turnAt(g: Ctx, x: number, y: number, a: number, fn: Draw) {
  g.save(); g.translate(x, y); g.rotate(a); g.translate(-x, -y); fn(g); g.restore();
}
function paint(g: Ctx, col: string, path: string) { g.fillStyle = col; g.fill(new Path2D(`${path}Z`)); }
function dot(g: Ctx, x: number, y: number, rx: number, ry: number, col: string) {
  g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, PI * 2); g.fillStyle = col; g.fill();
}

export function renRig(img: CanvasImageSource): Rig {
  const R = cutter(img, 6, 6);
  const lower = R(5, 211, 580, 301, 'M6 509 L120 430 170 339 209 304 280 250 290 215 362 219 456 236 584 436 584 510');
  const torso = R(220, 7, 212, 222, 'M222 9 H431 V119 L392 122 384 181 366 226 288 218 283 211 228 209');
  const ribbon1 = R(24, 197, 287, 122, 'M25 315 L41 204 199 199 293 213 307 225 242 250 153 260');
  const ribbon2 = R(50, 223, 254, 210, 'M53 428 L51 321 285 226 301 226 266 261 155 337 135 420');
  const rear = R(372, 120, 91, 114, 'M383 121 L418 126 454 195 435 228 399 218 378 186 391 150');
  const guard = R(418, 109, 75, 109, 'M421 182 L445 112 484 109 490 159 452 213 433 208');
  const belt = R(281, 210, 103, 34, 'M288 211 L367 220 379 238 351 243 287 233');
  return (g, t) => {
    const breath = sin(t * 2.48), sway = sin(t * 2.48 - 0.65);
    g.save(); g.translate(12, 54);
    turnAt(g, 294, 225, 0.039 * sin(3 * t - 0.7) + 0.012 * sin(4.5 * t), ribbon2);
    turnAt(g, 294, 220, 0.055 * sin(3 * t) + 0.014 * sin(4.5 * t + 0.45), ribbon1);
    lower(g);
    turnAt(g, 327, 225, 0.021 * sway, () => {
      g.translate(0, -2.5 - 2.5 * breath);
      turnAt(g, 391, 152, -0.036 * sin(t * 2.48 + 0.38), () => {
        rear(g); dot(g, 432, 196, 16, 15, '#471c21');
        turnAt(g, 435, 194, -0.052 * sin(t * 2.48 - 0.45), guard);
      });
      torso(g);
    });
    belt(g); g.restore();
  };
}

export function heronRig(img: CanvasImageSource): Rig {
  const B = cutter(img, 770, 2);
  const feet = B(932, 292, 330, 222, 'M934 514 L933 443 1017 441 1060 372 1073 338 1119 299 1113 327 1084 364 1037 454 1099 493 1176 451 1187 415 1192 365 1207 368 1207 458 1256 465 1256 516');
  const skull = B(780, 6, 367, 303, 'M782 306 V126 L919 8 1145 6 1117 46 1064 44 993 65 967 91 944 128 897 143 858 201 811 307');
  const plume = B(965, 5, 512, 328, 'M970 62 L1110 6 1448 14 1430 172 1310 163 1195 146 1123 194 1058 131 1007 101 969 92');
  const wing = B(1031, 85, 450, 424, 'M1035 93 L1192 135 1364 247 1481 286 1466 506 1258 501 1205 351 1147 327 1122 307 1104 231');
  const neck = B(940, 46, 235, 406, 'M945 119 L977 59 1047 47 1115 97 1163 279 1132 319 1102 318 1060 371 1038 411 989 389 991 305 972 265 995 226 960 202');
  const bib = B(1034, 84, 233, 345, 'M1038 88 L1168 137 1215 150 1260 404 1200 349 1160 326 1139 315 1082 308 1057 242');
  const bell = B(893, 245, 105, 139, 'M897 310 L924 265 943 249 973 274 993 304 989 345 950 382 923 372 897 331');
  function chain(g: Ctx, X: number, Y: number, U: number, V: number, n: number) {
    for (let j = 0; j < n; j++) {
      const k = (j + 0.5) / n;
      g.save(); g.translate(X + (U - X) * k, Y + (V - Y) * k); g.rotate(atan2(Y - V, X - U) + PI / 2);
      g.beginPath(); g.ellipse(0, 0, j % 2 ? 2.5 : 4.6, (hypot(U - X, V - Y) / n) * 0.61, 0, 0, PI * 2);
      g.strokeStyle = '#1a1115'; g.lineWidth = 4; g.stroke();
      g.strokeStyle = '#cf9346'; g.lineWidth = 1.6; g.stroke();
      g.restore();
    }
  }
  return (g, t) => {
    const a = t * 1.86, look = beat(t, 8.3, 1.1, 0.94, 0.33, 1.18), ruffle = beat(t, 8.3, 5.2, 0.9, 0.13, 1.4);
    const x = 2 * sin(a) - 6 * look, y = 4 * sin(a - 0.85) + 4 * look, tilt = 0.021 * cos(a) - 0.044 * look;
    g.save(); g.translate(-657, 70);
    dot(g, 1102, 335, 34, 34, '#191824'); dot(g, 1189, 364, 20, 24, '#191824');
    paint(g, '#111622', 'M1074 306 L1140 294 1202 342 1202 380 1168 356 1176 425 1137 373 1143 410 1114 365 1104 390 1099 341');
    feet(g);
    g.translate(x, y);
    paint(g, '#191824', 'M950 114 Q989 36 1108 82 L1224 173 1277 310 1293 393 1211 385 1190 334 1154 382 1120 306 1060 367 1023 302 1016 200');
    turnAt(g, 1090, 172, 0.016 * sin(a - 0.92) - 0.028 * ruffle, wing);
    neck(g);
    turnAt(g, 1074, 130, 0.008 * sin(a) - 0.015 * ruffle, bib);
    turnAt(g, 1024, 92, 0.016 * sin(a + 0.3) - 0.026 * ruffle, plume);
    const X = 965 + (918 - 965) * cos(tilt) - (129 - 97) * sin(tilt), Y = 97 + (918 - 965) * sin(tilt) + (129 - 97) * cos(tilt);
    const swing = 0.064 * sin(2.85 * t - 0.6) + 0.02 * cos(a), bx = X + 18 + 141 * sin(swing), by = Y + 135 * cos(swing);
    chain(g, X, Y, bx - 29, by + 35, 12); chain(g, 968, 168, bx, by + 4, 8);
    g.save(); g.translate(bx - 944, by - 264); turnAt(g, 944, 264, -swing * 0.54, bell); g.restore();
    turnAt(g, 965, 97, tilt, () => {
      skull(g);
      if (beat(t, 6.2, 2.37, 0.07, 0.03, 0.12) > 0.5) dot(g, 918, 97, 8, 7, '#24171b');
    });
    g.restore();
  };
}
