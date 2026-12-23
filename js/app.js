import { encode, TooLongError, LEVELS } from './qr.js';
import { TYPES, webAddress } from './content.js';
import { compose, toSvg, toCanvas, toPdf, pathData, contrast, readable, luminance, rgb, MODULES, FRAMES, CENTERS, LAYOUTS, ICONS } from './draw.js';
import { zip, fileName, parseList } from './files.js';

const $ = (id) => document.getElementById(id);
const html = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const load = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const store = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } };

// ---------- состояние ----------
const BASE = { module: 'square', frame: 'square', center: 'square', fg: '#101114', eye: '', accent: '', bg: '#ffffff', transparent: false, icon: '', image: '', imageRatio: 1, imageRound: false, plate: false, logoSize: 0.24, layout: 'none', text: 'Сканируй меня', font: 'plain', level: 'auto' };
const PRESETS = [
  ['Ультрамарин', { module: 'liquid', frame: 'soft', center: 'soft', fg: '#1f2bff' }],
  ['Классика', {}],
  ['Томат', { module: 'soft', frame: 'leaf', center: 'leaf', fg: '#1b1512', eye: '#d8331a', accent: '#d8331a' }],
  ['Хвоя', { module: 'dots', frame: 'round', center: 'round', fg: '#0d5a41', bg: '#f1f7e6' }],
  ['Слива', { module: 'columns', frame: 'soft', center: 'round', fg: '#5a1a63', eye: '#a3195b' }],
  ['Эспрессо', { module: 'tiles', frame: 'soft', center: 'soft', fg: '#4a2412', bg: '#fbeedb' }],
  ['Индиго', { module: 'gems', frame: 'cut', center: 'gem', fg: '#23256b' }],
  ['Медь', { module: 'rows', frame: 'cut', center: 'square', fg: '#1a2a33', eye: '#a84a12', accent: '#a84a12' }],
];
const saved = load('kvadrat', {});
const state = {
  mode: 'one',
  type: TYPES[saved.type] ? saved.type : 'url',
  values: { url: { url: 'example.com/menu' }, wifi: { security: 'WPA' }, ...saved.values },
  style: { ...BASE, ...PRESETS[0][1], ...saved.style },
  format: saved.format || 'png', px: saved.px || '1024', cm: saved.cm || 5,
  list: saved.list ?? '',
};
let mine = load('kvadrat-styles', []);
let picture = null; // загруженный логотип
let current = null; // { qr, art, content }
let rows = [];
let touched = new Set();

const remember = () => {
  const values = JSON.parse(JSON.stringify(state.values));
  if (values.wifi) delete values.wifi.password; // пароль не сохраняем
  const { type, style, format, px, cm, list } = state;
  store('kvadrat', { type, values, style: style.image.length > 400000 ? { ...style, image: '' } : style, format, px, cm, list });
};

