// Builds the Fork Commons static site into dist/.
// The page words and layout live in src/pages/*.html. Every product row and every count
// comes from data/products.json and fills a {{token}} in those pages.
// Run: node site/src/build.ts   (Node 22.18+ strips the types natively)
import { readFileSync, writeFileSync, mkdirSync, cpSync, copyFileSync, readdirSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

type Status = "live" | "released" | "beta" | "preview" | "development" | "parked" | "archived" | "planned";
type Blaze = "circle" | "square" | "diamond" | "triangle" | "bar";
interface Program { id: string; name: string; domain?: string; for: string; summary: string; org: string; site?: string; release?: { label: string; url: string; summary: string }; blaze: Blaze }
interface Item {
  name: string; line: string; status?: Status; version?: string; repo: string;
  site?: string; docs?: string; live?: string; liveLabel?: string; program?: string;
  role?: string; usedBy?: string[]; usesPlanned?: boolean; localAI?: string;
  alsoIn?: string[]; // other program pages that list this item too
}
interface Data { programs: Program[]; products: Item[]; core: Item[]; workshop: Item[]; archive: Item[] }

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "src");
const data: Data = JSON.parse(readFileSync(join(root, "data", "products.json"), "utf8"));
const out = join(root, "dist");
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const esc = (s: string): string =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const STATUS_LABEL: Record<Status, string> = {
  live: "Live", released: "Released", beta: "Beta", preview: "Preview",
  development: "In development", parked: "Parked", archived: "Archived", planned: "Planned",
};
const shipping = (s?: Status): boolean => s === "live" || s === "released" || s === "beta" || s === "preview";
// A program lists its own products, then items from other programs or the core that also belong there.
const byProgram = (id: string): Item[] => [
  ...data.products.filter((p) => p.program === id),
  ...[...data.products, ...data.core].filter((p) => p.program !== id && (p.alsoIn ?? []).includes(id)),
];
const program = (id: string): Program => data.programs.find((p) => p.id === id)!;
const pageFor = (id: string): string => `${id}.html`;
const tally = (items: Item[]) => ({ ship: items.filter((i) => shipping(i.status)).length, dev: items.filter((i) => i.status === "development").length });
const tallyText = (items: Item[]): string => { const t = tally(items); return t.dev ? `${t.ship} available, ${t.dev} in development` : `${t.ship} available`; };

const total = data.products.length;
// Counts by the status field, so every published number comes from products.json.
const countStatus = (s: Status): number => data.products.filter((p) => p.status === s).length;
const countLive = countStatus("live");
const countReleased = countStatus("released");
const countBeta = countStatus("beta");
const countPreview = countStatus("preview");
const countParked = countStatus("parked");
const countDevelopment = countStatus("development");
const countStable = countLive + countReleased;
const localCount = [...data.products, ...data.core, ...data.workshop].filter((i) => i.localAI).length;

// ---------- small graphics ----------
function blaze(shape: Blaze, cls = "bl"): string {
  const s: Record<Blaze, string> = {
    circle: '<circle class="blaze" cx="26" cy="26" r="13"/>',
    square: '<rect class="blaze" x="15" y="15" width="22" height="22" rx="1.5"/>',
    diamond: '<rect class="blaze" x="16" y="16" width="20" height="20" transform="rotate(45 26 26)"/>',
    triangle: '<path class="blaze" d="M26 11 L40 37 L12 37 Z"/>',
    bar: '<rect class="blaze" x="19" y="9" width="14" height="34" rx="1.5"/>',
  };
  return `<svg class="${cls}" viewBox="0 0 52 52" aria-hidden="true" focusable="false"><rect class="bark" x="4" y="0" width="44" height="52" rx="10"/>${s[shape]}</svg>`;
}
const chip = `<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><rect x="3.5" y="3.5" width="9" height="9" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="6" y="6" width="4" height="4" fill="currentColor"/><path d="M6 1v2.5M10 1v2.5M6 12.5V15M10 12.5V15M1 6h2.5M1 10h2.5M12.5 6H15M12.5 10H15" stroke="currentColor" stroke-width="1.4"/></svg>`;

