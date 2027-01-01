import { assurerPeriode, barrePeriode, ventesP, depensesP, periode, periodePrete, periodeErreur, listeJours } from "./periode.js?v=1";

const CSS = `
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

let styleOk = false;

const libCourt = j => j.length === 7 ? j.slice(5) + "/" + j.slice(2, 4) : j.slice(8) + "/" + j.slice(5, 7);
function libCle(k, mois) {
  const [y, m, d] = (mois ? k + "-01" : k).split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("fr-FR", mois ? { month: "long", year: "numeric" } : { weekday: "long", day: "numeric", month: "long" });
}

export function vueBilan(c) {
  assurerPeriode(c);
  const tete = "<h1>Bilan</h1>" + barrePeriode();
  if (periodeErreur()) return tete + `<div class="card vide">Chargement impossible : ${c.esc(periodeErreur())}</div>`;
  if (!periodePrete()) return tete + '<div class="card vide">Chargement…</div>';

  const pr = periode();
  const vs = ventesP().filter(v => !v.annulee), ds = depensesP();
  const T = totaux(vs, ds);
  const marge = T.ca > 0 ? Math.round(T.ben / T.ca * 100) : 0;
  const cl = x => x >= 0 ? "bpos" : "bneg";

  const jrs = listeJours(pr.from, pr.to);
  const mois = jrs.length > 62;
  const cleDe = j => mois ? String(j).slice(0, 7) : j;
  const cles = mois ? [...new Set(jrs.map(j => j.slice(0, 7)))] : jrs;
  const gv = {}, gd = {};
  vs.forEach(v => { const k = cleDe(v.jour); (gv[k] = gv[k] || []).push(v); });
  ds.forEach(d => { const k = cleDe(d.jour); (gd[k] = gd[k] || []).push(d); });
  const par = cles.map(k => ({ k, n: (gv[k] || []).length, ...totaux(gv[k] || [], gd[k] || []) }));

  let graph = "", liste = "";
  if (cles.length > 1) {
    const mx = Math.max(...par.map(x => Math.abs(x.net)), 1);
    graph = `<div class="card"><div class="hd"><h3>Reste ${mois ? "par mois" : "par jour"}</h3><small>${libCourt(cles[0])} → ${libCourt(cles[cles.length - 1])}</small></div>
      <div class="bch">${par.map(x => {
        const h = Math.round(Math.abs(x.net) / mx * 100);
        return `<div class="bcol"><div class="bup">${x.net > 0 ? `<i style="height:${h}%"></i>` : ""}</div><div class="bdn">${x.net < 0 ? `<i style="height:${h}%"></i>` : ""}</div></div>`;
      }).join("")}</div></div>`;
    const act = par.filter(x => x.ca > 0 || x.dep > 0).reverse();
    liste = act.length
      ? `<h3 style="margin:14px 0 8px">Détail ${mois ? "par mois" : "par jour"}</h3>` + act.map(x =>
          `<div class="bd"><div class="in"><b>${c.esc(libCle(x.k, mois))}</b>
            <small>Ventes ${c.fmt(x.ca)} · ${x.n} vente${x.n > 1 ? "s" : ""}</small>
            <small>Bénéfice ${c.fmt(x.ben)} · Dépenses ${c.fmt(x.dep)}</small></div>
            <div class="bv ${cl(x.net)}">${c.fmt(x.net)}</div></div>`).join("")
      : '<div class="card vide">Aucune activité sur cette période.</div>';
  }

  const dettesTot = somme(c.dettes, v => v.reste);

  return `${tete}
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
  <div class="bnote">Le bénéfice compte aussi les ventes à crédit, même si elles ne sont pas encore payées. Dettes encore à encaisser (toutes périodes) : <b>${c.fmt(dettesTot)}</b>.</div>`;
}

export function initBilan() {
  if (!styleOk) {
    const s = document.createElement("style");
    s.textContent = CSS;
    document.head.appendChild(s);
    styleOk = true;
  }
  return {};
}
