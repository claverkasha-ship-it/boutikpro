import "./ui.js?v=1";
import { ask } from "./ui.js?v=1";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, doc, getDoc, updateDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { ic, remplirIcones } from "./icons.js?v=2";
import { E, CONFIG, $, esc, jour, fmt, msgErr } from "./etat.js?v=1";
import { initConnexion, creerCompte } from "./connexion.js?v=1";
import { demarrer, arreter } from "./donnees.js?v=1";
import { vueAccueil, vueParams } from "./accueil.js?v=1";
import { vueProduits, initProduits } from "./produits.js?v=1";
import { vueClients, initClients } from "./clients.js?v=1";
import { vuePOS, initPOS } from "./pos.js?v=2";
import { vueVentes, initVentes } from "./ventes.js?v=1";
import { vueDettes, initDettes } from "./dettes.js?v=1";
import { vueDepenses, initDepenses } from "./depenses.js?v=2";
import { vueBilan, initBilan } from "./bilan.js?v=2";
import { vueEquipe, initEquipe } from "./equipe.js?v=1";
import { vueEnLigne, initEnLigne, planifierSynchro } from "./enligne.js?v=1";
import { vueCommandes, initCommandes } from "./commandes.js?v=1";
import { initPeriode, arreterPeriode, assurerPeriode, barrePeriode, periode, ventesP, commandesP, fusion } from "./periode.js?v=1";

window.__boutikpro = true;

const app = initializeApp(CONFIG);
const auth = getAuth(app);
const db = getFirestore(app);

remplirIcones();
initConnexion(auth, db);

/* Masque les boutons interdits selon le rôle (les règles Firebase protègent aussi côté serveur) + badge des commandes */
const stRole = document.createElement("style");
stRole.textContent = `body.r-caissier [data-a="padd"],body.r-caissier [data-a="pedit"],body.r-caissier [data-a="pdel"],body.r-caissier [data-a="cdel"],body.r-caissier [data-a="vcancel"],body.r-gerant [data-p="params"],body.r-caissier [data-p="params"]{display:none!important}
#bot button{position:relative}
.nb{position:absolute;top:3px;left:calc(50% + 8px);background:var(--r);color:#fff;border-radius:9px;min-width:18px;height:18px;font-size:11px;font-style:normal;font-weight:800;display:grid;place-items:center;padding:0 4px}
.ni .nb{position:static;margin-left:auto}`;
document.head.appendChild(stRole);

const NAV = [
  { id: "dash", l: "Tableau de bord", i: "home" }, { id: "ventes", l: "Ventes", i: "cart" },
  { id: "commandes", l: "Commandes", i: "bag" },
  { id: "produits", l: "Produits", i: "box" }, { id: "clients", l: "Clients", i: "users" },
  { id: "dettes", l: "Dettes", i: "card" }, { id: "depenses", l: "Dépenses", i: "receipt" },
  { id: "bilan", l: "Bilan", i: "trend" },
  { id: "enligne", l: "Boutique en ligne", i: "globe" },
  { id: "equipe", l: "Équipe", i: "team" }, { id: "pos", l: "Caisse (POS)", i: "calc" }
];
const ROLE_LIB = { proprio: "Propriétaire", gerant: "Gérant", caissier: "Caissier" };

const peut = id => {
  if (E.role === "proprio") return true;
  if (id === "equipe" || id === "params") return false;
  if (E.role === "gerant") return true;
  return ["pos", "ventes", "commandes", "produits", "clients", "dettes"].includes(id);
};
const defaut = () => E.role === "caissier" ? "pos" : "dash";
const navVisible = () => NAV.filter(n => peut(n.id));
const bas = () => E.role === "caissier" ? ["pos", "ventes", "commandes", "produits"] : ["dash", "ventes", "commandes", "produits", "clients"];

/* Les modules lisent « auth.currentUser.uid » : on leur donne l'identifiant de la boutique */
const ctx = {
  db, $, esc, ic, fmt, jour, creerCompte,
  render: () => render(),
  get auth() { return { currentUser: { uid: E.boutiqueId } }; },
  get boutique() { return E.boutique; },
  get produits() { return E.produits; },
  get clients() { return E.clients; },
  get ventes() { return E.ventes; },
  get ventesAll() { return fusion(ventesP(), E.ventesAll); },
  get ventes30() { return E.ventes30; },
  get dettes() { return E.dettes; },
  get depenses() { return E.depenses; },
  get membres() { return E.membres; },
  get vitrine() { return E.vitrine; },
  get commandes() { return fusion(commandesP(), E.commandes).sort((a, b) => String(b.creeLe).localeCompare(String(a.creeLe))); }
};