// Three scales of local AI: your computer (shipping), your town (early release), your region (planned).
function scales(): string {
  const pc = `<g transform="translate(110,128)"><rect x="-58" y="-46" width="116" height="74" rx="6" fill="#fbfaf3" stroke="#22251f" stroke-width="3"/><rect x="-48" y="-36" width="96" height="54" rx="2" fill="#2f5d3a"/><path d="M-30 8 L-12 -12 L4 2 L16 -10 L32 8 Z" fill="#e3ac2e" opacity=".9"/><rect x="-14" y="28" width="28" height="12" fill="#22251f"/><rect x="-36" y="40" width="72" height="7" rx="3" fill="#22251f"/></g>`;
  const house = (x: number, y: number, s = 1) => `<path transform="translate(${x},${y}) scale(${s})" d="M-14 10 V-4 L0 -16 L14 -4 V10 Z" fill="#fbfaf3" stroke="#22251f" stroke-width="2.5"/>`;
  const town = `<g transform="translate(470,128)">
<path d="M-118 34 C-60 34 -40 0 0 0 C40 0 60 34 118 34" fill="none" stroke="#e3ac2e" stroke-width="3"/>
${house(-96, 18)}${house(-62, 8)}${house(-28, 0)}${house(28, 0)}${house(62, 8)}${house(96, 18)}
<rect x="-22" y="-52" width="44" height="40" rx="4" fill="#4b3424" stroke="#3a271a" stroke-width="3"/><rect x="-14" y="-44" width="28" height="6" fill="#f3e2b8"/><rect x="-14" y="-34" width="28" height="6" fill="#f3e2b8"/><rect x="-14" y="-24" width="28" height="6" fill="#f3e2b8"/>
<path d="M0 -12 L0 0" stroke="#e3ac2e" stroke-width="3"/></g>`;
  const pts: [number, number][] = [[0, 0], [-80, -30], [70, -40], [-50, 40], [80, 30], [10, -70]];
  const region = `<g transform="translate(850,128)">${pts.map(([x, y], i) => pts.slice(i + 1).filter((_, j) => (i + j) % 2 === 0).map(([x2, y2]) => `<path d="M${x} ${y} L${x2} ${y2}" stroke="#2f5d3a" stroke-width="2.5" stroke-dasharray="6 5"/>`).join("")).join("")}${pts.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i === 0 ? 15 : 10}" fill="${i === 0 ? "#e3ac2e" : "#fbfaf3"}" stroke="#22251f" stroke-width="2.5"/>`).join("")}</g>`;
  const arrow = (x: number) => `<path d="M${x} 128 L${x + 70} 128 M${x + 56} 116 L${x + 70} 128 L${x + 56} 140" fill="none" stroke="#4b3424" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
  const label = (x: number, t: string, sub: string, st: string, cls: string) => `<text x="${x}" y="296" text-anchor="middle" class="sc-t">${t}</text><text x="${x}" y="320" text-anchor="middle" class="sc-s">${sub}</text><g transform="translate(${x},350)"><rect x="-64" y="-15" width="128" height="26" rx="3" class="${cls}"/><text y="3" text-anchor="middle" class="sc-p ${cls}-t">${st}</text></g>`;
  return `<svg class="scales" viewBox="0 0 960 380" role="img" aria-labelledby="sc-t sc-d">
<title id="sc-t">Local AI at three scales</title>
<desc id="sc-d">Your computer: available now, ${localCount} products run on local models. Your town: TownCompute, a community AI utility, in early release. Your region: planned linked cooperatives.</desc>
<circle cx="110" cy="128" r="96" class="ring now"/><circle cx="470" cy="128" r="128" class="ring plan"/><circle cx="850" cy="128" r="108" class="ring plan"/>
${pc}${town}${region}${arrow(222)}${arrow(612)}
${label(110, "Your computer", `${localCount} products run on local models`, "Available now", "sc-now")}
${label(470, "Your town", "TownCompute, a community AI utility", "Early release", "sc-plan")}
${label(850, "Your region", "Town utilities linked together", "Planned", "sc-plan")}
</svg>`;
}

