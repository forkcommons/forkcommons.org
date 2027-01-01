// Builds the Fork Commons static site into dist/.
// The page words and layout live in src/pages/*.html. Every product row and every count
// comes from data/products.json and fills a {{token}} in those pages.
// Run: node site/src/build.ts   (Node 22.18+ strips the types natively)
import { readFileSync, writeFileSync, mkdirSync, cpSync, copyFileSync, readdirSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

type Status = "live" | "released" | "beta" | "preview" | "development" | "parked" | "archived" | "planned";
type Blaze = "circle" | "square" | "diamond" | "triangle" | "bar";
interface Program { id: string; name: string; version?: string; domain?: string; for: string; summary: string; org: string; site?: string; release?: { label: string; url: string; summary: string }; blaze: Blaze }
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

// The words for each project page, and each repository's license as GitHub reports it.
interface PageWords { title: string; description: string; summary: string[]; needs: string; docs?: string }
const words: Record<string, PageWords> = JSON.parse(readFileSync(join(root, "data", "project-pages.json"), "utf8"));
const licenses: Record<string, string> = JSON.parse(readFileSync(join(root, "data", "licenses.json"), "utf8"));
const SITE = "https://forkcommons.org/";
// Agent support per entry, copied from each repository's install-manifest.json.
// released = level the current download ships; next = level merged in code for the next release.
// own = the program's own MCP server is in its latest release; it does not use the standard's access keys.
interface Agent { released: number; next: number; own?: boolean }
const agents: Record<string, Agent> = JSON.parse(readFileSync(join(root, "data", "agent.json"), "utf8"));
const CONTENT_SIGNAL = "search=yes, ai-input=yes, ai-train=no";
const entries: Item[] = [...data.products, ...data.core, ...data.workshop, ...data.archive.map((a) => ({ ...a, status: "archived" as Status }))];
const slug = (name: string): string => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
// Every live or released entry gets its own page.
const paged: Item[] = entries.filter((i) => i.status === "live" || i.status === "released");
const pagePath = (i: Item): string | undefined => (words[i.name] && paged.some((p) => p.name === i.name) ? `projects/${slug(i.name)}.html` : undefined);
const licenseOf = (i: Item): string => {
  const l = licenses[i.repo.replace("https://github.com/", "")];
  if (!l) throw new Error(`${i.name}: no license in data/licenses.json`);
  return l;
};
for (const p of paged) if (!words[p.name]) throw new Error(`${p.name}: no page words in data/project-pages.json`);
for (const name of Object.keys(words)) if (!paged.some((p) => p.name === name)) throw new Error(`data/project-pages.json has "${name}", which is not a live or released entry`);
if (new Set(paged.map((p) => slug(p.name))).size !== paged.length) throw new Error("two project pages share a file name");
for (const key of ["title", "description"] as const) {
  if (new Set(paged.map((p) => words[p.name][key])).size !== paged.length) throw new Error(`two project pages share a ${key}`);
}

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
    const href = pagePath(i) ?? i.site ?? i.live;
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
  const picks = picksFor(p.id).map((i) => `<li><a href="${esc(pagePath(i) ?? i.site ?? i.live ?? i.repo)}">${esc(i.name)} ${pill(i.status)}</a></li>`).join("");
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
// Versions and product links in page words come from the data.
const townlight = program("townlight");
if (!townlight.version || !townlight.release?.label.includes(townlight.version)) throw new Error("TownLight's version does not match its release label");
global.townlightSeries = townlight.version.split(".").slice(0, 2).join(".");
const towncompute = data.core.find((c) => c.name.startsWith("TownCompute"))!;
if (!towncompute.version) throw new Error("TownCompute has no version in products.json");
global["ver:towncompute"] = esc(towncompute.version);
for (const i of entries) {
  const href = pagePath(i) ?? i.site ?? i.live ?? i.repo;
  if (href) global[`page:${i.name}`] = esc(href);
}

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

// ---------- search engine tags ----------
const jsonld = (o: object): string => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`;
const urlFor = (path: string): string => SITE + path.replace(/(^|\/)index\.html$/, "$1");
const sitemap: string[] = [];
// Adds the canonical tag (and any JSON-LD) to a page's head, writes it and lists it in the sitemap.
function writePage(path: string, html: string, ld?: object): void {
  const eol = html.includes("\r\n") ? "\r\n" : "\n";
  const tags = [`<link rel="canonical" href="${urlFor(path)}">`, ...(ld ? [jsonld(ld)] : [])].join(eol);
  if (!html.includes("</head>")) throw new Error(`${path}: no </head>`);
  mkdirSync(dirname(join(out, path)), { recursive: true });
  writeFileSync(join(out, path), html.replace("</head>", () => `${tags}${eol}</head>`));
  sitemap.push(urlFor(path));
}
const organization = {
  "@context": "https://schema.org", "@type": "Organization", name: "Fork Commons", legalName: "Forkcommons", url: SITE,
  logo: `${SITE}assets/fork.svg`, sameAs: ["https://github.com/forkcommons", "https://github.com/townlight", "https://github.com/scottconverse"],
};

// ---------- agent support ----------
const agentToday = (a: Agent): string => (a.released >= 3 ? "An agent can work in it (MCP)" : a.released === 2 ? "An agent can install it and read its public data" : a.released === 1 ? "An agent can install it" : "Not yet");
const agentNext = (a: Agent): string => (a.next <= a.released ? "" : a.next >= 3 ? "An agent can work in it, once you switch it on" : a.next === 2 ? "An agent can read its public data" : "An agent can install it");
function agentPage(): void {
  const named = entries.filter((i) => agents[i.name]).sort((x, y) => Number(agents[y.name].own ?? false) - Number(agents[x.name].own ?? false));
  for (const name of Object.keys(agents)) if (!entries.some((i) => i.name === name)) throw new Error(`data/agent.json has "${name}", which is not in products.json`);
  const th = (t: string) => `<th role="columnheader" scope="col">${t}</th>`;
  const rows = named.map((i) => {
    const a = agents[i.name];
    const href = pagePath(i) ? `/${pagePath(i)}` : i.site ?? i.repo;
    return `<tr role="row">
<td role="cell" class="name"><a class="pname" href="${esc(href)}">${esc(i.name)}</a></td>
<td role="cell">${esc(groupsOf(i)[0].name)}</td>
<td role="cell">${agentToday(a)}</td>
<td role="cell">${agentNext(a) || "No change planned here"}</td>
<td role="cell" class="links"><a href="${esc(i.repo)}">Code</a></td>
</tr>`;
  }).join("\n");
  const body = `${head("For people who use AI agents", "Agent-friendly software. You hold the switch.", "Give your AI agent a Fork Commons program. This page says what it can do with each one today, and what comes in the next release. Some work with agents now.")}
<section class="section"><div class="wrap"><div class="prose">
<h2>Today: your agent can work in these</h2>
<p>These have their own MCP (Model Context Protocol, the common plug between AI agents and software) connection in the current download: ${named.filter((i) => agents[i.name].own).map((i) => `<a href="${esc(i.repo)}">${esc(i.name)}</a>`).join(", ")}. Nothing connects until you add the program to your agent. Each one's code page says how, and what the agent can do.</p>
<h2>Today: your agent can install these</h2>
<p>The programs marked below publish an install file, <code>install-manifest.json</code>, in their code repository. It tells an agent what to download, how to check it and which commands to run. Point your agent at it.</p>
<h2>Next release: your agent can work in it</h2>
<p>Direct access through MCP is merged in the code of more programs, marked below. It is not in their downloads yet.</p>
<h2>You hold the switch</h2>
<p>For Townlight and the other programs built to the ForkCommons standard:</p>
<ul>
<li>Agent access to your private work is off until a person issues an access key. The key can expire and can be cancelled.</li>
<li>Keys let an agent read and draft. Publishing news, releasing records and changing who has access stay with people.</li>
<li>Each call made with a key goes into a log.</li>
<li>Reading what you already publish is on by default. Training AI models on it is off by default.</li>
</ul>
<p>These are the rules of the <a href="https://github.com/forkcommons/.github/blob/main/docs/AGENT-READY-STANDARD.md">ForkCommons Agent-Ready Standard</a>.</p>
</div></div></section>
<section class="section"><div class="wrap">
<h2>Program by program</h2>
<table class="ledger" role="table"><caption class="interior-sr-only">Agent support by program</caption><thead role="rowgroup"><tr role="row">${["Program", "Group", "In today's download", "In the next release", "Links"].map(th).join("")}</tr></thead><tbody role="rowgroup">
${rows}
</tbody></table>
<p class="legend-note">Programs not listed here, including most Workshop tools, do not have agent support yet.</p>
</div></section>`;
  writePage("agents.html", frame({
    title: "Agent-friendly open source software: Fork Commons",
    description: "What AI agents can do with each Fork Commons program today and in the next release, with a person holding the switch.",
    kind: "project", body,
  }));
}

// ---------- project pages ----------
const FOOTER = '<footer class="site-footer"><div class="site-width"><div class="footer-top"><a class="wordmark" href="/"><img src="/assets/fork.svg" alt="" width="42" height="42">Fork Commons</a><nav aria-label="Footer navigation"><a href="/projects/">Projects</a><a href="/core.html">Shared core</a><a href="/workshop.html">Workshop</a><a href="/agents.html">Agents</a><a href="/about.html">About</a><a href="/questions/">Questions</a><a href="/get-involved.html">Get involved</a></nav></div><div class="footer-bottom"><span>Forkcommons, a Colorado nonprofit corporation · 501(c)(3) application pending · Longmont, Colorado</span><div><a href="/get-involved.html#contact">Contact, security and privacy</a><a href="/credits.html">Image credits</a><a href="https://github.com/forkcommons">GitHub ↗</a></div></div></div></footer>';
// The shared frame for generated pages. Paths start at "/", so it works at any depth.
function frame(o: { title: string; description: string; kind: string; body: string; script?: string; noindex?: boolean }): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(o.title)}</title>
  <meta name="description" content="${esc(o.description)}">
${o.noindex ? '  <meta name="robots" content="noindex">\n' : ""}  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Fork Commons">
  <meta property="og:title" content="${esc(o.title)}">
  <meta property="og:description" content="${esc(o.description)}">
  <meta property="og:image" content="${SITE}assets/video-overview.jpg">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="/assets/fork.svg" type="image/svg+xml">
  <script>try{if(localStorage.getItem("fc-theme")==="dark")document.documentElement.dataset.theme="dark"}catch(e){}</script>
  <link rel="stylesheet" href="/site.css">
  <link rel="stylesheet" href="/interior.css">
  <link rel="stylesheet" href="/dark.css">
  <script src="/site.js" defer></script>
${o.script ? `  <script src="/${o.script}" defer></script>\n` : ""}</head>
<body class="interior-page interior-${o.kind}">
  <a class="skip-link" href="#main">Skip to content</a>
<header class="site-header">
  <div class="nav-wrap">
    <a class="wordmark" href="/" aria-label="Fork Commons home"><img src="/assets/fork.svg" alt="" width="42" height="42">Fork Commons</a>
    <button class="theme-toggle" type="button" hidden><span aria-hidden="true">☾</span> Dark</button>
    <button class="menu-toggle" aria-controls="site-nav" aria-expanded="false" hidden>Menu <span aria-hidden="true">☰</span></button>
    <nav id="site-nav" class="site-nav" aria-label="Main navigation">
      <a href="/projects/">Projects</a><a href="/#mission">Mission</a><a href="/agents.html">Agents</a><a href="/community-ai.html">Community AI</a><a href="/about.html">About</a>
      <a class="nav-action" href="/get-involved.html">Get involved <span aria-hidden="true">→</span></a>
    </nav>
  </div>
</header>
<main id="main">
${o.body}
</main>
${FOOTER}
</body>
</html>
`;
}
const head = (overline: string, h1: string, lede: string): string => `<section class="page-head"><div class="wrap project-head"><div class="text">
<p class="interior-overline">${overline}</p>
<h1>${h1}</h1>
<p class="lede">${lede}</p>
</div></div></section>`;