const badge = '<i class="nb hide" data-nb="commandes"></i>';
function majBadge() {
  const n = ctx.commandes.filter(o => o.statut === "nouvelle").length;
  document.querySelectorAll('[data-nb="commandes"]').forEach(e => {
    e.textContent = n > 99 ? "99+" : n;
    e.classList.toggle("hide", !n);
  });
}
function buildNav() {
  const B = bas();
  $("snav").innerHTML = navVisible().map(n => `<button class="ni" data-a="go" data-p="${n.id}"><span>${ic(n.i, 20)}</span>${n.l}${n.id === "commandes" ? badge : ""}</button>`).join("");
  $("bot").innerHTML = B.map(id => { const n = NAV.find(x => x.id === id); return `<button data-a="go" data-p="${id}"><span>${ic(n.i, 22)}</span>${id === "dash" ? "Accueil" : id === "pos" ? "Caisse" : n.l}${id === "commandes" ? badge : ""}</button>`; }).join("") +
    `<button data-a="plus"><span>${ic("more", 22)}</span>Plus</button>`;
  majBadge();
}

/* Page Commandes : barre de période, et uniquement les commandes de la période */
function vueCmd() {
  assurerPeriode(ctx);
  const pr = periode();
  const liste = ctx.commandes.filter(o => o.jour >= pr.from && o.jour <= pr.to);
  const h = vueCommandes({ ...ctx, commandes: liste }).replace("Les 30 dernières commandes sont affichées.", "");
  return h.replace("</h1>", "</h1>" + barrePeriode());
}

function render() {
  majBadge();
  if (!E.boutique) { $("v").innerHTML = '<div class="card vide">Préparation de ta boutique…</div>'; return; }
  if (!peut(E.page)) E.page = defaut();
  const p = E.page, y = scrollY;
  $("un").textContent = E.moi || E.boutique.proprietaire;
  $("ua").textContent = (E.moi || E.boutique.proprietaire || "?").slice(0, 2).toUpperCase();
  const r = document.querySelector(".usr small"); if (r) r.textContent = ROLE_LIB[E.role];
  $("v").innerHTML = p === "dash" ? vueAccueil()
    : p === "params" ? vueParams()
    : p === "produits" ? vueProduits(ctx)
    : p === "clients" ? vueClients(ctx)
    : p === "ventes" ? vueVentes(ctx)
    : p === "commandes" ? vueCmd()
    : p === "pos" ? vuePOS(ctx)
    : p === "dettes" ? vueDettes(ctx)
    : p === "depenses" ? vueDepenses(ctx)
    : p === "bilan" ? vueBilan(ctx)
    : p === "equipe" ? vueEquipe(ctx)
    : p === "enligne" ? vueEnLigne(ctx)
    : '<div class="card vide">Cette section arrive bientôt.</div>';
  document.querySelectorAll("[data-p]").forEach(b => b.classList.toggle("on", b.dataset.p === p));
  scrollTo(0, y);
}

const A = {
  go: d => { if (!peut(d.p)) return; E.page = d.p; $("sheet").classList.add("hide"); render(); scrollTo(0, 0); },
  plus: () => {
    const B = bas();
    const l = navVisible().filter(n => !B.includes(n.id)).concat(E.role === "proprio" ? [{ id: "params", l: "Paramètres", i: "sliders" }] : []);
    $("shc").innerHTML = l.map(n => `<button class="ni" data-a="go" data-p="${n.id}"><span>${ic(n.i, 20)}</span>${n.l}</button>`).join("") +
      `<button class="ni" data-a="out"><span>${ic("logout", 20)}</span>Déconnexion</button>`;
    $("sheet").classList.remove("hide");
  },
  out: () => {
    $("sheet").classList.add("hide");
    const u = auth.currentUser;
    if (u) effacerCache(u.uid);
    return signOut(auth);
  },
  reessayer: () => { if (auth.currentUser) return ouvrirSession(auth.currentUser); },
  saveparams: async () => {
    if (E.role !== "proprio") return;
    const n = $("sn").value.trim();
    if (n.length < 2) { alert("Le nom de la boutique est obligatoire."); return; }
    await updateDoc(doc(db, "boutiques", E.boutiqueId), { nom: n, telephone: $("st").value.trim(), devise: $("sd").value });
    alert("Paramètres enregistrés.");
  }
};
Object.assign(A, initProduits(ctx), initClients(ctx), initPOS(ctx), initVentes(ctx), initDettes(ctx), initDepenses(ctx), initBilan(ctx), initEquipe(ctx), initEnLigne(ctx), initCommandes(ctx), initPeriode(ctx));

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

