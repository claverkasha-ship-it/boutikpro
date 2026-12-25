import { doc, setDoc, updateDoc, writeBatch } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { notify } from "./ui.js?v=1";

const CSS = `
.onote{font-size:13px;color:var(--m);line-height:1.5;margin:0 0 12px}
.olink{background:#0a1428;border:1px solid var(--line);border-radius:10px;padding:10px;font-size:12px;word-break:break-all;color:var(--a);margin:8px 0}
.orow{display:flex;gap:8px}
.orow .btn,.orow a.btn{margin:0;padding:11px;font-size:14px;flex:1;width:auto;text-align:center;text-decoration:none;display:block}
.ogris{background:#16264a!important;box-shadow:none!important}
.ostat{display:flex;align-items:center;gap:8px;font-weight:700;margin-bottom:6px}
.odot{width:10px;height:10px;border-radius:50%;background:var(--g)}
.oit{display:flex;align-items:center;gap:10px;background:linear-gradient(160deg,#101f3b,#0c172d);border:1px solid var(--line);border-radius:14px;padding:10px;margin-bottom:8px}
.oph{width:42px;height:42px;border-radius:10px;background:#0a1428;display:grid;place-items:center;color:var(--a);overflow:hidden;flex:none}
.oph img{width:100%;height:100%;object-fit:cover}
.oit .in{flex:1;min-width:0}
.oit .in b{display:block;font-size:14px;word-break:break-word}
.osw{width:46px;height:26px;border-radius:13px;border:0;background:#16264a;position:relative;flex:none}
.osw i{position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#8fa1c4;transition:.2s}
.osw.on{background:var(--g)}
.osw.on i{left:23px;background:#fff}
.ocm{padding:12px 0;border-top:1px solid var(--line)}
.ocm:first-of-type{border-top:0}
.ocm small{display:block;margin-top:3px;word-break:break-word}
.ot2{display:flex;justify-content:space-between;align-items:center;gap:8px}
.ocmt{display:flex;justify-content:space-between;align-items:center;margin-top:8px}
.oa{display:inline-block;margin-left:6px;padding:6px 10px;border-radius:8px;background:#16264a;color:var(--t);font-size:12px;text-decoration:none}
.otag{padding:3px 8px;border-radius:10px;font-size:11px;font-weight:700}
.otag.nouvelle{background:#1fa2ff26;color:var(--a)}
.otag.confirmee{background:#ffa94d26;color:var(--o)}
.otag.livree{background:#22d3b026;color:var(--g)}
.otag.annulee{background:#ff5d7326;color:var(--r)}
`;

const STAT = { nouvelle: "Nouvelle", confirmee: "Confirmée", livree: "Livrée", annulee: "Annulée" };
let styleOk = false, enCours = false, relance = false, minuteur = null;

const lien = c => location.origin + location.pathname.replace(/[^/]*$/, "") + "boutique.html?b=" + c.auth.currentUser.uid;
const waNum = t => {
  let d = String(t || "").replace(/\D/g, "");
  if (d.startsWith("0") && d.length === 10) d = "243" + d.slice(1);
  return d;
};
const profilDe = c => c.vitrine.find(x => x.id === "_profil");

/* Met à jour la vitrine publique à partir des produits (sans jamais publier le prix d'achat) */
export function planifierSynchro(c) {
  clearTimeout(minuteur);
  minuteur = setTimeout(() => synchro(c), 900);
}
async function synchro(c) {
  const pr = profilDe(c);
  if (!pr || pr.ouvert !== true || !c.boutique) return;
  if (enCours) { relance = true; return; }
  enCours = true;
  try {
    const base = doc(c.db, "boutiques", c.auth.currentUser.uid);
    const lot = writeBatch(c.db);
    let n = 0;
    const voulu = {};
    c.produits.filter(p => p.enLigne === true).forEach(p => {
      voulu[p.id] = { nom: p.nom, prix: +p.vente || 0, photo: p.photo || "", dispo: (+p.stock || 0) > 0 };
    });
    const exist = {};
    c.vitrine.forEach(v => { exist[v.id] = v; });
    Object.entries(voulu).forEach(([id, d]) => {
      const e = exist[id];
      if (n < 400 && (!e || e.nom !== d.nom || e.prix !== d.prix || e.photo !== d.photo || e.dispo !== d.dispo)) {
        lot.set(doc(base, "vitrine", id), d); n++;
      }
    });
    c.vitrine.forEach(v => {
      if (n < 400 && v.id !== "_profil" && !voulu[v.id]) { lot.delete(doc(base, "vitrine", v.id)); n++; }
    });
    const nouv = { nom: c.boutique.nom, telephone: c.boutique.telephone || "", devise: c.boutique.devise || "FC", ouvert: true };
    if (pr.nom !== nouv.nom || pr.telephone !== nouv.telephone || pr.devise !== nouv.devise) {
      lot.set(doc(base, "vitrine", "_profil"), nouv); n++;
    }
    if (n) await lot.commit();
  } catch (e) {
    console.warn("Synchronisation de la vitrine :", e.code || e.message);
  } finally {
    enCours = false;
    if (relance) { relance = false; planifierSynchro(c); }
  }
}