interface Group { id: string; name: string; href: string }
function groupsOf(i: Item): Group[] {
  if (data.core.includes(i)) return [{ id: "core", name: "Shared core", href: "/core.html" }];
  if (data.workshop.includes(i)) return [{ id: "workshop", name: "Workshop", href: "/workshop.html" }];
  if (!i.program) return [{ id: "archive", name: "Workshop archive", href: "/workshop.html#earlier-tools-kept-for-the-record" }];
  return [i.program, ...(i.alsoIn ?? [])].map((id) => ({ id, name: program(id).name, href: `/${pageFor(id)}` }));
}
// Every link an entry has, as [label, address].
function linkList(i: Item): [string, string][] {
  const docs = i.docs ?? (pagePath(i) ? words[i.name].docs : undefined);
  const all: [string, string | undefined][] = [[i.liveLabel ?? "Live site", i.live], ["Website", i.site], ["Manual", docs], ["Code", i.repo]];
  return all.filter((l): l is [string, string] => !!l[1]);
}

function projectPage(i: Item): void {
  const w = words[i.name];
  const path = pagePath(i)!;
  const license = licenseOf(i);
  const groups = groupsOf(i);
  const status = i.status!;
  const links = linkList(i).map(([label, url]) => `<li><a href="${esc(url)}">${esc(label === "Code" ? "Code on GitHub" : label)}</a></li>`).join("");
  const body = `${head(groups.map((g) => `<a href="${g.href}">${esc(g.name)}</a>`).join(" · "), esc(i.name), esc(w.description))}
<section class="section"><div class="wrap rent">
<div class="prose">
<h2>What it is</h2>
${w.summary.map((p) => `<p>${esc(p)}</p>`).join("\n")}
<h3>What you need</h3>
<p>${esc(w.needs)}</p>
<p><a href="/projects/">See every Fork Commons project</a></p>
</div>
<div class="books">
<h3>At a glance</h3>
<dl>
<dt>Status</dt><dd>${pill(status)}</dd>
${i.version ? `<dt>Version</dt><dd>${esc(i.version)}</dd>\n` : ""}<dt>License</dt><dd>${esc(license)}</dd>
<dt>Price</dt><dd>No software license fee</dd>
${agents[i.name] ? `<dt>AI agents</dt><dd><a href="/agents.html">${agentToday(agents[i.name])} today${agentNext(agents[i.name]) ? `. Next release: ${agentNext(agents[i.name]).toLowerCase()}` : ""}</a></dd>\n` : ""}</dl>
<h3>Links</h3>
<ul class="project-links">${links}</ul>
</div>
</div></section>`;
  writePage(path, frame({ title: w.title, description: w.description, kind: "project", body }), {
    "@context": "https://schema.org", "@type": "SoftwareApplication", name: i.name, description: w.description,
    license: `https://spdx.org/licenses/${license}.html`, offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
    ...(i.version ? { softwareVersion: i.version } : {}), url: urlFor(path), codeRepository: i.repo,
  });
}