/* ---------- Session : ouverture immédiate, vérification en arrière-plan ---------- */
const cleSession = uid => "bp_session_" + uid;
const lireCache = uid => {
  try { const c = JSON.parse(localStorage.getItem(cleSession(uid)) || "null"); return c && c.bid ? c : null; }
  catch (e) { return null; }
};
const sauverCache = (uid, s) => {
  try { localStorage.setItem(cleSession(uid), JSON.stringify({ bid: s.bid, role: s.role, moi: s.moi || "" })); } catch (e) {}
};
function effacerCache(uid) {
  try { localStorage.removeItem(cleSession(uid)); } catch (e) {}
}
function cacherSplash() {
  const s = $("splash");
  if (s) s.remove();
}

async function chercherSession(user) {
  const m = await getDoc(doc(db, "utilisateurs", user.uid));
  if (m.exists() && m.data().boutiqueId !== user.uid) {
    const bid = m.data().boutiqueId;
    const f = await getDoc(doc(db, "boutiques", bid, "equipe", user.uid));
    if (!f.exists() || f.data().actif !== true) return { retire: true };
    return { bid, role: f.data().role === "gerant" ? "gerant" : "caissier", moi: f.data().nom || "" };
  }
  return { bid: user.uid, role: "proprio", moi: "" };
}

/* Trois essais : un problème de réseau ne doit jamais déconnecter l'utilisateur */
async function avecEssais(user) {
  let erreur = null;
  for (let i = 0; i < 3; i++) {
    try { return { s: await chercherSession(user) }; }
    catch (e) { erreur = e; await new Promise(r => setTimeout(r, 1200)); }
  }
  return { erreur };
}

function afficherEchec(e) {
  cacherSplash();
  $("auth").classList.add("hide");
  $("app").classList.remove("hide");
  $("v").innerHTML = `<div class="card vide"><p>Connexion au serveur impossible.<br>${esc(msgErr(e && e.code))}</p>
    <button class="btn" data-a="reessayer">Réessayer</button>
    <button class="btn" style="background:var(--line);box-shadow:none" data-a="out">Se déconnecter</button></div>`;
}

function ouvrir(s) {
  document.body.classList.remove("r-proprio", "r-gerant", "r-caissier");
  E.boutiqueId = s.bid; E.role = s.role; E.moi = s.moi || "";
  document.body.classList.add("r-" + E.role);
  buildNav();
  cacherSplash();
  $("auth").classList.add("hide"); $("app").classList.remove("hide");
  E.page = defaut();
  demarrer(db, E.boutiqueId, E.role, render, () => planifierSynchro(ctx));
  render();
}

async function retirer(user) {
  effacerCache(user.uid);
  alert("Ton accès à cette boutique a été retiré. Contacte le propriétaire.");
  await signOut(auth);
}

async function ouvrirSession(user) {
  const cache = lireCache(user.uid);
  if (cache) {
    ouvrir(cache);
    const r = await avecEssais(user);
    if (!r.s) return;
    if (r.s.retire) { await retirer(user); return; }
    sauverCache(user.uid, r.s);
    if (r.s.bid !== cache.bid || r.s.role !== cache.role || (r.s.moi || "") !== (cache.moi || "")) ouvrir(r.s);
    return;
  }
  const r = await avecEssais(user);
  if (!r.s) { afficherEchec(r.erreur); return; }
  if (r.s.retire) { await retirer(user); return; }
  sauverCache(user.uid, r.s);
  ouvrir(r.s);
}

onAuthStateChanged(auth, async user => {
  if (!user) {
    arreter();
    arreterPeriode();
    document.body.classList.remove("r-proprio", "r-gerant", "r-caissier");
    cacherSplash();
    $("app").classList.add("hide"); $("auth").classList.remove("hide");
    return;
  }
  await ouvrirSession(user);
});
