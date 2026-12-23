// Рисует QR-код из кривых. Одна и та же картинка уходит на экран, в SVG, PNG и PDF.
// Единица длины: один модуль (клетка) кода.
import FONTS from './glyphs.js';

const K = 0.5523;
const QUIET = 4;

// ---------- кирпичики контуров: только M, L, C, Z ----------
const parse = (d) => [...d.matchAll(/([MLCZ])([^MLCZ]*)/g)].map(([, c, n]) => [c, ...(n.match(/-?[\d.]+/g) || []).map(Number)]);
const move = (cmds, s, dx, dy) => cmds.map(([c, ...n]) => [c, ...n.map((v, i) => v * s + (i % 2 ? dy : dx))]);
const polygon = (points) => [...points.map(([x, y], i) => [i ? 'L' : 'M', x, y]), ['Z']];

function roundRect(x, y, w, h, r) {
  const [a, b, c, d] = (Array.isArray(r) ? r : [r, r, r, r]).map((v) => Math.min(v, w / 2, h / 2));
  const k = 1 - K;
  return [
    ['M', x + a, y], ['L', x + w - b, y], ['C', x + w - b * k, y, x + w, y + b * k, x + w, y + b],
    ['L', x + w, y + h - c], ['C', x + w, y + h - c * k, x + w - c * k, y + h, x + w - c, y + h],
    ['L', x + d, y + h], ['C', x + d * k, y + h, x, y + h - d * k, x, y + h - d],
    ['L', x, y + a], ['C', x, y + a * k, x + a * k, y, x + a, y], ['Z'],
  ];
}
const circle = (x, y, r) => roundRect(x - r, y - r, r * 2, r * 2, r);
const cut = (x, y, w, h, c) => polygon([[x + c, y], [x + w - c, y], [x + w, y + c], [x + w, y + h - c], [x + w - c, y + h], [x + c, y + h], [x, y + h - c], [x, y + c]]);

// Обводит закрашенную область одним контуром: между клетками не бывает щелей при печати.
function outline(on, size, convex, concave) {
  const edges = new Map();
  const add = (x1, y1, x2, y2) => {
    const key = x1 + ',' + y1;
    if (!edges.has(key)) edges.set(key, []);
    edges.get(key).push([x1, y1, x2, y2]);
  };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if (!on(x, y)) continue;
    if (!on(x, y - 1)) add(x, y, x + 1, y);
    if (!on(x + 1, y)) add(x + 1, y, x + 1, y + 1);
    if (!on(x, y + 1)) add(x + 1, y + 1, x, y + 1);
    if (!on(x - 1, y)) add(x, y + 1, x, y);
  }
  const out = [];
  while (edges.size) {
    const [first] = edges.values();
    let edge = first[0];
    const loop = [];
    for (;;) {
      const key = edge[0] + ',' + edge[1];
      const rest = edges.get(key).filter((e) => e !== edge);
      if (rest.length) edges.set(key, rest); else edges.delete(key);
      loop.push(edge);
      const next = edges.get(edge[2] + ',' + edge[3]);
      if (!next) break;
      const dx = edge[2] - edge[0], dy = edge[3] - edge[1];
      // клетки, касающиеся углами, остаются раздельными: предпочитаем поворот направо
      edge = next.find((e) => e[2] - e[0] === -dy && e[3] - e[1] === dx) || next[0];
    }
    const corners = loop.filter((e, i) => {
      const p = loop.at(i - 1);
      return p[2] - p[0] !== e[2] - e[0] || p[3] - p[1] !== e[3] - e[1];
    }).map((e) => [e[0], e[1]]);
    corners.forEach((c, i) => {
      const p = corners.at(i - 1), n = corners[(i + 1) % corners.length];
      const inX = Math.sign(c[0] - p[0]), inY = Math.sign(c[1] - p[1]);
      const outX = Math.sign(n[0] - c[0]), outY = Math.sign(n[1] - c[1]);
      const r = inX * outY - inY * outX > 0 ? convex : concave;
      out.push([i ? 'L' : 'M', c[0] - inX * r, c[1] - inY * r]);
      if (r) out.push(['C', c[0] - inX * r * (1 - K), c[1] - inY * r * (1 - K), c[0] + outX * r * (1 - K), c[1] + outY * r * (1 - K), c[0] + outX * r, c[1] + outY * r]);
    });
    out.push(['Z']);
  }
  return out;
}