function directoryPage(): void {
  const groups = [...data.programs.map((p) => ({ id: p.id, name: p.name })), { id: "core", name: "Shared core" }, { id: "workshop", name: "Workshop" }, { id: "archive", name: "Workshop archive" }];
  const statuses = (Object.keys(STATUS_LABEL) as Status[]).filter((s) => entries.some((i) => i.status === s));
  const options = (list: [string, string][]) => list.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join("");
  const th = (t: string) => `<th role="columnheader" scope="col">${t}</th>`;
  const rows = entries.map((i) => {
    const own = groupsOf(i);
    const page = pagePath(i);
    return `<tr role="row" data-program="${own.map((g) => g.id).join(" ")}" data-status="${i.status}">
<td role="cell" class="name">${page ? `<a class="pname" href="/${page}">${esc(i.name)}</a>` : esc(i.name)}${i.version ? `<span class="ver">${esc(i.version)}</span>` : ""}</td>
<td role="cell">${own.map((g) => esc(g.name)).join(", ")}</td>
<td role="cell" class="what">${esc(i.line)}</td>
<td role="cell" class="st">${pill(i.status)}</td>
<td role="cell">${esc(licenseOf(i))}</td>
<td role="cell" class="links">${linkList(i).map(([label, url]) => `<a href="${esc(url)}">${esc(label)}</a>`).join("")}</td>
</tr>`;
  }).join("\n");
  const body = `${head("Project directory", "All projects", `Every project in the commons: ${entries.length} entries, with what each is for, its status, license and links.`)}
<section class="section"><div class="wrap">
<div class="directory-search" hidden>
<label for="project-search">Search projects</label>
<input type="search" id="project-search" placeholder="Search by name, purpose or license">
<div class="directory-filters">
<label for="filter-program">Program<select id="filter-program"><option value="">All programs</option>${options(groups.map((g) => [g.id, g.name]))}</select></label>
<label for="filter-status">Status<select id="filter-status"><option value="">Any status</option>${options(statuses.map((s) => [s, STATUS_LABEL[s]]))}</select></label>
</div>
<p class="directory-results" aria-live="polite"></p>
</div>
<table class="ledger all-projects" role="table"><caption class="interior-sr-only">All projects</caption><thead role="rowgroup"><tr role="row">${["Project", "Program", "What it is for", "Status", "License", "Links"].map(th).join("")}</tr></thead><tbody role="rowgroup">
${rows}
</tbody></table>
</div></section>`;
  writePage("projects/index.html", frame({
    title: "Open source software directory for towns, newsrooms and public media: Fork Commons",
    description: "Search every Fork Commons project by program and status: what it is for, its license and where to get the website and code.",
    kind: "projects", body, script: "projects.js",
  }));
}

