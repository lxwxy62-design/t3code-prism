// T3 Prism v0.22.2 — Clean-room MIT WebGL2 flat-bottom thick-base optical crystal tumbler,
// 6 unified carrier palettes, silver quartz rims, subsurface meniscus, refractive caustics & top optical ridge.
// Loaded in strict mode after physics.js and before vial.js. Zero external dependencies.

const T3P_GEO = {
  W: 96,
  H: 220,
  CX: 48.0,
  R_OUT: 21.8,
  R_IN: 19.6,
  TOP_OUT: 6.0,
  TOP_IN: 8.4,
  FLOOR_OUT: 206.0,
  FLOOR_IN: 200.5,
  RC_TOP_OUT: 5.4,
  RC_BOT_OUT: 3.2,
  RC_TOP_IN: 3.8,
  RC_BOT_IN: 2.0,
  RC_OUT: 3.2,
  RC_IN: 2.0,
  CH_TOP: 14.5,
  CH_BOT: 197.0,
};

const T3P_ACCENT_INDEX = { cobalt: 0, iris: 1, amber: 2, mono: 3, platinum: 4, indigo: 5 };

function t3pAccentId(tone) {
  return Object.prototype.hasOwnProperty.call(T3P_ACCENT_INDEX, tone) ? T3P_ACCENT_INDEX[tone] : 0;
}

const T3P_VERT_SRC = `#version 300 es
precision highp float;
in vec2 a_pos;
out highp vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const T3P_FRAG_SRC = `#version 300 es
precision mediump float;
in highp vec2 v_uv;
out vec4 outColor;

uniform highp vec2 u_res;
uniform highp float u_time;
uniform float u_dark;
uniform float u_hasData;
uniform float u_fill;
uniform float u_draftFill;
uniform float u_draftFocus;
uniform float u_tilt;
uniform vec3 u_tiltTrig; // (cos, sin, tan)
uniform float u_accent;  // 0 cobalt, 1 iris, 2 amber, 3 mono, 4 platinum, 5 indigo
uniform float u_critical;
uniform float u_compacting;
uniform float u_pendant;
uniform float u_wetL;
uniform float u_wetR;
uniform float u_hoverSlice; // -1 none, 0 uncached, 1 cached, 2 output
uniform vec3 u_ratios;
uniform float u_squeeze;
uniform float u_compactPct; // 0..1 or -1 if none
uniform vec2 u_parallax;    // subtle cavity parallax shift (px)
uniform vec2 u_ripple;      // x: center (-1..1), y: age (0..1)
uniform sampler2D u_waveTex;
uniform sampler2D u_scaleTex;
uniform vec4 u_drops[4];    // x offset from CX, y px, r px, active
uniform vec4 u_bubbles[8];  // x offset from CX, y px, r px, alpha
uniform vec2 u_bubShape[8]; // aspect, unused

const highp float CX = 48.0;
const highp float R_OUT = 21.8;
const highp float R_IN = 19.6;
const highp float TOP_OUT = 6.0;
const highp float TOP_IN = 8.4;
const highp float FLOOR_OUT = 206.0;
const highp float FLOOR_IN = 200.5;
const highp float RC_TOP_OUT = 5.4;
const highp float RC_BOT_OUT = 3.2;
const highp float RC_TOP_IN = 3.8;
const highp float RC_BOT_IN = 2.0;
const highp float RC_OUT = 3.2;
const highp float HALF_HO = 100.0;
const highp float MID_YO = 106.0;
const highp float HALF_HI = 96.05;
const highp float MID_YI = 104.45;
const highp float CH_TOP = 14.5;
const highp float CH_BOT = 197.0;

// Clean optical spectrum ramps
const vec3 DARK_DEEP = vec3(0.055, 0.090, 0.235);
const vec3 DARK_MID  = vec3(0.105, 0.295, 0.720);
const vec3 DARK_CORE = vec3(0.195, 0.540, 1.000);
const vec3 DARK_TOP  = vec3(0.365, 0.790, 1.000);
const vec3 DARK_ICE  = vec3(0.710, 0.895, 1.000);

const vec3 LIGHT_DEEP = vec3(0.114, 0.306, 0.847);
const vec3 LIGHT_MID  = vec3(0.145, 0.388, 0.922);
const vec3 LIGHT_CORE = vec3(0.008, 0.518, 0.780);
const vec3 LIGHT_TOP  = vec3(0.055, 0.647, 0.914);
const vec3 LIGHT_RIM  = vec3(0.012, 0.280, 0.630);

const vec3 CRIT_DEEP = vec3(0.533, 0.075, 0.216);
const vec3 CRIT_MID  = vec3(0.745, 0.071, 0.235);
const vec3 CRIT_CORE = vec3(0.957, 0.247, 0.369);
const vec3 CRIT_TOP  = vec3(0.992, 0.643, 0.686);

const vec3 COMP_DEEP = vec3(0.118, 0.055, 0.271);
const vec3 COMP_MID  = vec3(0.357, 0.129, 0.714);
const vec3 COMP_CORE = vec3(0.545, 0.361, 0.965);
const vec3 COMP_TOP  = vec3(0.769, 0.710, 0.992);

void compositeOver(inout vec3 col, inout float alpha, vec3 srcCol, float srcAlpha) {
  float a = clamp(srcAlpha, 0.0, 1.0);
  if (a <= 0.0001) return;
  float outA = a + alpha * (1.0 - a);
  col = (srcCol * a + col * alpha * (1.0 - a)) / max(outA, 0.0001);
  alpha = outA;
}

