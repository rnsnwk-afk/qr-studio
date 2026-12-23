<a id="top"></a>

<p align="center">
  <a href="https://rnsnwk-afk.github.io/qr-studio/"><picture><source media="(max-width: 576px) and (prefers-color-scheme: light)" srcset="docs/look/compact-light.svg"><source media="(max-width: 576px)" srcset="docs/look/compact.svg"><source media="(prefers-color-scheme: light)" srcset="docs/look/cover-light.svg"><img src="docs/look/cover.svg" alt="Квадрат. QR-коды для экрана и печати" width="100%"></picture></a>
</p>

<p align="center">
  <a href="https://rnsnwk-afk.github.io/qr-studio/"><img src="docs/look/open.svg" alt="Открыть" height="42"></a> &nbsp;
  <a href="#start"><img src="docs/look/start.svg" alt="Запуск" height="42"></a> &nbsp;
  <a href="#more"><img src="docs/look/all.svg" alt="Инструменты" height="42"></a>
</p>

<p align="center">
  <strong>Генератор QR-кодов, который сам проверяет, читается ли код, и отдаёт файлы для печати.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&amp;logoColor=black" alt="JavaScript">
  <img src="https://img.shields.io/badge/HTML-E34F26?logo=html5&amp;logoColor=white" alt="HTML">
  <img src="https://img.shields.io/badge/CSS-663399?logo=css&amp;logoColor=white" alt="CSS">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-lightgrey" alt="MIT"></a>
</p>

<p align="center">
  <picture><source media="(prefers-color-scheme: light)" srcset="docs/look/flow-light.svg"><img src="docs/look/flow.svg" alt="Введи данные · Оформи код · Проверь и скачай" width="100%"></picture>
</p>

<a id="demo"></a>

<p align="center">
  <a href="https://rnsnwk-afk.github.io/qr-studio/"><img width="100%" src="docs/screen.webp" alt="Квадрат: настройки слева, готовый QR-код справа"></a>
</p>

## <a><img src="docs/look/star.svg" width="34" alt="" align="absmiddle"></a>&nbsp; Что умеет

- **Девять видов кодов:** ссылка, Telegram с меткой для бота, Wi-Fi, контакт, WhatsApp, телефон, почта, событие в календарь и текст.
- **Проверка чтением.** Готовая картинка распознаётся три раза: чётко, мелко и под углом при слабом контрасте. Если код читается плохо, кнопка «Исправить» меняет цвета, логотип или форму.
- **Внешний вид:** восемь форм клеток, отдельные формы и цвет углов, свой логотип или значок, подпись в четырёх рамках.
- **Файлы:** PNG до 4096 px, SVG и PDF в натуральную величину. Подписи переведены в кривые, шрифты в типографии не нужны.
- **Списком:** до 500 кодов из таблицы или серии с номерами одним архивом. Каждый код проверяется при скачивании.
- **Приватность:** всё считается в браузере, содержимое кодов никуда не отправляется, пароль Wi-Fi не сохраняется.

## <a><img src="docs/look/plug.svg" width="34" alt="" align="absmiddle"></a>&nbsp; Как устроено

Без сборки и фреймворков, обычные ES-модули.

| Файл | Что делает |
|---|---|
| `js/qr.js` | кодировщик QR: версии 1–40, коррекция ошибок, выбор маски |
| `js/content.js` | превращает поля формы в строку для камеры и проверяет ввод |
| `js/draw.js` | рисует код кривыми, выводит SVG, PNG и PDF |
| `js/files.js` | ZIP, разбор списка, имена файлов |
| `js/app.js` | интерфейс и проверка чтением |

<a id="start"></a>

## <a><img src="docs/look/terminal.svg" width="34" alt="" align="absmiddle"></a>&nbsp; Запуск и тесты

<p align="center">
  <picture><source media="(prefers-color-scheme: light)" srcset="docs/look/terminal-light.svg"><img src="docs/look/terminal.svg" alt="Как склонировать репозиторий" width="100%"></picture>
</p>

```sh
python3 -m http.server 8000   # затем откройте http://localhost:8000
node --test                   # нужен Node.js 20 или новее
```

## <a><img src="docs/look/note.svg" width="34" alt="" align="absmiddle"></a>&nbsp; Лицензии

