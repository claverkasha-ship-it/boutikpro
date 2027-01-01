import { doc, collection, query, where, onSnapshot } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { E } from "./etat.js?v=1";

const CSS = `
.pbar{background:linear-gradient(160deg,#101f3b,#0c172d);border:1px solid var(--line);border-radius:16px;padding:10px;margin-bottom:12px}
.pch{display:flex;gap:6px;overflow-x:auto;padding-bottom:6px;scrollbar-width:none}
.pch::-webkit-scrollbar{display:none}
.pch button{flex:none;border:0;border-radius:18px;padding:8px 12px;background:#16264a;color:var(--m);font-size:13px;font-weight:700;font-family:inherit}
.pch button.on{background:linear-gradient(135deg,var(--a),var(--g));color:#fff}
.pmn{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:6px 0}
.pmn b{text-transform:capitalize;font-size:14px;text-align:center}
.pmn button{width:36px;height:36px;border:0;border-radius:10px;background:#16264a;color:var(--t);font-size:20px;font-family:inherit}
.pmn button:disabled{opacity:.35}
.pdt{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.pdt label{margin:0;font-size:12px}
.pdt input{margin:3px 0 0;padding:9px;font-size:14px}
`;

const P = { from: "", to: "", cle: "30", souscrit: "", ventes: [], depenses: [], commandes: [], attendu: 0, recus: 0, erreur: "", unsubs: [], ctx: null };
let styleOk = false;

const pad = n => String(n).padStart(2, "0");
const fj = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const parse = j => { const [y, m, d] = j.split("-").map(Number); return new Date(y, m - 1, d); };
const decale = (j, n) => { const d = parse(j); d.setDate(d.getDate() + n); return fj(d); };
const aujourdhui = () => fj(new Date());
export const nbJours = (a, b) => Math.round((parse(b) - parse(a)) / 864e5) + 1;
export const listeJours = (a, b) => {
  const out = [];
  let d = parse(a);
  for (let i = 0; i < 800; i++) {
    const j = fj(d);
    out.push(j);
    if (j >= b) break;
    d.setDate(d.getDate() + 1);
  }
  return out;
};

function regler(k) {
  const t = aujourdhui(), d = parse(t);
  let a = t, b = t;
  if (k === "hier") a = b = decale(t, -1);
  else if (k === "7") a = decale(t, -6);
  else if (k === "30") a = decale(t, -29);
  else if (k === "mois") a = fj(new Date(d.getFullYear(), d.getMonth(), 1));
  else if (k === "mois-1") { a = fj(new Date(d.getFullYear(), d.getMonth() - 1, 1)); b = fj(new Date(d.getFullYear(), d.getMonth(), 0)); }
  else if (k === "an") a = fj(new Date(d.getFullYear(), 0, 1));
  P.from = a; P.to = b; P.cle = k;
}

function init() {
  if (!styleOk) {
    const s = document.createElement("style");
    s.textContent = CSS;
    document.head.appendChild(s);
    styleOk = true;
  }
  if (!P.from) regler("30");
}

function moisDeplace(s) {
  const a = parse(P.from);
  const n = new Date(a.getFullYear(), a.getMonth() + s, 1);
  const t = aujourdhui(), debut = fj(n);
  if (debut > t) return false;
  const fin = fj(new Date(n.getFullYear(), n.getMonth() + 1, 0));
  P.from = debut; P.to = fin > t ? t : fin; P.cle = "perso";
  return true;
}

function libelle() {
  const a = parse(P.from), b = parse(P.to);
  if (P.from === P.to) return a.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const finMois = fj(new Date(a.getFullYear(), a.getMonth() + 1, 0));
  if (a.getDate() === 1 && (P.to === finMois || P.to === aujourdhui()) && a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()) {
    return a.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  }
  const f = j => parse(j).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });
  return "Du " + f(P.from) + " au " + f(P.to);
}

