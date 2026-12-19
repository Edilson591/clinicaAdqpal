import { readFile, writeFile } from "node:fs/promises";

const html = await readFile(new URL("../dist/index.html", import.meta.url), "utf8");
if (!html.includes("</head>")) throw new Error("Não foi possível inserir a URL canônica da página inicial.");

await writeFile(
  new URL("../dist/home.html", import.meta.url),
  html.replace("</head>", '  <link rel="canonical" href="https://adqpal.com.br/" />\n  </head>'),
);
