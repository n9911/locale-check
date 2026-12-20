# Locale Check

<img src="src/assets/icon.svg" alt="Locale Check icon" width="112">

[English](README.md) · [Russian](README.ru.md) · [Spanish](README.es.md)

![JavaScript ES modules](https://img.shields.io/badge/JavaScript-ES%20modules-F7DF1E?logo=javascript&logoColor=black)
![Node.js 22+](https://img.shields.io/badge/Node.js-22%2B-339933?logo=nodedotjs&logoColor=white)
![HTML / CSS](https://img.shields.io/badge/UI-HTML%20%2F%20CSS-4472C4)
[![License MIT](https://img.shields.io/badge/License-MIT-22A669)](LICENSE)

Detecta claves de traducción ausentes y marcadores distintos en archivos JSON.

![Captura de Locale Check](docs/images/preview.jpg)

Autor: [d9911](https://github.com/d9911).

<details>
<summary>Ejecutar</summary>

Windows: `Start.cmd`

macOS / Linux: `sh start.sh`

[Abrir la aplicación](http://127.0.0.1:8835/).

</details>

<details>
<summary>Línea de comandos</summary>

Para scripts y CI. Mismas reglas que la herramienta del navegador; solo lee archivos.

```sh
node cli.mjs check locales/en.json locales/fr.json locales/de.json   # compara traducciones con el archivo fuente
node cli.mjs check --dir locales --base en                           # compara el resto de *.json de la carpeta
node cli.mjs check --dir locales --base en --format github           # anotaciones para CI (::error file=...)
```

Los problemas se agrupan por archivo: claves ausentes, claves sobrantes y marcadores que no coinciden (con lo esperado y lo encontrado). Opciones: `--format text|json|github`, `--check-empty`, `--ignore-extra`. Códigos de salida: `0` sin problemas, `1` con problemas, `2` archivo ilegible o inválido. Se comprueban claves y marcadores, no la calidad de la traducción. Todas las opciones: `node cli.mjs help`.

</details>

<details>
<summary>Mantenimiento</summary>

```sh
npm run clean         # lista lo que se puede borrar (node_modules, logs, archivos del sistema); no borra nada
npm run clean:apply   # lo borra; los archivos rastreados por git nunca se eliminan
```

También: `make clean` y `make clean-apply`. `node scripts/clean.mjs --runtime` trata además `runtime/` como basura. Es autónomo: no usa archivos fuera de esta carpeta.

</details>
