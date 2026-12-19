import { readFileSync } from "node:fs";
import { matchPath } from "react-router-dom";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(file, "utf8");

describe("publicação das rotas", () => {
  const routes = ["src/routes/PublicRoutes.tsx", "src/routes/PrivateRoutes.tsx"]
    .flatMap((file) => [...read(file).replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "").matchAll(/path="([^"]+)"/g)])
    .map((match) => match[1].replace(":id", "123"));
  const apacheRule = read("public/.htaccess").match(/RewriteRule (\^\(login[^\s]+) \/index\.html/);
  const nginxRule = read("nginx.conf").match(/location ~\* (\^\/\(login[^\s]+) \{/);
  const apache = new RegExp(apacheRule![1], "i");
  const nginx = new RegExp(nginxRule![1], "i");
  const vercel = JSON.parse(read("vercel.json")).rewrites as { source: string }[];

  it("encaminha todas as rotas existentes para a aplicação nos três servidores", () => {
    expect(routes.length).toBeGreaterThan(25);
    for (const route of routes) {
      expect(apache.test(route.slice(1)), `Apache: ${route}`).toBe(true);
      expect(nginx.test(route), `Nginx: ${route}`).toBe(true);
      expect(vercel.some(({ source }) => matchPath(source, route)), `Vercel: ${route}`).toBe(true);
    }
  });

  it("não encaminha endereços inexistentes para a aplicação", () => {
    for (const route of ["/pagina-inexistente", "/pacientes/123/inexistente", "/assets/ausente.js", "/sitemap-ausente.xml"]) {
      expect(apache.test(route.slice(1)), `Apache: ${route}`).toBe(false);
      expect(nginx.test(route), `Nginx: ${route}`).toBe(false);
      expect(vercel.some(({ source }) => matchPath(source, route)), `Vercel: ${route}`).toBe(false);
    }
    expect(read("public/.htaccess")).toContain("ErrorDocument 404 /404.html");
    expect(read("nginx.conf")).toContain("error_page 404 /404.html;");
  });

  it("publica um sitemap válido com as páginas públicas no domínio informado", () => {
    const sitemap = new DOMParser().parseFromString(read("public/sitemap.xml"), "application/xml");
    expect(sitemap.querySelector("parsererror")).toBeNull();
    const urls = [...sitemap.getElementsByTagName("loc")].map((node) => node.textContent);
    expect(urls).toContain("https://adqpal.com.br/login");
    expect(urls).toContain("https://adqpal.com.br/termos-de-uso");
    expect(urls.every((url) => url?.startsWith("https://adqpal.com.br/"))).toBe(true);
    expect(read("public/robots.txt")).toContain("Sitemap: https://adqpal.com.br/sitemap.xml");
    for (const entry of [...sitemap.getElementsByTagName("url")]) {
      expect(entry.getElementsByTagName("lastmod")[0]?.textContent).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
});