function notFoundPage(): void {
  const body = `${head("Error 404", "Page not found", "There is no page at this address.")}
<section class="section"><div class="wrap"><div class="actions"><a class="btn btn-primary" href="/projects/">Browse all projects</a><a class="btn btn-quiet" href="/">Go to the home page</a></div></div></section>`;
  writeFileSync(join(out, "404.html"), frame({ title: "Page not found | Fork Commons", description: "There is no page at this address.", kind: "missing", body, noindex: true }));
}

// ---------- question pages ----------
// Short answers to what people type into a search box. The words live in data/question-pages.json.
interface Question { slug: string; title: string; description: string; answer: string; sections: [string, string][]; links: [string, string][] }
const questions: Question[] = JSON.parse(readFileSync(join(root, "data", "question-pages.json"), "utf8"));
function questionPages(): void {
  for (const q of questions) {
    const body = `${head('<a href="/questions/">Questions</a>', esc(q.title), esc(q.answer))}
<section class="section"><div class="wrap"><div class="prose">
${q.sections.map(([h, html]) => `<h2>${esc(h)}</h2>\n${html}`).join("\n")}
<div class="actions">${q.links.map(([label, url], n) => `<a class="btn btn-${n ? "quiet" : "primary"}" href="${esc(url)}">${esc(label)}</a>`).join("")}</div>
</div></div></section>`;
    writePage(`questions/${q.slug}.html`, frame({ title: `${q.title} | Fork Commons`, description: q.description, kind: "project", body }), {
      "@context": "https://schema.org", "@type": "FAQPage",
      mainEntity: [{ "@type": "Question", name: q.title, acceptedAnswer: { "@type": "Answer", text: q.answer } }],
    });
  }
  const list = questions.map((q) => `<li><a href="/questions/${q.slug}.html">${esc(q.title)}</a><br>${esc(q.answer)}</li>`).join("\n");
  writePage("questions/index.html", frame({
    title: "Questions people ask | Fork Commons",
    description: "Short answers about running your own AI, free town meeting software and public records requests.",
    kind: "project",
    body: `${head("Fork Commons", "Questions people ask", "Short answers, with what each tool needs and what it cannot do yet.")}
<section class="section"><div class="wrap"><div class="prose"><ul>
${list}
</ul></div></div></section>`,
  }));
}

