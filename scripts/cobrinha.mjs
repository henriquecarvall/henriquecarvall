// Desenha a cobrinha comendo o gráfico de contribuições. Roda todo dia pelo GitHub Actions.
// Uso: node scripts/cobrinha.mjs [arquivo.json]   (sem arquivo, busca na API com GITHUB_TOKEN)
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert';
const LOGIN = 'henriquecarvall';

async function buscar() {
  if (process.argv[2]) return JSON.parse(readFileSync(process.argv[2], 'utf8'));
  const r = await fetch('https://api.github.com/graphql', {
    method: 'POST', headers: { authorization: `bearer ${process.env.GITHUB_TOKEN}` },
    body: JSON.stringify({ query: `{user(login:"${LOGIN}"){contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date contributionCount contributionLevel}}}}}}` }),
  });
  const j = await r.json();
  if (!r.ok || j.errors) throw new Error(JSON.stringify(j.errors ?? r.status));
  return j;
}
const cal = (await buscar()).data.user.contributionsCollection.contributionCalendar;
const COL = cal.weeks.length, LIN = 7, TAM = 8, NIVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
const dias = cal.weeks.flatMap((s, x) => s.contributionDays.map(d => ({ x, y: new Date(d.date + 'T00:00Z').getUTCDay(), n: NIVEL[d.contributionLevel] })));
const id = (x, y) => `${x},${y}`;
const comida = new Set(dias.filter(d => d.n).map(d => id(d.x, d.y)));

// caminho: sempre até a comida mais próxima, sem passar por cima do próprio corpo
const rota = Array.from({ length: TAM }, (_, i) => [i - TAM - 1, 3]), comeu = new Map();
function buscaCaminho(alvo) {
  const corpo = new Set(rota.slice(-TAM).map(p => id(...p))), ini = rota.at(-1), fila = [[ini, null]], visto = new Set([id(...ini)]);
  for (let i = 0; i < fila.length; i++) {
    const no = fila[i], [x, y] = no[0];
    if (i && alvo(x, y)) { const c = []; for (let n = no; n[1]; n = n[1]) c.unshift(n[0]); return c; }
    for (const [dx, dy] of [[1, 0], [0, 1], [0, -1], [-1, 0]]) {
      const a = x + dx, b = y + dy, k = id(a, b);
      if (a < -2 || a > COL + 1 || b < -1 || b > LIN || visto.has(k) || corpo.has(k)) continue;
      visto.add(k); fila.push([[a, b], no]);
    }
  }
  return null;
}
const anda = c => c.forEach(p => { rota.push(p); const k = id(...p); if (comida.delete(k)) comeu.set(k, rota.length - 1); });
const total = comida.size;
while (comida.size) { const c = buscaCaminho((x, y) => comida.has(id(x, y))); if (!c) break; anda(c); }
const saida = buscaCaminho(x => x === COL + 1); if (saida) anda(saida);
for (let i = 0; i < TAM + 4; i++) rota.push([rota.at(-1)[0] + 1, rota.at(-1)[1]]);
assert.equal(comeu.size, total, 'a cobrinha deixou comida para trás');

const C = 21, X0 = (1200 - COL * C) / 2, Y0 = 84, PASSO = 0.085, N = rota.length - 1, DUR = +(N * PASSO).toFixed(2);
const px = p => [+(X0 + p[0] * C).toFixed(1), Y0 + p[1] * C], pc = i => +(i / N * 100).toFixed(3);
let kf = '';
rota.forEach((p, i) => {
  const a = rota[i - 1], b = rota[i + 1];
  if (a && b && b[0] - p[0] === p[0] - a[0] && b[1] - p[1] === p[1] - a[1]) return;
  const [x, y] = px(p); kf += `${pc(i)}%{transform:translate(${x}px,${y}px)}`;
});
const CORES = ['#07160d', '#0b5a2b', '#0f9a47', '#12d65f', '#7dffae'];
let css = '', cel = '', k = 0;
for (const d of dias) {
  const [x, y] = px([d.x, d.y]), t = comeu.get(id(d.x, d.y));
  if (t === undefined) { cel += `<rect x="${x}" y="${y}" width="17" height="17" rx="4" fill="${CORES[d.n]}"/>`; continue; }
  const p = pc(t); css += `@keyframes c${k}{0%,${p}%{fill:${CORES[d.n]}}${+(p + 0.05).toFixed(3)}%,99%{fill:${CORES[0]}}}`;
  cel += `<rect class="a" x="${x}" y="${y}" width="17" height="17" rx="4" fill="${CORES[d.n]}" style="animation-name:c${k++}"/>`;
}
const cobra = Array.from({ length: TAM }, (_, i) => { const m = i ? i * 0.3 : -1; return `<g class="s" style="animation-delay:${+(i * PASSO).toFixed(3)}s" opacity="${+(1 - i * 0.07).toFixed(2)}"><rect x="${m}" y="${m}" width="${17 - 2 * m}" height="${17 - 2 * m}" rx="${i ? 5 : 6}" fill="${i ? '#00ff66' : '#ffffff'}"/>${i ? '' : '<circle cx="6" cy="7" r="2" fill="#020604"/><circle cx="12" cy="7" r="2" fill="#020604"/>'}</g>`; }).reverse().join('');
const [inicioX, inicioY] = px(rota[0]);
const marcas = [...comeu.values()].map((t, i) => `${pc(t)}%{transform:scaleX(${+((i + 1) / total).toFixed(3)})}`).join('');
writeFileSync(new URL('../assets/cobrinha.svg', import.meta.url), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 290" role="img" aria-label="Cobrinha comendo ${cal.totalContributions} contribuições do último ano"><style>.a{animation:${DUR}s linear infinite}.s{transform:translate(${inicioX}px,${inicioY}px);animation:r ${DUR}s linear infinite both}@keyframes r{${kf}}${css}.b{transform-origin:${X0}px 0;animation:b ${DUR}s steps(1) infinite}@keyframes b{0%{transform:scaleX(0)}${marcas}}@media(prefers-reduced-motion:reduce){*{animation:none!important}}</style><rect x="1" y="1" width="1198" height="288" rx="15" fill="#020604" stroke="#00ff66" stroke-opacity=".45" stroke-width="2"/><g font-family="'Cascadia Code','SF Mono',Menlo,Consolas,monospace"><text x="${X0}" y="44" font-size="19" fill="#00ff66">$ ./cobrinha --comer contribuicoes</text><text x="${1200 - X0}" y="44" text-anchor="end" font-size="19" fill="#eafff1">${cal.totalContributions} no último ano</text></g>${cel}${cobra}<rect x="${X0}" y="258" width="${COL * C - 4}" height="8" rx="4" fill="#07160d"/><rect class="b" x="${X0}" y="258" width="${COL * C - 4}" height="8" rx="4" fill="#00ff66"/></svg>`);
console.log(`cobrinha: ${total} dias comidos em ${N} passos, ${DUR}s`);
