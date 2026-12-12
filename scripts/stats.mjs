// Draws assets/overview.svg and assets/langs.svg from public GitHub data.
// Run hourly by .github/workflows/stats.yml.
import { writeFileSync } from 'node:fs';
const LOGIN = process.env.LOGIN || 'VGLALALA';
const query = `query($u:String!){user(login:$u){
  contributionsCollection{totalCommitContributions totalPullRequestContributions contributionCalendar{totalContributions}}
  followers{totalCount}
  repositories(first:100,ownerAffiliations:OWNER,isFork:false,privacy:PUBLIC){nodes{stargazerCount primaryLanguage{name color}}}}}`;
const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { authorization: `bearer ${process.env.GITHUB_TOKEN}`, 'user-agent': 'profile-stats' },
  body: JSON.stringify({ query, variables: { u: LOGIN } }),
});
const json = await res.json();
if (!json.data?.user) throw new Error(JSON.stringify(json));
const u = json.data.user, cc = u.contributionsCollection, repos = u.repositories.nodes;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const FONT = "-apple-system,'Segoe UI',Helvetica,Arial,sans-serif";
const W = 415, H = 220;

const card = (file, heading, alt, body) => writeFileSync(new URL(`../assets/${file}`, import.meta.url),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(alt)}"><title>${esc(alt)}</title><style>text{font-family:${FONT}}.r{animation:r .6s ease-out both}@keyframes r{from{opacity:0;transform:translateX(-14px)}}.b{animation:b 1.2s cubic-bezier(.2,.8,.2,1) both;transform-origin:26px 0}@keyframes b{from{transform:scaleX(0)}}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${W}" y2="${H}"><stop stop-color="#ff3d3d"/><stop offset=".35" stop-color="#ff8a2a"/><stop offset=".65" stop-color="#3a2228"/><stop offset="1" stop-color="#e8409a"/><animateTransform attributeName="gradientTransform" type="rotate" from="0 ${W / 2} ${H / 2}" to="360 ${W / 2} ${H / 2}" dur="6s" repeatCount="indefinite"/></linearGradient></defs><rect x="1.5" y="1.5" width="${W - 3}" height="${H - 3}" rx="10" fill="#0d1117" stroke="url(#g)" stroke-width="3"/><text x="26" y="42" font-size="19" font-weight="700" fill="#ff6a4a">${esc(heading)}</text>${body}</svg>\n`);

// 16 px icons
const icons = [
  'M8 .5l2.3 4.9 5.2.7-3.8 3.7.9 5.3L8 12.5l-4.6 2.6.9-5.3L.5 6.1l5.2-.7z',
  'M1 13h3V8H1zm5.5 0h3V2h-3zM12 13h3V5h-3z',
  'M8 4.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zM0 7.2h3.6v1.6H0zm12.4 0H16v1.6h-3.6z',
  'M4 1a2.2 2.2 0 0 1 .8 4.3v5.4a2.2 2.2 0 1 1-1.6 0V5.3A2.2 2.2 0 0 1 4 1zm8 5.5v4.2a2.2 2.2 0 1 1-1.6 0V6.5c0-.9-.6-1.5-1.5-1.5H8V7L5.5 4.2 8 1.5v1.9h.9c1.8 0 3.1 1.3 3.1 3.1z',
  'M5.5 2a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM0 14c0-3 2.3-5 5.5-5S11 11 11 14zm11-11a2.5 2.5 0 0 1 0 5zm1 6.2c2.4.4 4 2.2 4 4.8h-3.4c0-2-.2-3.500-.6-4.800z',
];
const rows = [
  ['Total stars', repos.reduce((a, r) => a + r.stargazerCount, 0)],
  ['Contributions, past year', cc.contributionCalendar.totalContributions],
  ['Public commits, past year', cc.totalCommitContributions],
  ['Pull requests, past year', cc.totalPullRequestContributions],
  ['Followers', u.followers.totalCount],
];
const n = (x) => x.toLocaleString('en-US');
card('overview.svg', 'GitHub stats', `GitHub stats: ${rows.map(([l, v]) => `${l} ${n(v)}`).join('; ')}`,
  rows.map(([l, v], i) => `<g class="r" style="animation-delay:${(0.15 + i * 0.12).toFixed(2)}s"><path transform="translate(26 ${61 + i * 30})" d="${icons[i]}" fill="#ff6a4a"/><text x="54" y="${75 + i * 30}" font-size="15" fill="#c9d1d9">${l}</text><text x="389" y="${75 + i * 30}" text-anchor="end" font-size="16" font-weight="700" fill="#ffffff">${n(v)}</text></g>`).join(''));

// Main language of each public repository.
const langs = new Map();
for (const { primaryLanguage: l } of repos) if (l) langs.set(l.name, { color: l.color || '#8b949e', n: (langs.get(l.name)?.n || 0) + 1 });
const top = [...langs].sort((a, z) => z[1].n - a[1].n).slice(0, 5);
const max = Math.max(...top.map(([, l]) => l.n));
card('langs.svg', 'Languages by repo', `Public repos by main language: ${top.map(([l, v]) => `${l} ${v.n}`).join(', ')}`,
  top.map(([l, v], i) => `<text x="26" y="${75 + i * 30}" font-size="15" fill="#c9d1d9">${esc(l)}</text><rect x="165" y="${63 + i * 30}" width="190" height="14" rx="3" fill="#1c2129"/><rect class="b" style="transform-origin:165px 0;animation-delay:${(0.15 + i * 0.12).toFixed(2)}s" x="165" y="${63 + i * 30}" width="${(v.n / max * 190).toFixed(1)}" height="14" rx="3" fill="${v.color}"/><text x="389" y="${75 + i * 30}" text-anchor="end" font-size="16" font-weight="700" fill="#ffffff">${v.n}</text>`).join(''));
