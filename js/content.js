// Превращает поля формы в строку, которую понимает камера телефона.
// Каждый тип возвращает { data, result, error }: что записать, что увидит человек, что исправить.

const clean = (s) => (s ?? '').trim();
const digits = (s) => clean(s).replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '');
const wifi = (s) => clean(s).replace(/([\\;,:"])/g, '\\$1');
const card = (s) => clean(s).replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
const bad = (error, field) => ({ error, field });

function phone(value) {
  let n = digits(value);
  if (/^8\d{10}$/.test(n)) n = '+7' + n.slice(1);
  else if (/^\d{11,15}$/.test(n)) n = '+' + n;
  return /^\+\d{7,15}$/.test(n) || /^\d{2,6}$/.test(n) ? n : null;
}

export function webAddress(value) {
  let url = clean(value);
  if (!url) return null;
  if (!/^[a-z][a-z\d+.-]*:/i.test(url) || /^[\w.-]+:\d+/.test(url)) url = 'https://' + url;
  if (/\s/.test(url)) return null;
  try {
    const u = new URL(url);
    if (/^https?:$/.test(u.protocol) && !/\.[^.\s]{2,}$/.test(u.hostname) && !/^(localhost|\d+(\.\d+){3})$/.test(u.hostname)) return null;
    return url;
  } catch {
    return null;
  }
}

const stamp = (value) => value.replace(/[-:]/g, '') + '00';

export const TYPES = {
  url: {
    name: 'Ссылка',
    fields: [{ id: 'url', label: 'Адрес страницы', placeholder: 'example.com/menu', mode: 'url' }],
    build(v) {
      if (!clean(v.url)) return bad('Введите адрес страницы', 'url');
      const url = webAddress(v.url);
      if (!url) return bad('Адрес должен быть без пробелов и с доменом, например example.com', 'url');
      return { data: url, result: 'Откроется ' + url.replace(/^https?:\/\//, '').replace(/\/$/, '') };
    },
  },
  telegram: {
    name: 'Telegram',
    fields: [
      { id: 'user', label: 'Имя пользователя, бота или канала', placeholder: '@username' },
      { id: 'start', label: 'Метка для бота (необязательно)', placeholder: 'menu_table5', hint: 'Бот получит её в команде /start и узнает, какой код отсканировали' },
    ],
    build(v) {
      const user = clean(v.user).replace(/^(https?:\/\/)?(www\.)?(t\.me|telegram\.me)\//i, '').replace(/^@/, '').split(/[?/]/)[0];
      if (!user) return bad('Введите имя, например @username', 'user');
      if (!/^[a-z]\w{3,31}$/i.test(user)) return bad('В имени латинские буквы, цифры и _, от 4 до 32 знаков', 'user');
      const start = clean(v.start);
      if (start && !/^[\w-]{1,64}$/.test(start)) return bad('В метке латинские буквы, цифры, _ и -, до 64 знаков', 'start');
      return { data: `https://t.me/${user}${start ? '?start=' + start : ''}`, result: `Откроется @${user} в Telegram` };
    },
  },
  wifi: {
    name: 'Wi-Fi',
    fields: [
      { id: 'ssid', label: 'Название сети', placeholder: 'Cafe Guest' },
      { id: 'security', label: 'Защита', type: 'select', options: [['WPA', 'WPA, WPA2 или WPA3'], ['WEP', 'WEP'], ['nopass', 'Без пароля']] },
      { id: 'password', label: 'Пароль', secret: true, when: (v) => v.security !== 'nopass' },
      { id: 'hidden', label: 'Скрытая сеть', type: 'check' },
    ],
    build(v) {
      if (!clean(v.ssid)) return bad('Введите название сети', 'ssid');
      const kind = v.security || 'WPA';
      if (kind !== 'nopass' && !v.password) return bad('Введите пароль или выберите «Без пароля»', 'password');
      if (kind === 'WPA' && v.password.length < 8) return bad('Пароль WPA не короче 8 знаков', 'password');
      const pass = kind === 'nopass' ? '' : `P:${v.password.replace(/([\\;,:"])/g, '\\$1')};`;
      return { data: `WIFI:T:${kind};S:${wifi(v.ssid)};${pass}${v.hidden ? 'H:true;' : ''};`, result: `Телефон подключится к сети «${clean(v.ssid)}»` };
    },
  },
  contact: {
    name: 'Контакт',
    fields: [
      { id: 'first', label: 'Имя', half: true, placeholder: 'Анна' },
      { id: 'last', label: 'Фамилия', half: true, placeholder: 'Ким' },
      { id: 'phone', label: 'Телефон', placeholder: '+7 700 000 00 00', mode: 'tel' },
      { id: 'email', label: 'Почта', placeholder: 'anna@example.com', mode: 'email' },
      { id: 'org', label: 'Компания', half: true },
      { id: 'title', label: 'Должность', half: true },
      { id: 'site', label: 'Сайт', placeholder: 'example.com', mode: 'url' },
      { id: 'address', label: 'Адрес' },
    ],
    build(v) {
      const name = [clean(v.first), clean(v.last)].filter(Boolean).join(' ') || clean(v.org);
      if (!name) return bad('Введите имя или компанию', 'first');
      const tel = clean(v.phone) && phone(v.phone);
      if (tel === null) return bad('Проверьте номер телефона', 'phone');
      if (clean(v.email) && !/^\S+@\S+\.\S+$/.test(clean(v.email))) return bad('Проверьте адрес почты', 'email');
      const site = clean(v.site) && webAddress(v.site);
      if (site === null) return bad('Проверьте адрес сайта', 'site');
      const lines = ['BEGIN:VCARD', 'VERSION:3.0', `N:${card(v.last)};${card(v.first)};;;`, `FN:${card(name)}`];
      if (clean(v.org)) lines.push('ORG:' + card(v.org));
      if (clean(v.title)) lines.push('TITLE:' + card(v.title));
      if (tel) lines.push('TEL;TYPE=CELL:' + tel);
      if (clean(v.email)) lines.push('EMAIL:' + clean(v.email));
      if (site) lines.push('URL:' + site);
      if (clean(v.address)) lines.push(`ADR:;;${card(v.address)};;;;`);
      lines.push('END:VCARD');
      return { data: lines.join('\r\n'), result: `Предложит сохранить контакт «${name}»` };
    },
  },
  whatsapp: {
    name: 'WhatsApp',
    fields: [
      { id: 'phone', label: 'Номер в WhatsApp', placeholder: '+7 700 000 00 00', mode: 'tel' },
      { id: 'text', label: 'Готовое сообщение (необязательно)', type: 'area', placeholder: 'Здравствуйте! Хочу записаться' },
    ],
    build(v) {
      const n = phone(v.phone);
      if (!n || n.length < 8) return bad('Введите номер с кодом страны', 'phone');
      const text = clean(v.text);
      return { data: `https://wa.me/${n.replace('+', '')}${text ? '?text=' + encodeURIComponent(text) : ''}`, result: `Откроется чат WhatsApp с ${n}` };
    },
  },
  phone: {
    name: 'Телефон',
    fields: [{ id: 'phone', label: 'Номер телефона', placeholder: '+7 700 000 00 00', mode: 'tel' }],
    build(v) {
      const n = phone(v.phone);
      return n ? { data: 'tel:' + n, result: 'Предложит позвонить на ' + n } : bad('Введите номер с кодом страны', 'phone');
    },
  },
  email: {
    name: 'Почта',
    fields: [
      { id: 'to', label: 'Кому', placeholder: 'hello@example.com', mode: 'email' },
      { id: 'subject', label: 'Тема (необязательно)' },
      { id: 'body', label: 'Текст письма (необязательно)', type: 'area' },
    ],
    build(v) {
      const to = clean(v.to);
      if (!/^\S+@\S+\.\S+$/.test(to)) return bad('Введите адрес, например hello@example.com', 'to');
      const query = [['subject', v.subject], ['body', v.body]].filter(([, s]) => clean(s)).map(([k, s]) => `${k}=${encodeURIComponent(clean(s))}`).join('&');
      return { data: `mailto:${to}${query ? '?' + query : ''}`, result: `Откроется письмо на ${to}` };
    },
  },
  event: {
    name: 'Событие',
    fields: [
      { id: 'title', label: 'Название', placeholder: 'Открытие кофейни' },
      { id: 'from', label: 'Начало', type: 'datetime-local', half: true },
      { id: 'to', label: 'Конец', type: 'datetime-local', half: true },
      { id: 'place', label: 'Место (необязательно)' },
    ],
    build(v) {
      if (!clean(v.title)) return bad('Введите название события', 'title');
      if (!v.from) return bad('Укажите дату и время начала', 'from');
      if (v.to && v.to <= v.from) return bad('Конец должен быть позже начала', 'to');
      const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', 'SUMMARY:' + card(v.title), 'DTSTART:' + stamp(v.from)];
      if (v.to) lines.push('DTEND:' + stamp(v.to));
      if (clean(v.place)) lines.push('LOCATION:' + card(v.place));
      lines.push('END:VEVENT', 'END:VCALENDAR');
      return { data: lines.join('\r\n'), result: `Предложит добавить «${clean(v.title)}» в календарь` };
    },
  },
  text: {
    name: 'Текст',
    fields: [{ id: 'text', label: 'Текст', type: 'area', placeholder: 'Любой текст, номер заказа или промокод' }],
    build(v) {
      return clean(v.text) ? { data: v.text.trim(), result: 'Покажет текст' } : bad('Введите текст', 'text');
    },
  },
};