highp float sdTumbler(highp vec2 p, highp vec2 halfSize, highp float rTop, highp float rBot) {
  highp float r = p.y < 0.0 ? rTop : rBot;
  highp vec2 q = abs(p) - (halfSize - vec2(r));
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

highp float tumblerHalfWidth(highp float y, highp float topY, highp float botY, highp float rSide, highp float rTop, highp float rBot) {
  if (y < topY || y > botY) return 0.0;
  highp float cTop = topY + rTop;
  if (y < cTop) {
    highp float dy = cTop - y;
    return rSide - rTop + sqrt(max(0.0, rTop * rTop - dy * dy));
  }
  highp float cBot = botY - rBot;
  if (y > cBot) {
    highp float dy = y - cBot;
    return rSide - rBot + sqrt(max(0.0, rBot * rBot - dy * dy));
  }
  return rSide;
}

float waveNode(int idx) {
  vec2 rg = texelFetch(u_waveTex, ivec2(idx, 0), 0).rg;
  return (rg.r * 65280.0 + rg.g * 255.0) * (32.0 / 65535.0) - 16.0;
}

float sampleWave(float u) {
  float pos = clamp((u + 1.0) * 0.5, 0.0, 1.0) * 23.0;
  int i = int(clamp(floor(pos), 0.0, 22.0));
  float f = pos - float(i);
  float f2 = f * f;
  float p0 = waveNode(max(i - 1, 0));
  float p1 = waveNode(i);
  float p2 = waveNode(i + 1);
  float p3 = waveNode(min(i + 2, 23));
  return 0.5 * (2.0 * p1 + (-p0 + p2) * f + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * f2 + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * f2 * f);
}

float approxAsin(float x) {
  float a = abs(x);
  float r = 1.5707963 - sqrt(max(0.0, 1.0 - a)) * (1.5707288 + a * (-0.2121144 + a * (0.074261 - 0.0187293 * a)));
  return x < 0.0 ? -r : r;
}

float hash21(highp vec2 p) {
  highp vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float valueNoise(highp vec2 p) {
  highp vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm3(highp vec2 p) {
  float sum = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 3; i++) {
    sum += amp * valueNoise(p);
    p = p * 2.04 + vec2(11.3, 7.9);
    amp *= 0.5;
  }
  return sum;
}

vec3 sampleSpectrum(float hFrac) {
  float h = clamp(hFrac, 0.0, 1.0);
  vec3 base;
  if (u_dark > 0.5) {
    if (u_accent > 4.5) {
      // Deep whale-indigo (DSH)
      base = mix(mix(mix(vec3(0.047, 0.067, 0.200), vec3(0.118, 0.184, 0.541), smoothstep(0.0, 0.38, h)), vec3(0.310, 0.420, 1.000), smoothstep(0.32, 0.78, h)), vec3(0.647, 0.706, 0.988), smoothstep(0.70, 1.0, h));
    } else if (u_accent > 3.5) {
      // Emerald green (Codex)
      base = mix(mix(mix(vec3(0.024, 0.200, 0.145), vec3(0.016, 0.471, 0.341), smoothstep(0.0, 0.38, h)), vec3(0.063, 0.725, 0.506), smoothstep(0.32, 0.78, h)), vec3(0.431, 0.906, 0.718), smoothstep(0.70, 1.0, h));
    } else if (u_accent > 2.5) {
      base = mix(mix(mix(vec3(0.11, 0.12, 0.14), vec3(0.32, 0.34, 0.38), smoothstep(0.0, 0.4, h)), vec3(0.60, 0.62, 0.66), smoothstep(0.34, 0.78, h)), vec3(0.87, 0.89, 0.92), smoothstep(0.7, 1.0, h));
    } else if (u_accent > 1.5) {
      // Terracotta orange (Claude)
      base = mix(mix(mix(vec3(0.32, 0.11, 0.03), vec3(0.76, 0.25, 0.05), smoothstep(0.0, 0.4, h)), vec3(0.976, 0.451, 0.086), smoothstep(0.34, 0.78, h)), vec3(0.992, 0.729, 0.455), smoothstep(0.7, 1.0, h));
    } else if (u_accent > 0.5) {
      base = mix(mix(mix(COMP_DEEP, COMP_MID, smoothstep(0.0, 0.4, h)), COMP_CORE, smoothstep(0.34, 0.78, h)), COMP_TOP, smoothstep(0.7, 1.0, h));
    } else {
      base = mix(mix(mix(DARK_DEEP, DARK_MID, smoothstep(0.0, 0.38, h)), DARK_CORE, smoothstep(0.30, 0.78, h)), DARK_TOP, smoothstep(0.68, 1.0, h));
    }
    vec3 critCol = mix(mix(mix(CRIT_DEEP, CRIT_MID, smoothstep(0.0, 0.36, h)), CRIT_CORE, smoothstep(0.30, 0.76, h)), CRIT_TOP, smoothstep(0.68, 1.0, h));
    vec3 compCol = mix(mix(mix(COMP_DEEP, COMP_MID, smoothstep(0.0, 0.36, h)), COMP_CORE, smoothstep(0.30, 0.76, h)), COMP_TOP, smoothstep(0.68, 1.0, h));
    return mix(mix(base, critCol, u_critical), compCol, u_compacting);
  }

  // Light porcelain optical ramp
  if (u_accent > 4.5) {
    base = mix(mix(mix(vec3(0.118, 0.227, 0.541), vec3(0.216, 0.188, 0.639), smoothstep(0.0, 0.48, h)), vec3(0.310, 0.275, 0.898), smoothstep(0.42, 0.88, h)), vec3(0.506, 0.549, 0.973), smoothstep(0.80, 1.0, h));
  } else if (u_accent > 3.5) {
    // Emerald green (Codex)
    base = mix(mix(mix(vec3(0.016, 0.471, 0.341), vec3(0.020, 0.588, 0.412), smoothstep(0.0, 0.48, h)), vec3(0.063, 0.725, 0.506), smoothstep(0.42, 0.88, h)), vec3(0.431, 0.906, 0.718), smoothstep(0.80, 1.0, h));
  } else if (u_accent > 2.5) {
    base = mix(mix(mix(vec3(0.16, 0.17, 0.20), vec3(0.35, 0.37, 0.42), smoothstep(0.0, 0.5, h)), vec3(0.55, 0.57, 0.62), smoothstep(0.45, 1.0, h)), vec3(0.70, 0.72, 0.76), smoothstep(0.82, 1.0, h));
  } else if (u_accent > 1.5) {
    // Terracotta orange (Claude)
    base = mix(mix(mix(vec3(0.60, 0.18, 0.04), vec3(0.76, 0.25, 0.05), smoothstep(0.0, 0.5, h)), vec3(0.918, 0.345, 0.047), smoothstep(0.45, 1.0, h)), vec3(0.984, 0.573, 0.235), smoothstep(0.84, 1.0, h));
  } else if (u_accent > 0.5) {
    base = mix(mix(mix(vec3(0.36, 0.13, 0.71), vec3(0.49, 0.23, 0.93), smoothstep(0.0, 0.5, h)), vec3(0.66, 0.33, 0.97), smoothstep(0.45, 1.0, h)), vec3(0.77, 0.58, 0.99), smoothstep(0.84, 1.0, h));
  } else {
    base = mix(mix(mix(LIGHT_DEEP, LIGHT_MID, smoothstep(0.0, 0.48, h)), LIGHT_CORE, smoothstep(0.42, 0.88, h)), LIGHT_TOP, smoothstep(0.82, 1.0, h));
  }
  vec3 lCrit = mix(mix(mix(vec3(0.624, 0.071, 0.224), vec3(0.745, 0.071, 0.235), smoothstep(0.0, 0.42, h)), vec3(0.882, 0.114, 0.282), smoothstep(0.36, 0.82, h)), vec3(0.984, 0.443, 0.522), smoothstep(0.76, 1.0, h));
  vec3 lComp = mix(mix(mix(vec3(0.31, 0.12, 0.64), vec3(0.48, 0.22, 0.92), smoothstep(0.0, 0.45, h)), vec3(0.62, 0.38, 0.98), smoothstep(0.40, 0.85, h)), vec3(0.78, 0.66, 0.99), smoothstep(0.80, 1.0, h));
  return mix(mix(base, lCrit, u_critical), lComp, u_compacting);
}

void drawDroplet(inout vec3 col, inout float alpha, highp vec2 px, highp vec2 center, float r, vec3 palDeep, vec3 palCore, vec3 palTop, float isDark) {
  vec2 d = px - center;
  float lim = r * 2.3 + 2.0;
  if (dot(d, d) > lim * lim) return;
  float tailN = length(vec2(d.x * 1.15, (d.y + 0.35 * r) * 0.68)) / max(0.7, r);
  float halo = exp(-tailN * tailN * 2.3);
  float bodyD = length(vec2(d.x * 1.05, d.y * 0.92)) / max(0.6, r);
  float core = 1.0 - smoothstep(0.35, 0.88, bodyD);
  vec3 palIce = mix(palTop, vec3(1.0), 0.56);
  vec3 palRimL = mix(palDeep, vec3(0.06, 0.08, 0.14), 0.32);
  vec3 bodyCol = isDark > 0.5 ? mix(palTop, palIce, 0.45) : mix(palDeep, palCore, 0.55);
  compositeOver(col, alpha, bodyCol, halo * mix(0.72, 0.64, isDark));
  if (isDark < 0.5) {
    compositeOver(col, alpha, palRimL, (1.0 - smoothstep(0.62, 1.02, bodyD)) * smoothstep(0.32, 0.68, bodyD) * 0.72);
  }
  compositeOver(col, alpha, mix(vec3(0.96, 0.99, 1.0), palTop, 0.25), core * 0.90);
}

void main() {
  highp vec2 sUv = vec2(v_uv.x, 1.0 - v_uv.y);
  highp vec2 px = vec2(sUv.x * 96.0, sUv.y * 220.0);

  // Subtle horizontal squeeze during compaction (preserves scale ticks un-squished!)
  highp float sqScaleX = 1.0 - u_squeeze * 0.068;
  highp float sqScaleY = 1.0 + u_squeeze * 0.018;
  highp float dx = (px.x - CX) / sqScaleX;
  highp float py = MID_YO + (px.y - MID_YO) / sqScaleY;
  highp vec2 lPx = vec2(CX + dx, py);

  highp float dOut = -sdTumbler(vec2(dx, py - MID_YO), vec2(R_OUT, HALF_HO), RC_TOP_OUT, RC_BOT_OUT);
  // Allow ground caustic shadow projection beneath FLOOR_OUT
  highp float shDy = (py - (FLOOR_OUT + 4.2)) / 6.0;
  highp float shDx = dx / 25.5;
  float inGround = exp(-shDx * shDx - shDy * shDy);
  if (dOut <= -1.2 && py < FLOOR_OUT - 2.0) {
    outColor = texture(u_scaleTex, sUv);
    return;
  }
  if (dOut <= -1.2 && inGround < 0.012) {
    outColor = texture(u_scaleTex, sUv);
    return;
  }

  highp float dIn = -sdTumbler(vec2(dx, py - MID_YI), vec2(R_IN, HALF_HI), RC_TOP_IN, RC_BOT_IN);
  highp float rOutY = tumblerHalfWidth(py, TOP_OUT, FLOOR_OUT, R_OUT, RC_TOP_OUT, RC_BOT_OUT);
  highp float rInY = tumblerHalfWidth(py, TOP_IN, FLOOR_IN, R_IN, RC_TOP_IN, RC_BOT_IN);
  bool inCavity = dIn > -0.6;

  vec3 col = vec3(0.0);
  float alpha = 0.0;

  // Hue-pure palette anchor colors derived from active carrier spectrum
  vec3 palDeep = sampleSpectrum(0.06);
  vec3 palCore = sampleSpectrum(0.56);
  vec3 palTop  = sampleSpectrum(0.96);
  vec3 palIce  = mix(palTop, vec3(1.0), 0.56);
  vec3 palRimL = mix(palDeep, vec3(0.06, 0.08, 0.14), 0.32);

  // Ground caustic optical shadow + colored glass refraction pool on bay floor
  if (py > FLOOR_OUT - 2.0 && inGround >= 0.012) {
    vec3 bayCaustic = u_hasData < 0.5
      ? (u_dark > 0.5 ? vec3(0.0, 0.0, 0.0) : vec3(0.24, 0.26, 0.30))
      : palCore;
    float cAlpha = inGround * (u_hasData > 0.5 ? mix(0.40, 0.38, u_dark) : mix(0.12, 0.22, u_dark));
    compositeOver(col, alpha, bayCaustic, cAlpha);
    // Crisp dark contact ellipse right under the rounded glass bottom
    highp float contactD = exp(-((dx / 14.8) * (dx / 14.8)) - (((py - (FLOOR_OUT + 1.3)) / 2.2) * ((py - (FLOOR_OUT + 1.3)) / 2.2)));
    compositeOver(col, alpha, vec3(0.01, 0.02, 0.04), contactD * mix(0.30, 0.54, u_dark));
  }

  // Subtle internal cavity parallax offset (outer glass wall stays anchored!)
  highp float pdx = dx - u_parallax.x;
  highp float ppy = py - u_parallax.y;
  highp float effFill = u_hasData > 0.5 ? clamp(u_fill, 0.05, 0.98) : 0.065;
  highp float baseSurfaceY = CH_BOT - effFill * (CH_BOT - CH_TOP);
  float uIn = rInY > 0.5 ? clamp(dx / rInY, -1.0, 1.0) : clamp(dx / R_IN, -1.0, 1.0);
  float au = abs(uIn);
  float slopeTilt = u_tiltTrig.z * dx;
  float waveDisp = sampleWave(uIn);
  // Concave capillary climb along inner glass walls
  highp float sCenterY = baseSurfaceY + slopeTilt + waveDisp - 1.55 * (au * au * au);
  float perspAmp = rInY > 0.0 ? (0.205 * rInY * sqrt(max(0.0, 1.0 - uIn * uIn))) : 0.0;
  highp float sBackY = sCenterY - perspAmp;
  highp float sFrontY = sCenterY + perspAmp;

  float colH = max(12.0, FLOOR_IN - baseSurfaceY);
  float hFrac = clamp((FLOOR_IN - (ppy - slopeTilt * 0.72 - waveDisp * 0.45)) / colH, 0.0, 1.0);
  vec3 specCol = sampleSpectrum(hFrac);
  vec3 topTint = palTop;

  // Clear glass air cavity with neutral obsidian dark & ultra-clear alabaster light
  float outerMask = smoothstep(-0.55, 0.45, dOut);
  float uOut = clamp(dx / max(1.0, rOutY), -1.0, 1.0);
  float aO = abs(uOut);
  float rimFalloff = aO * aO * sqrt(aO);
  if (u_dark > 0.5) {
    vec3 airDark = vec3(0.045, 0.048, 0.058);
    compositeOver(col, alpha, airDark, 0.14 * (0.30 + 0.70 * rimFalloff * aO) * outerMask);
  } else {
    vec3 airLight = vec3(0.968, 0.975, 0.988);
    compositeOver(col, alpha, airLight, mix(0.12, 0.24, rimFalloff) * outerMask);
    float edgeTint = clamp(max((1.0 - smoothstep(0.8, 3.4, dOut)) * 0.72, smoothstep(0.68, 0.98, aO) * 0.76) + ((1.0 - smoothstep(TOP_OUT + 1.2, TOP_OUT + 6.5, py)) + (1.0 - smoothstep(FLOOR_OUT - 1.2, FLOOR_OUT - 7.5, py))) * 0.32, 0.0, 1.0);
    compositeOver(col, alpha, vec3(0.36, 0.40, 0.46), edgeTint * outerMask * 0.08);
  }

  // Soft outer aura when critical or compacting
  float auraBoost = max(u_critical * 0.5, u_compacting * 0.65);
  if (auraBoost > 0.02 && dOut <= 0.6) {
    float g = exp(-max(0.0, -dOut) * 1.1) * auraBoost * 0.28;
    vec3 auraCol = mix(CRIT_CORE, COMP_CORE, step(u_critical, u_compacting));
    compositeOver(col, alpha, auraCol, g);
  }

  // Top glass dome neutral crystal specular crescent + recessed inner glass lip bevel
  if (py < TOP_OUT + RC_OUT + 4.0) {
    float dyTop = (py - (TOP_OUT + 2.8)) / 2.2;
    float dxTop = (dx + 5.2) / 10.8;
    vec3 domeCol = u_dark > 0.5 ? vec3(0.92, 0.94, 0.97) : vec3(1.0);
    compositeOver(col, alpha, domeCol, exp(-dyTop * dyTop - dxTop * dxTop) * outerMask * mix(0.62, 0.38, u_dark));
    if (dx < -3.0) {
      float _scx = (dx + 12.8) / 4.0;
      float _scy = (py - (TOP_OUT + 7.5)) / 4.2;
      float shCatch = exp(-(_scx * _scx) - (_scy * _scy)) * outerMask;
      compositeOver(col, alpha, vec3(0.97, 0.98, 1.0), shCatch * mix(0.38, 0.26, u_dark));
    }
    float innerLip = (1.0 - smoothstep(0.35, 1.45, abs(dIn - 1.0))) * (1.0 - smoothstep(TOP_IN + 0.5, TOP_IN + 10.0, py)) * smoothstep(-0.3, 0.4, dIn);
    compositeOver(col, alpha, u_dark > 0.5 ? vec3(0.88, 0.91, 0.95) : vec3(1.0), innerLip * mix(0.52, 0.34, u_dark));
  }

  // Subtle volumetric glass haze above waterline for ghost-draft preview
  if (inCavity && u_hasData > 0.5 && u_draftFill > effFill + 0.008) {
    highp float gY = CH_BOT - clamp(u_draftFill, 0.06, 0.985) * (CH_BOT - CH_TOP);
    float gPA = rInY > 0.0 ? (0.205 * rInY * sqrt(max(0.0, 1.0 - uIn * uIn))) : 0.0;
    highp float gBack = gY - gPA;
    highp float gFront = gY + gPA;
    if (py >= gBack && py <= sBackY) {
      float bandMask = smoothstep(-0.35, 0.45, dIn) * smoothstep(-0.5, 0.5, sBackY - py);
      vec3 hazeCol = u_dark > 0.5 ? palTop : palCore;
      compositeOver(col, alpha, hazeCol, bandMask * (0.06 + 0.08 * u_draftFocus));
    }
    // Crisp 3D holographic elliptical ring at ghost draft level (dashed arc effect!)
    float dGBack = abs(py - gBack);
    float dGFront = abs(py - gFront);
    float arcDash = smoothstep(0.18, 0.34, fract(uIn * 4.2 + u_time * 0.25));
    float ringAlpha = ((1.0 - smoothstep(0.22, 0.92, dGBack)) * 0.52 + (1.0 - smoothstep(0.22, 0.98, dGFront)) * 0.92) * (0.55 + 0.45 * arcDash);
    vec3 gCol = u_dark > 0.5 ? palIce : palDeep;
    compositeOver(col, alpha, gCol, ringAlpha * smoothstep(-0.35, 0.45, dIn) * (0.72 + 0.28 * u_draftFocus));
  }

  // Main volumetric liquid column
  if (inCavity && py >= sBackY - 0.6) {
    float bodyMask = smoothstep(-0.45, 0.55, dIn) * smoothstep(-0.5, 0.5, py - sBackY);
    float depth = max(0.0, py - sCenterY);
    float nz = sqrt(max(0.0, 1.0 - uIn * uIn));
    float conv = smoothstep(0.18, 0.84, fbm3(vec2(pdx / 24.0, (ppy + u_time * (10.0 + 7.0 * u_compacting)) / 36.0) + vec2(sin(u_time * 0.38) * 0.24, 0.0))) * (0.42 + 0.58 * nz);

    vec3 bodyCol;
    if (u_hasData < 0.5) {
      // Quiet neutral empty standby residual shimmer
      bodyCol = u_dark > 0.5 ? vec3(0.24, 0.26, 0.30) : vec3(0.68, 0.69, 0.72);
      compositeOver(col, alpha, bodyCol, bodyMask * (u_dark > 0.5 ? 0.30 : 0.24));
    } else if (u_dark > 0.5) {
      vec3 edgeBase = palDeep * 0.85;
      float wShimmer = 0.5 + 0.5 * sin(uIn * 5.2 + u_time * 1.4 + waveDisp * 0.85);
      bodyCol = mix(edgeBase, specCol, 0.30 + 0.68 * nz) * (0.76 + 0.24 * nz) * (0.88 + 0.22 * conv);
      // Subsurface luminous glow band immediately beneath translucent meniscus
      bodyCol += palTop * exp(-depth / 6.2) * (0.38 + 0.62 * nz) * (0.24 + 0.10 * wShimmer);
      // Inner curved glass refraction wall glow
      float innerWall = (1.0 - smoothstep(0.35, 2.5, dIn)) * smoothstep(-0.2, 0.5, dIn);
      bodyCol = mix(bodyCol, mix(palTop, palIce, 0.34), innerWall * 0.42);
      // Bottom caustic focal pool
      float bx = dx / 12.0;
      float by = (py - (FLOOR_IN - 3.0)) / 3.8;
      bodyCol += palCore * exp(-bx * bx - by * by) * (0.24 + 0.08 * wShimmer);
    } else {
      vec3 edgeBaseL = palDeep * 0.78;
      float wShimmerL = 0.5 + 0.5 * sin(uIn * 5.2 + u_time * 1.4 + waveDisp * 0.85);
      bodyCol = mix(edgeBaseL, specCol, 0.34 + 0.66 * nz) * (0.90 + 0.16 * nz) * (0.92 + 0.15 * conv);
      bodyCol += mix(palTop, vec3(1.0), 0.36) * exp(-depth / 6.2) * (0.38 + 0.62 * nz) * (0.24 + 0.10 * wShimmerL);
      float innerWallL = (1.0 - smoothstep(0.35, 2.6, dIn)) * smoothstep(-0.2, 0.5, dIn);
      bodyCol = mix(bodyCol, palRimL, innerWallL * 0.30);
      float bx = dx / 12.0;
      float by = (py - (FLOOR_IN - 3.2)) / 3.8;
      bodyCol += palCore * exp(-bx * bx - by * by) * 0.24;
    }

    // Soft swirling diagonal plasma shimmer bands during compacting
    if (u_hasData > 0.5 && u_compacting > 0.02) {
      highp float phase = (dx * 0.55 + (py - sCenterY) * 0.65 - u_time * 13.0) * 0.22;
      float wave = pow(0.5 + 0.5 * sin(phase), 3.0) * smoothstep(1.2, 5.0, depth) * nz;
      bodyCol = mix(bodyCol, vec3(0.90, 0.84, 1.0), wave * 0.20 * u_compacting);
    }

    if (u_hasData > 0.5) {
      compositeOver(col, alpha, clamp(bodyCol, 0.0, 1.0), bodyMask * mix(0.94, 0.92, u_dark));

      // Twinkling micro-ion stardust particles wrapped around cylindrical surface arc
      if (depth > 1.8) {
        highp vec2 ionGrid = vec2(approxAsin(clamp((pdx / max(1.0, rInY)), -0.96, 0.96)) * R_IN / 6.0, (ppy - slopeTilt * 0.85 - waveDisp * 0.75 + u_time * (6.2 + 5.0 * u_compacting)) / 6.0);
        float rnd = hash21(floor(ionGrid) + vec2(3.7, 9.1));
        float dotR = mix(0.09, 0.20, smoothstep(0.18, 0.95, rnd));
        vec2 off = fract(ionGrid) - 0.5 - vec2((rnd - 0.5) * 0.28, sin(rnd * 6.28318 + u_time * 1.2) * 0.12);
        float sparkle = (1.0 - smoothstep(dotR - 0.07, dotR + 0.03, length(off)))
          * step(0.35, rnd)
          * (0.34 + 0.66 * exp(-depth / 56.0))
          * (0.65 + 0.35 * sin(u_time * (2.1 + 1.8 * u_compacting) + rnd * 12.566))
          * nz * smoothstep(0.6, 2.5, dIn) * bodyMask;
        vec3 ionCol = u_dark > 0.5 ? mix(palTop, palIce, 0.65) : vec3(0.96, 0.99, 1.0);
        compositeOver(col, alpha, min(ionCol * 1.18, vec3(1.0)), sparkle * mix(0.62, 0.72, u_dark));
      }

      // Glossy rising micro-bubbles
      if (py >= sCenterY + 1.0) {
        float ca = u_tiltTrig.x;
        float sa = u_tiltTrig.y;
        for (int i = 0; i < 8; i++) {
          vec4 b = u_bubbles[i];
          if (b.w <= 0.0) continue;
          float bR = b.z;
          float bLim = bR * 2.2 + 1.4;
          vec2 bp0 = vec2(CX + pdx, ppy) - vec2(CX + b.x, b.y);
          if (dot(bp0, bp0) > bLim * bLim) continue;
          float asp = max(0.65, u_bubShape[i].x);
          vec2 bRot = vec2(ca * bp0.x + sa * bp0.y, -sa * bp0.x + ca * bp0.y);
          float bd = length(vec2(bRot.x / asp, bRot.y * asp)) / max(0.6, bR);
          vec3 bhCol = mix(palTop, palIce, 0.45);
          compositeOver(col, alpha, bhCol, exp(-bd * bd * 1.55) * b.w * bodyMask * 0.44);
          if (u_dark < 0.5) {
            compositeOver(col, alpha, palRimL, (1.0 - smoothstep(0.72, 1.08, bd)) * smoothstep(0.42, 0.76, bd) * b.w * bodyMask * 0.72);
          }
          compositeOver(col, alpha, vec3(0.96, 0.99, 1.0), (1.0 - smoothstep(0.22, 0.76, bd)) * b.w * bodyMask * 0.88);
        }
      }
    }
  }

  // Translucent subsurface elliptical meniscus disc, subtle rim & liquid-glass front lip
  if (inCavity) {
    float cavMask = smoothstep(-0.35, 0.55, dIn);
    float dFront = abs(py - sFrontY);
    bool inDisc = py >= sBackY - 0.5 && py <= sFrontY + 0.5;
    float wSlope = 0.0;
    if (inDisc || dFront < 5.0) {
      wSlope = abs(sampleWave(min(1.0, uIn + 0.06)) - sampleWave(max(-1.0, uIn - 0.06)));
    }
    if (inDisc) {
      float dv = clamp((py - sBackY) / max(0.8, sFrontY - sBackY), 0.0, 1.0);
      float excite = smoothstep(0.08, 0.4, wSlope + abs(u_tilt) * 0.6);
      vec3 discCol;
      if (u_hasData < 0.5) {
        discCol = u_dark > 0.5 ? vec3(0.44, 0.46, 0.50) : vec3(0.74, 0.75, 0.78);
      } else if (u_dark > 0.5) {
        discCol = mix(sampleSpectrum(0.70), palTop, 0.35 + 0.55 * dv);
      } else {
        discCol = mix(sampleSpectrum(0.62), mix(palTop, vec3(1.0), 0.45), 0.30 + 0.55 * dv);
      }
      compositeOver(col, alpha, mix(discCol, vec3(0.95, 0.97, 1.0), excite * 0.18), smoothstep(-0.45, 0.45, py - sBackY) * smoothstep(-0.45, 0.45, sFrontY - py) * cavMask * (u_hasData > 0.5 ? mix(0.46, 0.34, u_dark) : 0.20));
      // Expanding concentric meniscus ripple ring on poke / droplet / new tokens
      if (u_hasData > 0.5 && u_ripple.y > 0.001 && u_ripple.y < 0.99) {
        float rEllX = (uIn - u_ripple.x) / max(0.08, u_ripple.y * 1.45);
        float rEllY = (dv * 2.0 - 1.0) / max(0.08, u_ripple.y * 1.45);
        float rDist = length(vec2(rEllX, rEllY));
        float rRing = (1.0 - smoothstep(0.06, 0.22, abs(rDist - 1.0))) * pow(1.0 - u_ripple.y, 1.5);
        vec3 rCol = u_dark > 0.5 ? vec3(0.92, 0.96, 1.0) : vec3(1.0);
        compositeOver(col, alpha, rCol, rRing * cavMask * 0.70);
      }
    }

    // Back meniscus rim arc
    vec3 backCol = u_hasData < 0.5 ? (u_dark > 0.5 ? vec3(0.60, 0.62, 0.66) : vec3(0.56, 0.57, 0.60)) : (u_dark > 0.5 ? mix(palTop, palIce, 0.45) : mix(palRimL, palCore, 0.45));
    compositeOver(col, alpha, backCol, (1.0 - smoothstep(0.18, 0.82, abs(py - sBackY))) * cavMask * mix(0.46, 0.42, u_dark));

    // Underside dark refraction line just beneath the front meniscus lip
    if (u_hasData > 0.5) {
      vec3 underCol = u_dark > 0.5 ? palDeep * 0.72 : palDeep * 0.56;
      compositeOver(col, alpha, underCol, (1.0 - smoothstep(0.20, 0.92, abs(py - (sFrontY + 1.25)))) * cavMask * step(py, FLOOR_IN - 0.5) * 0.46);
    }

    // Liquid-glass front meniscus lip highlight
    float lipHalo = exp(-pow(dFront / 2.2, 2.0)) * cavMask;
    float lipCore = (1.0 - smoothstep(0.28, 0.94, dFront)) * cavMask;
    if (u_hasData < 0.5) {
      compositeOver(col, alpha, u_dark > 0.5 ? vec3(0.72, 0.74, 0.78) : vec3(0.48, 0.49, 0.52), lipCore * 0.36);
    } else if (u_dark > 0.5) {
      vec3 lipCol = mix(palTop, vec3(1.0), 0.50);
      compositeOver(col, alpha, lipCol, lipHalo * 0.34);
      compositeOver(col, alpha, mix(lipCol, vec3(0.99, 0.995, 1.0), 0.32), lipCore * 0.84);
    } else {
      compositeOver(col, alpha, palRimL, lipHalo * 0.32);
      compositeOver(col, alpha, palRimL, lipCore * 0.78);
      compositeOver(col, alpha, vec3(0.96, 0.99, 1.0), (1.0 - smoothstep(0.15, 0.58, abs(py - (sFrontY - 0.55)))) * cavMask * (1.0 - 0.45 * au) * 0.58);
    }
  }

  // Wet-wall cling film trails above meniscus
  if (inCavity && py < sCenterY && u_hasData > 0.5) {
    vec3 wetCol = u_dark > 0.5 ? mix(palTop, palIce, 0.45) : palCore;
    float wMask = (1.0 - smoothstep(0.3, 2.0, dIn)) * smoothstep(-0.2, 0.3, dIn);
    if (dx < 0.0 && u_wetL > 0.01 && py > sCenterY - u_wetL * 54.0) {
      compositeOver(col, alpha, wetCol, wMask * (1.0 - clamp((sCenterY - py) / (u_wetL * 54.0), 0.0, 1.0)) * 0.54);
    }
    if (dx > 0.0 && u_wetR > 0.01 && py > sCenterY - u_wetR * 54.0) {
      compositeOver(col, alpha, wetCol, wMask * (1.0 - clamp((sCenterY - py) / (u_wetR * 54.0), 0.0, 1.0)) * 0.54);
    }
  }

  // Ceiling pendant teardrop when agent is actively streaming
  if (u_pendant > 0.04 && u_hasData > 0.5) {
    float pR = 1.1 + u_pendant * 2.2;
    drawDroplet(col, alpha, lPx, vec2(CX, TOP_IN + 3.0 + u_pendant * 4.2), pR, palDeep, palCore, palTop, u_dark);
  }

  // Falling droplets
  for (int i = 0; i < 4; i++) {
    vec4 dr = u_drops[i];
    if (dr.w > 0.0) drawDroplet(col, alpha, lPx, vec2(CX + dr.x, dr.y), dr.z, palDeep, palCore, palTop, u_dark);
  }

  // Dual-layer silky borosilicate left reflection rod (Snell-shifted inside liquid)
  if (py > TOP_OUT + 9.0 && py < FLOOR_OUT - 9.0) {
    bool sub = py >= sCenterY && u_hasData > 0.5;
    float xRef = CX - R_OUT * 0.72 + (sub ? 1.05 : 0.0);
    float rodFade = smoothstep(TOP_OUT + 9.0, TOP_OUT + 22.0, py)
      * (1.0 - smoothstep(FLOOR_OUT - 22.0, FLOOR_OUT - 9.0, py))
      * smoothstep(0.8, 1.8, dOut);
    float rodDist = abs(lPx.x - xRef);
    float rodSheen = (1.0 - smoothstep(0.6, 2.4, rodDist)) * rodFade;
    float rodCore = (1.0 - smoothstep(0.18, 0.78, rodDist)) * rodFade;
    vec3 rodCol = u_dark > 0.5 ? vec3(0.90, 0.93, 0.98) : (sub ? vec3(0.98, 0.99, 1.0) : vec3(0.42, 0.45, 0.50));
    compositeOver(col, alpha, rodCol, rodSheen * (u_dark > 0.5 ? 0.15 : (sub ? 0.24 : 0.14)));
    compositeOver(col, alpha, rodCol, rodCore * (u_dark > 0.5 ? 0.36 : (sub ? 0.58 : 0.30)));
  }

  // Interactive 3D curved optical laser slice reticle (surpasses flat opaque bands!)
  if (u_hasData > 0.5 && u_hoverSlice > -0.5) {
    float sumR = max(0.001, u_ratios.x + u_ratios.y + u_ratios.z);
    float fStart = 0.0;
    float fEnd = 0.0;
    if (u_hoverSlice < 0.5) {
      // uncached input (middle)
      fStart = u_ratios.y / sumR;
      fEnd = (u_ratios.y + u_ratios.x) / sumR;
    } else if (u_hoverSlice < 1.5) {
      // cached input (bottom)
      fStart = 0.0;
      fEnd = u_ratios.y / sumR;
    } else {
      // output (top crest)
      fStart = (u_ratios.y + u_ratios.x) / sumR;
      fEnd = 1.0;
    }
    float midF = (fStart + fEnd) * 0.5;
    float bandLowY = FLOOR_IN - colH * fEnd;
    float bandHighY = FLOOR_IN - colH * fStart;
    if (inCavity && py >= bandLowY && py <= bandHighY) {
      vec3 hlCol = u_hoverSlice < 0.5 ? vec3(0.35, 0.78, 1.0) : (u_hoverSlice < 1.5 ? vec3(0.22, 0.88, 0.65) : vec3(0.76, 0.64, 1.0));
      compositeOver(col, alpha, hlCol, smoothstep(-0.35, 0.45, dIn) * 0.16);
    }
    float curve = 0.14 * max(0.0, rOutY - abs(dx));
    float yRet = FLOOR_IN - colH * midF + curve;
    float retLine = (1.0 - smoothstep(0.25, 1.15, abs(py - yRet))) * outerMask;
    vec3 retCol = u_hoverSlice < 0.5 ? vec3(0.72, 0.92, 1.0) : (u_hoverSlice < 1.5 ? vec3(0.65, 1.0, 0.85) : vec3(0.90, 0.82, 1.0));
    compositeOver(col, alpha, retCol, retLine * 0.92);
  }

  // Flat heavy crystal base slab (10.5px total internal reflection foot)
  if (dOut > 0.0 && dIn <= 0.0 && py >= FLOOR_IN - 0.5 && py <= FLOOR_OUT) {
    float slabT = clamp((py - FLOOR_IN) / max(1.0, FLOOR_OUT - FLOOR_IN), 0.0, 1.0);
    float slabMask = smoothstep(-0.35, 0.5, dOut) * (1.0 - smoothstep(-0.2, 0.6, dIn));
    float reflA = (1.0 - smoothstep(0.0, 0.36, slabT)) * (u_hasData > 0.5 ? 0.52 : 0.16);
    vec3 slabBase = u_dark > 0.5 ? vec3(0.55, 0.62, 0.72) : vec3(0.86, 0.89, 0.94);
    compositeOver(col, alpha, mix(slabBase, palCore, reflA), slabMask * (u_dark > 0.5 ? 0.42 : 0.55));
    // Crisp bright internal base reflection horizon line near bottom of flat crystal foot
    float botHorizon = (1.0 - smoothstep(0.35, 1.35, abs(py - (FLOOR_OUT - 2.0)))) * smoothstep(2.4, 4.8, R_OUT - abs(dx));
    compositeOver(col, alpha, u_dark > 0.5 ? vec3(0.95, 0.97, 1.0) : vec3(1.0), botHorizon * (u_dark > 0.5 ? 0.76 : 0.92));
    // Soft liquid tint echo inside the thick bottom slab
    if (u_hasData > 0.5) {
      float _egx = dx / 12.8;
      float _egt = (slabT - 0.25) / 0.36;
      float echoGlow = exp(-(_egx * _egx) - (_egt * _egt));
      compositeOver(col, alpha, mix(palTop, palIce, 0.4), echoGlow * slabMask * mix(0.45, 0.38, u_dark));
    }
  }

  // Neutral crystal-quartz outer glass rim with subtle refractive wet-wall bleed only when submerged
  float rimMask = (1.0 - smoothstep(0.92, 1.65, dOut)) * smoothstep(-0.35, 0.35, dOut);
  float wetWall = (u_hasData > 0.5 && py >= sCenterY - 2.0) ? smoothstep(sCenterY - 2.0, sCenterY + 5.0, py) : 0.0;
  vec3 rimCol;
  if (u_dark > 0.5) {
    vec3 leftRim = vec3(0.84, 0.86, 0.90);
    vec3 rightRim = vec3(0.30, 0.32, 0.36);
    rimCol = mix(leftRim, rightRim, smoothstep(-0.55, 0.72, uOut));
    rimCol = mix(rimCol, palTop, 0.22 * wetWall);
    rimCol = mix(rimCol, CRIT_TOP, u_critical * 0.36);
    rimCol = mix(rimCol, COMP_TOP, u_compacting * 0.40);
    compositeOver(col, alpha, rimCol, rimMask * 0.78);
  } else {
    vec3 leftRimL = vec3(0.56, 0.60, 0.66);
    vec3 rightRimL = vec3(0.72, 0.75, 0.79);
    rimCol = mix(leftRimL, rightRimL, smoothstep(-0.55, 0.72, uOut));
    rimCol = mix(rimCol, palDeep, 0.22 * wetWall);
    rimCol = mix(rimCol, vec3(0.88, 0.11, 0.28), u_critical * 0.38);
    rimCol = mix(rimCol, vec3(0.49, 0.23, 0.93), u_compacting * 0.38);
    compositeOver(col, alpha, rimCol, rimMask * 0.48);
  }

  // Auto-compact horizontal guard laser line (crimson hairline)
  if (u_compactPct > 0.05 && u_compactPct < 0.99) {
    highp float thY = CH_BOT - u_compactPct * (CH_BOT - CH_TOP);
    float dash = step(0.46, fract((dx + R_IN) * 0.22));
    float thLine = (1.0 - smoothstep(0.16, 0.78, abs(py - thY))) * smoothstep(-0.2, 0.4, dIn) * dash;
    vec3 thCol = u_dark > 0.5 ? vec3(0.984, 0.443, 0.522) : vec3(0.784, 0.118, 0.282);
    compositeOver(col, alpha, thCol, thLine * 0.80);
  }

  // Triangular blue-noise dithering to eliminate 8-bit gradient banding
  float dith = (hash21(gl_FragCoord.xy + fract(u_time * 7.0) * 31.0) + hash21(gl_FragCoord.xy + vec2(17.31, 41.7)) - 1.0) / 255.0;
  vec3 vC = clamp(col + vec3(dith), 0.0, 1.0);
  float vA = clamp(alpha + dith * step(0.01, alpha), 0.0, 1.0);
  vec4 sc = texture(u_scaleTex, sUv);
  outColor = clamp(vec4(sc.rgb + vC * vA * (1.0 - sc.a), sc.a + vA * (1.0 - sc.a)), 0.0, 1.0);
}`;

function t3pCompileShaderProgram(gl, vSrc, fSrc) {
  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh) || "shader compile error";
      gl.deleteShader(sh);
      throw new Error(log);
    }
    return sh;
  };
  const vs = compile(gl.VERTEX_SHADER, vSrc);
  let fs = null;
  try {
    fs = compile(gl.FRAGMENT_SHADER, fSrc);
  } catch (err) {
    gl.deleteShader(vs);
    throw err;
  }
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog) || "program link error";
    gl.deleteProgram(prog);
    throw new Error(log);
  }
  return prog;
}

function t3pTraceTumbler2D(ctx, cx, rSide, topY, botY, rTop, rBot) {
  const rt = Math.min(rTop, rSide);
  const rb = Math.min(rBot, rSide);
  const lx = cx - rSide;
  const rx = cx + rSide;
  ctx.beginPath();
  ctx.moveTo(lx + rt, topY);
  ctx.lineTo(rx - rt, topY);
  ctx.arcTo(rx, topY, rx, topY + rt, rt);
  ctx.lineTo(rx, botY - rb);
  ctx.arcTo(rx, botY, rx - rb, botY, rb);
  ctx.lineTo(lx + rb, botY);
  ctx.arcTo(lx, botY, lx, botY - rb, rb);
  ctx.lineTo(lx, topY + rt);
  ctx.arcTo(lx, topY, lx + rt, topY, rt);
  ctx.closePath();
}

function t3pDrawScaleTicks(ctx, vState, curFill) {
  const dark = Boolean(vState.isDark);
  const tickX = T3P_GEO.CX - T3P_GEO.R_OUT - 1.5;
  const chH = T3P_GEO.CH_BOT - T3P_GEO.CH_TOP;
  const crit = Boolean(vState.critical);
  const comp = Boolean(vState.compacting);
  const tone = vState.accentTone || "cobalt";

  const activePalette = {
    cobalt: dark ? ["#2A6EE8", "#3186FF", "#5CC6FC"] : ["#1D4ED8", "#2563EB", "#0284C7"],
    platinum: dark ? ["#047857", "#10B981", "#6EE7B7"] : ["#047857", "#059669", "#10B981"],
    indigo: dark ? ["#3730A3", "#6366F1", "#A5B4FC"] : ["#312E81", "#4F46E5", "#6366F1"],
    iris: dark ? ["#6D28D9", "#8B5CF6", "#D8B4FE"] : ["#5B21B6", "#7C3AED", "#A855F7"],
    amber: dark ? ["#9A3412", "#F97316", "#FDBA74"] : ["#C2410C", "#EA580C", "#FB923C"],
    mono: dark ? ["#71717A", "#A1A1AA", "#E4E4E7"] : ["#3F3F46", "#52525B", "#71717A"],
  };
  const cols = activePalette[tone] || activePalette.cobalt;

  ctx.save();
  ctx.font = '600 7.5px "Cascadia Code", Consolas, ui-monospace, monospace';
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";

  // Fine minor ticks on left outside wall
  for (const frac of [0.125, 0.375, 0.625, 0.875]) {
    const ty = Math.round(T3P_GEO.CH_BOT - frac * chH);
    ctx.fillStyle = dark ? "rgba(182, 196, 220, 0.24)" : "rgba(51, 65, 85, 0.24)";
    ctx.fillRect(tickX - 2.2, ty - 0.4, 2.2, 0.85);
  }

  // Crimson guard threshold position (skip coincident major tick to prevent label collision at 75%)
  const cPct = Number.isFinite(vState.compactPct) ? vState.compactPct / 100 : -1;
  const hasGuardLine = cPct > 0.05 && cPct < 0.99;

  // Adaptive major percentage ticks: 25% / 50% / 75% (cleanly right-aligned outside left wall)
  const fracs = [0.25, 0.5, 0.75];
  for (let i = 0; i < fracs.length; i += 1) {
    const frac = fracs[i];
    if (hasGuardLine && Math.abs(frac - cPct) < 0.045) continue;
    const ty = Math.round(T3P_GEO.CH_BOT - frac * chH);
    const reached = Boolean(vState.hasData) && curFill >= frac - 0.012;
    ctx.fillStyle = reached
      ? comp
        ? "#A78BFA"
        : crit
        ? dark ? "#FB7185" : "#E11D48"
        : cols[i]
      : dark ? "rgba(176, 194, 224, 0.36)" : "rgba(51, 65, 85, 0.40)";
    ctx.fillRect(tickX - 2.7, ty - 0.55, 2.7, 1.1);
    ctx.fillStyle = reached
      ? dark ? "rgba(232, 238, 250, 0.94)" : "rgba(28, 30, 38, 0.92)"
      : dark ? "rgba(164, 174, 194, 0.68)" : "rgba(71, 80, 97, 0.70)";
    ctx.fillText(`${Math.round(frac * 100)}%`, tickX - 3.6, ty + 0.3);
  }

  // Crimson guard threshold label & notch (tracks user guardThreshold or host compactPct)
  if (hasGuardLine) {
    const cy = Math.round(T3P_GEO.CH_BOT - cPct * chH);
    const guardCol = dark ? "#FB7185" : "#C81E48";
    ctx.fillStyle = guardCol;
    ctx.fillRect(tickX - 3.0, cy - 0.65, 3.0, 1.3);
    ctx.font = '700 7.7px "Cascadia Code", Consolas, ui-monospace, monospace';
    ctx.fillText(`${Math.round(cPct * 100)}%`, tickX - 3.6, cy + 0.2);
  }

  ctx.restore();
}

function t3pDrawHero2DFallback(ctx, simState, vState, timeSec) {
  const dark = Boolean(vState.isDark);
  const cx = T3P_GEO.CX;
  const chH = T3P_GEO.CH_BOT - T3P_GEO.CH_TOP;
  const fill = vState.hasData ? t3pClamp(simState.level, 0.05, 0.98) : 0.065;
  const surfY = T3P_GEO.CH_BOT - fill * chH;
  const crit = Boolean(vState.critical);
  const comp = Boolean(vState.compacting);

  ctx.save();
  ctx.clearRect(0, 0, T3P_GEO.W, T3P_GEO.H);

  // Outer cast shadow & colored caustic beneath flat crystal base
  ctx.save();
  const shGrad = ctx.createRadialGradient(cx, T3P_GEO.FLOOR_OUT + 5, 2, cx, T3P_GEO.FLOOR_OUT + 5, 24);
  shGrad.addColorStop(0, dark ? "rgba(0,0,0,0.60)" : "rgba(71,80,97,0.22)");
  shGrad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = shGrad;
  ctx.beginPath();
  ctx.ellipse(cx, T3P_GEO.FLOOR_OUT + 5, 24, 5.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Outer flat-bottom crystal tumbler shell
  t3pTraceTumbler2D(ctx, cx, T3P_GEO.R_OUT, T3P_GEO.TOP_OUT, T3P_GEO.FLOOR_OUT, T3P_GEO.RC_TOP_OUT, T3P_GEO.RC_BOT_OUT);
  ctx.fillStyle = dark ? "rgba(18, 22, 34, 0.42)" : "rgba(232, 237, 246, 0.56)";
  ctx.fill();

  // Heavy solid crystal floor slab (10.5px)
  ctx.save();
  t3pTraceTumbler2D(ctx, cx, T3P_GEO.R_OUT, T3P_GEO.TOP_OUT, T3P_GEO.FLOOR_OUT, T3P_GEO.RC_TOP_OUT, T3P_GEO.RC_BOT_OUT);
  ctx.clip();
  const slabGrad = ctx.createLinearGradient(cx, T3P_GEO.FLOOR_IN, cx, T3P_GEO.FLOOR_OUT);
  slabGrad.addColorStop(0, dark ? "rgba(148,163,184,0.34)" : "rgba(148,163,184,0.30)");
  slabGrad.addColorStop(0.55, dark ? "rgba(255,255,255,0.22)" : "rgba(255,255,255,0.82)");
  slabGrad.addColorStop(1, dark ? "rgba(100,116,139,0.26)" : "rgba(148,163,184,0.36)");
  ctx.fillStyle = slabGrad;
  ctx.fillRect(cx - T3P_GEO.R_OUT, T3P_GEO.FLOOR_IN, T3P_GEO.R_OUT * 2, T3P_GEO.FLOOR_OUT - T3P_GEO.FLOOR_IN);
  ctx.strokeStyle = dark ? "rgba(255,255,255,0.68)" : "rgba(255,255,255,0.92)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx - T3P_GEO.R_IN + 2, T3P_GEO.FLOOR_OUT - 2.0);
  ctx.lineTo(cx + T3P_GEO.R_IN - 2, T3P_GEO.FLOOR_OUT - 2.0);
  ctx.stroke();
  ctx.restore();

  // Clip liquid inside inner cavity
  ctx.save();
  t3pTraceTumbler2D(ctx, cx, T3P_GEO.R_IN, T3P_GEO.TOP_IN, T3P_GEO.FLOOR_IN, T3P_GEO.RC_TOP_IN, T3P_GEO.RC_BOT_IN);
  ctx.clip();

  if (vState.hasData) {
    const grad = ctx.createLinearGradient(cx, T3P_GEO.FLOOR_IN, cx, surfY);
    if (comp) {
      grad.addColorStop(0, "#2E1065");
      grad.addColorStop(0.5, "#6D28D9");
      grad.addColorStop(1, "#C4B5FD");
    } else if (crit) {
      grad.addColorStop(0, "#881337");
      grad.addColorStop(0.45, "#BE123C");
      grad.addColorStop(0.85, "#F43F5E");
      grad.addColorStop(1, "#FDA4AF");
    } else {
      const tone = vState.accentTone || "cobalt";
      const pal2d = {
        cobalt: dark
          ? ["#1E40AF", "#2563EB", "#3B82F6", "#60A5FA"]
          : ["#1D4ED8", "#2563EB", "#0284C7", "#38BDF8"],
        amber: dark
          ? ["#9A3412", "#EA580C", "#F97316", "#FDBA74"]
          : ["#C2410C", "#EA580C", "#F97316", "#FB923C"],
        platinum: dark
          ? ["#065F46", "#059669", "#10B981", "#6EE7B7"]
          : ["#047857", "#059669", "#10B981", "#34D399"],
        iris: dark
          ? ["#4C1D95", "#7C3AED", "#8B5CF6", "#D8B4FE"]
          : ["#5B21B6", "#7C3AED", "#A855F7", "#C084FC"],
        indigo: dark
          ? ["#312E81", "#4338CA", "#6366F1", "#A5B4FC"]
          : ["#312E81", "#4F46E5", "#6366F1", "#818CF8"],
        mono: dark
          ? ["#3F3F46", "#71717A", "#A1A1AA", "#E4E4E7"]
          : ["#3F3F46", "#52525B", "#71717A", "#A1A1AA"],
      };
      const stops = pal2d[tone] || pal2d.cobalt;
      grad.addColorStop(0, stops[0]);
      grad.addColorStop(0.45, stops[1]);
      grad.addColorStop(0.82, stops[2]);
      grad.addColorStop(1, stops[3]);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(cx - T3P_GEO.R_IN, surfY, T3P_GEO.R_IN * 2, T3P_GEO.FLOOR_IN - surfY + 2);

    // Cylindrical specular shading
    const cyl = ctx.createLinearGradient(cx - T3P_GEO.R_IN, 0, cx + T3P_GEO.R_IN, 0);
    cyl.addColorStop(0, "rgba(0,0,0,0.28)");
    cyl.addColorStop(0.32, "rgba(255,255,255,0.12)");
    cyl.addColorStop(0.52, "rgba(255,255,255,0.20)");
    cyl.addColorStop(1, "rgba(0,0,0,0.30)");
    ctx.fillStyle = cyl;
    ctx.fillRect(cx - T3P_GEO.R_IN, surfY, T3P_GEO.R_IN * 2, T3P_GEO.FLOOR_IN - surfY + 2);

    // Ion dots
    ctx.fillStyle = dark ? "rgba(200, 232, 255, 0.56)" : "rgba(255,255,255,0.72)";
    for (let i = 0; i < 14; i += 1) {
      const px = cx - 12 + ((i * 19 + 7) % 24);
      const py = surfY + 8 + ((i * 29 + timeSec * 8) % Math.max(12, T3P_GEO.FLOOR_IN - surfY - 12));
      ctx.beginPath();
      ctx.arc(px, py, 0.85, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3D elliptical meniscus
    const menColors = {
      cobalt: "rgba(96,165,250,0.62)",
      amber: "rgba(251,146,60,0.64)",
      platinum: "rgba(52,211,153,0.64)",
      iris: "rgba(192,132,252,0.64)",
      indigo: "rgba(129,140,248,0.64)",
      mono: "rgba(161,161,170,0.58)",
    };
    ctx.fillStyle = comp ? "rgba(196,181,253,0.6)" : crit ? "rgba(253,164,175,0.64)" : (menColors[vState.accentTone || "cobalt"] || menColors.cobalt);
    ctx.beginPath();
    ctx.ellipse(cx, surfY, T3P_GEO.R_IN - 0.5, 3.4, simState.tiltAngle || 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = comp ? "#EDE9FE" : crit ? "#FFE4E6" : "#E0F2FE";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(cx, surfY, T3P_GEO.R_IN - 0.5, 3.4, simState.tiltAngle || 0, 0, Math.PI);
    ctx.stroke();

    // Ghost draft ellipse
    if (vState.draftFill !== null && vState.draftFill > fill + 0.008) {
      const gY = T3P_GEO.CH_BOT - t3pClamp(vState.draftFill, 0.06, 0.985) * chH;
      ctx.save();
      ctx.setLineDash([3, 2]);
      ctx.strokeStyle = dark ? "#7DD3FC" : "#0284C7";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(cx, gY, T3P_GEO.R_IN - 0.8, 3.0, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  } else {
    ctx.fillStyle = dark ? "rgba(100,116,139,0.22)" : "rgba(148,163,184,0.22)";
    ctx.fillRect(cx - T3P_GEO.R_IN, surfY, T3P_GEO.R_IN * 2, T3P_GEO.FLOOR_IN - surfY + 2);
  }

  // Crimson guard dashed line inside cavity
  const cPct = Number.isFinite(vState.compactPct) ? vState.compactPct / 100 : -1;
  if (cPct > 0.05 && cPct < 0.99) {
    const gy = T3P_GEO.CH_BOT - cPct * chH;
    ctx.save();
    ctx.setLineDash([3, 2.5]);
    ctx.strokeStyle = dark ? "#FB7185" : "#C81E48";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(cx - T3P_GEO.R_IN + 1, gy);
    ctx.lineTo(cx + T3P_GEO.R_IN - 1, gy);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // Glass reflection rod + outer rim
  ctx.fillStyle = dark ? "rgba(210, 232, 255, 0.34)" : "rgba(255,255,255,0.72)";
  ctx.fillRect(cx - T3P_GEO.R_OUT * 0.72, T3P_GEO.TOP_OUT + 10, 1.0, T3P_GEO.FLOOR_OUT - T3P_GEO.TOP_OUT - 22);

  t3pTraceTumbler2D(ctx, cx, T3P_GEO.R_OUT, T3P_GEO.TOP_OUT, T3P_GEO.FLOOR_OUT, T3P_GEO.RC_TOP_OUT, T3P_GEO.RC_BOT_OUT);
  ctx.strokeStyle = dark ? "rgba(176, 206, 248, 0.65)" : "rgba(71, 85, 105, 0.56)";
  ctx.lineWidth = 1.15;
  ctx.stroke();
  ctx.restore();

  t3pDrawScaleTicks(ctx, vState, fill);
}

function t3pMountOpticalVial(canvas, mountOpts) {
  let glState = null;
  let glLost = false;
  let lostNotified = false;
  let ctx2d = null;
  let scaleCanvas = null;
  let scaleCtx = null;
  let lastScaleSig = "";
  const force2d = Boolean(mountOpts && mountOpts.force2d);
  const onContextLost = mountOpts && typeof mountOpts.onContextLost === "function" ? mountOpts.onContextLost : null;
  let baseCssW = mountOpts && Number(mountOpts.cssW) > 0 ? Number(mountOpts.cssW) : T3P_GEO.W;
  let baseCssH = mountOpts && Number(mountOpts.cssH) > 0 ? Number(mountOpts.cssH) : T3P_GEO.H;

  const waveTexBuf = new Uint8Array(24 * 4);
  const dropArr = new Float32Array(16);
  const bubArr = new Float32Array(32);
  const bubShapeArr = new Float32Array(16);

  const makeTex = (gl, unit, filter) => {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  };

  const initGL = () => {
    if (!canvas || typeof canvas.getContext !== "function") return null;
    try {
      const gl = canvas.getContext("webgl2", {
        alpha: true,
        antialias: true,
        premultipliedAlpha: true,
        preserveDrawingBuffer: true,
      });
      if (!gl || gl.isContextLost()) return null;
      const prog = t3pCompileShaderProgram(gl, T3P_VERT_SRC, T3P_FRAG_SRC);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const locPos = gl.getAttribLocation(prog, "a_pos");
      gl.enableVertexAttribArray(locPos);
      gl.vertexAttribPointer(locPos, 2, gl.FLOAT, false, 0, 0);
      gl.useProgram(prog);

      const waveTex = makeTex(gl, 0, gl.NEAREST);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 24, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(24 * 4));
      const scaleTex = makeTex(gl, 1, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));

      const ul = (n) => gl.getUniformLocation(prog, n);
      gl.uniform1i(ul("u_waveTex"), 0);
      gl.uniform1i(ul("u_scaleTex"), 1);

      const u = {};
      for (const k of [
        "res", "time", "dark", "hasData", "fill", "draftFill", "draftFocus",
        "tilt", "tiltTrig", "accent", "critical", "compacting", "pendant",
        "wetL", "wetR", "hoverSlice", "ratios", "squeeze", "compactPct",
        "parallax", "ripple", "drops", "bubbles", "bubShape",
      ]) {
        u[k] = ul("u_" + k);
      }

      scaleCanvas = document.createElement("canvas");
      scaleCtx = scaleCanvas.getContext("2d");
      return { gl, prog, buf, waveTex, scaleTex, u };
    } catch {
      return null;
    }
  };

  const onLost = (ev) => {
    ev.preventDefault();
    glLost = true;
    glState = null;
    lastScaleSig = "";
    canvas.setAttribute("data-t3p-renderer", "2d");
    if (!lostNotified && onContextLost) {
      lostNotified = true;
      try { onContextLost(); } catch {}
    }
  };

  glState = force2d ? null : initGL();
  if (glState) {
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.setAttribute("data-t3p-renderer", "webgl2");
  } else {
    try { ctx2d = canvas.getContext("2d"); } catch { ctx2d = null; }
    // A canvas that has already acquired WebGL cannot be converted to a 2D canvas.
    if (!ctx2d && !force2d && onContextLost) {
      lostNotified = true;
      onContextLost();
    }
    canvas.setAttribute("data-t3p-renderer", ctx2d ? "2d" : "unavailable");
  }

  return {
    getRendererMode() {
      return glState && !glLost ? "webgl2" : "2d";
    },
    render(simState, vState) {
      const dpr = Math.min(2, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1);
      const cssW = vState && Number(vState.cssW) > 0 ? Number(vState.cssW) : baseCssW;
      const cssH = vState && Number(vState.cssH) > 0 ? Number(vState.cssH) : baseCssH;
      const targetW = Math.round(cssW * dpr);
      const targetH = Math.round(cssH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
        lastScaleSig = "";
      }

      const curFill = vState.hasData ? t3pClamp(simState.level, 0.05, 0.98) : 0.065;
      const alive = glState && !glLost && (typeof glState.gl.isContextLost !== "function" || !glState.gl.isContextLost());

      if (alive) {
        const { gl, prog, waveTex, scaleTex, u } = glState;
        gl.viewport(0, 0, targetW, targetH);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(prog);

        // Upload 24-node shallow-water heightfield as RG 16-bit texture
        const hArr = simState.heights || [];
        const cols = hArr.length || 24;
        for (let j = 0; j < 24; j += 1) {
          const srcIdx = Math.min(cols - 1, Math.round((j / 23) * (cols - 1)));
          const dispPx = (Number(hArr[srcIdx]) || 0) * 18.0; // scale normalized height into logical px
          const q = Math.round(t3pClamp((dispPx + 16) / 32, 0, 1) * 65535);
          const off = j * 4;
          waveTexBuf[off] = (q >> 8) & 255;
          waveTexBuf[off + 1] = q & 255;
          waveTexBuf[off + 2] = 0;
          waveTexBuf[off + 3] = 255;
        }
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, waveTex);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 24, 1, gl.RGBA, gl.UNSIGNED_BYTE, waveTexBuf);

        // Rebuild scale ticks texture only when visual signature changes
        const reachedBits = `${curFill >= 0.238 ? 1 : 0}${curFill >= 0.488 ? 1 : 0}${curFill >= 0.738 ? 1 : 0}`;
        const sig = `${vState.isDark ? 1 : 0}|${vState.accentTone}|${vState.critical ? 1 : 0}|${vState.compacting ? 1 : 0}|${vState.hasData ? 1 : 0}|${vState.maxTokens}|${vState.compactPct}|${reachedBits}|${targetW}x${targetH}`;
        if (sig !== lastScaleSig && scaleCanvas && scaleCtx) {
          if (scaleCanvas.width !== targetW || scaleCanvas.height !== targetH) {
            scaleCanvas.width = targetW;
            scaleCanvas.height = targetH;
          }
          scaleCtx.setTransform(targetW / T3P_GEO.W, 0, 0, targetH / T3P_GEO.H, 0, 0);
          scaleCtx.clearRect(0, 0, T3P_GEO.W, T3P_GEO.H);
          t3pDrawScaleTicks(scaleCtx, vState, curFill);
          gl.activeTexture(gl.TEXTURE1);
          gl.bindTexture(gl.TEXTURE_2D, scaleTex);
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, scaleCanvas);
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
          lastScaleSig = sig;
        }

        dropArr.fill(0);
        const drops = simState.droplets || [];
        for (let i = 0; i < Math.min(4, drops.length); i += 1) {
          const d = drops[i];
          dropArr[i * 4] = ((Number(d.x) || 0.5) - 0.5) * T3P_GEO.R_IN * 1.65;
          dropArr[i * 4 + 1] = T3P_GEO.TOP_IN + (Number(d.y) || 0) * (T3P_GEO.FLOOR_IN - T3P_GEO.TOP_IN);
          dropArr[i * 4 + 2] = 2.1;
          dropArr[i * 4 + 3] = 1.0;
        }

        bubArr.fill(0);
        bubShapeArr.fill(1);
        const bubs = simState.bubbles || [];
        for (let i = 0; i < Math.min(8, bubs.length); i += 1) {
          const b = bubs[i];
          bubArr[i * 4] = ((Number(b.x) || 0.5) - 0.5) * T3P_GEO.R_IN * 1.65;
          bubArr[i * 4 + 1] = T3P_GEO.TOP_IN + (Number(b.y) || 0.8) * (T3P_GEO.FLOOR_IN - T3P_GEO.TOP_IN);
          bubArr[i * 4 + 2] = Math.max(0.85, (Number(b.r) || 0.03) * 38.0);
          bubArr[i * 4 + 3] = Number(b.alpha) || 0.7;
          bubShapeArr[i * 2] = 1.0 + 0.14 * Math.sin((Number(b.wobble) || 0) * 2.0);
        }

        const tilt = Number(simState.tiltAngle) || 0;
        const ratios = Array.isArray(vState.ratios) ? vState.ratios : [0.3, 0.5, 0.2];
        gl.uniform2f(u.res, targetW, targetH);
        gl.uniform1f(u.time, Number(simState.clock) || 0);
        gl.uniform1f(u.dark, vState.isDark ? 1.0 : 0.0);
        gl.uniform1f(u.hasData, vState.hasData ? 1.0 : 0.0);
        gl.uniform1f(u.fill, curFill);
        gl.uniform1f(u.draftFill, vState.draftFill !== null && vState.draftFill !== undefined ? vState.draftFill : -1.0);
        gl.uniform1f(u.draftFocus, vState.draftFocus ? 1.0 : 0.0);
        gl.uniform1f(u.tilt, tilt);
        gl.uniform3f(u.tiltTrig, Math.cos(tilt), Math.sin(tilt), Math.tan(tilt));
        gl.uniform1f(u.accent, t3pAccentId(vState.accentTone));
        gl.uniform1f(u.critical, vState.critical ? 1.0 : 0.0);
        gl.uniform1f(u.compacting, vState.compacting ? 1.0 : 0.0);
        gl.uniform1f(u.pendant, Number(simState.pendantProgress) || 0);
        gl.uniform1f(u.wetL, (Number(simState.wetLeft) || 0) * 4.5);
        gl.uniform1f(u.wetR, (Number(simState.wetRight) || 0) * 4.5);
        gl.uniform1f(u.hoverSlice, typeof vState.hoverSliceIndex === "number" ? vState.hoverSliceIndex : -1.0);
        gl.uniform3f(u.ratios, Number(ratios[0]) || 0, Number(ratios[1]) || 0, Number(ratios[2]) || 0);
        gl.uniform1f(u.squeeze, Number(simState.squeeze) || 0);
        gl.uniform1f(u.compactPct, Number.isFinite(vState.compactPct) ? vState.compactPct / 100 : -1.0);
        gl.uniform2f(u.parallax, Number(vState.parallaxX) || 0, Number(vState.parallaxY) || 0);
        gl.uniform2f(u.ripple, Number(simState.rippleX) || 0, simState.rippleAge !== undefined ? Number(simState.rippleAge) : 1.0);
        gl.uniform4fv(u.drops, dropArr);
        gl.uniform4fv(u.bubbles, bubArr);
        gl.uniform2fv(u.bubShape, bubShapeArr);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      } else if (ctx2d) {
        ctx2d.setTransform(targetW / T3P_GEO.W, 0, 0, targetH / T3P_GEO.H, 0, 0);
        t3pDrawHero2DFallback(ctx2d, simState, vState, Number(simState.clock) || 0);
      }
    },
    dispose() {
      canvas.removeEventListener("webglcontextlost", onLost);
      if (glState) {
        const { gl, prog, buf, waveTex, scaleTex } = glState;
        try {
          if (waveTex) gl.deleteTexture(waveTex);
          if (scaleTex) gl.deleteTexture(scaleTex);
          gl.deleteProgram(prog);
          gl.deleteBuffer(buf);
          // T3 can keep the settings panel mounted while hidden. Releasing a live canvas
          // would make the next mount inherit an unusable context and a broken-image icon.
          if (!canvas.isConnected) gl.getExtension("WEBGL_lose_context")?.loseContext();
        } catch {}
        glState = null;
      }
      if (scaleCanvas) {
        scaleCanvas.width = 0;
        scaleCanvas.height = 0;
        scaleCanvas = null;
        scaleCtx = null;
      }
      ctx2d = null;
    },
  };
}

// ---------- V4 Three Sleek Mini Optical Toolbar Renderers (capsule / tube / ring) ----------
function t3pMiniColors(dark, crit, comp, hasData, tone) {
  if (!hasData) {
    return dark
      ? ["rgba(113,113,122,0.34)", "rgba(161,161,170,0.22)", "rgba(212,216,226,0.34)", "rgba(228,228,231,0.42)"]
      : ["rgba(161,161,170,0.32)", "rgba(113,113,122,0.20)", "rgba(24,24,27,0.22)", "rgba(113,113,122,0.38)"];
  }
  if (comp) return ["#4C1D95", "#C4B5FD", "rgba(196,181,253,0.8)", "#EDE9FE"];
  if (crit) return ["#BE123C", "#FB7185", dark ? "rgba(251,113,133,0.86)" : "rgba(225,29,72,0.80)", "#FFE4E6"];
  if (tone === "platinum") return dark ? ["#065F46", "#6EE7B7", "rgba(52,211,153,0.78)", "#D1FAE5"] : ["#047857", "#10B981", "rgba(5,150,105,0.60)", "#FFFFFF"];
  if (tone === "indigo") return dark ? ["#1E2F8A", "#A5B4FC", "rgba(165,180,252,0.76)", "#E0E7FF"] : ["#1E3A8A", "#4F46E5", "rgba(55,48,163,0.56)", "#FFFFFF"];
  if (tone === "iris") return ["#6D28D9", "#D8B4FE", "rgba(192,132,252,0.82)", "#F3E8FF"];
  if (tone === "amber") return dark ? ["#9A3412", "#FDBA74", "rgba(249,115,22,0.82)", "#FFEDD5"] : ["#C2410C", "#FB923C", "rgba(234,88,12,0.70)", "#FFFFFF"];
  if (tone === "mono") return dark ? ["#3F3F46", "#E4E4E7", "rgba(228,228,231,0.62)", "#F8FAFC"] : ["#334155", "#64748B", "rgba(51,65,85,0.5)", "#FFFFFF"];
  return dark
    ? ["#153184", "#67E8F9", "rgba(125,211,252,0.76)", "#E0F2FE"]
    : ["#1D4ED8", "#0EA5E9", "rgba(37,99,235,0.54)", "#FFFFFF"];
}

function t3pDrawMiniVial(canvas, simState, vState) {
  if (!canvas) return;
  const style = vState.vialStyle === "capsule" ? "capsule" : vState.vialStyle === "ring" ? "ring" : "tube";
  const cssW = style === "capsule" ? 22 : style === "ring" ? 16 : 16;
  const cssH = style === "capsule" ? 7 : style === "ring" ? 16 : 22;
  const dpr = Math.min(2, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1);
  const tw = Math.round(cssW * dpr);
  const th = Math.round(cssH * dpr);
  if (canvas.width !== tw || canvas.height !== th) {
    canvas.width = tw;
    canvas.height = th;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);

  const dark = Boolean(vState.isDark);
  const crit = Boolean(vState.critical);
  const comp = Boolean(vState.compacting);
  const hasData = Boolean(vState.hasData);
  const tone = vState.accentTone || "cobalt";
  const [cDeep, cTop, cRim, cLip] = t3pMiniColors(dark, crit, comp, hasData, tone);
  const lvl = hasData ? t3pClamp(simState.level, 0.08, 0.98) : 0.1;

  const traceRR = (x, y, w, h, rad) => {
    const cr = Math.min(rad, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + cr, y);
    ctx.lineTo(x + w - cr, y);
    ctx.arcTo(x + w, y, x + w, y + cr, cr);
    ctx.lineTo(x + w, y + h - cr);
    ctx.arcTo(x + w, y + h, x + w - cr, y + h, cr);
    ctx.lineTo(x + cr, y + h);
    ctx.arcTo(x, y + h, x, y + h - cr, cr);
    ctx.lineTo(x, y + cr);
    ctx.arcTo(x, y, x + cr, y, cr);
    ctx.closePath();
  };

  if (style === "capsule") {
    const px = 1;
    const py = 0.5;
    const pw = 20;
    const ph = 6;
    traceRR(px, py, pw, ph, ph * 0.5);
    ctx.fillStyle = dark ? "rgba(15, 22, 38, 0.44)" : "rgba(24, 24, 27, 0.08)";
    ctx.fill();

    ctx.save();
    traceRR(px + 0.45, py + 0.45, pw - 0.9, ph - 0.9, (ph - 0.9) * 0.5);
    ctx.clip();
    const fillW = Math.max(2.0, (pw - 0.9) * lvl);
    const liveWave = vState.working && hasData ? Math.sin((simState.clock || 0) * 4.5) * 0.45 : 0;
    const slant = Math.tan(simState.tiltAngle || 0) * 1.6 + liveWave;
    const g = ctx.createLinearGradient(px, 0, px + fillW, 0);
    g.addColorStop(0, cDeep);
    g.addColorStop(1, cTop);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + 0.45 + fillW + slant, py);
    ctx.quadraticCurveTo(px + 0.45 + fillW - 0.35, py + ph * 0.5, px + 0.45 + fillW - slant, py + ph);
    ctx.lineTo(px, py + ph);
    ctx.closePath();
    ctx.fill();
    if (vState.working && hasData) {
      const shPos = (((simState.clock || 0) * 10) % (fillW + 6)) - 3;
      const sg = ctx.createLinearGradient(px + shPos - 2.5, 0, px + shPos + 2.5, 0);
      sg.addColorStop(0, "rgba(255,255,255,0)");
      sg.addColorStop(0.5, "rgba(255,255,255,0.28)");
      sg.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = sg;
      ctx.fillRect(px, py, fillW, ph);
    }
    ctx.fillStyle = dark ? "rgba(255,255,255,0.22)" : "rgba(255,255,255,0.45)";
    ctx.fillRect(px + 2, py + 0.8, pw - 4, 0.7);
    ctx.restore();

    traceRR(px, py, pw, ph, ph * 0.5);
    ctx.strokeStyle = crit || comp
      ? cRim
      : dark
      ? "rgba(255,255,255,0.18)"
      : "rgba(24,24,27,0.16)";
    ctx.lineWidth = 0.65;
    ctx.stroke();
    return;
  }

  if (style === "ring") {
    const cx = 8;
    const cy = 8;
    const rad = 5.8;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.strokeStyle = dark ? "rgba(255,255,255,0.18)" : "rgba(24,24,27,0.16)";
    ctx.lineWidth = 2.1;
    ctx.stroke();

    if (hasData) {
      const a0 = -Math.PI * 0.5;
      const a1 = a0 + Math.PI * 2 * lvl;
      const g = ctx.createLinearGradient(0, cy - rad, cssW, cy + rad);
      g.addColorStop(0, cTop);
      g.addColorStop(1, cDeep);
      ctx.beginPath();
      ctx.arc(cx, cy, rad, a0, a1);
      ctx.strokeStyle = g;
      ctx.lineWidth = 2.1;
      ctx.lineCap = "round";
      ctx.stroke();
    }
    return;
  }

  // "tube" (default Scheme-A flat-bottom thick-base micro crystal cup: 16x22, bright even at 5%-12%)
  const px = 1.6;
  const py = 1.0;
  const pw = 12.8;
  const ph = 20.0;
  const rTop = 2.2;
  const rBot = 2.5;
  const footH = 1.4;
  const traceCup = (x, y, w, h, rt, rb) => {
    ctx.beginPath();
    ctx.moveTo(x + rt, y);
    ctx.lineTo(x + w - rt, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rt);
    ctx.lineTo(x + w, y + h - rb);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rb, y + h);
    ctx.lineTo(x + rb, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rb);
    ctx.lineTo(x, y + rt);
    ctx.quadraticCurveTo(x, y, x + rt, y);
    ctx.closePath();
  };

  traceCup(px, py, pw, ph, rTop, rBot);
  ctx.fillStyle = dark ? "rgba(255, 255, 255, 0.08)" : "rgba(15, 23, 42, 0.06)";
  ctx.fill();

  ctx.save();
  traceCup(px + 0.7, py + 0.7, pw - 1.4, ph - 1.4 - footH, 1.5, 1.3);
  ctx.clip();
  const cavBot = py + ph - 0.7 - footH;
  // Minimum visible jewel meniscus filament so low levels (5%..12%) stay clearly readable.
  const visLvl = hasData ? Math.max(0.18, lvl) : 0.14;
  const surfY = cavBot - 0.35 - visLvl * (ph - 2.6 - footH);
  const waveOsc = vState.working && hasData ? Math.sin((simState.clock || 0) * 4.2) * 0.48 : 0;
  const slope = Math.tan(simState.tiltAngle || 0) * 2.2 + waveOsc;
  const grad = ctx.createLinearGradient(0, cavBot, 0, surfY - 1.4);
  grad.addColorStop(0, cDeep);
  grad.addColorStop(1, cTop);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(px, cavBot + 1);
  ctx.lineTo(px, surfY - slope);
  ctx.quadraticCurveTo(px + pw * 0.5, surfY + 0.75, px + pw, surfY + slope);
  ctx.lineTo(px + pw, cavBot + 1);
  ctx.closePath();
  ctx.fill();

  if (hasData) {
    ctx.fillStyle = cLip;
    ctx.globalAlpha = dark ? 0.68 : 0.76;
    ctx.beginPath();
    ctx.ellipse(px + pw * 0.5, surfY + 0.05, pw * 0.43, 1.15, (simState.tiltAngle || 0) * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.strokeStyle = "rgba(255,255,255,0.92)";
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(px + 0.6, surfY - slope);
    ctx.quadraticCurveTo(px + pw * 0.5, surfY + 0.75, px + pw - 0.6, surfY + slope);
    ctx.stroke();

    if (lvl > 0.24) {
      const colSpan = Math.max(2.0, cavBot - 1.0 - surfY);
      const t = simState.clock || 0;
      const b1y = surfY + 1.4 + ((t * 4.8 + 0.22 * colSpan) % colSpan);
      ctx.fillStyle = dark ? "rgba(255,255,255,0.68)" : "rgba(255,255,255,0.86)";
      ctx.beginPath();
      ctx.arc(px + pw * 0.38, b1y, 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = dark ? "rgba(255,255,255,0.34)" : "rgba(255,255,255,0.82)";
  ctx.fillRect(px + 1.7, py + 2.2, 1.05, ph - 4.8 - footH);
  ctx.restore();

  // Prismatic thick refracted flat glass base slab at bottom of micro-cup
  ctx.save();
  traceCup(px + 0.7, py + ph - footH - 0.45, pw - 1.4, footH, 0.5, 1.6);
  const footGrad = ctx.createLinearGradient(px, py + ph - footH, px + pw, py + ph);
  footGrad.addColorStop(0, cTop);
  footGrad.addColorStop(0.5, dark ? "rgba(226, 232, 240, 0.38)" : "rgba(255, 255, 255, 0.88)");
  footGrad.addColorStop(1, cTop);
  ctx.globalAlpha = dark ? 0.55 : 0.46;
  ctx.fillStyle = footGrad;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = dark ? "rgba(255, 255, 255, 0.62)" : "rgba(255, 255, 255, 0.96)";
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(px + 1.9, py + ph - 0.9);
  ctx.lineTo(px + pw - 1.9, py + ph - 0.9);
  ctx.stroke();
  ctx.restore();

  // Open-rim top horizontal glass sheen
  ctx.strokeStyle = dark ? "rgba(255, 255, 255, 0.54)" : "rgba(255, 255, 255, 0.88)";
  ctx.lineWidth = 0.78;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(px + 2.3, py + 0.5);
  ctx.lineTo(px + pw - 2.3, py + 0.5);
  ctx.stroke();

  traceCup(px, py, pw, ph, rTop, rBot);
  ctx.strokeStyle = crit || comp || lvl <= 0.16
    ? cRim
    : dark
    ? "rgba(255,255,255,0.34)"
    : "rgba(15,23,42,0.30)";
  ctx.lineWidth = lvl <= 0.16 ? 1.05 : 0.92;
  ctx.stroke();
}

// ---------- Optional Subtle Composer Optical Prism Rim (Zero T3 DOM Mutation) ----------
function t3pCreateComposerRim(options) {
  const isForbiddenHostBgEl = (node) =>
    Boolean(node && node.matches && node.matches('[data-slot="composer-host"], [data-slot="composer-shell"]'));

  const getComposerEl = () => {
    if (options && typeof options.getComposer === "function") {
      const el = options.getComposer();
      if (el && el.isConnected && !el.closest?.("[data-side-chat-pane]")) {
        if (el.matches?.('[data-chat-composer-main-surface="true"]')) return el;
        const inner = el.querySelector?.('[data-chat-composer-main-surface="true"]');
        if (inner && inner.isConnected) return inner;
        if (!isForbiddenHostBgEl(el)) return el;
      }
    }
    const candidates = document.querySelectorAll('[data-chat-composer-main-surface="true"], .mock-composer');
    for (const c of candidates) {
      if (c && c.isConnected && !c.closest?.("[data-side-chat-pane]")) return c;
    }
    return null;
  };

  const canvas = document.createElement("canvas");
  canvas.setAttribute("data-t3p-prism-rim", "1");
  canvas.setAttribute("aria-hidden", "true");
  Object.assign(canvas.style, {
    position: "fixed",
    pointerEvents: "none",
    zIndex: "31",
    display: "none",
    left: "0px",
    top: "0px",
    width: "0px",
    height: "0px",
  });
  document.body.appendChild(canvas);

  let raf = 0;
  let attachRaf = 0;
  let ro = null;
  let domMo = null;
  let disposed = false;
  let appliedEl = null;
  let ptrX = -9999;
  let ptrY = -9999;
  let phase = 0;
  let lastTs = 0;
  let cachedRect = null;
  let cachedRectAt = 0;
  let state = {
    isDark: true,
    working: false,
    compacting: false,
    critical: false,
    lowQuotaBreath: false,
    accentTone: "cobalt",
    rawAccentTone: "auto",
    rimMode: "ridge",
    intensity: "standard",
    sensitivity: "normal",
  };

  const clearAmbientAttr = (el) => {
    if (!el || !el.removeAttribute) return;
    el.removeAttribute("data-t3p-composer-rim");
    el.removeAttribute("data-t3p-rim-intensity");
    el.removeAttribute("data-t3p-rim-state");
    el.removeAttribute("data-t3p-tone");
    el.style?.removeProperty?.("--t3p-cmx");
    el.style?.removeProperty?.("--t3p-cmy");
  };

  const normRimAttr = (m) =>
    ["silver", "warm-corner", "prism-corner", "horizon-aura", "prism-aura"].includes(m) ? m : "ridge";

  const wantsCornerTrack = () =>
    (state.rimMode === "prism-corner" || state.rimMode === "prism-aura" || state.rimMode === "warm-corner") &&
    state.sensitivity !== "static" &&
    !document.hidden;

  const syncAmbientAttr = () => {
    const el = getComposerEl();
    const prevEl = appliedEl;
    if (appliedEl && appliedEl !== el) {
      clearAmbientAttr(appliedEl);
      appliedEl = null;
    }
    if (!el || isForbiddenHostBgEl(el) || disposed || state.sensitivity === "static" || state.rimMode === "off") {
      if (el) clearAmbientAttr(el);
      appliedEl = null;
      try { ro?.disconnect(); } catch {}
      return;
    }
    const modeAttr = normRimAttr(state.rimMode);
    el.setAttribute("data-t3p-composer-rim", modeAttr);
    el.setAttribute("data-t3p-rim-intensity", state.intensity || "standard");
    el.setAttribute(
      "data-t3p-rim-state",
      state.compacting ? "compacting" : state.critical ? "critical" : state.working ? "working" : "idle"
    );
    const attrTone = modeAttr === "warm-corner" && state.rawAccentTone === "auto" ? "amber" : (state.accentTone || "cobalt");
    el.setAttribute("data-t3p-tone", attrTone);
    if (modeAttr === "prism-corner" || modeAttr === "prism-aura" || modeAttr === "warm-corner") {
      if (!el.style.getPropertyValue("--t3p-cmx")) {
        el.style.setProperty("--t3p-cmx", modeAttr === "warm-corner" ? "90%" : "78%");
        el.style.setProperty("--t3p-cmy", modeAttr === "warm-corner" ? "10%" : "16%");
      }
    } else {
      el.style?.removeProperty?.("--t3p-cmx");
      el.style?.removeProperty?.("--t3p-cmy");
    }
    appliedEl = el;
    if (prevEl !== el) {
      cachedRect = null;
      cachedRectAt = 0;
    }
    if (prevEl !== el && typeof ResizeObserver === "function") {
      try {
        if (!ro) ro = new ResizeObserver(onResize);
        else ro.disconnect();
        ro.observe(el);
      } catch {}
    }
  };

  const paletteStops = () => {
    if (state.compacting) {
      return state.isDark
        ? [[0, "rgba(245,243,255,0.96)"], [0.3, "#A78BFA"], [0.65, "#7C3AED"], [1, "rgba(124,58,237,0)"]]
        : [[0, "#7C3AED"], [0.4, "#9333EA"], [0.75, "#C084FC"], [1, "rgba(192,132,252,0)"]];
    }
    if (state.critical || state.lowQuotaBreath) {
      return state.isDark
        ? [[0, "rgba(255,241,242,0.95)"], [0.28, "#FDA4AF"], [0.62, "#F43F5E"], [1, "rgba(225,29,72,0)"]]
        : [[0, "#BE123C"], [0.35, "#E11D48"], [0.72, "#FB7185"], [1, "rgba(251,113,133,0)"]];
    }
    if (state.rimMode === "silver") {
      return state.isDark
        ? [[0, "rgba(255,255,255,0.98)"], [0.28, "#E2E8F0"], [0.62, "#94A3B8"], [1, "rgba(148,163,184,0)"]]
        : [[0, "rgba(255,255,255,0.98)"], [0.32, "#94A3B8"], [0.68, "#64748B"], [1, "rgba(100,116,139,0)"]];
    }
    if (state.rimMode === "warm-corner" && (state.rawAccentTone === "auto" || state.accentTone === "amber")) {
      return state.isDark
        ? [[0, "rgba(255,247,237,0.96)"], [0.3, "#FDBA74"], [0.68, "#FB923C"], [1, "rgba(251,146,60,0)"]]
        : [[0, "#EA580C"], [0.34, "#FB923C"], [0.7, "#FDBA74"], [1, "rgba(253,186,116,0)"]];
    }
    if (state.accentTone === "platinum") {
      return state.isDark
        ? [[0, "rgba(236,253,245,0.95)"], [0.3, "#6EE7B7"], [0.68, "#10B981"], [1, "rgba(16,185,129,0)"]]
        : [[0, "#047857"], [0.35, "#10B981"], [0.72, "#6EE7B7"], [1, "rgba(110,231,183,0)"]];
    }
    if (state.accentTone === "indigo") {
      return state.isDark
        ? [[0, "rgba(238,242,255,0.95)"], [0.3, "#A5B4FC"], [0.68, "#6366F1"], [1, "rgba(99,102,241,0)"]]
        : [[0, "#312E81"], [0.35, "#4F46E5"], [0.72, "#818CF8"], [1, "rgba(129,140,248,0)"]];
    }
    if (state.accentTone === "iris") {
      return state.isDark
        ? [[0, "rgba(245,243,255,0.96)"], [0.32, "#D8B4FE"], [0.72, "#8B5CF6"], [1, "rgba(139,92,246,0)"]]
        : [[0, "#5B21B6"], [0.35, "#7C3AED"], [0.72, "#C084FC"], [1, "rgba(192,132,252,0)"]];
    }
    if (state.accentTone === "amber") {
      return state.isDark
        ? [[0, "rgba(255,247,237,0.96)"], [0.3, "#FDBA74"], [0.68, "#F97316"], [1, "rgba(249,115,22,0)"]]
        : [[0, "#C2410C"], [0.35, "#EA580C"], [0.72, "#FB923C"], [1, "rgba(251,146,60,0)"]];
    }
    if (state.accentTone === "mono") {
      return state.isDark
        ? [[0, "rgba(248,250,252,0.90)"], [0.35, "#CBD5E1"], [0.75, "#64748B"], [1, "rgba(100,116,139,0)"]]
        : [[0, "#334155"], [0.4, "#64748B"], [0.8, "#94A3B8"], [1, "rgba(148,163,184,0)"]];
    }
    // Unified sapphire brand carrier optical horizon fallback (zero 6-color rainbow)
    return state.isDark
      ? [[0, "rgba(239,246,255,0.95)"], [0.3, "#93C5FD"], [0.68, "#3B82F6"], [1, "rgba(59,130,246,0)"]]
      : [[0, "#1D4ED8"], [0.35, "#2563EB"], [0.72, "#60A5FA"], [1, "rgba(96,165,250,0)"]];
  };

  const clearSleep = () => {
    if (raf) {
      window.cancelAnimationFrame(raf);
      raf = 0;
    }
    if (canvas.width || canvas.height) {
      canvas.width = 0;
      canvas.height = 0;
    }
    canvas.style.display = "none";
  };

  const drawFrame = (ts) => {
    raf = 0;
    if (disposed || document.hidden || state.sensitivity === "static" || state.rimMode === "off") {
      clearSleep();
      return;
    }
    const el = getComposerEl();
    if (!el) {
      clearSleep();
      return;
    }
    if (!appliedEl || !appliedEl.isConnected || el !== appliedEl) {
      syncAmbientAttr();
    }
    const r = el.getBoundingClientRect();
    cachedRect = r;
    cachedRectAt = performance.now ? performance.now() : Date.now();
    if (r.width < 20 || r.height < 20) {
      clearSleep();
      return;
    }

    const dxEdge = ptrX < r.left ? r.left - ptrX : ptrX > r.right ? ptrX - r.right : 0;
    const dyEdge = ptrY < r.top ? r.top - ptrY : ptrY > r.bottom ? ptrY - r.bottom : 0;
    const dist = Math.hypot(dxEdge, dyEdge);
    const activePtr = ptrX > -1000 && dist < 240;
    const ambientOn = Boolean(state.working || state.compacting || state.critical || state.lowQuotaBreath);
    const rm = typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if ((!activePtr && !ambientOn) || rm) {
      clearSleep();
      return;
    }

    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    phase += dt * (state.compacting ? 1.8 : state.working ? 0.72 : 0.55);

    const pad = 6;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cssW = r.width + pad * 2;
    const cssH = r.height + pad * 2;
    const tw = Math.round(cssW * dpr);
    const th = Math.round(cssH * dpr);

    canvas.style.display = "block";
    canvas.style.left = Math.round(r.left - pad) + "px";
    canvas.style.top = Math.round(r.top - pad) + "px";
    canvas.style.width = Math.round(cssW) + "px";
    canvas.style.height = Math.round(cssH) + "px";
    if (canvas.width !== tw || canvas.height !== th) {
      canvas.width = tw;
      canvas.height = th;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    const computedR = parseFloat(window.getComputedStyle(el).borderTopLeftRadius || "16") || 16;
    const stops = paletteStops();
    const trace = (x, y, w, h, rad) => {
      const cr = Math.min(rad, w * 0.5, h * 0.5);
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(x, y, w, h, cr);
        return;
      }
      ctx.moveTo(x + cr, y);
      ctx.lineTo(x + w - cr, y);
      ctx.arcTo(x + w, y, x + w, y + cr, cr);
      ctx.lineTo(x + w, y + h - cr);
      ctx.arcTo(x + w, y + h, x + w - cr, y + h, cr);
      ctx.lineTo(x + cr, y + h);
      ctx.arcTo(x, y + h, x, y + h - cr, cr);
      ctx.lineTo(x, y + cr);
      ctx.arcTo(x, y, x + cr, y, cr);
      ctx.closePath();
    };

    const soft = (state.sensitivity === "soft" ? 0.6 : 1.0) * (state.intensity === "soft" ? 0.62 : state.intensity === "vivid" ? 1.32 : 1.0);
    const bloomW = state.intensity === "vivid" ? 4.8 : state.intensity === "soft" ? 2.6 : 3.4;

    if (activePtr) {
      const lx = t3pClamp(ptrX - (r.left - pad), -40, cssW + 40);
      const ly = t3pClamp(ptrY - (r.top - pad), -40, cssH + 40);
      const rad = Math.max(175, Math.min(265, r.width * 0.36));
      const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, rad);
      for (const [o, c] of stops) g.addColorStop(o, c);
      const core = ctx.createRadialGradient(lx, ly, 0, lx, ly, rad * 0.38);
      core.addColorStop(0, "rgba(255,255,255,0.92)");
      core.addColorStop(0.5, state.isDark ? "rgba(210,235,255,0.44)" : "rgba(14,165,233,0.30)");
      core.addColorStop(1, "rgba(255,255,255,0)");
      const fade = (1 - dist / 240) * soft;

      ctx.save();
      // Restrained outer diffuse optical bloom
      ctx.globalAlpha = Math.min(0.32, (state.isDark ? 0.19 : 0.10) * fade);
      trace(pad + 0.5, pad + 0.5, r.width - 1, r.height - 1, computedR);
      ctx.strokeStyle = g;
      ctx.lineWidth = bloomW;
      ctx.stroke();

      // Razor prismatic refraction spine
      ctx.globalAlpha = Math.min(0.94, (state.isDark ? 0.88 : 0.72) * (0.50 + 0.50 * fade));
      ctx.lineWidth = state.isDark ? 1.3 : 1.2;
      ctx.stroke();

      // Cursor specular hotspot
      ctx.globalAlpha = Math.min(0.84, fade * (state.isDark ? 0.78 : 0.52));
      ctx.strokeStyle = core;
      ctx.lineWidth = 1.05;
      ctx.stroke();
      ctx.restore();
    }

    if (ambientOn) {
      const slowQ = state.lowQuotaBreath && !state.working && !state.compacting && !state.critical;
      const breath = 0.58 + 0.42 * Math.sin(phase * (slowQ ? 1.1 : 1.9));
      const orb1X = pad + r.width * (0.5 + 0.44 * Math.cos(phase));
      const orb1Y = pad + r.height * (0.5 + 0.46 * Math.sin(phase * 0.85));
      const orb2X = pad + r.width * (0.5 - 0.44 * Math.cos(phase));
      const orb2Y = pad + r.height * (0.5 - 0.46 * Math.sin(phase * 0.85));
      const rad = Math.max(135, r.width * 0.30);

      ctx.save();
      for (const [ox, oy, mult] of [[orb1X, orb1Y, 1.0], [orb2X, orb2Y, 0.55]]) {
        const g = ctx.createRadialGradient(ox, oy, 0, ox, oy, rad);
        for (const [o, c] of stops) g.addColorStop(o, c);
        ctx.globalAlpha = Math.min(0.88, (state.compacting ? 0.68 : state.critical ? 0.54 : slowQ ? 0.34 : 0.38) * breath * soft * mult);
        trace(pad + 0.5, pad + 0.5, r.width - 1, r.height - 1, computedR);
        ctx.strokeStyle = g;
        ctx.lineWidth = state.compacting ? 1.35 : 1.15;
        ctx.stroke();
      }
      ctx.restore();

      raf = window.requestAnimationFrame(drawFrame);
    }
  };

  const schedule = () => {
    if (disposed || raf) return;
    const rm = typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (rm || state.sensitivity === "static" || state.rimMode === "off") {
      clearSleep();
      return;
    }
    raf = window.requestAnimationFrame(drawFrame);
  };

  const onMove = (ev) => {
    ptrX = ev.clientX;
    ptrY = ev.clientY;
    const ambientOn = Boolean(state.working || state.compacting || state.critical || state.lowQuotaBreath);
    if (!ambientOn && canvas.style.display === "none") {
      const now = performance.now ? performance.now() : Date.now();
      let r = cachedRect;
      if (!r || now - cachedRectAt > 120) {
        const el = getComposerEl();
        if (!el) return;
        r = el.getBoundingClientRect();
        cachedRect = r;
        cachedRectAt = now;
      }
      const dxEdge = ptrX < r.left ? r.left - ptrX : ptrX > r.right ? ptrX - r.right : 0;
      const dyEdge = ptrY < r.top ? r.top - ptrY : ptrY > r.bottom ? ptrY - r.bottom : 0;
      if (Math.hypot(dxEdge, dyEdge) > 260) return;
    }
    if (wantsCornerTrack()) {
      const el = appliedEl && appliedEl.isConnected ? appliedEl : getComposerEl();
      if (el && el.getBoundingClientRect) {
        const cr = el.getBoundingClientRect();
        if (cr.width > 16 && cr.height > 16) {
          const cx = Math.max(0, Math.min(100, ((ptrX - cr.left) / cr.width) * 100));
          const cy = Math.max(0, Math.min(100, ((ptrY - cr.top) / cr.height) * 100));
          el.style.setProperty("--t3p-cmx", cx.toFixed(1) + "%");
          el.style.setProperty("--t3p-cmy", cy.toFixed(1) + "%");
        }
      }
    }
    schedule();
  };
  const onLeave = () => {
    ptrX = -9999;
    ptrY = -9999;
    if (appliedEl && appliedEl.isConnected && (state.rimMode === "prism-corner" || state.rimMode === "prism-aura" || state.rimMode === "warm-corner")) {
      appliedEl.style.setProperty("--t3p-cmx", state.rimMode === "warm-corner" ? "90%" : "78%");
      appliedEl.style.setProperty("--t3p-cmy", state.rimMode === "warm-corner" ? "10%" : "16%");
    }
    schedule();
  };
  const onResize = () => {
    cachedRect = null;
    cachedRectAt = 0;
    schedule();
  };
  const onVis = () => {
    if (document.hidden) clearSleep();
    else schedule();
  };

  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerleave", onLeave, { passive: true });
  window.addEventListener("resize", onResize, { passive: true });
  window.addEventListener("scroll", onResize, { capture: true, passive: true });
  document.addEventListener("visibilitychange", onVis);

  let themeMo = null;
  if (typeof MutationObserver === "function" && document.documentElement) {
    themeMo = new MutationObserver(() => {
      const root = document.documentElement;
      const darkNow = root.classList.contains("dark") || root.getAttribute("data-theme") === "dark"
        ? true
        : root.classList.contains("light") || root.getAttribute("data-theme") === "light"
        ? false
        : state.isDark;
      if (darkNow !== state.isDark) {
        state = { ...state, isDark: darkNow };
        schedule();
      }
    });
    themeMo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
  }

  syncAmbientAttr();

  if (typeof MutationObserver === "function" && document.body) {
    domMo = new MutationObserver(() => {
      if (disposed || state.sensitivity === "static" || state.rimMode === "off") return;
      if (appliedEl && appliedEl.isConnected) return;
      if (attachRaf) return;
      attachRaf = window.requestAnimationFrame(() => {
        attachRaf = 0;
        if (!disposed) syncAmbientAttr();
      });
    });
    domMo.observe(document.body, { childList: true, subtree: true });
  }

  return {
    updateState(next) {
      state = { ...state, ...(next || {}) };
      syncAmbientAttr();
      if (state.sensitivity === "static" || state.rimMode === "off") clearSleep();
      else schedule();
    },
    poke(x, y) {
      ptrX = x;
      ptrY = y;
      schedule();
    },
    dispose() {
      disposed = true;
      if (attachRaf) {
        window.cancelAnimationFrame(attachRaf);
        attachRaf = 0;
      }
      clearAmbientAttr(appliedEl || getComposerEl());
      appliedEl = null;
      clearSleep();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onResize, { capture: true });
      document.removeEventListener("visibilitychange", onVis);
      try { themeMo?.disconnect(); } catch {}
      try { domMo?.disconnect(); } catch {}
      try { ro?.disconnect(); } catch {}
      canvas.remove();
    },
  };
}
