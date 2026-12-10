// Draws assets/stats.svg from public GitHub data. Run daily by .github/workflows/stats.yml.
import { writeFileSync } from 'node:fs';
const LOGIN = process.env.LOGIN || 'VGLALALA';
const query = `query($u:String!){user(login:$u){
  followers{totalCount}
  contributionsCollection{totalCommitContributions totalPullRequestContributions
    contributionCalendar{totalContributions weeks{contributionDays{weekday contributionCount}}}}
  repositories(first:100,ownerAffiliations:OWNER,isFork:false,privacy:PUBLIC){nodes{stargazerCount primaryLanguage{name}}}}}`;
const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { authorization: `bearer ${process.env.GITHUB_TOKEN}`, 'user-agent': 'profile-stats' },
  body: JSON.stringify({ query, variables: { u: LOGIN } }),
});
const json = await res.json();
if (!json.data?.user) throw new Error(JSON.stringify(json));
const u = json.data.user, cc = u.contributionsCollection, cal = cc.contributionCalendar;
const repos = u.repositories.nodes;
const n = (x) => x.toLocaleString('en-US');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const MONO = 'ui-monospace,SFMono-Regular,Consolas,Menlo,monospace';
const SANS = "-apple-system,'Segoe UI',Helvetica,Arial,sans-serif";
const INK = '#f7f1f1', DIM = '#b79a9c', W = 846, H = 318;

const stats = [
  ['stars', repos.reduce((a, r) => a + r.stargazerCount, 0)],
  ['contributions past year', cal.totalContributions],
  ['commits past year', cc.totalCommitContributions],
  ['pull requests past year', cc.totalPullRequestContributions],
];
let b = '';
stats.forEach(([label, v], i) => {
  const x = 28 + i * 204;
  b += `<text x="${x}" y="62" font-family="${MONO}" font-size="36" font-weight="700" fill="${i ? INK : '#ff4033'}">${n(v)}</text>`;
  b += `<text x="${x}" y="86" font-family="${SANS}" font-size="14" fill="${DIM}">${label}</text>`;
});

// A year of contributions, one column a week.
const shade = ['#26100f', '#5e1a19', '#98231f', '#d43228', '#ff6a52'];
const days = cal.weeks.flatMap((w) => w.contributionDays.map((d) => d.contributionCount)).filter(Boolean).sort((a, z) => a - z);
const cut = [0.25, 0.5, 0.75].map((q) => days[Math.floor(q * days.length)] ?? 1);
const pitch = 790 / cal.weeks.length;
cal.weeks.forEach((w, x) => w.contributionDays.forEach((d) => {
  const c = d.contributionCount;
  const level = c === 0 ? 0 : 1 + cut.filter((q) => c > q).length;
  b += `<rect class="${level ? 'd' : ''}" x="${(28 + x * pitch).toFixed(1)}" y="${(112 + d.weekday * pitch).toFixed(1)}" width="${(pitch - 2.5).toFixed(1)}" height="${(pitch - 2.5).toFixed(1)}" rx="2" fill="${shade[level]}" style="animation-delay:${(x * 0.06 + d.weekday * 0.05).toFixed(2)}s"/>`;
}));

// Main language of each public repository.
const langs = {};
for (const r of repos) if (r.primaryLanguage) langs[r.primaryLanguage.name] = (langs[r.primaryLanguage.name] || 0) + 1;
const top = Object.entries(langs).sort((a, z) => z[1] - a[1]).slice(0, 5);
const total = top.reduce((a, [, v]) => a + v, 0);
const tint = ['#ff4033', '#ff9a7a', '#b9c8e6', '#7ee02a', '#8a6a6c'];
let bx = 28, lx = 28;
top.forEach(([name, v], i) => {
  const w = (v / total) * 790;
  b += `<rect x="${bx.toFixed(1)}" y="250" width="${(w - 3).toFixed(1)}" height="10" rx="2" fill="${tint[i]}"/>`;
  b += `<circle cx="${lx + 5}" cy="285" r="5" fill="${tint[i]}"/><text x="${lx + 17}" y="290" font-family="${SANS}" font-size="14" fill="${INK}">${esc(name)} <tspan fill="${DIM}">${v} ${v === 1 ? 'repo' : 'repos'}</tspan></text>`;
  bx += w; lx += 92 + name.length * 8;
});
const title = `${stats.map(([l, v]) => `${n(v)} ${l}`).join(', ')}. Main languages: ${top.map(([l]) => l).join(', ')}.`;
writeFileSync(new URL('../assets/stats.svg', import.meta.url), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(title)}"><title>${esc(title)}</title><style>.d{animation:d 7s ease-in-out infinite}@keyframes d{0%,12%,100%{opacity:1}5%{opacity:.25}}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style><rect width="${W}" height="${H}" rx="12" fill="#14080a"/>${b}</svg>\n`);
console.log(title);
