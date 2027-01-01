import { doc, collection, runTransaction, updateDoc, deleteDoc, writeBatch } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { notify } from "./ui.js?v=1";

const STAT = { nouvelle: "Nouvelle", confirmee: "Confirmée", livree: "Livrée", annulee: "Annulée" };
const ONGLETS = [["nouvelle", "Nouvelles"], ["confirmee", "Confirmées"], ["livree", "Livrées"], ["annulee", "Annulées"]];

const CSS = `
.mtabs{display:flex;background:#0a1428;border-radius:12px;padding:4px;gap:4px;margin-bottom:12px}
.mtabs button{flex:1;border:0;background:none;color:var(--m);padding:10px 2px;border-radius:9px;font-weight:700;font-size:12px;font-family:inherit}
.mtabs button.on{background:var(--line);color:var(--t)}
.mh{display:flex;justify-content:space-between;align-items:center;gap:8px}
.mh b{font-size:15px;word-break:break-word}
.mtag{padding:3px 8px;border-radius:10px;font-size:11px;font-weight:700;white-space:nowrap}
.mtag.nouvelle{background:#1fa2ff26;color:var(--a)}
.mtag.confirmee{background:#ffa94d26;color:var(--o)}
.mtag.livree{background:#22d3b026;color:var(--g)}
.mtag.annulee{background:#ff5d7326;color:var(--r)}
.ml{display:flex;justify-content:space-between;gap:10px;padding:7px 0;border-top:1px solid var(--line);font-size:14px}
.ml span{min-width:0;word-break:break-word}
.ml b{white-space:nowrap}
.mw{display:block;font-size:12px;color:var(--o)}
.mtot{display:flex;justify-content:space-between;align-items:center;padding:10px 0 4px;font-size:16px}
.mact{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}
.mact .btn,.mact a.btn{margin:0;padding:11px;font-size:14px;flex:1;min-width:110px;width:auto;text-align:center;text-decoration:none;display:block}
.mg{background:#16264a!important;box-shadow:none!important}
.mr{background:linear-gradient(135deg,#ff5d73,#e0405a)!important;box-shadow:none!important}
body.r-caissier [data-a="msupp"],body.r-caissier [data-a="msuppall"]{display:none!important}
#sheet .sh{max-height:92vh;overflow:auto}
`;

const r2 = x => Math.round((+x || 0) * 100) / 100;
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
/* Numéro affiché : 4 derniers chiffres du téléphone + numéro du jour (ancien format : début de l'identifiant) */
const numDe = o => {
  const p = String(o.id).split("_");
  return p.length === 3 ? p[0].slice(-4) + "-" + p[2] : String(o.id).slice(0, 6).toUpperCase();
};

export const nbNouvelles = c => c.commandes.filter(o => o.statut === "nouvelle").length;

let filtre = "nouvelle", cible = null, occupe = false, styleOk = false;

/* Recalcule une commande avec les prix et le stock actuels */
function calcul(c, o) {
  const ls = (o.lignes || []).map(l => {
    const p = c.produits.find(x => x.id === l.pid);
    return { pid: l.pid, nom: l.nom, qte: +l.qte || 0, pu: p ? (+p.vente || 0) : (+l.pu || 0), ok: !!p, stock: p ? (+p.stock || 0) : 0 };
  });
  return { ls, total: r2(ls.reduce((s, l) => s + l.qte * l.pu, 0)) };
}

function carte(c, o) {
  const num = numDe(o);
  const d = new Date(o.creeLe).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const lg = (o.lignes || []).map(l => `<div class="ml"><span>${+l.qte || 0} × ${c.esc(l.nom)}</span><b>${c.fmt((+l.qte || 0) * (+l.pu || 0))}</b></div>`).join("");
  const nomB = c.boutique ? c.boutique.nom : "la boutique";
  const wa = "https://wa.me/" + waNum(o.tel) + "?text=" + encodeURIComponent("Bonjour " + o.nom + ", c'est " + nomB + " au sujet de votre commande n° " + num + ".");
  let act = "";
  if (o.statut === "nouvelle") {
    act = `<button class="btn" data-a="mconf" data-id="${c.esc(o.id)}">Confirmer</button><button class="btn mr" data-a="mcan" data-id="${c.esc(o.id)}">Refuser</button>`;
  } else if (o.statut === "confirmee") {
    act = `<button class="btn" data-a="mliv" data-id="${c.esc(o.id)}">Livrer et encaisser</button><button class="btn mr" data-a="mcan" data-id="${c.esc(o.id)}">Annuler</button>`;
  } else if (o.statut === "livree") {
    act = "<small>Vente enregistrée dans la page Ventes.</small>";
  } else if (o.statut === "annulee") {
    act = `<button class="btn mr" data-a="msupp" data-id="${c.esc(o.id)}">Supprimer</button>`;
  }
  return `<div class="card">
    <div class="mh"><b>${c.esc(o.nom)}</b><span class="mtag ${c.esc(o.statut)}">${c.esc(STAT[o.statut] || o.statut)}</span></div>
    <small>N° ${c.esc(num)} · ${c.esc(d)}</small>
    <div style="margin-top:6px">${lg}</div>
    <small>${o.mode === "livraison" ? "Livraison : " + c.esc(o.adresse) : "Retrait en boutique"} · Paiement souhaité : ${o.paiement === "mobile" ? "mobile money" : "à la réception"}</small>
    ${o.note ? `<small>Note : ${c.esc(o.note)}</small>` : ""}
    <div class="mtot"><span>Total (à vérifier)</span><b>${c.fmt(o.total)}</b></div>
    <div class="mact"><a class="btn mg" href="tel:${c.esc(o.tel)}">Appeler</a><a class="btn mg" href="${wa}" target="_blank" rel="noopener">WhatsApp</a></div>
    ${act ? `<div class="mact">${act}</div>` : ""}
  </div>`;
}