function llmsTxt(): string {
  const lines = entries.map((i) => {
    const page = pagePath(i);
    const links = [...(page ? [["Page", urlFor(page)]] : []), ...linkList(i)].map(([label, url]) => `${label}: ${url}`).join(" | ");
    return `- ${i.name} (${groupsOf(i).map((g) => g.name).join(", ")}; ${STATUS_LABEL[i.status!]}; ${licenseOf(i)}): ${i.line} ${links}`;
  });
  return `# Fork Commons

> Open source and openly licensed software for town halls, local newsrooms, public media, makers and neighbors. Run by Forkcommons, a Colorado nonprofit corporation. Its application for 501(c)(3) tax-exempt status is in process and not yet approved.

All projects: ${urlFor("projects/index.html")}

## AI agents

Our main programs are built to be used with AI agents, with a person holding the switch. Training AI models on this site is not permitted (ai-train=no); reading it is.

- What each program supports today and next: ${urlFor("agents.html")}
- Install files for agents: install-manifest.json at the root of a program's repository
- Rules: https://github.com/forkcommons/.github/blob/main/docs/AGENT-READY-STANDARD.md

## Questions

${questions.map((q) => `- ${q.title} ${q.answer} Page: ${urlFor(`questions/${q.slug}.html`)}`).join("\n")}

## Projects

${lines.join("\n")}
`;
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
  writePage(page, html, page === "index.html" ? organization : undefined);
}
directoryPage();
agentPage();
questionPages();
for (const p of paged) projectPage(p);
notFoundPage();
writeFileSync(join(out, "llms.txt"), llmsTxt());
writeFileSync(join(out, "robots.txt"), `User-agent: *\nContent-Signal: ${CONTENT_SIGNAL}\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`);
writeFileSync(join(out, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemap.map((u) => `  <url><loc>${u}</loc></url>`).join("\n")}\n</urlset>\n`);
for (const f of ["projects.js", "site.css", "interior.css", "home.css", "dark.css", "site.js", "interior.js", "home.js"]) copyFileSync(join(src, f), join(out, f));
cpSync(join(src, "assets"), join(out, "assets"), { recursive: true });
const repoCount = data.products.length + data.core.filter((c) => c.repo).length + data.workshop.length + data.archive.length;
console.log(`Built ${templates.length} pages, ${paged.length} project pages, ${sitemap.length} sitemap entries, ${repoCount} listed repositories.`);
