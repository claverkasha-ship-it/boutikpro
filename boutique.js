import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getFirestore, collection, getDocs, doc, setDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const db = getFirestore(initializeApp({
  apiKey: "AIzaSyCB2AxXf82fk3GO2uAOdLOmTN62EK83dmk",
  authDomain: "boutikpro-90e84.firebaseapp.com",
  projectId: "boutikpro-90e84",
  storageBucket: "boutikpro-90e84.firebasestorage.app",
  messagingSenderId: "228507538061",
  appId: "1:228507538061:web:6a1e855aa1882abc2608c4"
}));

const $ = id => document.getElementById(id);
const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const bid = (new URLSearchParams(location.search).get("b") || "").trim();

const ICO = '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>';

let profil = null, produits = [], panier = {}, rech = "", mode = "livraison", paiement = "livraison", occupe = false, tOuvert = 0;
const f = { nom: "", tel: "", adresse: "", note: "" };

const fmt = n => {
  n = Math.round((+n || 0) * 100) / 100;
  return profil && profil.devise === "USD"
    ? "$" + n.toLocaleString("fr-FR", { maximumFractionDigits: 2 })
    : n.toLocaleString("fr-FR", { maximumFractionDigits: 0 }) + " FC";
};
const cle = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const normTel = s => {
  let d = String(s || "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("243")) d = "0" + d.slice(3);
  return d;
};
const waNum = t => {
  let d = String(t || "").replace(/\D/g, "");
  if (d.startsWith("0") && d.length === 10) d = "243" + d.slice(1);
  return d;
};
const jourLocal = () => {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
};
const jourUTC = () => {
  const d = new Date();
  return d.getUTCFullYear() + "-" + (d.getUTCMonth() + 1) + "-" + d.getUTCDate();
};

const lignes = () => Object.entries(panier).map(([id, q]) => {
  const p = produits.find(x => x.id === id);
  return p ? { id, nom: p.nom, qte: q, prix: +p.prix || 0 } : null;
}).filter(Boolean);
const total = ls => Math.round(ls.reduce((s, l) => s + l.qte * l.prix, 0) * 100) / 100;

function erreur(m) {
  $("vnom").textContent = "Boutique";
  $("vm").innerHTML = `<div class="card vide">${esc(m)}</div>`;
}

function grille() {
  if (!produits.length) return '<div class="card vide" style="grid-column:1/-1">Cette boutique n\'a pas encore de produits en ligne.</div>';
  const k = cle(rech);
  const l = produits.filter(p => !k || cle(p.nom).includes(k)).sort((a, b) => String(a.nom).localeCompare(String(b.nom), "fr"));
  if (!l.length) return '<div class="card vide" style="grid-column:1/-1">Aucun résultat.</div>';
  return l.map(p => {
    const n = panier[p.id] || 0, off = p.dispo === false;
    return `<div class="vc ${off ? "off" : ""}"><div class="im">${p.photo ? `<img src="${esc(p.photo)}" alt="">` : ICO}</div>
      <b>${esc(p.nom)}</b><span class="pr">${fmt(p.prix)}</span>
      ${off ? "<small>Indisponible</small>" : `<button class="btn" data-a="add" data-id="${esc(p.id)}">${n ? "Ajouter (" + n + ")" : "Ajouter"}</button>`}</div>`;
  }).join("");
}

function feuille() {
  const ls = lignes(), t = total(ls);
  const lh = ls.map(l => `<div class="vl"><div class="in"><b>${esc(l.nom)}</b><small>${fmt(l.prix)} × ${l.qte}</small></div>
    <div class="qty"><button data-a="minus" data-id="${esc(l.id)}">−</button><b>${l.qte}</b><button data-a="plus" data-id="${esc(l.id)}">+</button></div>
    <b class="lt">${fmt(l.qte * l.prix)}</b></div>`).join("");
  return `<div id="v-form"><h3>Votre commande</h3>${lh || '<div class="vide">Le panier est vide.</div>'}
    <div class="vtot"><span>Total</span><b>${fmt(t)}</b></div>
    <input id="f-site" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;opacity:0">
    <label>Votre nom</label><input id="f-nom" maxlength="60" autocomplete="name" value="${esc(f.nom)}">
    <label>Téléphone (WhatsApp)</label><input id="f-tel" type="tel" inputmode="tel" maxlength="20" autocomplete="tel" value="${esc(f.tel)}">
    <label>Réception</label>
    <div class="seg"><button data-a="mode" data-m="livraison" class="${mode === "livraison" ? "on" : ""}">Livraison</button><button data-a="mode" data-m="retrait" class="${mode === "retrait" ? "on" : ""}">Retrait en boutique</button></div>
    ${mode === "livraison" ? `<label>Adresse de livraison</label><input id="f-adresse" maxlength="120" value="${esc(f.adresse)}">` : ""}
    <label>Paiement</label>
    <div class="seg"><button data-a="pay" data-m="livraison" class="${paiement === "livraison" ? "on" : ""}">À la réception</button><button data-a="pay" data-m="mobile" class="${paiement === "mobile" ? "on" : ""}">Mobile money</button></div>
    ${paiement === "mobile" ? "<small>La boutique vous indiquera le numéro de paiement après confirmation.</small>" : ""}
    <label>Note (facultatif)</label><input id="f-note" maxlength="200" value="${esc(f.note)}">
    <p id="v-err" class="verr"></p>
    <button class="btn" id="v-ok" data-a="envoyer">Envoyer la commande</button>
    <button class="btn gris" data-a="fermer">Continuer mes achats</button></div>`;
}

function lire() {
  ["nom", "tel", "adresse", "note"].forEach(k => { const e = $("f-" + k); if (e) f[k] = e.value; });
}
function maj() {
  const g = $("vg"); if (g) g.innerHTML = grille();
  const ls = lignes(), n = ls.reduce((s, l) => s + l.qte, 0);
  const p = $("vpill");
  p.classList.toggle("hide", !n);
  p.innerHTML = `<span>${n} article${n > 1 ? "s" : ""}</span><span>${fmt(total(ls))} · Voir le panier</span>`;
  if (!$("vsheet").classList.contains("hide") && $("v-form")) { lire(); $("vshc").innerHTML = feuille(); }
}
const fermer = () => $("vsheet").classList.add("hide");
const erreurForm = m => { const e = $("v-err"); if (e) e.textContent = m; };
const ajouter = d => {
  const p = produits.find(x => x.id === d.id);
  if (!p || p.dispo === false) return;
  panier[d.id] = Math.min(99, (panier[d.id] || 0) + 1);
  maj();
};

const A = {
  add: ajouter,
  plus: ajouter,
  minus: d => {
    lire();
    const q = (panier[d.id] || 0) - 1;
    if (q <= 0) delete panier[d.id]; else panier[d.id] = q;
    if (!Object.keys(panier).length) fermer();
    maj();
  },
  ouvrir: () => { tOuvert = Date.now(); $("vshc").innerHTML = feuille(); $("vsheet").classList.remove("hide"); },
  fermer,
  mode: d => { lire(); mode = d.m; maj(); },
  pay: d => { lire(); paiement = d.m; maj(); },
  envoyer: async () => {
    if (occupe) return;
    lire();
    const piege = $("f-site");
    if (piege && piege.value) { erreurForm("Envoi impossible."); return; }
    if (Date.now() - tOuvert < 3000) { erreurForm("Patiente quelques secondes, puis réessaie."); return; }
    const ls = lignes();
    if (!ls.length) { erreurForm("Le panier est vide."); return; }
    const nom = f.nom.trim().replace(/\s+/g, " ");
    const tel = normTel(f.tel);
    const adresse = mode === "livraison" ? f.adresse.trim().replace(/\s+/g, " ") : "";
    const note = f.note.trim().replace(/\s+/g, " ");
    if (nom.length < 2) { erreurForm("Écris ton nom."); return; }
    if (!/^[0-9]{9,15}$/.test(tel)) { erreurForm("Numéro de téléphone invalide."); return; }
    if (mode === "livraison" && adresse.length < 3) { erreurForm("Écris ton adresse de livraison."); return; }
    const t = total(ls);
    const data = {
      nom, tel, adresse, mode, paiement, note,
      lignes: ls.map(l => ({ pid: l.id, nom: l.nom, qte: l.qte, pu: l.prix })),
      total: t, statut: "nouvelle", creeLe: new Date().toISOString(), jour: jourLocal()
    };
    occupe = true;
    const b = $("v-ok"); if (b) b.disabled = true;
    try {
      /* Au plus 3 commandes par numéro et par jour : on essaie les places 1, 2 puis 3 */
      const jr = jourUTC();
      let place = 0;
      for (let n = 1; n <= 3 && !place; n++) {
        try {
          await setDoc(doc(db, "boutiques", bid, "commandes", tel + "_" + jr + "_" + n), data);
          place = n;
        } catch (e) {
          if (e.code !== "permission-denied") throw e;
        }
      }
      if (!place) {
        erreurForm("Limite atteinte : 3 commandes par jour avec ce numéro. Écris directement à la boutique sur WhatsApp.");
        return;
      }
      const num = tel.slice(-4) + "-" + place;
      const msg = "Bonjour, je viens de passer la commande n° " + num + " sur Boutikpro.\n" +
        ls.map(l => "• " + l.qte + " × " + l.nom + " : " + fmt(l.qte * l.prix)).join("\n") +
        "\nTotal : " + fmt(t) + "\nNom : " + nom + "\nTéléphone : " + tel + "\n" +
        (mode === "livraison" ? "Livraison : " + adresse : "Retrait en boutique");
      const wa = waNum(profil.telephone);
      panier = {}; f.note = "";
      maj();
      $("vshc").innerHTML = `<div class="vok"><div class="vokic">✓</div><h3>Commande envoyée !</h3>
        <p>Numéro de commande : <b>${esc(num)}</b></p>
        <p>La boutique va vous contacter pour confirmer. Vous pouvez aussi lui écrire directement sur WhatsApp.</p>
        ${wa ? `<a class="btn" href="https://wa.me/${wa}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">Envoyer sur WhatsApp</a>` : ""}
        <button class="btn gris" data-a="fermer">Fermer</button></div>`;
      $("vsheet").classList.remove("hide");
    } catch (e) {
      erreurForm("Envoi impossible : vérifie ta connexion et réessaie.");
    } finally {
      occupe = false;
      const b2 = $("v-ok"); if (b2) b2.disabled = false;
    }
  }
};

document.addEventListener("click", e => {
  if (e.target.id === "vsheet") { fermer(); return; }
  const t = e.target.closest("[data-a]");
  if (t && A[t.dataset.a]) A[t.dataset.a](t.dataset);
});
document.addEventListener("input", e => {
  if (e.target.id !== "vq") return;
  rech = e.target.value;
  const g = $("vg"); if (g) g.innerHTML = grille();
});

async function charger() {
  if (!/^[A-Za-z0-9]{10,40}$/.test(bid)) { erreur("Lien de boutique invalide."); return; }
  try {
    const s = await getDocs(collection(db, "boutiques", bid, "vitrine"));
    const tous = s.docs.map(d => ({ id: d.id, ...d.data() }));
    profil = tous.find(x => x.id === "_profil");
    if (!profil || profil.ouvert !== true) { erreur("Cette boutique n'est pas disponible pour le moment."); return; }
    produits = tous.filter(x => x.id !== "_profil");
    document.title = profil.nom + " · Boutique en ligne";
    $("vnom").textContent = profil.nom;
    $("vtel").innerHTML = profil.telephone ? `<a href="tel:${esc(String(profil.telephone).replace(/[^0-9+]/g, ""))}">${esc(profil.telephone)}</a>` : "";
    $("vm").innerHTML = `<div class="vs"><span>🔎</span><input id="vq" placeholder="Rechercher un produit"></div><div id="vg" class="vg">${grille()}</div>`;
    maj();
  } catch (e) {
    erreur("Impossible de charger la boutique. Vérifie ta connexion.");
  }
}
charger();