const each = (on, size, make) => {
  const out = [];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (on(x, y)) out.push(...make(x, y));
  return out;
};
const bars = (on, size, vertical) => {
  const out = [], get = vertical ? (a, b) => on(a, b) : (a, b) => on(b, a);
  for (let a = 0; a < size; a++) for (let b = 0; b < size; b++) {
    if (!get(a, b) || get(a, b - 1)) continue;
    let end = b;
    while (get(a, end + 1)) end++;
    const length = end - b + 0.84;
    out.push(...(vertical ? roundRect(a + 0.1, b + 0.08, 0.8, length, 0.4) : roundRect(b + 0.08, a + 0.1, length, 0.8, 0.4)));
  }
  return out;
};

export const MODULES = {
  square: ['Квадраты', (on, n) => outline(on, n, 0, 0)],
  soft: ['Мягкие', (on, n) => outline(on, n, 0.35, 0)],
  liquid: ['Капли', (on, n) => outline(on, n, 0.5, 0.5)],
  dots: ['Точки', (on, n) => each(on, n, (x, y) => circle(x + 0.5, y + 0.5, 0.45))],
  tiles: ['Плитка', (on, n) => each(on, n, (x, y) => roundRect(x + 0.06, y + 0.06, 0.88, 0.88, 0.16))],
  gems: ['Ромбы', (on, n) => each(on, n, (x, y) => polygon([[x + 0.5, y - 0.07], [x + 1.07, y + 0.5], [x + 0.5, y + 1.07], [x - 0.07, y + 0.5]]))],
  columns: ['Столбики', (on, n) => bars(on, n, true)],
  rows: ['Полоски', (on, n) => bars(on, n, false)],
};
// у «листа» острый угол смотрит в центр кода; corner: 0 левый верх, 1 правый верх, 2 левый низ
const leaf = (r, corner) => [0, 1, 2, 3].map((i) => (i === [2, 3, 1][corner] ? 0 : r));
export const FRAMES = {
  square: ['Квадрат', (x, y) => [roundRect(x, y, 7, 7, 0), roundRect(x + 1, y + 1, 5, 5, 0)]],
  soft: ['Мягкая', (x, y) => [roundRect(x, y, 7, 7, 2), roundRect(x + 1, y + 1, 5, 5, 1.15)]],
  round: ['Круг', (x, y) => [circle(x + 3.5, y + 3.5, 3.5), circle(x + 3.5, y + 3.5, 2.5)]],
  leaf: ['Лист', (x, y, c) => [roundRect(x, y, 7, 7, leaf(2.6, c)), roundRect(x + 1, y + 1, 5, 5, leaf(1.7, c))]],
  cut: ['Срез', (x, y) => [cut(x, y, 7, 7, 1.7), cut(x + 1, y + 1, 5, 5, 1.2)]],
};
export const CENTERS = {
  square: ['Квадрат', (x, y) => roundRect(x, y, 3, 3, 0)],
  soft: ['Мягкий', (x, y) => roundRect(x, y, 3, 3, 0.85)],
  round: ['Круг', (x, y) => circle(x + 1.5, y + 1.5, 1.5)],
  leaf: ['Лист', (x, y, c) => roundRect(x, y, 3, 3, leaf(1.2, c))],
  gem: ['Ромб', (x, y) => polygon([[x + 1.5, y - 0.35], [x + 3.35, y + 1.5], [x + 1.5, y + 3.35], [x - 0.35, y + 1.5]])],
};
export const LAYOUTS = { none: 'Без подписи', caption: 'Подпись', card: 'Карточка', bubble: 'Облачко', border: 'Рамка' };