export function barrePeriode() {
  init();
  const t = aujourdhui();
  const a = parse(P.from);
  const suivantBloque = fj(new Date(a.getFullYear(), a.getMonth() + 1, 1)) > t;
  const chips = [["auj", "Aujourd'hui"], ["hier", "Hier"], ["7", "7 jours"], ["30", "30 jours"], ["mois", "Ce mois"], ["mois-1", "Mois dernier"], ["an", "Cette année"]]
    .map(([k, l]) => `<button class="${P.cle === k ? "on" : ""}" data-a="pset" data-k="${k}">${l}</button>`).join("");
  return `<div class="pbar"><div class="pch">${chips}</div>
    <div class="pmn"><button data-a="pmois" data-s="-1" aria-label="Mois précédent">‹</button><b>${libelle()}</b><button data-a="pmois" data-s="1" aria-label="Mois suivant" ${suivantBloque ? "disabled" : ""}>›</button></div>
    <div class="pdt"><label>Du<input type="date" id="p-du" value="${P.from}" max="${t}"></label><label>Au<input type="date" id="p-au" value="${P.to}" max="${t}"></label></div></div>`;
}

function coupe() {
  P.unsubs.forEach(u => u());
  P.unsubs = [];
}

/* Charge les ventes, dépenses et commandes de la période choisie */
export function assurerPeriode(c) {
  init();
  P.ctx = c;
  const bid = c.auth.currentUser.uid;
  const cle = bid + "|" + E.role + "|" + P.from + "|" + P.to;
  if (cle === P.souscrit) return;
  coupe();
  P.souscrit = cle;
  P.ventes = []; P.depenses = []; P.commandes = []; P.erreur = "";
  P.recus = 0;
  const base = doc(c.db, "boutiques", bid);
  const liste = s => s.docs.map(d => ({ id: d.id, ...d.data() }));
  const rendre = () => { if (P.ctx) P.ctx.render(); };
  const ecoute = (nom, cleDonnees) => {
    let premier = true;
    const q = query(collection(base, nom), where("jour", ">=", P.from), where("jour", "<=", P.to));
    return onSnapshot(q, s => {
      P[cleDonnees] = liste(s);
      if (premier) { premier = false; P.recus++; }
      rendre();
    }, e => {
      P.erreur = e.code || e.message;
      if (premier) { premier = false; P.recus++; }
      rendre();
    });
  };
  P.unsubs = [ecoute("ventes", "ventes"), ecoute("commandes", "commandes")];
  P.attendu = 2;
  if (E.role !== "caissier") { P.unsubs.push(ecoute("depenses", "depenses")); P.attendu = 3; }
}

export function arreterPeriode() {
  coupe();
  P.souscrit = ""; P.ventes = []; P.depenses = []; P.commandes = []; P.recus = 0; P.attendu = 0; P.erreur = ""; P.ctx = null;
}

export const periode = () => { init(); return { from: P.from, to: P.to, cle: P.cle }; };
export const ventesP = () => P.ventes;
export const depensesP = () => P.depenses;
export const commandesP = () => P.commandes;
export const periodePrete = () => P.attendu > 0 && P.recus >= P.attendu;
export const periodeErreur = () => P.erreur;

export function fusion(a, b) {
  const m = new Map();
  (a || []).forEach(x => m.set(x.id, x));
  (b || []).forEach(x => { if (!m.has(x.id)) m.set(x.id, x); });
  return [...m.values()];
}

function apres(c) {
  assurerPeriode(c);
  c.render();
}

export function initPeriode(c) {
  init();
  P.ctx = c;
  document.addEventListener("change", e => {
    const id = e.target.id;
    if (id !== "p-du" && id !== "p-au") return;
    const du = document.getElementById("p-du").value, au = document.getElementById("p-au").value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(du) || !/^\d{4}-\d{2}-\d{2}$/.test(au)) return;
    const t = aujourdhui();
    let a = du > t ? t : du, b = au > t ? t : au;
    if (a > b) { if (id === "p-du") b = a; else a = b; }
    if (nbJours(a, b) > 366) { alert("Choisis une période de 366 jours maximum."); c.render(); return; }
    P.from = a; P.to = b; P.cle = "perso";
    apres(c);
  });
  return {
    pset: d => { regler(d.k); apres(c); },
    pmois: d => { if (moisDeplace(+d.s)) apres(c); }
  };
}