Код распространяется по лицензии MIT. Распознавание: [jsQR](https://github.com/cozmo/jsQR), Apache 2.0. Контуры букв: Onest и Unbounded, SIL Open Font License 1.1.

<p align="center">
  <img src="docs/look/line.svg" alt="" width="100%">
</p>

<details>

<summary><strong>Статистика проекта</strong></summary>

<p align="center">
  <a href="https://github.com/rnsnwk-afk/qr-studio/commits/main"><img src="https://img.shields.io/github/last-commit/rnsnwk-afk/qr-studio?style=flat&amp;color=8961ed" alt="Последний коммит"></a>
  <a href="https://github.com/rnsnwk-afk/qr-studio/stargazers"><img src="https://img.shields.io/github/stars/rnsnwk-afk/qr-studio?style=flat&amp;color=8961ed" alt="Звёзды"></a>
  <a href="https://github.com/rnsnwk-afk/qr-studio/forks"><img src="https://img.shields.io/github/forks/rnsnwk-afk/qr-studio?style=flat&amp;color=8961ed" alt="Форки"></a>
  <a href="https://github.com/rnsnwk-afk/qr-studio/issues"><img src="https://img.shields.io/github/issues/rnsnwk-afk/qr-studio?style=flat&amp;color=8961ed" alt="Открытые задачи"></a>
  <a href="https://github.com/rnsnwk-afk/qr-studio/"><img src="https://img.shields.io/github/repo-size/rnsnwk-afk/qr-studio?style=flat&amp;color=8961ed" alt="Размер репозитория"></a>
</p>

<p align="center">
  <a href="https://github.com/rnsnwk-afk/qr-studio/graphs/contributors"><picture><source media="(prefers-color-scheme: light)" srcset="docs/showcase/chart-light.svg"><img src="docs/showcase/chart.svg" alt="Языки и коммиты проекта" width="100%"></picture></a>
</p>

<p align="center">
  <a href="https://github.com/rnsnwk-afk/qr-studio/commits/main/"><picture><source media="(prefers-color-scheme: light)" srcset="docs/showcase/events-light.svg"><img src="docs/showcase/events.svg" alt="Коммиты за 30 дней" width="100%"></picture></a>
</p>

<p align="center">
  <a href="https://github.com/rnsnwk-afk/qr-studio/commits/main/"><picture><source media="(prefers-color-scheme: light)" srcset="docs/showcase/grid-light.svg"><img src="docs/showcase/grid.svg" alt="Календарь коммитов" width="100%"></picture></a>
</p>

<p align="center">
  <sub>Графики на 23.12.2026 · <a href="docs/showcase/">Галерея оформления</a></sub>
</p>

</details>

<a id="more"></a>

<h3 align="center">Инструменты</h3>

<p align="center">
  <a href="https://github.com/rnsnwk-afk/focus-timer"><img src="docs/look/tile-focus-timer.svg" alt="Фокус" width="114"></a>
  <a href="https://github.com/rnsnwk-afk/world-clock"><img src="docs/look/tile-world-clock.svg" alt="Полдень" width="114"></a>
  <a href="https://github.com/rnsnwk-afk/typing-speed"><img src="docs/look/tile-typing-speed.svg" alt="Темп" width="114"></a>
  <a href="https://github.com/rnsnwk-afk/palette-studio"><img src="docs/look/tile-palette-studio.svg" alt="Пигмент" width="114"></a>
  <a href="https://github.com/rnsnwk-afk/markdown-notes"><img src="docs/look/tile-markdown-notes.svg" alt="Поля" width="114"></a>
  <a href="https://github.com/rnsnwk-afk/gradient-studio"><img src="docs/look/tile-gradient-studio.svg" alt="Перелив" width="114"></a>
  <a href="https://github.com/rnsnwk-afk/kanban-board"><img src="docs/look/tile-kanban-board.svg" alt="Поток" width="114"></a>
</p>

<p align="center">
  <a href="https://rnsnwk-afk.github.io/rnsnwk-afk/?category=tools#catalog">Веб-инструменты</a> &nbsp;·&nbsp; <a href="https://github.com/rnsnwk-afk/qr-studio/discussions">Обсуждения</a> &nbsp;·&nbsp; <a href="https://github.com/rnsnwk-afk/qr-studio/releases/tag/showcase-2026.12">Скачать оформление</a>
</p>

<p align="center">
  <a href="https://github.com/rnsnwk-afk">Все проекты</a> · <a href="https://github.com/rnsnwk-afk/qr-studio/issues">Сообщить об ошибке</a> · <a href="LICENSE">MIT</a>
</p>

<p align="center">
  <a href="#top"><picture><source media="(prefers-color-scheme: light)" srcset="docs/look/footer-light.svg"><img src="docs/look/footer.svg" alt="Наверх" width="100%"></picture></a>
</p>
