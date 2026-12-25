const CSS = `
.btabs{display:flex;background:#0a1428;border-radius:12px;padding:4px;gap:4px;margin-bottom:12px}
.btabs button{flex:1;border:0;background:none;color:var(--m);padding:10px 4px;border-radius:9px;font-weight:700;font-size:13px;font-family:inherit}
.btabs button.on{background:var(--line);color:var(--t)}
.bl{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:11px 0;border-top:1px solid var(--line)}
.bl:first-child{border-top:0}
.bl span{color:var(--m);font-size:14px}
.bl b{font-size:15px;white-space:nowrap}
.bl.fort{padding:14px 0}
.bl.fort span{color:var(--t);font-weight:700}
.bl.fort b{font-size:20px}
.bpos{color:var(--g)}
.bneg{color:var(--r)}
.bsub{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px}
.bsub .card{margin:0;text-align:center;padding:12px}
.bsub b{display:block;font-size:18px;margin-top:4px}
.bch{display:flex;gap:3px;height:130px}
.bcol{flex:1;display:flex;flex-direction:column;min-width:0}
.bup,.bdn{height:50%;display:flex}
.bup{align-items:flex-end}
.bdn{align-items:flex-start;border-top:1px solid var(--line)}
.bcol i{display:block;width:100%}
.bup i{background:var(--g);border-radius:3px 3px 0 0}
.bdn i{background:var(--r);border-radius:0 0 3px 3px}
.bd{display:flex;align-items:center;gap:10px;background:linear-gradient(160deg,#101f3b,#0c172d);border:1px solid var(--line);border-radius:14px;padding:10px 12px;margin-bottom:8px}
.bd .in{flex:1;min-width:0}
.bd .in b{display:block;font-size:14px;text-transform:capitalize}
.bd .in small{display:block}
.bv{font-weight:800;font-size:15px;white-space:nowrap;text-align:right}
.bnote{font-size:12px;color:var(--m);line-height:1.4;margin:4px 2px 12px}
`;

const r2 = x => Math.round((+x || 0) * 100) / 100;
const somme = (l, f) => r2(l.reduce((s, x) => s + (+f(x) || 0), 0));

export const totaux = (vs, ds) => {
  const ca = somme(vs, v => v.total);
  const cout = somme(vs, v => v.cout || 0);
  const dep = somme(ds, d => d.montant);
  return { ca, cout, ben: r2(ca - cout), dep, net: r2(ca - cout - dep) };
};

let periode = "auj", styleOk = false;

function listeJours(c, p) {
  if (p === "auj") return [c.jour(0)];
  if (p === "hier") return [c.jour(-1)];
  const n = p === "7" ? 7 : 30;
  return [...Array(n)].map((_, i) => c.jour(i - (n - 1)));
}
const libCourt = j => j.slice(8) + "/" + j.slice(5, 7);
function libJour(c, j) {
  if (j === c.jour(0)) return "Aujourd'hui";
  if (j === c.jour(-1)) return "Hier";
  const [y, m, d] = j.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}

export function vueBilan(c) {
  const jrs = listeJours(c, periode), set = new Set(jrs);
  const vs = c.ventes30.filter(v => set.has(v.jour));
  const ds = c.depenses.filter(d => set.has(d.jour));
  const T = totaux(vs, ds);
  const marge = T.ca > 0 ? Math.round(T.ben / T.ca * 100) : 0;
  const par = jrs.map(j => {
    const v = vs.filter(x => x.jour === j);
    return { j, n: v.length, ...totaux(v, ds.filter(d => d.jour === j)) };
  });
  const cl = x => x >= 0 ? "bpos" : "bneg";

  const tabs = [["auj", "Aujourd'hui"], ["hier", "Hier"], ["7", "7 jours"], ["30", "30 jours"]]
    .map(([k, l]) => `<button class="${periode === k ? "on" : ""}" data-a="bper" data-per="${k}">${l}</button>`).join("");

  let graph = "", liste = "";
  if (jrs.length > 1) {
    const mx = Math.max(...par.map(x => Math.abs(x.net)), 1);
    graph = `<div class="card"><div class="hd"><h3>Reste par jour</h3><small>${libCourt(jrs[0])} → ${libCourt(jrs[jrs.length - 1])}</small></div>
      <div class="bch">${par.map(x => {
        const h = Math.round(Math.abs(x.net) / mx * 100);
        return `<div class="bcol"><div class="bup">${x.net > 0 ? `<i style="height:${h}%"></i>` : ""}</div><div class="bdn">${x.net < 0 ? `<i style="height:${h}%"></i>` : ""}</div></div>`;
      }).join("")}</div></div>`;
    const act = par.filter(x => x.ca > 0 || x.dep > 0).reverse();
    liste = act.length
      ? `<h3 style="margin:14px 0 8px">Détail par jour</h3>` + act.map(x =>
          `<div class="bd"><div class="in"><b>${c.esc(libJour(c, x.j))}</b>
            <small>Ventes ${c.fmt(x.ca)} · ${x.n} vente${x.n > 1 ? "s" : ""}</small>
            <small>Bénéfice ${c.fmt(x.ben)} · Dépenses ${c.fmt(x.dep)}</small></div>
            <div class="bv ${cl(x.net)}">${c.fmt(x.net)}</div></div>`).join("")
      : '<div class="card vide">Aucune activité sur cette période.</div>';
  }

  const dettesTot = somme(c.dettes, v => v.reste);

  return `<h1>Bilan</h1>
  <div class="btabs">${tabs}</div>
  <div class="card">
    <div class="bl"><span>Ventes</span><b>${c.fmt(T.ca)}</b></div>
    <div class="bl"><span>Coût d'achat des produits vendus</span><b>− ${c.fmt(T.cout)}</b></div>
    <div class="bl fort"><span>Bénéfice total</span><b class="${cl(T.ben)}">${c.fmt(T.ben)}</b></div>
    <div class="bl"><span>Dépenses</span><b class="bneg">− ${c.fmt(T.dep)}</b></div>
    <div class="bl fort"><span>Reste (bénéfice net)</span><b class="${cl(T.net)}">${c.fmt(T.net)}</b></div>
  </div>
  <div class="bsub">
    <div class="card"><small>Ventes réalisées</small><b>${vs.length}</b></div>
    <div class="card"><small>Marge bénéficiaire</small><b>${marge}%</b></div>
  </div>
  ${graph}${liste}
  <div class="bnote">Le bénéfice compte aussi les ventes à crédit, même si elles ne sont pas encore payées. Dettes encore à encaisser : <b>${c.fmt(dettesTot)}</b>.</div>`;
}

export function initBilan(c) {
  if (!styleOk) {
    const s = document.createElement("style");
    s.textContent = CSS;
    document.head.appendChild(s);
    styleOk = true;
  }
  return {
    bper: d => { periode = d.per; c.render(); }
  };
}
