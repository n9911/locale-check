# Locale Check

<img src="src/assets/icon.svg" alt="Locale Check icon" width="112">

[English](README.md) · [Russian](README.ru.md) · [Spanish](README.es.md)

![JavaScript ES modules](https://img.shields.io/badge/JavaScript-ES%20modules-F7DF1E?logo=javascript&logoColor=black)
![Node.js 22+](https://img.shields.io/badge/Node.js-22%2B-339933?logo=nodedotjs&logoColor=white)
![HTML / CSS](https://img.shields.io/badge/UI-HTML%20%2F%20CSS-4472C4)
[![License MIT](https://img.shields.io/badge/License-MIT-22A669)](LICENSE)

Find missing translation keys and placeholder mismatches in JSON files.

![Locale Check screenshot](docs/images/preview.jpg)

Author: [d9911](https://github.com/d9911).

<details>
<summary>Run</summary>

Windows: `Start.cmd`

macOS / Linux: `sh start.sh`

[Open the app](http://127.0.0.1:8835/).

</details>

<details>
<summary>Command line</summary>

For scripts and CI. Uses the same rules as the browser tool; reads files only.

```sh
node cli.mjs check locales/en.json locales/fr.json locales/de.json   # compare translations with a source file
node cli.mjs check --dir locales --base en                           # compare every other *.json in the folder
node cli.mjs check --dir locales --base en --format github           # CI annotations (::error file=...)
```

Problems are grouped per file: missing keys, extra keys, placeholder mismatches (with expected and found). Options: `--format text|json|github`, `--check-empty`, `--ignore-extra`. Exit codes: `0` clean, `1` problems, `2` unreadable or invalid file. This checks keys and placeholders, not translation quality. `node cli.mjs help` shows all options.

</details>

<details>
<summary>Maintenance</summary>

```sh
npm run clean         # list regenerable junk (node_modules, logs, OS files); deletes nothing
npm run clean:apply   # delete it; files tracked by git are never removed
```

Also available as `make clean` and `make clean-apply`. `node scripts/clean.mjs --runtime` additionally treats `runtime/` as junk. Self-contained: no files outside this folder are used.

</details>