// ---------- tables ----------
function pill(s: Status = "released"): string {
  return `<span class="status status-${s}">${STATUS_LABEL[s]}</span>`;
}
function links(i: Item): string {
  const parts: string[] = [];
  if (i.live) parts.push(`<a href="${esc(i.live)}">${esc(i.liveLabel ?? "Live site")}</a>`);
  if (i.site) parts.push(`<a href="${esc(i.site)}">Website</a>`);
  if (i.docs) parts.push(`<a href="${esc(i.docs)}">Manual</a>`);
  if (i.repo) parts.push(`<a href="${esc(i.repo)}">Code</a>`);
  return parts.join("");
}
// A product table. The page template holds its heading; this is the <table> itself.
function ledger(caption: string, items: Item[], opts: { role?: boolean; uses?: boolean } = {}): string {
  const th = (t: string) => `<th role="columnheader" scope="col">${t}</th>`;
  const head = `<tr role="row">${th(opts.role ? "Component" : "Product")}${opts.role ? th("Job") : ""}${th("What it does")}${opts.uses ? th("Serves") : ""}${th("Status")}${th("Links")}</tr>`;
  const rows = items.map((i) => {
    const href = i.site ?? i.live;
    return `<tr role="row">
<td role="cell" class="name">${href ? `<a class="pname" href="${esc(href)}">${esc(i.name)}</a>` : esc(i.name)}${i.version ? `<span class="ver">${esc(i.version)}</span>` : ""}</td>
${opts.role ? `<td role="cell">${esc(i.role ?? "")}</td>` : ""}
<td role="cell" class="what">${esc(i.line)}${i.localAI ? `<span class="lai">${chip}<span>${esc(i.localAI)}</span></span>` : ""}</td>
${opts.uses ? `<td role="cell"><span class="uses">${(i.usedBy ?? []).map((u) => `<a href="${pageFor(u)}">${esc(program(u).name)}</a>`).join("")}</span></td>` : ""}
<td role="cell" class="st">${pill(i.status)}</td>
<td role="cell" class="links">${links(i) || '<span class="muted">Not yet</span>'}</td>
</tr>`;
  }).join("");
  return `<table class="ledger" role="table"><caption class="interior-sr-only">${esc(caption)}</caption><thead role="rowgroup">${head}</thead><tbody role="rowgroup">${rows}</tbody></table>`;
}

// The core as a plain grid: one row per shared part, one column per program, a dot where a program uses it.
function coremap(): string {
  const progs = data.programs;
  const head = `<tr><th scope="col" class="cm-part">Shared part</th>${progs.map((p) => `<th scope="col"><a href="${pageFor(p.id)}">${esc(p.name)}</a></th>`).join("")}</tr>`;
  const rows = data.core.map((c) => {
    const planned = c.status === "planned" || c.status === "development" || c.usesPlanned === true;
    const tag = c.status === "development" ? "in development" : c.status === "preview" ? "early release" : "planned";
    const cells = progs.map((p) => (c.usedBy ?? []).includes(p.id)
      ? `<td><span class="cm-dot${planned ? " planned" : ""}" role="img" aria-label="${planned ? "Will use" : "Uses"}"></span></td>`
      : `<td><span class="cm-none" role="img" aria-label="Does not use"></span></td>`).join("");
    return `<tr><th scope="row" class="cm-part"><span class="cm-name">${esc(c.name)}${planned ? ` <em>(${tag})</em>` : ""}</span><span class="cm-role">${esc(c.line)}</span></th>${cells}</tr>`;
  }).join("");
  return `<table class="coremap"><caption class="interior-sr-only">Which program uses which shared part</caption><thead>${head}</thead><tbody>${rows}</tbody></table>`;
}

// The program list on the Get involved page.
const picksFor = (id: string, n = 4): Item[] => {
  const order: Status[] = ["live", "released", "beta", "preview", "development"];
  const borrowed = (i: Item) => (i.program === id ? 0 : 1); // a program's own products come first
  return [...byProgram(id)].filter((i) => i.status !== "parked").sort((a, b) => borrowed(a) - borrowed(b) || order.indexOf(a.status!) - order.indexOf(b.status!)).slice(0, n);
};
const trails = `<ul class="trails">${data.programs.map((p) => {
  const items = byProgram(p.id);
  const picks = picksFor(p.id).map((i) => `<li><a href="${esc(i.site ?? i.live ?? i.repo)}">${esc(i.name)} ${pill(i.status)}</a></li>`).join("");
  return `<li class="trail">
${blaze(p.blaze)}
<div><h3><a href="${pageFor(p.id)}">${esc(p.name)}</a></h3><p class="for">${esc(p.for)}</p><p class="tally">${esc(tallyText(items))}</p></div>
<div class="body"><p>${esc(p.summary)}</p><ul class="picks" aria-label="${esc(p.name)} highlights">${picks}</ul><p><a class="more" href="${pageFor(p.id)}">All ${items.length} ${esc(p.name)} products</a></p></div>
</li>`;
}).join("")}</ul>`;

// "22" -> "Twenty-two", for counts that start a sentence.
function numberWord(n: number): string {
  const ones = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  if (n < 20) return ones[n];
  if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? "-" + ones[n % 10].toLowerCase() : "");
  return String(n);
}

// ---------- tokens ----------
const global: Record<string, string> = {
  total: String(total),
  live: String(countLive),
  released: String(countReleased),
  beta: String(countBeta),
  preview: String(countPreview),
  parked: String(countParked),
  notYet: String(countDevelopment),
  stable: String(countStable),
  workshopCount: String(data.workshop.length),
  archiveCount: String(data.archive.length),
  scales: scales(),
  trails,
};
for (const p of data.programs) global[`ship:${p.id}`] = tallyText(byProgram(p.id));

