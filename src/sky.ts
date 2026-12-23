export type AtmosphereId =
  | "auto"
  | "golden-morning"
  | "above-clouds"
  | "golden-hour"
  | "midnight"
  | "rainy-departure"
  | "aurora";

export const atmospheres: {
  id: AtmosphereId;
  name: string;
  desc: string;
  swatch: string;
}[] = [
  {
    id: "auto",
    name: "Automatic",
    desc: "Follows flight progress & time",
    swatch: "linear-gradient(135deg, #274f7e 0%, #e7a97e 55%, #0b1830 100%)",
  },
  {
    id: "golden-morning",
    name: "Golden Morning",
    desc: "Soft sunrise & pastel clouds",
    swatch: "linear-gradient(180deg, #5d7ea6 0%, #eabca4 65%, #f8dec0 100%)",
  },
  {
    id: "above-clouds",
    name: "Above the Clouds",
    desc: "Bright skies & sunlit cumulus",
    swatch: "linear-gradient(180deg, #1b5ea3 0%, #6ba8dc 58%, #eef6fc 100%)",
  },
  {
    id: "golden-hour",
    name: "Golden Hour",
    desc: "Warm amber & rose sunset",
    swatch: "linear-gradient(180deg, #243359 0%, #b5656b 48%, #f4b274 100%)",
  },
  {
    id: "midnight",
    name: "Midnight Flight",
    desc: "Moonlight, stars & calm dusk",
    swatch: "linear-gradient(180deg, #050a18 0%, #10213d 65%, #243e61 100%)",
  },
  {
    id: "rainy-departure",
    name: "Rainy Departure",
    desc: "Rain droplets & overcast mist",
    swatch: "linear-gradient(180deg, #2c3845 0%, #526270 55%, #8493a0 100%)",
  },
  {
    id: "aurora",
    name: "Aurora Flight",
    desc: "Northern lights above dark clouds",
    swatch: "linear-gradient(180deg, #061224 0%, #1d7a72 52%, #50c99a 78%, #10213d 100%)",
  },
];

type Palette = {
  zenith: [number, number, number];
  horizon: [number, number, number];
  cloudLit: [number, number, number];
  cloudShade: [number, number, number];
  sunCol: [number, number, number];
  sunElev: number;
  sunAz: number;
  stars: number;
  aurora: number;
  rain: number;
  city: number;
  cloudDensity: number;
  ambientCabin: [number, number, number];
};