export function vueCommandes(c) {
  const cnt = k => c.commandes.filter(o => o.statut === k).length;
  const tabs = ONGLETS.map(([k, l]) => `<button class="${filtre === k ? "on" : ""}" data-a="mtab" data-f="${k}">${l}${cnt(k) ? " (" + cnt(k) + ")" : ""}</button>`).join("");
  const liste = c.commandes.filter(o => o.statut === filtre);
  const items = liste.map(o => carte(c, o)).join("");
  const nettoyer = filtre === "annulee" && liste.length
    ? `<button class="btn mr" style="margin:0 0 12px" data-a="msuppall">Supprimer toutes les annulées (${liste.length})</button>` : "";
  return `<h1>Commandes</h1><div class="mtabs">${tabs}</div>
  ${nettoyer}${items || '<div class="card vide">Aucune commande dans cette catégorie.</div>'}
  <small>Les 30 dernières commandes sont affichées.</small>`;
}

export function initCommandes(c) {
  if (!styleOk) {
    const s = document.createElement("style");
    s.textContent = CSS;
    document.head.appendChild(s);
    styleOk = true;
  }
  const fermer = () => c.$("sheet").classList.add("hide");
  const cmdRef = id => doc(c.db, "boutiques", c.auth.currentUser.uid, "commandes", id);

  return {
    mtab: d => { filtre = d.f; c.render(); },
    mclose: fermer,

    mconf: async d => {
      const o = c.commandes.find(x => x.id === d.id);
      if (!o || o.statut !== "nouvelle") return;
      await updateDoc(cmdRef(d.id), { statut: "confirmee", confirmeeLe: new Date().toISOString() });
      notify("Commande confirmée. Pense à prévenir le client.", "ok");
    },

    mcan: async d => {
      const o = c.commandes.find(x => x.id === d.id);
      if (!o || (o.statut !== "nouvelle" && o.statut !== "confirmee")) return;
      if (!confirm("Annuler la commande de " + o.nom + " ?\nLe client ne sera pas prévenu automatiquement.")) return;
      await updateDoc(cmdRef(d.id), { statut: "annulee", annuleeLe: new Date().toISOString() });
      notify("Commande annulée.", "ok");
    },

    msupp: async d => {
      const o = c.commandes.find(x => x.id === d.id);
      if (!o || o.statut !== "annulee") return;
      if (!confirm("Supprimer définitivement la commande de " + o.nom + " ?")) return;
      await deleteDoc(cmdRef(d.id));
      notify("Commande supprimée.", "ok");
    },

    msuppall: async () => {
      const l = c.commandes.filter(o => o.statut === "annulee");
      if (!l.length) return;
      if (!confirm("Supprimer définitivement les " + l.length + " commandes annulées ?")) return;
      const lot = writeBatch(c.db);
      l.slice(0, 400).forEach(o => lot.delete(cmdRef(o.id)));
      await lot.commit();
      notify("Commandes annulées supprimées.", "ok");
    },

    mliv: d => {
      const o = c.commandes.find(x => x.id === d.id);
      if (!o || o.statut !== "confirmee") return;
      cible = o.id;
      const { ls, total } = calcul(c, o);
      c.$("shc").innerHTML = `<h3 style="margin-bottom:4px">Livrer et encaisser</h3><small>${c.esc(o.nom)} · ${c.esc(o.tel)}</small>
        <div style="margin-top:8px">${ls.map(l => `<div class="ml"><span>${l.qte} × ${c.esc(l.nom)}${!l.ok ? '<span class="mw">Produit supprimé de ta liste</span>' : (l.stock < l.qte ? `<span class="mw">Stock insuffisant (${l.stock} disponible)</span>` : "")}</span><b>${c.fmt(l.qte * l.pu)}</b></div>`).join("")}</div>
        <div class="mtot"><span>Total (prix actuels)</span><b>${c.fmt(total)}</b></div>
        <label>Montant payé maintenant</label>
        <input id="mc-paye" type="number" inputmode="decimal" min="0" step="any" value="${total}">
        <small>Si le montant est inférieur au total, le reste devient une dette du client.</small>
        <button class="btn" id="mc-ok" data-a="msave">Valider la livraison</button>
        <button class="btn mg" data-a="mclose">Annuler</button>`;
      c.$("sheet").classList.remove("hide");
    },

    msave: async () => {
      if (occupe) return;
      const o = c.commandes.find(x => x.id === cible);
      if (!o || o.statut !== "confirmee") { alert("Cette commande a déjà été traitée."); fermer(); return; }
      const { ls, total } = calcul(c, o);
      if (ls.some(l => !l.ok)) { alert("Un produit de cette commande n'existe plus dans ta liste."); return; }
      let paye = parseFloat(c.$("mc-paye").value);
      if (isNaN(paye) || paye < 0 || paye > total + 0.001) { alert("Le montant payé doit être compris entre 0 et " + c.fmt(total) + "."); return; }
      paye = r2(Math.min(paye, total));

      const base = doc(c.db, "boutiques", c.auth.currentUser.uid);
      const cref = doc(base, "commandes", o.id);
      const tel = normTel(o.tel);
      const clref = doc(base, "clients", tel);
      const vref = doc(collection(base, "ventes"));
      const maintenant = new Date().toISOString();

      occupe = true;
      const b = c.$("mc-ok"); if (b) b.disabled = true;
      try {
        await runTransaction(c.db, async tx => {
          const cs = await tx.get(cref);
          if (!cs.exists()) throw new Error("absente");
          if (cs.data().statut !== "confirmee") throw new Error("deja");
          const refs = ls.map(l => doc(base, "produits", l.pid));
          const snaps = [];
          for (const r of refs) snaps.push(await tx.get(r));
          const cls = await tx.get(clref);
          snaps.forEach((s, i) => {
            if (!s.exists()) throw new Error("absent|" + ls[i].nom);
            const st = +s.data().stock || 0;
            if (st < ls[i].qte) throw new Error("stock|" + ls[i].nom + "|" + st);
          });
          const lignes = snaps.map((s, i) => ({ pid: ls[i].pid, nom: s.data().nom, qte: ls[i].qte, pu: +s.data().vente || 0, achat: +s.data().achat || 0 }));
          const tot = r2(lignes.reduce((s, l) => s + l.qte * l.pu, 0));
          const cout = r2(lignes.reduce((s, l) => s + l.qte * l.achat, 0));
          const pf = r2(Math.min(paye, tot));
          const reste = r2(tot - pf);
          snaps.forEach((s, i) => tx.update(refs[i], { stock: r2((+s.data().stock || 0) - ls[i].qte) }));
          const nomClient = cls.exists() ? cls.data().nom : o.nom;
          if (!cls.exists()) tx.set(clref, { nom: o.nom, telephone: tel, adresse: o.adresse || "", creeLe: maintenant });
          tx.set(vref, {
            jour: c.jour(0), creeLe: maintenant, lignes, total: tot, cout, paye: pf, reste,
            mode: reste > 0 ? "credit" : "comptant", clientId: tel, clientNom: nomClient,
            paiements: pf > 0 ? [{ montant: pf, date: maintenant }] : [],
            source: "en ligne", commandeId: o.id
          });
          tx.update(cref, { statut: "livree", venteId: vref.id, livreeLe: maintenant });
        });
        fermer();
        notify("Commande livrée : la vente est enregistrée.", "ok");
      } catch (e) {
        const [k, nom, st] = String(e.message).split("|");
        if (k === "stock") alert("Stock insuffisant pour « " + nom + " » : il en reste " + st + ".");
        else if (k === "absent") alert("Le produit « " + nom + " » n'existe plus.");
        else if (k === "deja") { alert("Cette commande a déjà été traitée."); fermer(); }
        else if (k === "absente") { alert("Cette commande n'existe plus."); fermer(); }
        else alert("Livraison impossible : " + (e.code || e.message));
      } finally {
        occupe = false;
        const b2 = c.$("mc-ok"); if (b2) b2.disabled = false;
      }
    }
  };
}