// ---------- значки 24×24 ----------
function arc(cx, cy, r1, r2) {
  // четверть кольца, раскрытая вверх
  const s = Math.SQRT1_2, k = 4 / 3 * Math.tan(Math.PI / 8);
  const at = (r, a, t) => [cx + r * (Math.cos(a) - t * Math.sin(a)), cy + r * (Math.sin(a) + t * Math.cos(a))];
  const from = -Math.PI * 0.75, to = -Math.PI * 0.25;
  return [['M', cx - r2 * s, cy - r2 * s], ['C', ...at(r2, from, k), ...at(r2, to, -k), cx + r2 * s, cy - r2 * s], ['L', cx + r1 * s, cy - r1 * s], ['C', ...at(r1, to, -k), ...at(r1, from, k), cx - r1 * s, cy - r1 * s], ['Z']];
}
const star = polygon(Array.from({ length: 10 }, (_, i) => {
  const r = i % 2 ? 4.6 : 11, a = (i * Math.PI) / 5 - Math.PI / 2;
  return [12 + Math.cos(a) * r, 12.8 + Math.sin(a) * r];
}));
export const ICONS = {
  telegram: ['Самолётик', parse('M22.5 2.5L1.5 11L8 13.6L18.6 6.4L10.6 14.8L17.8 20.6ZM9.4 15.6L9.4 21.5L12.6 18.2Z')],
  wifi: ['Wi-Fi', [...circle(12, 19, 2.2), ...arc(12, 19, 5.2, 8.4), ...arc(12, 19, 11.6, 14.8)]],
  heart: ['Сердце', parse('M12 21.5C5 16 1.5 12.2 1.5 8C1.5 4.8 4 2.5 7 2.5C9.2 2.5 11 3.7 12 5.6C13 3.7 14.8 2.5 17 2.5C20 2.5 22.500 4.8 22.500 8C22.500 12.2 19 16 12 21.5Z')],
  star: ['Звезда', star],
  cup: ['Чашка', [...parse('M2.5 7L17.5 7L17.5 13.5C17.5 17.4 15 19.500 11.500 19.500L8.500 19.500C5 19.500 2.500 17.400 2.500 13.500ZM18.500 8.500C21.600 8.300 23 10 23 12C23 14.400 21 16 18 15.800L18.400 13.600C19.900 13.700 20.700 13 20.700 12C20.700 11.100 20 10.600 18.500 10.700Z'), ...roundRect(3, 21, 14, 1.8, 0.9)]],
  cart: ['Корзина', [...parse('M1 2.500L4.800 2.500L5.700 6L23 6L20.400 15.500L6.200 15.500L3.200 4.500L1 4.500Z'), ...circle(8.500, 19.500, 2.2), ...circle(18, 19.500, 2.2)]],
  user: ['Человек', [...circle(12, 7, 4.8), ...parse('M2.500 22C2.500 16.200 6.700 13.600 12 13.600C17.300 13.600 21.500 16.200 21.500 22Z')]],
  pin: ['Место', [...parse('M12 23C6.500 16.500 4 12.800 4 9C4 4.500 7.600 1.200 12 1.200C16.400 1.200 20 4.500 20 9C20 12.800 17.500 16.500 12 23Z'), ...circle(12, 9, 3)], true],
};

// ---------- подпись ----------
function text(string, font, centerX, middleY, size, maxWidth) {
  let set = FONTS[font];
  if ([...string].some((c) => c !== ' ' && !set.glyphs[c])) set = FONTS.plain;
  const known = [...string].filter((c) => set.glyphs[c]);
  const width = known.reduce((w, c) => w + set.glyphs[c][0], 0);
  if (!width) return [];
  const s = Math.min(size / set.cap, maxWidth / width);
  let x = centerX - (width * s) / 2;
  const y = middleY + (set.cap * s) / 2;
  return known.flatMap((c) => {
    const [advance, d] = set.glyphs[c];
    const at = x;
    x += advance * s;
    return move(parse(d), s, at, y);
  });
}