// Product tables each page holds, by the table's id in the page.
const PROGRAM_TABLES: [string, string, (i: Item) => boolean][] = [
  ["shipping-now", "Available now", (i) => shipping(i.status)],
  ["in-development", "In development", (i) => i.status === "development"],
  ["parked-prototypes-not-in-the-windows-release", "Parked prototypes, not in the Windows release", (i) => i.status === "parked"],
];
function pageTokens(page: string): Record<string, string> {
  const id = page.replace(/\.html$/, "");
  const prog = data.programs.find((p) => p.id === id);
  if (prog) {
    const items = byProgram(id);
    const t: Record<string, string> = {
      tally: tallyText(items),
      shipWord: numberWord(tally(items).ship),
      name: esc(prog.name),
      summary: esc(prog.summary),
      for: esc(prog.for.toLowerCase()),
      actions: `<div class="actions">${prog.site ? `<a class="btn btn-primary" href="${esc(prog.site)}">Visit the ${esc(prog.name)} website</a><a class="btn btn-quiet" href="${esc(prog.org)}">Code on GitHub</a>` : `<a class="btn btn-primary" href="${esc(prog.org)}">See the code on GitHub</a>`}</div>`,
    };
    for (const [tid, caption, keep] of PROGRAM_TABLES) {
      const rows = items.filter(keep);
      if (rows.length) t[`table:${tid}`] = ledger(caption, rows);
    }
    if (prog.release) t.release = `<p class="legend-note"><strong>${esc(prog.release.label)}:</strong> ${esc(prog.release.summary)} <a href="${esc(prog.release.url)}">${/candidate/i.test(prog.release.label) ? "Candidate notes" : "Release notes and signed installer"}</a>.</p>`;
    return t;
  }
  if (id === "core") return { "table:which-program-uses-which-shared-part": coremap(), "table:components": ledger("Components", data.core, { role: true, uses: true }) };
  if (id === "workshop") return {
    "table:current-tools": ledger("Current tools", data.workshop),
    "table:earlier-tools-kept-for-the-record": ledger("Earlier tools, kept for the record", data.archive.map((a) => ({ ...a, status: "archived" as Status }))),
  };
  return {};
}

// A program table with no products is removed, with its "On this page" link.
// A program with products in a group its page has no table for stops the build.
function dropEmptyTables(page: string, html: string, tokens: Record<string, string>): string {
  const ids = [...html.matchAll(/\{\{table:([^}]+)\}\}/g)].map((m) => m[1]);
  for (const tid of ids) {
    if (tokens[`table:${tid}`] !== undefined) continue;
    const block = new RegExp(`\\n?<div class="ledger-wrap" id="${tid}">[\\s\\S]*?\\{\\{table:${tid}\\}\\}</div>`);
    if (!block.test(html)) throw new Error(`${page}: cannot remove the empty table ${tid}`);
    html = html.replace(block, "").replace(`<li><a href="#${tid}">${(PROGRAM_TABLES.find((x) => x[0] === tid) ?? ["", ""])[1]}</a></li>`, "");
  }
  if (tokens.release !== undefined && !html.includes("{{release}}")) throw new Error(`${page}: the program has a release note, but the page has no {{release}} place for it`);
  for (const key of Object.keys(tokens)) {
    if (key.startsWith("table:") && !html.includes(`{{${key}}}`)) throw new Error(`${page}: has products for ${key}, but the page has no place for that table`);
  }
  return html;
}

// ---------- build ----------
const pagesDir = join(src, "pages");
// Templates end in .html.tmpl so GitHub Pages, which also serves this folder, never shows them as pages.
const templates = readdirSync(pagesDir).filter((f) => f.endsWith(".html.tmpl"));
for (const t of templates) {
  const page = t.replace(/\.tmpl$/, "");
  const tokens = { ...global, ...pageTokens(page) };
  let html = dropEmptyTables(page, readFileSync(join(pagesDir, t), "utf8"), tokens);
  html = html.replace(/\{\{([^}]+)\}\}/g, (m, key: string) => {
    if (tokens[key] === undefined) throw new Error(`${page}: no value for ${m}`);
    return tokens[key];
  });
  writeFileSync(join(out, page), html);
}
for (const f of ["site.css", "interior.css", "home.css", "dark.css", "site.js", "interior.js", "home.js"]) copyFileSync(join(src, f), join(out, f));
cpSync(join(src, "assets"), join(out, "assets"), { recursive: true });
const repoCount = data.products.length + data.core.filter((c) => c.repo).length + data.workshop.length + data.archive.length;
console.log(`Built ${templates.length} pages, ${repoCount} listed repositories.`);