export function vueEnLigne(c) {
  const pr = profilDe(c), on = !!(pr && pr.ouvert === true);
  if (!on) {
    return `<h1>Boutique en ligne</h1><div class="card">
      <p class="onote">Crée une vitrine publique : tes clients voient tes produits sur leur téléphone, passent commande, et tu les contactes sur WhatsApp. Le prix d'achat et ton stock exact ne sont jamais publiés.</p>
      <button class="btn" data-a="olonoff">Activer la boutique en ligne</button></div>`;
  }
  const url = lien(c);
  const nb = c.produits.filter(p => p.enLigne === true).length;
  const prods = [...c.produits].sort((a, b) => String(a.nom).localeCompare(String(b.nom), "fr")).map(p => `
    <div class="oit"><div class="oph">${p.photo ? `<img src="${c.esc(p.photo)}" alt="">` : c.ic("box", 20)}</div>
      <div class="in"><b>${c.esc(p.nom)}</b><small>${c.fmt(p.vente)} · Stock ${+p.stock || 0}</small></div>
      <button class="osw ${p.enLigne === true ? "on" : ""}" data-a="oltog" data-id="${c.esc(p.id)}"><i></i></button></div>`).join("");
  const cmds = c.commandes.slice(0, 15).map(o => {
    const d = new Date(o.creeLe).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
    const res = (o.lignes || []).map(l => `${l.qte} × ${c.esc(l.nom)}`).join(", ");
    return `<div class="ocm"><div class="ot2"><b>${c.esc(o.nom)}</b><span class="otag ${c.esc(o.statut)}">${c.esc(STAT[o.statut] || o.statut)}</span></div>
      <small>${res}</small>
      <small>${c.esc(d)} · ${o.mode === "livraison" ? "Livraison : " + c.esc(o.adresse) : "Retrait en boutique"} · Paiement : ${o.paiement === "mobile" ? "mobile money" : "à la réception"}</small>
      ${o.note ? `<small>Note : ${c.esc(o.note)}</small>` : ""}
      <div class="ocmt"><b>${c.fmt(o.total)}</b><span><a class="oa" href="tel:${c.esc(o.tel)}">Appeler</a><a class="oa" target="_blank" rel="noopener" href="https://wa.me/${waNum(o.tel)}">WhatsApp</a></span></div></div>`;
  }).join("");
  return `<h1>Boutique en ligne</h1>
  <div class="card"><div class="ostat"><span class="odot"></span>Boutique ouverte</div>
    <small>Lien à partager à tes clients :</small><div class="olink">${c.esc(url)}</div>
    <div class="orow"><button class="btn" data-a="olcopy">Copier</button><button class="btn ogris" data-a="olshare">Partager</button><a class="btn ogris" href="${c.esc(url)}" target="_blank" rel="noopener">Ouvrir</a></div></div>
  <div class="card"><div class="hd"><h3>Produits affichés</h3><small>${nb} / ${c.produits.length}</small></div>
    <div class="orow" style="margin-bottom:10px"><button class="btn ogris" data-a="olall">Tout afficher</button><button class="btn ogris" data-a="olnone">Tout masquer</button></div>
    ${prods || '<div class="vide">Ajoute d\'abord des produits.</div>'}
    <small>Un produit dont le stock est à 0 apparaît « Indisponible ».</small></div>
  <div class="card"><div class="hd"><h3>Commandes reçues</h3></div>${cmds || '<div class="vide">Aucune commande pour le moment.</div>'}</div>
  <button class="btn ogris" data-a="olonoff">Désactiver la boutique en ligne</button>`;
}

export function initEnLigne(c) {
  if (!styleOk) {
    const s = document.createElement("style");
    s.textContent = CSS;
    document.head.appendChild(s);
    styleOk = true;
  }
  const bid = () => c.auth.currentUser.uid;
  const majProduits = async (valeur) => {
    const lot = writeBatch(c.db);
    let n = 0;
    c.produits.forEach(p => {
      if (n < 400 && (p.enLigne === true) !== valeur) { lot.update(doc(c.db, "boutiques", bid(), "produits", p.id), { enLigne: valeur }); n++; }
    });
    if (n) await lot.commit();
  };

  return {
    olonoff: async () => {
      const pr = profilDe(c), on = !!(pr && pr.ouvert === true);
      if (!on) {
        if (!String(c.boutique.telephone || "").trim()) { alert("Ajoute d'abord le téléphone de la boutique dans Paramètres : tes clients t'écriront sur WhatsApp."); return; }
        await setDoc(doc(c.db, "boutiques", bid(), "vitrine", "_profil"), {
          nom: c.boutique.nom, telephone: c.boutique.telephone || "", devise: c.boutique.devise || "FC", ouvert: true
        });
        notify("Boutique en ligne activée. Choisis les produits à afficher.", "ok");
      } else {
        if (!confirm("Désactiver la boutique en ligne ?\nLe lien ne fonctionnera plus pour tes clients.")) return;
        const lot = writeBatch(c.db);
        c.vitrine.forEach(v => {
          const r = doc(c.db, "boutiques", bid(), "vitrine", v.id);
          if (v.id === "_profil") lot.update(r, { ouvert: false }); else lot.delete(r);
        });
        await lot.commit();
        notify("Boutique en ligne désactivée.", "ok");
      }
    },
    oltog: async d => {
      const p = c.produits.find(x => x.id === d.id);
      if (!p) return;
      await updateDoc(doc(c.db, "boutiques", bid(), "produits", d.id), { enLigne: p.enLigne !== true });
    },
    olall: async () => { await majProduits(true); },
    olnone: async () => { await majProduits(false); },
    olcopy: async () => {
      try { await navigator.clipboard.writeText(lien(c)); notify("Lien copié.", "ok"); }
      catch (e) { alert("Copie impossible : sélectionne le lien et copie-le à la main."); }
    },
    olshare: async () => {
      const url = lien(c);
      if (navigator.share) { try { await navigator.share({ title: c.boutique.nom, text: "Commande en ligne chez " + c.boutique.nom, url }); } catch (e) {} }
      else { try { await navigator.clipboard.writeText(url); notify("Lien copié.", "ok"); } catch (e) { alert("Partage impossible sur cet appareil."); } }
    }
  };
}
