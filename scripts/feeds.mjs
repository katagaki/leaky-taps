import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SITE = "https://leaks.ktgk.app/";
const RB = "https://rocket-boys.co.jp/security-measures-lab/";
const LIMIT = 100;

const CAUSE_EN = {
  "不正アクセス": "Unauthorized access",
  "ランサムウェア": "Ransomware",
  "設定不備・人為的ミス": "Misconfiguration / human error",
  "内部不正": "Insider misconduct",
  "フィッシング・乗っ取り": "Phishing / account takeover",
  "紛失・盗難": "Loss / theft",
  "委託先・サプライチェーン": "Contractor / supply chain",
  "サポート詐欺": "Tech support scam",
};

const ctx = {};
vm.runInNewContext(readFileSync(ROOT + "leaks.js", "utf8") + "\nthis.LEAKS = LEAKS;", ctx);

const leaks = ctx.LEAKS
  .map((r, i) => ({ ...r, i, src: r.src.map((s) => (s.startsWith("rb:") ? RB + s.slice(3) : s)) }))
  .sort((a, b) => b.d.localeCompare(a.d) || a.i - b.i)
  .slice(0, LIMIT);

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[c]));
const rfc822 = (d) => new Date(d + "T00:00:00+09:00").toUTCString();

const FEEDS = [
  {
    file: "feed.xml",
    lang: "ja",
    title: "毎日漏洩",
    description: "日本の企業・団体が公表した情報漏えいの一覧。影響件数、漏えいした情報、報道へのリンク。",
    item: (r) => ({
      title: `${r.ja}（${r.nl}）`,
      description: `${r.info}<br><br>件数：${r.nl}<br>原因：${r.cause}${r.via ? `<br>経由：${r.via}` : ""}`,
      category: r.cause,
    }),
  },
  {
    file: "feed-en.xml",
    lang: "en",
    title: "Leaky Taps",
    description: "Data leaks announced by Japanese companies and organizations, with the number of people affected and links to reports.",
    item: (r) => ({
      title: `${r.en} (${r.n == null ? "count undisclosed" : `${r.n.toLocaleString("en-US")} records`})`,
      description: `Records affected: ${r.n == null ? "Undisclosed" : r.n.toLocaleString("en-US")}<br>Cause: ${CAUSE_EN[r.cause] ?? r.cause}`,
      category: CAUSE_EN[r.cause] ?? r.cause,
    }),
  },
];

for (const f of FEEDS) {
  const url = SITE + f.file;
  const items = leaks.map((r) => {
    const it = f.item(r);
    return `    <item>
      <title>${esc(it.title)}</title>
      <link>${esc(r.src[0] ?? SITE)}</link>
      <guid isPermaLink="false">${esc(`${r.d}/${r.ja}`)}</guid>
      <pubDate>${rfc822(r.d)}</pubDate>
      <category>${esc(it.category)}</category>
      <description>${esc(it.description)}</description>
    </item>`;
  });
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${esc(f.title)}</title>
    <link>${SITE}</link>
    <atom:link href="${url}" rel="self" type="application/rss+xml"/>
    <description>${esc(f.description)}</description>
    <language>${f.lang}</language>
    <lastBuildDate>${rfc822(leaks[0].d)}</lastBuildDate>
${items.join("\n")}
  </channel>
</rss>
`;
  writeFileSync(ROOT + f.file, xml);
}
