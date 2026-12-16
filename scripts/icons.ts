import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { Resvg } from "@resvg/resvg-js";

const watcher = readFileSync("assets/brand/watcher.svg", "utf8");
const pine = "#0c3028";
const mint = "#63e6b4";

const tile = (foreground: string, background: string, radius: number, inset: number): string => {
  const size = 100 - 2 * inset;
  const mark = watcher
    .replace(mint, foreground)
    .replace("<svg ", `<svg x="${inset}" y="${inset}" width="${size}" height="${size}" `);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
    <rect width="100" height="100" rx="${radius}" fill="${background}"/>
    ${mark}
  </svg>`;
};

const render = (path: string, svg: string, size: number): void => {
  const icon = new Resvg(svg, { fitTo: { mode: "width", value: size } });
  writeFileSync(path, icon.render().asPng());
};

mkdirSync("public/icons", { recursive: true });
const darkIcon = tile(mint, pine, 23, 11);
const lightIcon = tile(pine, mint, 23, 11);
const lightMark = watcher.replace(mint, pine);

render("assets/brand/leshy-mark-dark-1024.png", watcher, 1024);
render("assets/brand/leshy-mark-light-1024.png", lightMark, 1024);
render("assets/brand/leshy-app-icon-dark-1024.png", darkIcon, 1024);
render("assets/brand/leshy-app-icon-light-1024.png", lightIcon, 1024);
render("assets/macos/Leshy.icon/Assets/leshy-mark.png", watcher, 1024);

render("public/icons/mark-light-128.png", lightMark, 128);
render("public/icons/mark-dark-128.png", watcher, 128);
render("public/icons/favicon-32.png", darkIcon, 32);
render("public/icons/apple-touch-icon-180.png", tile(mint, pine, 0, 11), 180);
render("public/icons/icon-192.png", darkIcon, 192);
render("public/icons/icon-512.png", darkIcon, 512);
render("public/icons/maskable-512.png", tile(mint, pine, 0, 19), 512);