const palettes: Record<Exclude<AtmosphereId, "auto">, Palette> = {
  "golden-morning": {
    zenith: [0.22, 0.36, 0.56],
    horizon: [0.96, 0.78, 0.66],
    cloudLit: [1.0, 0.89, 0.79],
    cloudShade: [0.49, 0.48, 0.58],
    sunCol: [1.0, 0.88, 0.72],
    sunElev: 0.13,
    sunAz: 0.36,
    stars: 0.08,
    aurora: 0,
    rain: 0,
    city: 0.08,
    cloudDensity: 0.6,
    ambientCabin: [1.0, 0.9, 0.82],
  },
  "above-clouds": {
    zenith: [0.09, 0.31, 0.64],
    horizon: [0.68, 0.85, 0.97],
    cloudLit: [1.0, 0.99, 0.98],
    cloudShade: [0.5, 0.62, 0.77],
    sunCol: [1.0, 0.97, 0.9],
    sunElev: 0.38,
    sunAz: 0.25,
    stars: 0,
    aurora: 0,
    rain: 0,
    city: 0,
    cloudDensity: 0.64,
    ambientCabin: [0.98, 0.99, 1.0],
  },
  "golden-hour": {
    zenith: [0.13, 0.18, 0.35],
    horizon: [0.94, 0.52, 0.36],
    cloudLit: [1.0, 0.72, 0.48],
    cloudShade: [0.29, 0.23, 0.34],
    sunCol: [1.0, 0.68, 0.38],
    sunElev: 0.055,
    sunAz: 0.32,
    stars: 0.22,
    aurora: 0,
    rain: 0,
    city: 0.2,
    cloudDensity: 0.66,
    ambientCabin: [1.0, 0.8, 0.68],
  },
  midnight: {
    zenith: [0.015, 0.03, 0.08],
    horizon: [0.075, 0.14, 0.25],
    cloudLit: [0.3, 0.4, 0.54],
    cloudShade: [0.04, 0.07, 0.13],
    sunCol: [0.86, 0.92, 1.0],
    sunElev: 0.28,
    sunAz: 0.22,
    stars: 1.0,
    aurora: 0,
    rain: 0,
    city: 0.88,
    cloudDensity: 0.56,
    ambientCabin: [0.58, 0.68, 0.85],
  },
  "rainy-departure": {
    zenith: [0.16, 0.21, 0.27],
    horizon: [0.46, 0.52, 0.58],
    cloudLit: [0.64, 0.68, 0.72],
    cloudShade: [0.24, 0.29, 0.34],
    sunCol: [0.78, 0.82, 0.86],
    sunElev: 0.24,
    sunAz: -0.1,
    stars: 0,
    aurora: 0,
    rain: 1.0,
    city: 0.35,
    cloudDensity: 0.88,
    ambientCabin: [0.76, 0.82, 0.88],
  },
  aurora: {
    zenith: [0.015, 0.04, 0.09],
    horizon: [0.06, 0.18, 0.24],
    cloudLit: [0.2, 0.45, 0.42],
    cloudShade: [0.03, 0.07, 0.12],
    sunCol: [0.5, 0.95, 0.78],
    sunElev: 0.26,
    sunAz: 0.24,
    stars: 0.95,
    aurora: 1.0,
    rain: 0,
    city: 0.16,
    cloudDensity: 0.54,
    ambientCabin: [0.62, 0.86, 0.82],
  },
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): [number, number, number] => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];

function blendPalette(a: Palette, b: Palette, t: number): Palette {
  return {
    zenith: lerp3(a.zenith, b.zenith, t),
    horizon: lerp3(a.horizon, b.horizon, t),
    cloudLit: lerp3(a.cloudLit, b.cloudLit, t),
    cloudShade: lerp3(a.cloudShade, b.cloudShade, t),
    sunCol: lerp3(a.sunCol, b.sunCol, t),
    sunElev: lerp(a.sunElev, b.sunElev, t),
    sunAz: lerp(a.sunAz, b.sunAz, t),
    stars: lerp(a.stars, b.stars, t),
    aurora: lerp(a.aurora, b.aurora, t),
    rain: lerp(a.rain, b.rain, t),
    city: lerp(a.city, b.city, t),
    cloudDensity: lerp(a.cloudDensity, b.cloudDensity, t),
    ambientCabin: lerp3(a.ambientCabin, b.ambientCabin, t),
  };
}

export function resolvePalette(
  id: AtmosphereId,
  progress: number,
  highLat = false,
): Palette {
  if (id !== "auto") return palettes[id];
  const night = highLat ? palettes.aurora : palettes.midnight;
  if (progress < 0.16)
    return blendPalette(palettes["golden-morning"], palettes["above-clouds"], progress / 0.16);
  if (progress < 0.46) return palettes["above-clouds"];
  if (progress < 0.66)
    return blendPalette(palettes["above-clouds"], palettes["golden-hour"], (progress - 0.46) / 0.2);
  if (progress < 0.8)
    return blendPalette(palettes["golden-hour"], night, (progress - 0.66) / 0.14);
  if (progress < 0.91) return night;
  return blendPalette(night, palettes["golden-morning"], (progress - 0.91) / 0.09);
}

const vertSrc = `
attribute vec2 pos;
void main(){ gl_Position = vec4(pos, 0.0, 1.0); }
`;

const fragSrc = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uPitch;
uniform float uMirror;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uCloudLit;
uniform vec3 uCloudShade;
uniform vec3 uSunCol;
uniform float uSunElev;
uniform float uSunAz;
uniform float uStars;
uniform float uAurora;
uniform float uRain;
uniform float uCity;
uniform float uCloudDensity;

