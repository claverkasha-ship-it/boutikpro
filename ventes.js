import { assurerPeriode, barrePeriode, ventesP, periodePrete, periodeErreur } from "./periode.js?v=1";

let limite = 60;

export function vueVentes(c) {
  assurerPeriode(c);
  const tete = "<h1>Ventes</h1>" + barrePeriode();
  if (periodeErreur()) return tete + `<div class="card vide">Chargement impossible : ${c.esc(periodeErreur())}</div>`;
  if (!periodePrete()) return tete + '<div class="card vide">Chargement…</div>';

  const tous = [...ventesP()].sort((a, b) => String(b.creeLe).localeCompare(String(a.creeLe)));
  const ok = tous.filter(v => !v.annulee);
  const tot = ok.reduce((s, v) => s + (+v.total || 0), 0);
  const aff = tous.slice(0, limite);

  const lh = aff.map(v => {
    const res = (v.lignes || []).map(x => `${x.qte} × ${c.esc(x.nom)}`).join(", ");
    const d = new Date(v.creeLe).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
    const bad = v.annulee
      ? '<span class="badge an">Annulée</span>'
      : ((+v.reste || 0) > 0 ? `<span class="badge cr">Reste ${c.fmt(v.reste)}</span>` : '<span class="badge ok">Payé</span>');
    const btn = v.annulee ? "" : `<button class="vcan" data-a="vcancel" data-id="${c.esc(v.id)}">Annuler</button>`;
    return `<div class="vit ${v.annulee ? "an" : ""}"><div class="in"><b>${c.esc(v.clientNom || "Client de passage")}</b><small>${res}</small><small>${c.esc(d)}</small></div>
      <div class="vr"><b>${c.fmt(v.total)}</b>${bad}${btn}</div></div>`;
  }).join("");

  return `${tete}
  <div class="card"><div class="vtop"><div><small>Ventes de la période</small><div class="big">${c.fmt(tot)}</div><small>${ok.length} vente${ok.length > 1 ? "s" : ""}</small></div>
    <button class="btn vnew" data-a="go" data-p="pos">+ Nouvelle vente</button></div></div>
  ${lh || '<div class="card vide">Aucune vente sur cette période.</div>'}
  ${tous.length > limite ? `<button class="btn" style="background:#16264a;box-shadow:none" data-a="vmore">Afficher plus (${tous.length - limite} restantes)</button>` : ""}`;
}

export function initVentes(c) {
  return { vmore: () => { limite += 60; c.render(); } };
}
