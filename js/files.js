// ZIP без сжатия, разбор списка и имена файлов.

const TABLE = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
const crc32 = (bytes) => {
  let c = 0xffffffff;
  for (const b of bytes) c = TABLE[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

/** files: [{ name, bytes }] */
export function zip(files, date = new Date()) {
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
  const day = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  const parts = [], central = [];
  let offset = 0;
  const header = (fields) => {
    const view = new DataView(new ArrayBuffer(fields.reduce((n, [size]) => n + size, 0)));
    let at = 0;
    for (const [size, value] of fields) {
      if (size === 2) view.setUint16(at, value, true); else view.setUint32(at, value, true);
      at += size;
    }
    return new Uint8Array(view.buffer);
  };
  for (const { name, bytes } of files) {
    const title = new TextEncoder().encode(name);
    // 0x0800: имена в UTF-8, чтобы русские названия не ломались
    const common = [[2, 20], [2, 0x0800], [2, 0], [2, time], [2, day], [4, crc32(bytes)], [4, bytes.length], [4, bytes.length], [2, title.length], [2, 0]];
    const local = header([[4, 0x04034b50], ...common]);
    parts.push(local, title, bytes);
    central.push(header([[4, 0x02014b50], [2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]]), title);
    offset += local.length + title.length + bytes.length;
  }
  const size = central.reduce((n, b) => n + b.length, 0);
  return new Blob([...parts, ...central, header([[4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, size], [4, offset], [2, 0]])], { type: 'application/zip' });
}

export const fileName = (s, fallback = 'qr-code') =>
  s.trim().replace(/^https?:\/\//, '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/^[-. ]+|[-. ]+$/g, '').slice(0, 60) || fallback;

function cells(line, separator) {
  const out = [];
  let cell = '', quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && !cell.trim()) { quoted = true; cell = ''; }
    else if (c === separator) { out.push(cell.trim()); cell = ''; }
    else cell += c;
  }
  return [...out, cell.trim()];
}

/** Строка: «имя файла; содержимое; подпись». Можно оставить одно содержимое. */
export function parseList(source) {
  const used = new Map();
  return source.replace(/^\ufeff/, '').split(/\r?\n/).filter((l) => l.trim()).map((line, i) => {
    // в строке Wi-Fi свои точки с запятой: она заканчивается на «;;»
    const net = line.match(/^(?:([^;\t]*)[;\t]\s*)?(WIFI:.*?;;)\s*(?:[;\t]\s*(.*))?$/i);
    const parts = net ? [net[1]?.trim() || 'wifi', net[2], net[3]?.trim() || ''] : cells(line, line.includes('\t') ? '\t' : ';');
    const extra = parts.slice(3).some(Boolean); // лишние столбцы: скорее всего, в содержимом есть «;» без кавычек
    const [name, data, caption = ''] = parts.length === 1 ? ['', parts[0]] : parts;
    let title = fileName(name || data, 'code-' + (i + 1));
    const key = title.toLowerCase(), seen = used.get(key) || 0;
    used.set(key, seen + 1);
    if (seen) title += '-' + (seen + 1);
    return { line: i + 1, name: title, data: extra ? '' : data, caption };
  });
}