float hash(vec2 p){
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p){
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p){
  float v = 0.0;
  float amp = 0.52;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for(int i = 0; i < 5; i++){
    v += amp * noise(p);
    p = rot * p * 2.06;
    amp *= 0.49;
  }
  return v;
}

float cloudLayer(vec2 uv, float speed, float scale, float density){
  vec2 p = uv * scale + vec2(uTime * speed, uTime * speed * 0.14);
  float n = fbm(p);
  return smoothstep(1.0 - density, 1.02 - density * 0.3, n);
}

vec3 auroraColor(vec2 uv, float t){
  if(uAurora < 0.01) return vec3(0.0);
  vec3 acc = vec3(0.0);
  for(int i = 0; i < 3; i++){
    float fi = float(i);
    float x = uv.x * (1.7 + fi * 0.45) + fi * 1.9;
    float wave = sin(x + t * (0.22 + fi * 0.05)) * 0.09 + sin(x * 2.1 - t * 0.14) * 0.04;
    float base = 0.18 + fi * 0.075 + wave;
    float band = smoothstep(base - 0.025, base + 0.02, uv.y) * smoothstep(base + 0.34, base + 0.04, uv.y);
    float rays = 0.6 + 0.4 * fbm(vec2(uv.x * 16.0 + t * 0.25 + fi * 3.0, uv.y * 2.0 - t * 0.08));
    vec3 tint = mix(vec3(0.14, 0.92, 0.62), vec3(0.32, 0.48, 0.98), clamp((uv.y - base) * 3.8 + fi * 0.2, 0.0, 1.0));
    acc += tint * band * rays * (0.58 - fi * 0.11);
  }
  return acc * uAurora * smoothstep(0.02, 0.2, uv.y);
}

vec2 rainOffset(vec2 uv, float t){
  if(uRain < 0.01) return vec2(0.0);
  vec2 offset = vec2(0.0);
  for(int layer = 0; layer < 2; layer++){
    float scale = layer == 0 ? 11.0 : 21.0;
    float speed = layer == 0 ? 0.55 : 0.92;
    vec2 g = uv * vec2(scale * 1.65, scale);
    g.y += t * speed;
    vec2 id = floor(g);
    vec2 f = fract(g) - 0.5;
    float r = hash(id + float(layer) * 17.3);
    if(r > 0.64){
      float wobble = sin(g.y * 1.8 + r * 6.28) * 0.08;
      vec2 d = f - vec2((r - 0.82) * 1.6 + wobble, fract(r * 13.7) * 0.4 - 0.2);
      d.y *= 1.65;
      float drop = smoothstep(0.19, 0.03, length(d));
      float trail = smoothstep(0.065, 0.0, abs(d.x)) * smoothstep(-0.55, 0.02, d.y) * smoothstep(0.06, 0.0, d.y);
      offset += d * (drop * 0.12 + trail * 0.018);
    }
  }
  return offset * uRain;
}