/** Собирает рисунок: { w, h, shapes: [{ d, fill, evenodd }], image } */
export function compose(qr, style) {
  const { size } = qr;
  const shapes = [];
  const fill = (d, color, evenodd = false) => d.length && shapes.push({ d, fill: color, evenodd });
  const eye = style.eye || style.fg, accent = style.accent || style.eye || style.fg;
  const paper = style.transparent ? null : style.bg;
  const box = size + QUIET * 2, u = box / 33;
  const caption = (style.text || '').trim();
  const layout = caption ? style.layout : 'none';

  let w = box, h = box, ox = 0, oy = 0;
  if (layout === 'none' && paper) fill(roundRect(0, 0, box, box, 0), paper);
  if (layout === 'caption') {
    h = box + 5 * u;
    if (paper) fill(roundRect(0, 0, w, h, 0), paper);
    fill(text(caption, style.font, w / 2, box + 0.7 * u, 2.9 * u, w - 6 * u), accent);
  }
  if (layout === 'card') {
    [ox, oy] = [u, u];
    w = box + 2 * u;
    h = box + 8.4 * u;
    fill([...roundRect(0, 0, w, h, 3.4 * u), ...roundRect(u, u, box, box, 2.5 * u)], accent, true);
    if (paper) fill(roundRect(u, u, box, box, 2.5 * u), paper);
    fill(text(caption, style.font, w / 2, box + 4.7 * u, 2.9 * u, w - 6 * u), readable(accent, style.bg));
  }
  if (layout === 'bubble') {
    h = box + 9.6 * u;
    if (paper) fill(roundRect(0, 0, box, box, 2.5 * u), paper);
    fill([...roundRect(0, box + 2.4 * u, w, 7.2 * u, 3.6 * u)], accent);
    fill(polygon([[w / 2 - 2 * u, box + 2.6 * u], [w / 2, box + 0.7 * u], [w / 2 + 2 * u, box + 2.6 * u]]), accent);
    fill(text(caption, style.font, w / 2, box + 6 * u, 2.7 * u, w - 7 * u), readable(accent, style.bg));
  }
  if (layout === 'border') {
    [ox, oy] = [1.2 * u, 1.2 * u];
    w = box + 2.4 * u;
    h = box + 5 * u;
    const line = 0.75 * u, bottom = box + 2.4 * u;
    if (paper) fill(roundRect(0, 0, w, h, 0), paper);
    const label = text(caption, style.font, w / 2, bottom - line / 2, 2.6 * u, w - 10 * u);
    const xs = label.flatMap(([, ...n]) => n.filter((_, i) => i % 2 === 0));
    const left = Math.min(...xs) - 1.3 * u, right = Math.max(...xs) + 1.3 * u;
    // линия разорвана под подписью, поэтому работает и на прозрачном фоне
    const r = 2.8 * u, i = r - line, k = 1 - K, a = 0.4 * u, x0 = a, x1 = w - a, y0 = a, y1 = bottom;
    fill([
      ['M', left, y1], ['L', x0 + r, y1], ['C', x0 + r * k, y1, x0, y1 - r * k, x0, y1 - r], ['L', x0, y0 + r], ['C', x0, y0 + r * k, x0 + r * k, y0, x0 + r, y0],
      ['L', x1 - r, y0], ['C', x1 - r * k, y0, x1, y0 + r * k, x1, y0 + r], ['L', x1, y1 - r], ['C', x1, y1 - r * k, x1 - r * k, y1, x1 - r, y1], ['L', right, y1],
      ['L', right, y1 - line], ['L', x1 - r, y1 - line], ['C', x1 - line - i * k, y1 - line, x1 - line, y1 - line - i * k, x1 - line, y1 - r], ['L', x1 - line, y0 + r], ['C', x1 - line, y0 + line + i * k, x1 - line - i * k, y0 + line, x1 - r, y0 + line],
      ['L', x0 + r, y0 + line], ['C', x0 + line + i * k, y0 + line, x0 + line, y0 + line + i * k, x0 + line, y0 + r], ['L', x0 + line, y1 - r], ['C', x0 + line, y1 - line - i * k, x0 + line + i * k, y1 - line, x0 + r, y1 - line], ['L', left, y1 - line], ['Z'],
    ], accent);
    fill(label, accent);
  }

  ox += QUIET;
  oy += QUIET;
  const eyes = [[0, 0], [size - 7, 0], [0, size - 7]];
  const inEye = (x, y) => eyes.some(([a, b]) => x >= a && x < a + 7 && y >= b && y < b + 7);
  const hasLogo = style.icon || style.image;
  // место под логотип: нечётное число клеток, чтобы оно стояло ровно по центру
  const hole = hasLogo ? Math.round((size * style.logoSize - 1) / 2) * 2 + 1 : 0;
  const start = (size - hole) / 2;
  const inHole = (x, y) => hole && x >= start && x < start + hole && y >= start && y < start + hole;
  const on = (x, y) => x >= 0 && y >= 0 && x < size && y < size && qr.dark[y][x] && !inEye(x, y) && !inHole(x, y);
  fill(move(MODULES[style.module][1](on, size), 1, ox, oy), style.fg);
  eyes.forEach(([x, y], i) => {
    fill(FRAMES[style.frame][1](x + ox, y + oy, i).flat(), eye, true);
    fill(CENTERS[style.center][1](x + ox + 2, y + oy + 2, i), eye);
  });

  let image = null;
  if (hasLogo) {
    const gap = 0.45, side = hole - gap * 2, x = ox + start + gap, y = oy + start + gap;
    if (style.image) {
      const ratio = style.imageRatio || 1;
      const iw = ratio >= 1 ? side : side * ratio, ih = ratio >= 1 ? side / ratio : side;
      image = { href: style.image, x: x + (side - iw) / 2, y: y + (side - ih) / 2, w: iw, h: ih, r: style.imageRound ? Math.min(iw, ih) / 2 : 0 };
    } else {
      const [, d, evenodd] = ICONS[style.icon];
      if (style.plate) fill(circle(x + side / 2, y + side / 2, side / 2), eye);
      const s = (side * (style.plate ? 0.58 : 0.92)) / 24;
      fill(move(d, s, x + side / 2 - 12 * s, y + side / 2 - 12 * s), style.plate ? readable(eye, style.bg) : eye, evenodd);
    }
  }
  return { w, h, shapes, image };
}