let toastTimer;
function toast(text) {
  $('toast').textContent = text;
  $('toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('on'), 3200);
}

// ---------- сборка кода ----------
function build(data, style = state.style) {
  if (style.level !== 'auto') return encode(data, style.level);
  if (style.icon || style.image) return encode(data, 'H');
  const base = encode(data, 'M');
  // если код не становится крупнее, запас прочности увеличиваем бесплатно
  for (const level of ['H', 'Q']) {
    try {
      const better = encode(data, level);
      if (better.version === base.version) return better;
    } catch { /* не влезло */ }
  }
  return base;
}

const listContent = (row) => {
  const data = row.data;
  if (!data) return null;
  return !/\s/.test(data) && /^[^\s@]+\.[a-zа-я]{2,}([/?#:].*)?$/i.test(data) && !/^[a-z]+:/i.test(data) ? webAddress(data) || data : data;
};
const rowStyle = (row) => (row.caption ? { ...state.style, text: row.caption, layout: state.style.layout === 'none' ? 'caption' : state.style.layout } : state.style);

function update() {
  const { style } = state;
  paintStage();
  let content, message = '';
  if (state.mode === 'many') {
    rows = parseList(state.list);
    const wrong = [];
    for (const row of rows) {
      row.data = listContent(row);
      try { if (!row.data) throw 0; build(row.data); } catch { wrong.push(row.line); }
    }
    const extra = rows.length > 500 ? 'За один раз можно не больше 500 кодов. ' : '';
    $('listInfo').textContent = extra || (wrong.length ? `Кодов: ${rows.length}. Проверьте строки: ${wrong.slice(0, 8).join(', ')}` : rows.length ? `Кодов: ${rows.length}` : 'Список пуст');
    rows.ready = rows.length > 0 && rows.length <= 500 && !wrong.length;
    content = rows.find((r) => !wrong.includes(r.line));
    content = content ? { data: content.data, row: content, result: `Файлов в архиве: ${rows.length}` } : { error: 'Добавьте хотя бы одну строку' };
  } else {
    content = TYPES[state.type].build(state.values[state.type] || {});
    showError(content);
  }
  if (!content.error) {
    try {
      const qr = build(content.data);
      current = { qr, content, art: compose(qr, content.row ? rowStyle(content.row) : style) };
    } catch (e) {
      if (!(e instanceof TooLongError)) throw e;
      content = { error: 'Слишком много данных для одного кода. Сократите текст.' };
      message = content.error;
    }
  }
  const ok = !content.error;
  if (current) {
    if (state.mode === 'many' && ok && rows.length > 1) {
      $('art').innerHTML = '<div class="grid">' + rows.filter((r) => r.data).slice(0, 12).map((r, i) => { try { return toSvg(compose(build(r.data), rowStyle(r)), { id: 'm' + i }); } catch { return ''; } }).join('') + '</div>';
    } else $('art').innerHTML = toSvg(current.art, { id: 'big' });
    $('dockArt').innerHTML = toSvg(current.art, { id: 'small' });
  }
  $('art').classList.toggle('stale', !ok);
  $('art').classList.toggle('clear', style.transparent);
  $('art').setAttribute('aria-label', ok ? 'QR-код. ' + content.result : 'QR-код ещё не готов');
  $('result').textContent = ok ? content.result : message || content.error;
  $('dockText').textContent = $('result').textContent;
  const disabled = !ok || (state.mode === 'many' && !rows.ready);
  for (const id of ['save', 'dockSave', 'copy']) $(id).disabled = disabled;
  $('copy').hidden = state.mode === 'many';
  $('save').style.gridColumn = state.mode === 'many' ? '1/-1' : '';
  $('save').textContent = $('dockSave').textContent = state.mode === 'many' ? 'Скачать ZIP' : 'Скачать';
  if (ok) schedule(); else { clearTimeout(checkTimer); $('verdict').innerHTML = ''; }
  notes();
  remember();
}

function paintStage() {
  const { style } = state;
  let color = [style.accent, style.eye, style.fg].find((c) => c && luminance(c) < 0.75) || '#101114';
  // карточка и облачко залиты этим же цветом, поэтому поле под ними темнее
  if (style.text.trim() && ['card', 'bubble'].includes(style.layout)) color = '#' + rgb(color).map((v) => Math.round(v * 0.5).toString(16).padStart(2, '0')).join('');
  const on = readable(color);
  for (const el of [document.documentElement]) { el.style.setProperty('--stage', color); el.style.setProperty('--on', on); }
}

function notes() {
  const { format } = state;
  $('pxBox').hidden = format !== 'png';
  $('cmBox').hidden = format !== 'pdf';
  if (!current) return;
  // 0,4 мм на клетку: нижняя граница, при которой код уверенно берёт обычный телефон
  const least = Math.max(2, Math.ceil(current.art.w * 0.04 * 2) / 2);
  const cm = String(least).replace('.', ',');
  $('formatNote').textContent = format === 'png' ? `Для сайтов и соцсетей. Для печати лучше PDF: от ${cm} см в ширину.`
    : format === 'svg' ? `Векторный файл для дизайнера. Подпись уже в кривых. В печати от ${cm} см в ширину.`
    : state.cm < least ? `Этот код лучше печатать шириной от ${cm} см, иначе клетки будут слишком мелкими.`
    : `Вектор в натуральную величину для типографии. Читается примерно с ${String(Math.round(state.cm) / 10).replace('.', ',')} м. Цвета RGB.`;
}

// ---------- проверка чтением ----------
let checkTimer, reader;
const loadReader = () => (reader ??= new Promise((done, fail) => {
  const s = document.createElement('script');
  s.src = new URL('../vendor/jsQR.js', import.meta.url);
  s.onload = () => done(window.jsQR);
  s.onerror = () => { reader = null; fail(new Error('reader')); };
  document.head.append(s);
}));

function photo(art, { perModule, angle = 0, fade = 0, soften = false }) {
  const source = toCanvas(art, Math.round(art.w * perModule), picture, '#ffffff');
  const pad = 24, side = Math.ceil(Math.hypot(source.width, source.height) * (angle ? 1 : 0) || Math.max(source.width, source.height)) + pad * 2;
  const out = document.createElement('canvas');
  const zoom = soften ? 1.7 : 1;
  out.width = out.height = Math.round(side * zoom);
  const c = out.getContext('2d', { willReadFrequently: true });
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, out.width, out.height);
  c.translate(out.width / 2, out.height / 2);
  c.rotate((angle * Math.PI) / 180);
  c.scale(zoom, zoom);
  c.drawImage(source, -source.width / 2, -source.height / 2);
  if (fade) {
    c.resetTransform();
    c.fillStyle = `rgba(128,128,128,${fade})`;
    c.fillRect(0, 0, out.width, out.height);
  }
  return c.getImageData(0, 0, out.width, out.height);
}

/** Читает готовую картинку так же, как телефон: чётко, мелко и под углом. */
async function check({ art, content }) {
  const jsQR = await loadReader();
  const read = (options, inversionAttempts = 'dontInvert') => {
    const p = photo(art, options);
    const found = jsQR(p.data, p.width, p.height, { inversionAttempts });
    return !!found && new TextDecoder().decode(new Uint8Array(found.binaryData)) === content.data;
  };
  const clean = read({ perModule: 7 });
  if (!clean) return read({ perModule: 7 }, 'attemptBoth') ? 'inverted' : 'bad';
  const hard = [read({ perModule: 3, soften: true }), read({ perModule: 5, angle: 14, fade: 0.45 })];
  return hard.every(Boolean) ? 'good' : 'weak';
}

const MARK = {
  good: '<path d="M5 12.500l4.500 4.500L19 7.500" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
  weak: '<path d="M12 6v7.500M12 18v.01" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
  bad: '<path d="M7 7l10 10M17 7L7 17" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
};
function schedule() {
  clearTimeout(checkTimer);
  const job = current;
  checkTimer = setTimeout(async () => {
    let verdict;
    try { verdict = await check(job); } catch { verdict = 'none'; }
    if (job !== current) return;
    const { style } = state;
    const low = !style.transparent && contrast(style.fg, style.bg) < 4 || contrast(style.eye || style.fg, style.bg) < 4;
    const texts = {
      good: state.mode === 'many' ? 'Образец читается. Остальные проверю при скачивании' : 'Проверено: читается чётко, мелко и под углом',
      weak: low ? 'Читается, но контраст маловат' : 'Читается, но с трудом, когда мелко или под углом',
      inverted: 'Светлый код на тёмном: прочитают не все телефоны',
      bad: 'Не читается. Такой код печатать нельзя',
      none: 'Не удалось запустить проверку, проверьте код телефоном',
    };
    const fixable = verdict !== 'good' && verdict !== 'none';
    $('verdict').innerHTML = `<span><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">${MARK[verdict] || MARK[verdict === 'inverted' ? 'bad' : 'weak']}</svg>${texts[verdict]}</span>${fixable ? '<button type="button" id="fix">Исправить</button>' : ''}`;
    $('verdict').dataset.state = verdict;
  }, 220);
}

function darker(hex, against) {
  let c = rgb(hex), out = hex;
  for (let i = 0; i < 40 && contrast(out, against) < 5.5; i++) {
    c = c.map((v) => v * 0.9);
    out = '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  }
  return out;
}
// Меняет только то, что мешает: сначала цвета, затем логотип, затем форму
async function fix() {
  const s = state.style;
  const attempts = [
    () => { if (luminance(s.fg) > luminance(s.bg)) [s.fg, s.bg] = [s.bg, s.fg]; const paper = s.transparent ? '#ffffff' : s.bg; if (luminance(paper) < 0.4) s.bg = '#ffffff'; const p = s.transparent ? '#ffffff' : s.bg; s.fg = darker(s.fg, p); if (s.eye) s.eye = darker(s.eye, p); },
    () => { s.level = 'auto'; s.logoSize = Math.min(s.logoSize, 0.24); },
    () => { s.logoSize = 0.18; },
    () => { if (['dots', 'gems', 'rows', 'columns', 'tiles'].includes(s.module)) s.module = 'soft'; },
    () => { s.module = s.frame = s.center = 'square'; },
  ];
  for (const attempt of attempts) {
    attempt();
    const qr = build(current.content.data);
    if (await check({ content: current.content, art: compose(qr, s) }) === 'good') break;
  }
  controls();
  update();
  toast('Поправил, код снова читается');
}

// ---------- сохранение ----------
const canvasBlob = (canvas, type = 'image/png', quality) => new Promise((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error('canvas'))), type, quality));

async function logoJpeg() {
  if (!state.style.image || !picture) return null;
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 1200 / Math.max(picture.naturalWidth, picture.naturalHeight));
  canvas.width = Math.max(1, Math.round(picture.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(picture.naturalHeight * scale));
  const c = canvas.getContext('2d');
  c.fillStyle = state.style.transparent ? '#ffffff' : state.style.bg;
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.drawImage(picture, 0, 0, canvas.width, canvas.height);
  const blob = await canvasBlob(canvas, 'image/jpeg', 0.94);
  return { bytes: new Uint8Array(await blob.arrayBuffer()), width: canvas.width, height: canvas.height };
}
async function render(art, jpeg) {
  if (state.format === 'svg') return new Blob([toSvg(art)], { type: 'image/svg+xml' });
  if (state.format === 'pdf') return toPdf(art, state.cm, jpeg);
  return canvasBlob(toCanvas(art, Number(state.px), picture));
}

async function give(blob, name) {
  const host = window.claude?.use ? await window.claude.use('downloads') : null;
  if (host) return host.save({ filename: name, data: blob });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}

let busy = false;
async function save() {
  if (busy || $('save').disabled) return;
  busy = true;
  const label = $('save').textContent;
  try {
    const jpeg = state.format === 'pdf' ? await logoJpeg() : null;
    if (state.mode === 'many') {
      const files = [], unread = [];
      for (const [i, row] of rows.entries()) {
        const art = compose(build(row.data), rowStyle(row));
        const blob = await render(art, jpeg);
        if (['bad', 'inverted'].includes(await check({ art, content: { data: row.data } }).catch(() => 'none'))) unread.push(row.line);
        files.push({ name: `${row.name}.${state.format}`, bytes: new Uint8Array(await blob.arrayBuffer()) });
        if (i % 5 === 4) {
          $('save').textContent = $('dockSave').textContent = `Готово ${i + 1} из ${rows.length}`;
          await new Promise((r) => setTimeout(r));
        }
      }
      await give(zip(files), 'qr-codes.zip');
      toast(unread.length ? `Архив готов, но не читаются строки: ${unread.slice(0, 6).join(', ')}` : `Архив готов, все коды читаются: ${files.length}`);
    } else {
      const v = state.values[state.type] || {};
      const name = fileName({ url: v.url, telegram: v.user, wifi: v.ssid && 'wifi-' + v.ssid, contact: [v.first, v.last].filter(Boolean).join(' ') || v.org, event: v.title }[state.type] || 'qr-' + state.type);
      await give(await render(current.art, jpeg), `${name}.${state.format}`);
      toast($('verdict').dataset.state === 'bad' ? 'Файл сохранён, но код не читается' : 'Файл готов');
    }
  } catch (e) {
    console.error(e);
    toast('Не удалось сохранить файл. Попробуйте размер поменьше');
  } finally {
    busy = false;
    $('save').textContent = $('dockSave').textContent = label;
  }
}
async function copy() {
  try {
    const blob = canvasBlob(toCanvas(current.art, 1024, picture));
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    toast('Картинка скопирована');
  } catch {
    toast('Браузер не дал скопировать картинку, скачайте файл');
  }
}

// ---------- форма ----------
function fields() {
  const values = (state.values[state.type] ??= {});
  $('fields').innerHTML = TYPES[state.type].fields.filter((f) => !f.when || f.when(values)).map((f) => {
    const value = values[f.id] ?? '', common = `id="f-${f.id}" data-field="${f.id}" aria-describedby="e-${f.id}"`;
    if (f.type === 'check') return `<label class="check"><input type="checkbox" data-field="${f.id}" ${value ? 'checked' : ''}><span>${f.label}</span></label>`;
    let input;
    if (f.type === 'select') input = `<select ${common}>${f.options.map(([v, n]) => `<option value="${v}" ${v === value ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
    else if (f.type === 'area') input = `<textarea ${common} rows="3" placeholder="${html(f.placeholder || '')}">${html(value)}</textarea>`;
    else input = `<input ${common} type="${f.secret ? 'password' : f.type || 'text'}" ${f.mode ? `inputmode="${f.mode}"` : ''} ${f.secret ? 'autocomplete="off"' : ''} autocapitalize="off" spellcheck="false" placeholder="${html(f.placeholder || '')}" value="${html(value)}">`;
    if (f.secret) input = `<div class="secret">${input}<button type="button" data-reveal="f-${f.id}">Показать</button></div>`;
    return `<div class="field ${f.half ? 'half' : ''}"><label for="f-${f.id}">${f.label}</label>${input}${f.hint ? `<small>${f.hint}</small>` : ''}<small class="err" id="e-${f.id}"></small></div>`;
  }).join('');
}
function showError({ error, field }) {
  $('fields').querySelectorAll('.err').forEach((e) => { e.textContent = ''; });
  $('fields').querySelectorAll('[aria-invalid]').forEach((e) => e.removeAttribute('aria-invalid'));
  if (!error || !touched.has(state.type + field)) return;
  const place = $('e-' + field);
  if (place) { place.textContent = error; $('f-' + field).setAttribute('aria-invalid', 'true'); }
}

const picSvg = (d, box, evenodd = false) => `<svg viewBox="${box}" aria-hidden="true"><path d="${pathData(d)}" ${evenodd ? 'fill-rule="evenodd"' : ''}/></svg>`;
const radio = (name, value, picture, label, checked) => `<label><input type="radio" name="${name}" value="${value}" ${checked ? 'checked' : ''}><span>${picture}${label}</span></label>`;
const SAMPLE = ['11011', '10110', '11101', '00111', '11010'];
const sampleOn = (x, y) => SAMPLE[y]?.[x] === '1';
const LAYOUT_ART = {
  none: '<path d="M8 8h24v24H8z"/>',
  caption: '<path d="M10 4h20v20H10zM8 30h24v5H8z"/>',
  card: '<path fill-rule="evenodd" d="M10 2h20a4 4 0 0 1 4 4v28a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4V6a4 4 0 0 1 4-4zM9 5v21h22V5z"/><path d="M13 9h14v13H13z"/>',
  bubble: '<path d="M10 2h20v20H10zM20 23l4 4h7a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3v-5a3 3 0 0 1 3-3h7z"/>',
  border: '<path d="M12 8h16v16H12zM14 32h12v5H14z"/><path d="M11 34H9a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4h22a4 4 0 0 1 4 4v23a4 4 0 0 1-4 4h-2" fill="none" stroke="currentColor" stroke-width="2.500"/>',
};
const LEVEL_NAMES = { auto: 'Подобрать', L: '7%', M: '15%', Q: '25%', H: '30%' };
const COLORS = {
  fg: ['Клетки', ['#101114', '#1f2bff', '#0d5a41', '#5a1a63', '#4a2412', '#23256b', '#b3261a', '#1a2a33']],
  eye: ['Углы', ['', '#101114', '#d8331a', '#a3195b', '#a84a12', '#0b6e8f', '#1f2bff']],
  accent: ['Подпись', ['', '#101114', '#d8331a', '#a84a12', '#0d5a41', '#1f2bff']],
  bg: ['Фон', ['#ffffff', '#fbeedb', '#f1f7e6', '#e6f1ff', '#ffe9ef', '#fff3b8']],
};
const shown = (key) => state.style[key] || (key === 'accent' ? state.style.eye : '') || state.style.fg;
const sampleQr = encode('KVADRAT', 'M');

function controls() {
  const s = state.style;
  $('types').innerHTML = Object.entries(TYPES).map(([k, t]) => radio('type', k, '', t.name, k === state.type)).join('');
  $('module').innerHTML = Object.entries(MODULES).map(([k, [n, f]]) => radio('module', k, picSvg(f(sampleOn, 5), '-.2 -.2 5.4 5.4'), n, k === s.module)).join('');
  $('frame').innerHTML = Object.entries(FRAMES).map(([k, [n, f]]) => radio('frame', k, picSvg(f(0, 0, 0).flat(), '-.2 -.2 7.4 7.4', true), n, k === s.frame)).join('');
  $('center').innerHTML = Object.entries(CENTERS).map(([k, [n, f]]) => radio('center', k, picSvg(f(0, 0, 0), '-1 -1 5 5'), n, k === s.center)).join('');
  $('icon').innerHTML = radio('icon', '', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19L19 5" stroke="currentColor" stroke-width="2.500" stroke-linecap="round"/></svg>', 'Без него', !s.icon && !s.image)
    + (s.image ? radio('icon', 'own', `<img src="${html(s.image)}" alt="">`, 'Свой', true) : '')
    + Object.entries(ICONS).map(([k, [n, d, eo]]) => radio('icon', k, picSvg(d, '0 0 24 24', eo), n, k === s.icon)).join('');
  $('layout').innerHTML = Object.entries(LAYOUTS).map(([k, n]) => radio('layout', k, `<svg viewBox="0 0 40 40" aria-hidden="true">${LAYOUT_ART[k]}</svg>`, n, k === s.layout)).join('');
  $('level').innerHTML = ['auto', ...LEVELS].map((k) => radio('level', k, '', LEVEL_NAMES[k], k === s.level)).join('');
  colors();
  presets();
  extras();
}
function colors() {
  const s = state.style;
  $('colors').innerHTML = Object.entries(COLORS).filter(([k]) => (k !== 'accent' || s.layout !== 'none') && (k !== 'bg' || !s.transparent)).map(([k, [name, list]]) =>
    `<div class="color"><b>${name}</b><div class="pick"><input type="color" data-color="${k}" value="${shown(k)}" aria-label="${name}: выбрать цвет"><input type="text" data-hex="${k}" value="${shown(k)}" maxlength="7" spellcheck="false" aria-label="${name}: код цвета"></div><div class="sw">${list.map((c) =>
      `<button type="button" data-swatch="${k}" data-value="${c}" aria-pressed="${s[k] === c}" title="${c || 'Как клетки'}" aria-label="${name}: ${c || 'как клетки'}"><i style="--c:${c || `linear-gradient(135deg,${s.fg} 50%,${s.bg} 50%)`}"></i></button>`).join('')}</div></div>`).join('');
}
const LOOK = ['module', 'frame', 'center', 'fg', 'eye', 'accent', 'bg'];
function presets() {
  const item = ([name, look], i, own) => {
    const full = { ...BASE, ...look }, active = LOOK.every((k) => full[k] === state.style[k]);
    return `<div class="preset"><button type="button" data-preset="${own ? 'm' : 'p'}${i}" aria-pressed="${active}">${toSvg(compose(sampleQr, { ...full, icon: '', image: '', layout: 'none' }), { width: 100 })}${html(name)}</button>${own ? `<button type="button" class="del" data-del="${i}" aria-label="Удалить стиль «${html(name)}»"><i>×</i></button>` : ''}</div>`;
  };
  $('presets').innerHTML = mine.map((p, i) => item(p, i, true)).join('') + PRESETS.map((p, i) => item(p, i, false)).join('');
}
function extras() {
  const s = state.style;
  $('logoMore').hidden = !s.icon && !s.image;
  $('plateBox').hidden = !s.icon;
  $('roundBox').hidden = !s.image;
  $('textMore').hidden = s.layout === 'none';
  for (const el of $('tools').querySelectorAll('[name=transparent],[name=plate],[name=imageRound]')) el.checked = s[el.name];
  for (const el of $('tools').querySelectorAll('[name=logoSize],[name=text],[name=font]')) if (el !== document.activeElement) el.value = s[el.name];
}

function setColor(key, value) {
  state.style[key] = value;
  colors.skip = true;
  document.querySelectorAll(`[data-hex="${key}"],[data-color="${key}"]`).forEach((el) => { if (el !== document.activeElement) el.value = value || shown(key); });
  document.querySelectorAll(`[data-swatch="${key}"]`).forEach((el) => el.setAttribute('aria-pressed', el.dataset.value === value));
  presets();
  update();
}

const image = (src) => new Promise((done, fail) => { const i = new Image(); i.onload = () => done(i); i.onerror = fail; i.src = src; });
async function useLogo(file) {
  if (!file) return;
  if (file.size > 12e6) return toast('Файл больше 12 МБ, возьмите поменьше');
  const url = URL.createObjectURL(file);
  try {
    const source = await image(url);
    // уменьшаем до 800 px: этого хватает даже для крупной печати, а файлы остаются лёгкими
    const w = source.naturalWidth || 600, h = source.naturalHeight || 600;
    const scale = file.type === 'image/svg+xml' ? 800 / Math.max(w, h) : Math.min(1, 800 / Math.max(w, h));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL('image/png');
    picture = await image(data);
    Object.assign(state.style, { image: data, imageRatio: canvas.width / canvas.height, icon: '' });
    controls();
    update();
  } catch {
    toast('Не получилось открыть картинку. Подойдут PNG, JPG, WebP и SVG');
  } finally {
    URL.revokeObjectURL(url);
  }
}

// ---------- события ----------
const tools = $('tools');
tools.addEventListener('submit', (e) => e.preventDefault());
tools.addEventListener('input', (e) => {
  const el = e.target, { field, color, hex } = el.dataset;
  if (field) {
    state.values[state.type][field] = el.type === 'checkbox' ? el.checked : el.value;
    touched.add(state.type + field);
    if (field === 'security') fields();
    return update();
  }
  if (color) return setColor(color, el.value);
  if (hex) {
    const v = '#' + el.value.replace(/[^\da-f]/gi, '').toLowerCase();
    if (v.length === 7) setColor(hex, v);
    return;
  }
  if (el.id === 'list') { state.list = el.value; return update(); }
  if (!el.name || el.type === 'file') return;
  if (el.name === 'type') { state.type = el.value; fields(); return update(); }
  if (el.name === 'icon') {
    if (el.value === 'own') return;
    Object.assign(state.style, { icon: el.value, image: '' });
    picture = null;
    $('icon').querySelector('[value=own]')?.closest('label').remove();
  } else state.style[el.name] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? Number(el.value) : el.value;
  extras();
  if (['layout', 'transparent'].includes(el.name)) colors();
  if (LOOK.includes(el.name)) presets();
  update();
});
tools.addEventListener('focusout', (e) => {
  if (e.target.dataset.hex) e.target.value = shown(e.target.dataset.hex);
  if (e.target.dataset.field && e.target.value) { touched.add(state.type + e.target.dataset.field); }
});
tools.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const { swatch, value, preset, del, reveal } = b.dataset;
  if (swatch) setColor(swatch, value);
  if (preset) {
    const [, look] = (preset[0] === 'm' ? mine : PRESETS)[Number(preset.slice(1))];
    Object.assign(state.style, Object.fromEntries(LOOK.map((k) => [k, look[k] ?? BASE[k]])));
    controls();
    update();
    tools.querySelector(`[data-preset="${preset}"]`)?.focus({ preventScroll: true });
  }
  if (del) { mine.splice(Number(del), 1); store('kvadrat-styles', mine); presets(); }
  if (reveal) { const input = $(reveal), open = input.type === 'password'; input.type = open ? 'text' : 'password'; b.textContent = open ? 'Скрыть' : 'Показать'; }
});
$('keep').onclick = () => {
  if (mine.length >= 12) return toast('Можно хранить 12 стилей. Удалите лишний');
  mine.unshift([`Мой ${Math.max(0, ...mine.map(([n]) => Number(n.replace(/\D/g, '')))) + 1}`, Object.fromEntries(LOOK.map((k) => [k, state.style[k]]))]);
  toast(store('kvadrat-styles', mine) ? 'Стиль сохранён в этом браузере' : 'Браузер не даёт сохранять стили');
  presets();
};
$('logo').onchange = (e) => { useLogo(e.target.files[0]); e.target.value = ''; };
addEventListener('paste', (e) => { const f = [...(e.clipboardData?.files || [])].find((f) => f.type.startsWith('image/')); if (f) useLogo(f); });
$('csv').onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  const bytes = await file.arrayBuffer();
  let text;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { text = new TextDecoder('windows-1251').decode(bytes); } // Excel в Windows
  state.list = $('list').value = text;
  update();
};
$('sMake').onclick = () => {
  const from = Number($('sFrom').value), to = Number($('sTo').value), link = $('sLink').value.trim(), caption = $('sText').value.trim();
  if (!link.includes('{n}')) return toast('Поставьте {n} там, где нужен номер');
  if (!(to >= from) || to - from >= 500) return toast('Номера по возрастанию, не больше 500 за раз');
  state.list = $('list').value = Array.from({ length: to - from + 1 }, (_, i) => {
    const n = from + i, name = String(n).padStart(String(to).length, '0');
    return [`${fileName(caption.replaceAll('{n}', name), name)}`, link.replaceAll('{n}', n), caption.replaceAll('{n}', n)].map((v) => (/[;"]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v)).join('; ');
  }).join('\n');
  update();
};
document.querySelector('.mode').onclick = (e) => {
  const mode = e.target.dataset.mode;
  if (!mode) return;
  state.mode = mode;
  document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode));
  $('one').hidden = mode !== 'one';
  $('many').hidden = mode !== 'many';
  if (mode === 'many' && !state.list.trim()) $('sMake').click();
  $('list').value = state.list;
  update();
};
document.querySelector('.seg').addEventListener('change', (e) => { state.format = e.target.value; notes(); remember(); });
$('px').onchange = (e) => { state.px = e.target.value; remember(); };
$('cm').oninput = (e) => { const v = Number(e.target.value); if (v >= 1 && v <= 200) { state.cm = v; notes(); remember(); } };
$('cm').onblur = (e) => { e.target.value = state.cm; };
$('save').onclick = $('dockSave').onclick = save;
$('copy').onclick = copy;
$('verdict').onclick = (e) => { if (e.target.closest('#fix')) fix(); };
addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.code === 'KeyS') { e.preventDefault(); save(); } });
const seen = new IntersectionObserver(([entry]) => {
  const on = !entry.isIntersecting;
  $('dock').classList.toggle('on', on);
  $('dock').setAttribute('aria-hidden', !on);
  $('dockSave').tabIndex = on ? 0 : -1;
});
seen.observe($('save'));

// ---------- запуск ----------
document.querySelector(`[name=format][value=${state.format}]`).checked = true;
$('px').value = state.px;
$('cm').value = state.cm;
if (state.style.image) {
  try { picture = await image(state.style.image); } catch { state.style.image = ''; }
}
controls();
fields();
update();
