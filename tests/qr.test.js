import test from 'node:test';
import assert from 'node:assert/strict';
import { encode, TooLongError } from '../js/qr.js';
import { TYPES } from '../js/content.js';
import { parseList, fileName } from '../js/files.js';
import { compose, contrast, MODULES, FRAMES, CENTERS, LAYOUTS } from '../js/draw.js';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// jsQR — сборка UMD, а проект на ES-модулях, поэтому загружаем её в отдельный контекст
const box = { self: {}, Uint8ClampedArray, module: { exports: {} } };
box.exports = box.module.exports;
vm.runInNewContext(readFileSync(new URL('../vendor/jsQR.js', import.meta.url), 'utf8'), box);
const jsQR = box.module.exports.default || box.module.exports;

function read(text, level) {
  const { size, dark } = encode(text, level), k = 4, n = (size + 8) * k;
  const pixels = new Uint8ClampedArray(n * n * 4).fill(255);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (dark[Math.floor(y / k) - 4]?.[Math.floor(x / k) - 4]) pixels.fill(0, (y * n + x) * 4, (y * n + x) * 4 + 3);
  }
  return new TextDecoder().decode(new Uint8Array(jsQR(pixels, n, n).binaryData));
}

test('код читается на всех уровнях', () => {
  for (const level of 'LMQH') for (const text of ['https://example.com/меню?x=1', 'Қазақстан ₸ 😀', 'x'.repeat(300)]) assert.equal(read(text, level), text);
});
test('предельная длина', () => {
  assert.equal(encode('a'.repeat(2953), 'L').version, 40);
  assert.throws(() => encode('a'.repeat(2954), 'L'), TooLongError);
  assert.equal(encode('1'.repeat(7089), 'L').version, 40);
});
const make = (type, values) => TYPES[type].build(values);
test('ссылки', () => {
  assert.equal(make('url', { url: ' example.com/a ' }).data, 'https://example.com/a');
  assert.equal(make('url', { url: 'http://localhost:3000' }).data, 'http://localhost:3000');
  for (const url of ['', 'просто текст', 'example']) assert.ok(make('url', { url }).error, url);
});
test('Telegram', () => {
  for (const user of ['@durov', 'durov', 'https://t.me/durov', 't.me/durov?x=1']) assert.equal(make('telegram', { user }).data, 'https://t.me/durov');
  assert.equal(make('telegram', { user: 'my_bot', start: 'table_5' }).data, 'https://t.me/my_bot?start=table_5');
  assert.ok(make('telegram', { user: 'имя' }).error);
  assert.ok(make('telegram', { user: 'my_bot', start: 'стол 5' }).error);
});
test('Wi-Fi экранирует служебные знаки', () => {
  assert.equal(make('wifi', { ssid: 'My;Net', security: 'WPA', password: 'a:b,c"d\\e1' }).data, 'WIFI:T:WPA;S:My\\;Net;P:a\\:b\\,c\\"d\\\\e1;;');
  assert.equal(make('wifi', { ssid: 'Free', security: 'nopass', hidden: true }).data, 'WIFI:T:nopass;S:Free;H:true;;');
  assert.ok(make('wifi', { ssid: 'x', security: 'WPA', password: 'short' }).error);
});
test('телефон, WhatsApp, почта', () => {
  assert.equal(make('phone', { phone: '8 (701) 234-56-78' }).data, 'tel:+77012345678');
  assert.equal(make('whatsapp', { phone: '+7 701 234 56 78', text: 'Привет!' }).data, 'https://wa.me/77012345678?text=%D0%9F%D1%80%D0%B8%D0%B2%D0%B5%D1%82!');
  assert.equal(make('email', { to: 'a@b.kz', subject: 'Заказ №5' }).data, 'mailto:a@b.kz?subject=%D0%97%D0%B0%D0%BA%D0%B0%D0%B7%20%E2%84%965');
});
test('контакт и событие', () => {
  const v = make('contact', { first: 'Анна', last: 'Ким', phone: '87012345678', org: 'A; B' }).data;
  assert.match(v, /N:Ким;Анна;;;\r\nFN:Анна Ким\r\nORG:A\\; B\r\nTEL;TYPE=CELL:\+77012345678/);
  const e = make('event', { title: 'Открытие', from: '2027-01-05T18:30', to: '2027-01-05T20:00' }).data;
  assert.match(e, /DTSTART:20270105T183000\r\nDTEND:20270105T200000/);
  assert.ok(make('event', { title: 'x', from: '2027-01-05T18:30', to: '2027-01-05T18:00' }).error);
});
test('список', () => {
  const list = parseList('Стол 1; https://a.kz; Подпись\nhttps://b.kz\n\nСтол 1\thttps://c.kz\n"a;b"; "x ""y"""');
  assert.deepEqual(list.map((r) => [r.name, r.data, r.caption]), [['Стол 1', 'https://a.kz', 'Подпись'], ['b.kz', 'https://b.kz', ''], ['Стол 1-2', 'https://c.kz', ''], ['a;b', 'x "y"', '']]);
  assert.deepEqual(parseList('Зал; WIFI:T:WPA;S:Cafe;P:12345678;;; Наш Wi-Fi\nWIFI:T:nopass;S:A;;').map((r) => [r.name, r.data, r.caption]), [['Зал', 'WIFI:T:WPA;S:Cafe;P:12345678;;', 'Наш Wi-Fi'], ['wifi', 'WIFI:T:nopass;S:A;;', '']]);
  assert.equal(parseList('a; b; c; d')[0].data, '');
  assert.equal(fileName('a/b:c?'), 'a-b-c');
});
test('рисунок собирается для любых форм', () => {
  const qr = encode('https://example.com', 'H');
  for (const module in MODULES) for (const frame in FRAMES) for (const center in CENTERS) for (const layout in LAYOUTS) {
    const art = compose(qr, { module, frame, center, layout, fg: '#111111', bg: '#ffffff', text: 'Меню', font: 'wide', icon: 'heart', plate: true, logoSize: 0.24 });
    assert.ok(art.shapes.every((s) => s.d.every((c) => c.slice(1).every(Number.isFinite))));
  }
  assert.equal(Math.round(contrast('#000000', '#ffffff')), 21);
});
