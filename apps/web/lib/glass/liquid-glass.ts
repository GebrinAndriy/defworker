// Adapted from liquid-glass.js by Deepika Rao, https://github.com/deepika-builds/liquid-glass (MIT, see LICENSE here).

const SVG_NS = "http://www.w3.org/2000/svg";
let uid = 0;
let svgDefs: SVGDefsElement | null = null;

export interface LiquidGlassOptions {
  // Negative values bulge outwards, like a lens.
  scale: number;
  // Per-channel stagger of the scale: the faint prism fringe at the rim.
  chroma: number;
  // Interior left undistorted, as a share of the shorter side.
  border: number;
  mapBlur: number;
  blur: number;
  saturate: number;
  fallbackBlur: number;
}

const DEFAULTS: LiquidGlassOptions = { scale: -112, chroma: 6, border: 0.07, mapBlur: 12, blur: 3, saturate: 1.5, fallbackBlur: 16 };

// Only Chromium applies an SVG filter through backdrop-filter; Safari and Firefox ignore it silently.
export function supportsRefraction(): boolean {
  const ua = navigator.userAgent;
  const safari = /Safari/.test(ua) && !/Chrome|Chromium|Edg/.test(ua);
  if (safari || /Firefox/.test(ua)) return false;
  return CSS.supports("backdrop-filter", "url(#lg)");
}

function defs(): SVGDefsElement {
  if (svgDefs) return svgDefs;
  const svg = document.createElementNS(SVG_NS, "svg");
  // Zero-sized rather than display:none, which would stop feImage from loading.
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  svg.setAttribute("aria-hidden", "true");
  svg.style.position = "absolute";
  svgDefs = document.createElementNS(SVG_NS, "defs");
  svg.appendChild(svgDefs);
  document.body.appendChild(svg);
  return svgDefs;
}

// Red ramps left to right (x push), blue top to bottom (y push); a blurred mid-grey inset
// neutralises the interior, so only a band along the edge bends what is behind it.
function displacementMap(w: number, h: number, radius: number, border: number, mapBlur: number): string {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const gx = ctx.createLinearGradient(0, 0, w, 0);
  gx.addColorStop(0, "rgb(0,0,0)");
  gx.addColorStop(1, "rgb(255,0,0)");
  ctx.fillStyle = gx;
  ctx.fillRect(0, 0, w, h);

  const gy = ctx.createLinearGradient(0, 0, 0, h);
  gy.addColorStop(0, "rgb(0,0,0)");
  gy.addColorStop(1, "rgb(0,0,255)");
  ctx.globalCompositeOperation = "difference";
  ctx.fillStyle = gy;
  ctx.fillRect(0, 0, w, h);

  ctx.globalCompositeOperation = "source-over";
  const inset = border * Math.min(w, h);
  ctx.filter = `blur(${mapBlur}px)`;
  ctx.fillStyle = "rgba(128,128,128,0.93)";
  ctx.beginPath();
  ctx.roundRect(inset, inset, w - inset * 2, h - inset * 2, Math.max(Math.min(radius, h / 2) - inset, 2));
  ctx.fill();
  return canvas.toDataURL();
}

function buildFilter(id: string, scales: number[]) {
  const filter = document.createElementNS(SVG_NS, "filter");
  for (const [name, value] of Object.entries({ id, x: "0", y: "0", width: "100%", height: "100%" })) filter.setAttribute(name, value);
  // Filters default to linearRGB, which turns the neutral grey into a constant push everywhere.
  filter.setAttribute("color-interpolation-filters", "sRGB");

  const image = document.createElementNS(SVG_NS, "feImage");
  for (const [name, value] of Object.entries({ x: "0", y: "0", result: "map", preserveAspectRatio: "none" })) image.setAttribute(name, value);
  filter.appendChild(image);

  const keep = ["1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0", "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0", "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"];
  scales.forEach((scale, i) => {
    const displace = document.createElementNS(SVG_NS, "feDisplacementMap");
    for (const [name, value] of Object.entries({ in: "SourceGraphic", in2: "map", scale: String(scale), xChannelSelector: "R", yChannelSelector: "B", result: `d${i}` })) displace.setAttribute(name, value);
    const channel = document.createElementNS(SVG_NS, "feColorMatrix");
    for (const [name, value] of Object.entries({ in: `d${i}`, type: "matrix", values: keep[i]!, result: `c${i}` })) channel.setAttribute(name, value);
    filter.append(displace, channel);
  });

  const first = document.createElementNS(SVG_NS, "feBlend");
  for (const [name, value] of Object.entries({ in: "c0", in2: "c1", mode: "screen", result: "c01" })) first.setAttribute(name, value);
  const second = document.createElementNS(SVG_NS, "feBlend");
  for (const [name, value] of Object.entries({ in: "c01", in2: "c2", mode: "screen" })) second.setAttribute(name, value);
  filter.append(first, second);

  defs().appendChild(filter);
  return { filter, image };
}

// Returns the cleanup. Without refraction support the element keeps its CSS frosted fallback.
export function liquidGlass(el: HTMLElement, options: Partial<LiquidGlassOptions> = {}): () => void {
  const o = { ...DEFAULTS, ...options };
  if (!supportsRefraction()) return () => {};

  const id = `lg-filter-${++uid}`;
  const { filter, image } = buildFilter(id, [o.scale, o.scale + o.chroma, o.scale + 2 * o.chroma]);

  const refresh = () => {
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    if (!w || !h) return;
    const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
    image.setAttribute("href", displacementMap(w, h, radius, o.border, o.mapBlur));
    image.setAttribute("width", String(w));
    image.setAttribute("height", String(h));
  };

  refresh();
  el.style.backdropFilter = `url(#${id}) blur(${o.blur}px) saturate(${o.saturate})`;

  let timer: ReturnType<typeof setTimeout> | undefined;
  const observer = new ResizeObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(refresh, 120);
  });
  observer.observe(el);

  return () => {
    observer.disconnect();
    clearTimeout(timer);
    filter.remove();
    el.style.backdropFilter = "";
  };
}
