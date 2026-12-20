# Locale Check

<img src="src/assets/icon.svg" alt="Locale Check icon" width="112">

[English](README.md) · [Russian](README.ru.md) · [Spanish](README.es.md)

![JavaScript ES modules](https://img.shields.io/badge/JavaScript-ES%20modules-F7DF1E?logo=javascript&logoColor=black)
![Node.js 22+](https://img.shields.io/badge/Node.js-22%2B-339933?logo=nodedotjs&logoColor=white)
![HTML / CSS](https://img.shields.io/badge/UI-HTML%20%2F%20CSS-4472C4)
[![License MIT](https://img.shields.io/badge/License-MIT-22A669)](LICENSE)

Поиск пропущенных ключей перевода и несовпадающих плейсхолдеров в JSON.

![Скриншот Locale Check](docs/images/preview.jpg)

Автор: [d9911](https://github.com/d9911).

<details>
<summary>Запуск</summary>

Windows: `Start.cmd`

macOS / Linux: `sh start.sh`

[Открыть приложение](http://127.0.0.1:8835/).

</details>

<details>
<summary>Командная строка</summary>

Для скриптов и CI. Те же правила, что в браузере; файлы только читаются.

```sh
node cli.mjs check locales/en.json locales/fr.json locales/de.json   # сверить переводы с исходным файлом
node cli.mjs check --dir locales --base en                           # сверить все остальные *.json в папке
node cli.mjs check --dir locales --base en --format github           # аннотации для CI (::error file=...)
```

Проблемы сгруппированы по файлам: нет ключа, лишний ключ, несовпадение плейсхолдеров (с ожидаемыми и найденными). Параметры: `--format text|json|github`, `--check-empty`, `--ignore-extra`. Коды выхода: `0` — всё в порядке, `1` — есть проблемы, `2` — файл не читается или некорректен. Проверяются ключи и плейсхолдеры, а не качество перевода. Все параметры: `node cli.mjs help`.

</details>

<details>
<summary>Обслуживание</summary>

```sh
npm run clean         # показать то, что можно удалить (node_modules, логи, служебные файлы ОС); ничего не удаляет
npm run clean:apply   # удалить; файлы под контролем git не затрагиваются
```

Те же команды: `make clean` и `make clean-apply`. `node scripts/clean.mjs --runtime` дополнительно считает мусором `runtime/`. Работает автономно, файлы вне этой папки не используются.

</details>
