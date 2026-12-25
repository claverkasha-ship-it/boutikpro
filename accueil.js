import { ic } from "./icons.js?v=2";
import { totaux } from "./bilan.js?v=1";
import { E, esc, jour, lbl, sum, fmt } from "./etat.js?v=1";

const evo = (a, b) => b > 0 ? ((a - b) / b * 100) : null;
const evoH = (a, b) => {
  const e = evo(a, b);
  const p = e === null ? "" : `<span class="${e >= 0 ? "up" : "dn"}">${e >= 0 ? "▲ +" : "▼ "}${e.toFixed(1)}%</span> `;
  return `${p}<small>hier : ${fmt(b)}</small>`;
};

export function vueAccueil() {
  const { ventes, ventes30, depenses, produits, clients, dettes, boutique } = E;
  const j = jour(0), h = jour(-1);
  const vj = ventes.filter(v => v.jour === j), vh = ventes.filter(v => v.jour === h);
  const ca = sum(vj, v => v.total), caH = sum(vh, v => v.total);
  const bb = sum(vj, v => v.total - (v.cout || 0)), bbH = sum(vh, v => v.total - (v.cout || 0));
  const dp = sum(depenses.filter(d => d.jour === j), d => d.montant), dpH = sum(depenses.filter(d => d.jour === h), d => d.montant);
  const bn = bb - dp, bnH = bbH - dpH;
  const stock = sum(produits, p => p.stock);
  const T30 = totaux(ventes30, depenses);
  const sg = x => x >= 0 ? "bpos" : "bneg";

  const days = [...Array(7)].map((_, i) => jour(i - 6));
  const tot = days.map(d => sum(ventes.filter(v => v.jour === d), v => v.total));
  const mx = Math.max(...tot, 1);
  const bars = days.map((d, i) => `<div class="bar"><div class="col"><i style="height:${Math.round(tot[i] / mx * 100)}%"></i></div><small>${esc(lbl(d))}</small></div>`).join("");

  const m = {};
  ventes.forEach(v => (v.lignes || []).forEach(l => {
    const k = l.pid || l.nom; m[k] = m[k] || { nom: l.nom, q: 0, ca: 0 };
    m[k].q += +l.qte || 0; m[k].ca += (+l.qte || 0) * (+l.pu || 0);
  }));
  const top = Object.values(m).sort((a, b) => b.ca - a.ca).slice(0, 5);

  const rec = [...clients].sort((a, b) => String(b.creeLe).localeCompare(String(a.creeLe))).slice(0, 4);
  const cl = rec.map(c => {
    const n = Math.max(0, Math.floor((Date.now() - new Date(c.creeLe)) / 864e5)) || 0;
    return `<div class="row"><div class="av">${esc((c.nom || "?").slice(0, 2).toUpperCase())}</div><div class="in"><b>${esc(c.nom)}</b><small>Client depuis ${n} jour${n > 1 ? "s" : ""}</small></div><small>${esc(c.telephone || "")}</small></div>`;
  }).join("");
  const dt = dettes.slice(0, 4).map(v =>
    `<div class="row"><div class="av" style="background:var(--r)">${ic("alert", 18)}</div><div class="in"><b>${esc(v.clientNom || "Client")}</b><small>Vente du ${esc(v.jour)}</small></div><b>${fmt(v.reste)}</b></div>`).join("");

  return `<h1>Bonjour, ${esc(E.moi || boutique.proprietaire)} !</h1>
  <small>Voici un aperçu de l'activité de votre boutique aujourd'hui.</small>
  <div class="cards">
    <div class="card"><div class="kp"><div class="ic" style="background:#1fa2ff26;color:#1fa2ff">${ic("dollar", 20)}</div><small>Ventes du jour</small></div><div class="big">${fmt(ca)}</div>${evoH(ca, caH)}</div>
    <div class="card"><div class="kp"><div class="ic" style="background:#22d3b026;color:#22d3b0">${ic("trend", 20)}</div><small>Bénéfice brut</small></div><div class="big">${fmt(bb)}</div>${evoH(bb, bbH)}</div>
    <div class="card"><div class="kp"><div class="ic" style="background:#7c5cff26;color:#9b82ff">${ic("wallet", 20)}</div><small>Bénéfice net</small></div><div class="big">${fmt(bn)}</div>${evoH(bn, bnH)}</div>
    <div class="card"><div class="kp"><div class="ic" style="background:#ffa94d26;color:#ffa94d">${ic("box", 20)}</div><small>Stock total</small></div><div class="big">${stock.toLocaleString("fr-FR")}</div><small>produits en stock</small></div>
  </div>
  <div class="card"><div class="hd"><h3>Bilan des 30 derniers jours</h3></div>
    <div class="bl"><span>Bénéfice total</span><b class="${sg(T30.ben)}">${fmt(T30.ben)}</b></div>
    <div class="bl"><span>Dépenses</span><b class="bneg">− ${fmt(T30.dep)}</b></div>
    <div class="bl fort"><span>Reste</span><b class="${sg(T30.net)}">${fmt(T30.net)}</b></div>
    <button class="btn" data-a="go" data-p="bilan">Voir le bilan détaillé</button></div>
  <div class="g2">
    <div class="card"><div class="hd"><h3>Évolution des ventes</h3><small>7 derniers jours</small></div><div class="chart">${bars}</div></div>
    <div class="card"><div class="hd"><h3 class="ttl"><span style="color:var(--o)">${ic("award", 18)}</span>Top produits</h3></div>
      ${top.length ? top.map((p, i) => `<div class="row"><div class="rk">${i + 1}</div><div class="in"><b>${esc(p.nom)}</b><small>${p.q} vente${p.q > 1 ? "s" : ""}</small></div><b>${fmt(p.ca)}</b></div>`).join("") : '<div class="vide">Aucune vente pour le moment.</div>'}</div>
    <div class="card"><div class="hd"><h3>Clients récents</h3></div>${cl || '<div class="vide">Aucun client pour le moment.</div>'}</div>
    <div class="card"><div class="hd"><h3>Dettes en cours</h3></div>${dt || '<div class="vide">Aucune dette en cours.</div>'}</div>
  </div>`;
}

export function vueParams() {
  const b = E.boutique;
  return `<h1>Paramètres</h1><div class="card">
    <label>Nom de la boutique</label><input id="sn" value="${esc(b.nom)}">
    <label>Téléphone</label><input id="st" type="tel" value="${esc(b.telephone || "")}">
    <label>Devise</label><select id="sd"><option value="FC" ${b.devise !== "USD" ? "selected" : ""}>Franc congolais (FC)</option><option value="USD" ${b.devise === "USD" ? "selected" : ""}>Dollar américain ($)</option></select>
    <button class="btn" data-a="saveparams">Enregistrer</button></div>`;
}
