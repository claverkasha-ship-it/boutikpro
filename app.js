import "./ui.js?v=1";
import { ask } from "./ui.js?v=1";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, doc, collection, query, where, onSnapshot, setDoc, updateDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { ic, remplirIcones } from "./icons.js?v=1";
import { vueProduits, initProduits } from "./produits.js?v=1";
import { vueClients, initClients } from "./clients.js?v=1";
import { vuePOS, vueVentes, initPOS } from "./pos.js?v=2";
import { vueDettes, initDettes } from "./dettes.js?v=1";
import { vueDepenses, initDepenses } from "./depenses.js?v=1";
import { vueBilan, initBilan, totaux } from "./bilan.js?v=1";

window.__boutikpro = true;

const app = initializeApp({
  apiKey: "AIzaSyCB2AxXf82fk3GO2uAOdLOmTN62EK83dmk",
  authDomain: "boutikpro-90e84.firebaseapp.com",
  projectId: "boutikpro-90e84",
  storageBucket: "boutikpro-90e84.firebasestorage.app",
  messagingSenderId: "228507538061",
  appId: "1:228507538061:web:6a1e855aa1882abc2608c4"
});
const auth = getAuth(app);
const db = getFirestore(app);

const $ = id => document.getElementById(id);
const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pad = n => String(n).padStart(2, "0");
const jour = (o = 0) => { const d = new Date(); d.setDate(d.getDate() + o); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
const lbl = j => { const [y, m, d] = j.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", ""); };
const sum = (a, f) => a.reduce((s, x) => s + (+f(x) || 0), 0);

remplirIcones();

const NAV = [
  { id: "dash", l: "Tableau de bord", i: "home" }, { id: "ventes", l: "Ventes", i: "cart" },
  { id: "produits", l: "Produits", i: "box" }, { id: "clients", l: "Clients", i: "users" },
  { id: "dettes", l: "Dettes", i: "card" }, { id: "depenses", l: "Dépenses", i: "receipt" },
  { id: "bilan", l: "Bilan", i: "trend" },
  { id: "equipe", l: "Équipe", i: "team" }, { id: "pos", l: "Caisse (POS)", i: "calc" }
];
const BAS = ["dash", "ventes", "produits", "clients", "depenses"];

let boutique = null, produits = [], ventes = [], ventesAll = [], ventes30 = [], depenses = [], clients = [], dettes = [], page = "dash", unsubs = [];

const fmt = n => {
  n = Math.round((+n || 0) * 100) / 100;
  return boutique && boutique.devise === "USD"
    ? "$" + n.toLocaleString("fr-FR", { maximumFractionDigits: 2 })
    : n.toLocaleString("fr-FR", { maximumFractionDigits: 0 }) + " FC";
};
const evo = (a, b) => b > 0 ? ((a - b) / b * 100) : null;
const evoH = (a, b) => {
  const e = evo(a, b);
  const p = e === null ? "" : `<span class="${e >= 0 ? "up" : "dn"}">${e >= 0 ? "▲ +" : "▼ "}${e.toFixed(1)}%</span> `;
  return `${p}<small>hier : ${fmt(b)}</small>`;
};
const msgErr = c => ({
  "auth/invalid-credential": "E-mail ou mot de passe incorrect.", "auth/invalid-email": "E-mail invalide.",
  "auth/email-already-in-use": "Cet e-mail a déjà un compte.", "auth/weak-password": "Mot de passe trop court (6 caractères minimum).",
  "auth/network-request-failed": "Pas de connexion internet.", "auth/too-many-requests": "Trop d'essais. Réessaie plus tard.",
  "permission-denied": "Accès refusé : vérifie les règles de sécurité."
}[c] || "Erreur : " + c);

const ctx = {
  db, auth, $, esc, ic, fmt, jour,
  render: () => render(),
  get produits() { return produits; },
  get clients() { return clients; },
  get ventes() { return ventes; },
  get ventesAll() { return ventesAll; },
  get ventes30() { return ventes30; },
  get dettes() { return dettes; },
  get depenses() { return depenses; }
};

/* ---------- Connexion / inscription ---------- */
let mode = "login";
function setMode(m) {
  mode = m;
  $("fr").classList.toggle("hide", m !== "reg");
  $("tl").classList.toggle("on", m === "login");
  $("tr").classList.toggle("on", m === "reg");
  $("go").textContent = m === "login" ? "Se connecter" : "Créer ma boutique";
  $("err").textContent = "";
}
$("tl").onclick = () => setMode("login");
$("tr").onclick = () => setMode("reg");
$("go").onclick = async () => {
  $("err").textContent = "";
  const email = $("em").value.trim(), pw = $("pw").value;
  try {
    if (mode === "login") {
      await signInWithEmailAndPassword(auth, email, pw);
    } else {
      const nom = $("rn").value.trim(), b = $("rb").value.trim();
      if (nom.length < 2 || b.length < 2) { $("err").textContent = "Entre ton nom et le nom de la boutique."; return; }
      const c = await createUserWithEmailAndPassword(auth, email, pw);
      await setDoc(doc(db, "boutiques", c.user.uid), {
        proprietaire: nom, nom: b, telephone: $("rt").value.trim(), devise: $("rd").value, creeLe: new Date().toISOString()
      });
    }
  } catch (e) { $("err").textContent = msgErr(e.code); }
};
$("forgot").onclick = async () => {
  const email = $("em").value.trim();
  if (!email) { $("err").textContent = "Écris d'abord ton e-mail."; return; }
  try { await sendPasswordResetEmail(auth, email); alert("E-mail de réinitialisation envoyé. Pense à regarder les spams."); }
  catch (e) { $("err").textContent = msgErr(e.code); }
};

/* ---------- Pages ---------- */
function dash() {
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

  return `<h1>Bonjour, ${esc(boutique.proprietaire)} !</h1>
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
function params() {
  return `<h1>Paramètres</h1><div class="card">
    <label>Nom de la boutique</label><input id="sn" value="${esc(boutique.nom)}">
    <label>Téléphone</label><input id="st" type="tel" value="${esc(boutique.telephone || "")}">
    <label>Devise</label><select id="sd"><option value="FC" ${boutique.devise !== "USD" ? "selected" : ""}>Franc congolais (FC)</option><option value="USD" ${boutique.devise === "USD" ? "selected" : ""}>Dollar américain ($)</option></select>
    <button class="btn" data-a="saveparams">Enregistrer</button></div>`;
}
function bientot() {
  const n = NAV.find(x => x.id === page);
  return `<h1>${esc(n.l)}</h1><div class="card vide"><div style="color:var(--a);display:grid;place-items:center">${ic(n.i, 44)}</div><p>Cette section arrive bientôt.</p></div>`;
}

/* ---------- Affichage ---------- */
function buildNav() {
  $("snav").innerHTML = NAV.map(n => `<button class="ni" data-a="go" data-p="${n.id}"><span>${ic(n.i, 20)}</span>${n.l}</button>`).join("");
  $("bot").innerHTML = BAS.map(id => { const n = NAV.find(x => x.id === id); return `<button data-a="go" data-p="${id}"><span>${ic(n.i, 22)}</span>${id === "dash" ? "Accueil" : n.l}</button>`; }).join("") +
    `<button data-a="plus"><span>${ic("more", 22)}</span>Plus</button>`;
}
function render() {
  if (!boutique) { $("v").innerHTML = '<div class="card vide">Préparation de ta boutique…</div>'; return; }
  const y = scrollY;
  $("un").textContent = boutique.proprietaire;
  $("ua").textContent = (boutique.proprietaire || "?").slice(0, 2).toUpperCase();
  $("v").innerHTML = page === "dash" ? dash()
    : page === "params" ? params()
    : page === "produits" ? vueProduits(ctx)
    : page === "clients" ? vueClients(ctx)
    : page === "ventes" ? vueVentes(ctx)
    : page === "pos" ? vuePOS(ctx)
    : page === "dettes" ? vueDettes(ctx)
    : page === "depenses" ? vueDepenses(ctx)
    : page === "bilan" ? vueBilan(ctx)
    : bientot();
  document.querySelectorAll("[data-p]").forEach(b => b.classList.toggle("on", b.dataset.p === page));
  scrollTo(0, y);
}

const A = {
  go: d => { page = d.p; $("sheet").classList.add("hide"); render(); scrollTo(0, 0); },
  plus: () => {
    const l = NAV.filter(n => !BAS.includes(n.id)).concat([{ id: "params", l: "Paramètres", i: "sliders" }]);
    $("shc").innerHTML = l.map(n => `<button class="ni" data-a="go" data-p="${n.id}"><span>${ic(n.i, 20)}</span>${n.l}</button>`).join("") +
      `<button class="ni" data-a="out"><span>${ic("logout", 20)}</span>Déconnexion</button>`;
    $("sheet").classList.remove("hide");
  },
  out: () => { $("sheet").classList.add("hide"); return signOut(auth); },
  saveparams: async () => {
    const n = $("sn").value.trim();
    if (n.length < 2) { alert("Le nom de la boutique est obligatoire."); return; }
    await updateDoc(doc(db, "boutiques", auth.currentUser.uid), { nom: n, telephone: $("st").value.trim(), devise: $("sd").value });
    alert("Paramètres enregistrés.");
  }
};
Object.assign(A, initProduits(ctx), initClients(ctx), initPOS(ctx), initDettes(ctx), initDepenses(ctx), initBilan(ctx));

/* Lance une action ; si elle demande une confirmation, affiche la fenêtre stylée. */
async function lancer(nom, d) {
  const f = A[nom];
  const natif = window.confirm;
  let msg = null, r;
  window.confirm = m => { msg = String(m); return false; };
  try { r = f(d); } finally { window.confirm = natif; }
  await r;
  if (msg === null) return;
  if (!(await ask(msg))) return;
  window.confirm = () => true;
  try { r = f(d); } finally { window.confirm = natif; }
  await r;
}

document.addEventListener("click", async e => {
  if (e.target.id === "sheet") { $("sheet").classList.add("hide"); return; }
  const t = e.target.closest("[data-a]");
  if (!t || !A[t.dataset.a]) return;
  try { await lancer(t.dataset.a, t.dataset); }
  catch (err) { alert(msgErr(err.code || err.message)); }
});

/* ---------- Données en direct ---------- */
function stop() { unsubs.forEach(u => u()); unsubs = []; boutique = null; produits = []; ventes = []; ventesAll = []; ventes30 = []; depenses = []; clients = []; dettes = []; }
function start(uid) {
  stop();
  const base = doc(db, "boutiques", uid);
  const err = e => { $("v").innerHTML = '<div class="card vide">' + esc(msgErr(e.code)) + "</div>"; };
  const since = jour(-6), since30 = jour(-29);
  unsubs = [
    onSnapshot(base, s => { boutique = s.exists() ? s.data() : null; render(); }, err),
    onSnapshot(collection(base, "produits"), s => { produits = s.docs.map(d => ({ id: d.id, ...d.data() })); render(); }, err),
    onSnapshot(query(collection(base, "ventes"), where("jour", ">=", since30)), s => {
      const t = s.docs.map(d => ({ id: d.id, ...d.data() }));
      ventesAll = t.filter(v => v.jour >= since);
      ventes = ventesAll.filter(v => !v.annulee);
      ventes30 = t.filter(v => !v.annulee);
      render();
    }, err),
    onSnapshot(query(collection(base, "depenses"), where("jour", ">=", since30)), s => { depenses = s.docs.map(d => ({ id: d.id, ...d.data() })); render(); }, err),
    onSnapshot(collection(base, "clients"), s => { clients = s.docs.map(d => ({ id: d.id, ...d.data() })); render(); }, err),
    onSnapshot(query(collection(base, "ventes"), where("reste", ">", 0)), s => {
      dettes = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => String(b.creeLe).localeCompare(String(a.creeLe)));
      render();
    }, err)
  ];
}

buildNav();
onAuthStateChanged(auth, user => {
  if (user) { $("auth").classList.add("hide"); $("app").classList.remove("hide"); page = "dash"; start(user.uid); render(); }
  else { stop(); $("app").classList.add("hide"); $("auth").classList.remove("hide"); }
});