// ---------- цвет ----------
export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const luminance = (hex) => {
  const [r, g, b] = rgb(hex).map((v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a, b) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
export const readable = (on, preferred = '#ffffff') =>
  contrast(on, preferred) >= 4 ? preferred : contrast(on, '#ffffff') >= contrast(on, '#111111') ? '#ffffff' : '#111111';

// ---------- вывод ----------
const short = (v) => String(Math.round(v * 1000) / 1000);
export const pathData = (d) => d.map(([c, ...n]) => c + n.map(short).join(' ')).join('');
const escape = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export function toSvg(art, { width = 1024, id = 'logo' } = {}) {
  const { w, h, shapes, image } = art;
  const body = shapes.map((s) => `<path d="${pathData(s.d)}" fill="${s.fill}"${s.evenodd ? ' fill-rule="evenodd"' : ''}/>`).join('');
  const picture = image
    ? `${image.r ? `<clipPath id="${id}"><path d="${pathData(roundRect(image.x, image.y, image.w, image.h, image.r))}"/></clipPath>` : ''}<image href="${escape(image.href)}" x="${short(image.x)}" y="${short(image.y)}" width="${short(image.w)}" height="${short(image.h)}"${image.r ? ` clip-path="url(#${id})"` : ''}/>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${short(w)} ${short(h)}" width="${width}" height="${Math.round((width * h) / w)}">${body}${picture}</svg>`;
}

export function toCanvas(art, width, picture, backdrop) {
  const canvas = document.createElement('canvas');
  const scale = width / art.w;
  canvas.width = Math.round(width);
  canvas.height = Math.round(art.h * scale);
  const c = canvas.getContext('2d');
  if (backdrop) {
    c.fillStyle = backdrop;
    c.fillRect(0, 0, canvas.width, canvas.height);
  }
  c.scale(scale, scale);
  for (const s of art.shapes) {
    c.fillStyle = s.fill;
    c.fill(new Path2D(pathData(s.d)), s.evenodd ? 'evenodd' : 'nonzero');
  }
  if (art.image && picture) {
    const { x, y, w, h, r } = art.image;
    c.save();
    if (r) c.clip(new Path2D(pathData(roundRect(x, y, w, h, r))));
    c.imageSmoothingQuality = 'high';
    c.drawImage(picture, x, y, w, h);
    c.restore();
  }
  return canvas;
}

/** Векторный PDF в натуральную величину. jpeg: { bytes, width, height } для своего логотипа. */
export function toPdf(art, widthCm, jpeg) {
  const pageW = (widthCm / 2.54) * 72, s = pageW / art.w, pageH = art.h * s;
  const n = (v) => String(Math.round(v * 10000) / 10000);
  const path = (d) => d.map(([c, ...p]) => (c === 'Z' ? 'h' : p.map(n).join(' ') + ' ' + { M: 'm', L: 'l', C: 'c' }[c])).join('\n');
  let ops = `${n(s)} 0 0 ${n(-s)} 0 ${n(pageH)} cm\n`;
  for (const shape of art.shapes) ops += `${rgb(shape.fill).map((v) => n(v / 255)).join(' ')} rg\n${path(shape.d)}\n${shape.evenodd ? 'f*' : 'f'}\n`;
  if (art.image && jpeg) {
    const { x, y, w, h, r } = art.image;
    ops += `q\n${r ? path(roundRect(x, y, w, h, r)) + '\nW n\n' : ''}${n(w)} 0 0 ${n(-h)} ${n(x)} ${n(y + h)} cm\n/Logo Do\nQ\n`;
  }
  const encoder = new TextEncoder(), parts = [], offsets = [];
  let length = 0;
  const write = (chunk) => {
    const bytes = typeof chunk === 'string' ? encoder.encode(chunk) : chunk;
    parts.push(bytes);
    length += bytes.length;
  };
  const object = (head, stream) => {
    offsets.push(length);
    write(`${offsets.length} 0 obj\n${head}\n`);
    if (stream) {
      write('stream\n');
      write(stream);
      write('\nendstream\n');
    }
    write('endobj\n');
  };
  write('%PDF-1.4\n');
  object('<< /Type /Catalog /Pages 2 0 R >>');
  object('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  object(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(pageW)} ${n(pageH)}] /Contents 4 0 R /Resources << ${jpeg ? '/XObject << /Logo 5 0 R >>' : ''} >> >>`);
  const content = encoder.encode(ops);
  object(`<< /Length ${content.length} >>`, content);
  if (jpeg) object(`<< /Type /XObject /Subtype /Image /Width ${jpeg.width} /Height ${jpeg.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.bytes.length} >>`, jpeg.bytes);
  const start = length;
  write(`xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n${offsets.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}