void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  if(uMirror > 0.5) uv.x = 1.0 - uv.x;
  float aspect = uRes.x / uRes.y;
  vec2 rd = rainOffset(uv, uTime);
  vec2 p = (uv + rd - 0.5) * vec2(aspect, 1.0);
  p.y -= uPitch;

  // Sky gradient with warm atmospheric scattering near horizon
  float h = clamp(p.y * 1.65 + 0.14, 0.0, 1.0);
  vec3 col = mix(uHorizon, uZenith, pow(h, 0.72));
  float hazeBand = exp(-abs(p.y + 0.02) * 7.5);
  col += uHorizon * hazeBand * 0.24;

  // Sun / Moon disc & Mie scattering glow
  vec2 sunPos = vec2(uSunAz * aspect, uSunElev);
  float sDist = length(p - sunPos);
  float glow = exp(-sDist * 2.9) * 0.58 + exp(-sDist * 11.0) * 0.85;
  float disc = smoothstep(0.048, 0.032, sDist) * (1.0 - uRain * 0.85);
  col += uSunCol * glow * (1.0 - uRain * 0.75) * (1.0 - uAurora * 0.72);
  col += uSunCol * disc * 1.2 * (1.0 - uAurora * 0.9);

  // Subtle multi-scale jittered pinpoint stars (zero grid pattern)
  if(uStars > 0.01 && p.y > -0.04){
    for(int sl = 0; sl < 2; sl++){
      float scaleS = sl == 0 ? 92.0 : 165.0;
      vec2 sp = (p + vec2(3.7 + float(sl) * 1.9, 5.2)) * scaleS;
      vec2 sg = floor(sp);
      float rnd = hash(sg + float(sl) * 13.7);
      if(rnd > 0.968){
        vec2 j = vec2(hash(sg + 1.3), hash(sg + 7.1)) * 0.72 + 0.14;
        vec2 sf = fract(sp) - j;
        float tw = 0.65 + 0.35 * sin(uTime * 1.3 + rnd * 91.0);
        float star = smoothstep(0.14, 0.015, length(sf)) * tw;
        col += vec3(0.92, 0.95, 1.0) * star * uStars * smoothstep(-0.04, 0.2, p.y) * (sl == 0 ? 1.1 : 0.75);
      }
    }
  }

  // Flowing Aurora Borealis ribbons
  col += auroraColor(p, uTime);

  // Upper wispy cirrus clouds in upper sky
  if(p.y > 0.02){
    vec2 planeUp = vec2(p.x / (p.y + 0.24), 1.0 / (p.y + 0.24));
    float cirrus = cloudLayer(planeUp, 0.018, 0.9, uCloudDensity * 0.58);
    col = mix(col, mix(uCloudLit, uHorizon, 0.25), cirrus * 0.36);
  }

  // True perspective 3D lower cloud deck below horizon
  if(p.y < 0.04){
    float depth = 1.0 / max(0.032, 0.055 - p.y);
    vec2 gFar = vec2(p.x * depth * 0.28, depth * 0.24);
    vec2 gMid = vec2(p.x * depth * 0.42, depth * 0.36);

    float farC = cloudLayer(gFar, 0.045, 1.05, uCloudDensity);
    float midC = cloudLayer(gMid, 0.085, 1.25, uCloudDensity * 0.94);

    // Subtle directional top-lighting on billows
    float litSample = cloudLayer(gMid + vec2(-0.06 * sign(sunPos.x + 0.01), -0.05), 0.085, 1.25, uCloudDensity * 0.94);
    float billow = clamp(0.54 + (midC - litSample) * 1.85, 0.0, 1.0);
    vec3 deckCol = mix(uCloudShade, uCloudLit, billow);
    deckCol += uSunCol * exp(-length(p - sunPos) * 2.2) * 0.32 * (1.0 - uRain * 0.7);

    // Faint warm distant city lights shimmering through breaks at night/descent
    if(uCity > 0.02){
      vec2 cg = gFar * 11.0;
      float cityPatch = smoothstep(0.66, 0.88, fbm(gFar * 1.4 + vec2(3.1, 7.2)));
      float speck = smoothstep(0.76, 0.98, noise(cg)) * cityPatch;
      vec3 glowCity = vec3(1.0, 0.74, 0.42) * speck * uCity * (1.0 - midC * 0.78);
      deckCol += glowCity * 0.65;
    }

    float hazeMix = smoothstep(0.04, -0.14, p.y);
    vec3 underCol = mix(uCloudShade * 0.85, deckCol, clamp(farC * 0.65 + midC * 0.85, 0.0, 1.0));
    col = mix(col, underCol, hazeMix);
    // Atmospheric aerial perspective right on the horizon
    col = mix(col, uHorizon, exp(-max(0.0, 0.05 - p.y) * 14.0) * 0.78);
  }

  // Slight rain darkening and glass mist condensation
  if(uRain > 0.01){
    col = mix(col, vec3(0.46, 0.52, 0.58), uRain * 0.14);
    col *= 1.0 - uRain * 0.08;
  }

  // Subtle filmic tone-curve & vignette
  col = col / (1.0 + col * 0.18);
  col = pow(max(col, 0.0), vec3(0.95));
  gl_FragColor = vec4(col, 1.0);
}
`;

export function createSky(canvas: HTMLCanvasElement) {
  const gl = (canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    powerPreference: "low-power",
  }) ||
    canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      powerPreference: "low-power",
    })) as WebGLRenderingContext | null;
  if (!gl) return null;

  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(s));
    }
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, vertSrc));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fragSrc));
  gl.linkProgram(prog);
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW,
  );
  const posLoc = gl.getAttribLocation(prog, "pos");
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

  const u = (name: string) => gl.getUniformLocation(prog, name);
  const locs = {
    res: u("uRes"),
    time: u("uTime"),
    pitch: u("uPitch"),
    mirror: u("uMirror"),
    zenith: u("uZenith"),
    horizon: u("uHorizon"),
    cloudLit: u("uCloudLit"),
    cloudShade: u("uCloudShade"),
    sunCol: u("uSunCol"),
    sunElev: u("uSunElev"),
    sunAz: u("uSunAz"),
    stars: u("uStars"),
    aurora: u("uAurora"),
    rain: u("uRain"),
    city: u("uCity"),
    cloudDensity: u("uCloudDensity"),
  };

  let cur: Palette = { ...palettes["golden-morning"] };
  let targetId: AtmosphereId = "auto";
  let progress = 0;
  let highLat = false;
  let mirror = false;
  let reduced = false;
  let dprCap = 1.25;
  let elapsed = 0;
  let last = performance.now();
  let raf = 0;
  let stopped = false;

  const draw = (now: number) => {
    if (stopped) return;
    raf = requestAnimationFrame(draw);
    const dt = Math.min(0.1, Math.max(0.001, (now - last) / 1000));
    if (dprCap <= 0.85 && dt < 0.03) return;
    last = now;
    if (!document.hidden && !reduced) elapsed += dt;

    const w = Math.max(1, Math.round(canvas.clientWidth * Math.min(devicePixelRatio || 1, dprCap)));
    const h = Math.max(1, Math.round(canvas.clientHeight * Math.min(devicePixelRatio || 1, dprCap)));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }

    const goal = resolvePalette(targetId, progress, highLat);
    cur = blendPalette(cur, goal, reduced ? 1 : Math.min(1, dt * 1.45));

    const pitch =
      progress < 0.04
        ? 0.055 * (1 - progress / 0.04)
        : progress > 0.9
          ? -0.045 * ((progress - 0.9) / 0.1)
          : Math.sin(elapsed * 0.25) * 0.003;

    gl.uniform2f(locs.res, w, h);
    gl.uniform1f(locs.time, elapsed);
    gl.uniform1f(locs.pitch, pitch);
    gl.uniform1f(locs.mirror, mirror ? 1 : 0);
    gl.uniform3fv(locs.zenith, cur.zenith);
    gl.uniform3fv(locs.horizon, cur.horizon);
    gl.uniform3fv(locs.cloudLit, cur.cloudLit);
    gl.uniform3fv(locs.cloudShade, cur.cloudShade);
    gl.uniform3fv(locs.sunCol, cur.sunCol);
    gl.uniform1f(locs.sunElev, cur.sunElev);
    gl.uniform1f(locs.sunAz, cur.sunAz);
    gl.uniform1f(locs.stars, cur.stars);
    gl.uniform1f(locs.aurora, cur.aurora);
    gl.uniform1f(locs.rain, cur.rain);
    gl.uniform1f(locs.city, cur.city);
    gl.uniform1f(locs.cloudDensity, cur.cloudDensity);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  raf = requestAnimationFrame(draw);

  return {
    update(opts: {
      atmosphere: AtmosphereId;
      progress: number;
      highLat: boolean;
      mirror: boolean;
      reduced: boolean;
      quality: "high" | "balanced" | "low";
    }) {
      targetId = opts.atmosphere;
      progress = opts.progress;
      highLat = opts.highLat;
      mirror = opts.mirror;
      reduced = opts.reduced;
      dprCap = opts.quality === "high" ? 1.5 : opts.quality === "low" ? 0.8 : 1.15;
    },
    destroy() {
      stopped = true;
      cancelAnimationFrame(raf);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
