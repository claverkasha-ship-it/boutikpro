import { doc, collection, runTransaction } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const CSS = `
.xsearch{display:flex;align-items:center;gap:8px;background:#0a1428;border:1px solid var(--line);border-radius:10px;padding:0 10px;color:var(--m)}
.xsearch:focus-within{outline:2px solid var(--a)}
.xsearch input{border:0;margin:0;background:none;padding:12px 0;outline:none!important}
.pgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;padding-bottom:70px}
.pcard{position:relative;text-align:left;font-family:inherit;background:linear-gradient(160deg,#101f3b,#0c172d);border:1px solid var(--line);border-radius:14px;padding:10px;color:var(--t);display:flex;flex-direction:column;gap:6px}
.pcard.off{opacity:.45}
.pcard .pimg{width:100%;aspect-ratio:1;border-radius:10px;background:#0a1428;display:grid;place-items:center;color:var(--a);overflow:hidden}
.pcard .pimg img{width:100%;height:100%;object-fit:cover}
.pcard b{font-size:14px;word-break:break-word}
.pcard .pp{color:var(--g);font-weight:800}
.pcard .qb{position:absolute;top:6px;right:6px;background:var(--a);color:#fff;border-radius:12px;min-width:24px;height:24px;display:grid;place-items:center;font-size:12px;font-weight:800;padding:0 6px}
#ppill{position:fixed;left:12px;right:12px;bottom:76px;z-index:6;border:0;font-family:inherit;border-radius:14px;padding:14px 16px;background:linear-gradient(135deg,var(--a),var(--g));color:#fff;font-weight:800;font-size:16px;display:flex;justify-content:space-between;align-items:center;box-shadow:0 10px 30px #1fa2ff55}
#ppill span{display:flex;align-items:center;gap:8px}
.pl{display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--line)}
.pl .in{flex:1;min-width:0}
.pl .in b{display:block;font-size:14px;word-break:break-word}
.qty{display:flex;align-items:center;gap:8px}
.qty button{width:32px;height:32px;border:0;border-radius:9px;background:#16264a;color:var(--t);font-size:18px}
.lt{min-width:70px;text-align:right;font-size:14px}
.ptot{display:flex;justify-content:space-between;font-size:18px;padding:12px 0}
.pmode{display:flex;gap:6px;background:#0a1428;border-radius:10px;padding:4px;margin:8px 0}
.pmode button{flex:1;border:0;background:none;color:var(--m);padding:10px;border-radius:8px;font-weight:700}
.pmode button.on{background:var(--line);color:var(--t)}
.vtop{display:flex;justify-content:space-between;align-items:center;gap:10px}
.vnew{width:auto;margin:0;padding:12px 14px;font-size:14px}
.vit{display:flex;align-items:center;gap:10px;background:linear-gradient(160deg,#101f3b,#0c172d);border:1px solid var(--line);border-radius:14px;padding:10px 12px;margin-bottom:8px}
.vit .in{flex:1;min-width:0}
.vit .in b{display:block;font-size:14px;word-break:break-word}
.vit .in small{display:block}
.vit.an{opacity:.55}
.vit.an .vr b{text-decoration:line-through}
.vr{text-align:right}
.vr b{display:block;font-size:15px}
.badge{display:inline-block;padding:3px 8px;border-radius:10px;font-size:11px;font-weight:700;margin-top:4px}
.badge.ok{background:#22d3b026;color:var(--g)}
.badge.cr{background:#ffa94d26;color:var(--o)}
.badge.an{background:#ff5d7326;color:var(--r)}
.vcan{display:block;margin:6px 0 0 auto;border:0;background:#16264a;color:var(--m);padding:5px 10px;border-radius:8px;font-size:12px;font-family:inherit}
.toast{position:fixed;left:50%;transform:translateX(-50%);top:16px;background:var(--g);color:#06231d;padding:10px 16px;border-radius:12px;font-weight:700;z-index:99;max-width:90vw;text-align:center}
.toast.err{background:var(--r);color:#fff}
#sheet .sh{max-height:92vh;overflow:auto}
@media(min-width:900px){#ppill{left:270px;bottom:16px}}
`;

const cle = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const r2 = x => Math.round((+x || 0) * 100) / 100;

let panier = {}, rechP = "", etat = { client: "", mode: "comptant", paye: "" }, occupe = false, styleOk = false;

function toast(msg, err) {
  const t = document.createElement("div");
  t.className = "toast" + (err ? " err" : "");
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

function lignes(c) {
  return Object.entries(panier).map(([pid, q]) => {
    const p = c.produits.find(x => x.id === pid);
    return p ? { pid, nom: p.nom, qte: q, pu: +p.vente || 0, achat: +p.achat || 0 } : null;
  }).filter(Boolean);
}
const totalDe = ls => r2(ls.reduce((s, l) => s + l.qte * l.pu, 0));
const nbArt = ls => ls.reduce((s, l) => s + l.qte, 0);

function grille(c, q) {
  if (!c.produits.length) return '<div class="card vide">Aucun produit.<br>Ajoute d\'abord tes produits dans la page Produits.</div>';
  const k = cle(q);
  const l = c.produits.filter(p => !k || cle(p.nom).includes(k)).sort((a, b) => String(a.nom).localeCompare(String(b.nom), "fr"));
  if (!l.length) return '<div class="card vide">Aucun résultat.</div>';
  return l.map(p => {
    const st = +p.stock || 0, n = panier[p.id] || 0;
    return `<button class="pcard ${st <= 0 ? "off" : ""}" data-a="vadd" data-id="${c.esc(p.id)}">
      ${n ? `<span class="qb">${n}</span>` : ""}
      <div class="pimg">${p.photo ? `<img src="${c.esc(p.photo)}" alt="">` : c.ic("box", 28)}</div>
      <b>${c.esc(p.nom)}</b><span class="pp">${c.fmt(p.vente)}</span>
      <small>${st > 0 ? "Stock : " + st : "Rupture"}</small></button>`;
  }).join("");
}

function majPill(c) {
  const p = c.$("ppill");
  if (!p) return;
  const ls = lignes(c), n = nbArt(ls);
  p.classList.toggle("hide", !ls.length);
  p.innerHTML = `<span>${c.ic("cart", 20)} ${n} article${n > 1 ? "s" : ""}</span><span>${c.fmt(totalDe(ls))}</span>`;
}

function lire(c) {
  const s = c.$("pcl"); if (s) etat.client = s.value;
  const p = c.$("ppaye"); if (p) etat.paye = p.value;
}

function feuille(c) {
  const ls = lignes(c), t = totalDe(ls);
  const cl = [...c.clients].sort((a, b) => String(a.nom).localeCompare(String(b.nom), "fr"));
  const lh = ls.map(l => `<div class="pl"><div class="in"><b>${c.esc(l.nom)}</b><small>${c.fmt(l.pu)} × ${l.qte}</small></div>
    <div class="qty"><button data-a="vminus" data-id="${c.esc(l.pid)}">−</button><b>${l.qte}</b><button data-a="vplus" data-id="${c.esc(l.pid)}">+</button></div>
    <b class="lt">${c.fmt(l.qte * l.pu)}</b></div>`).join("");
  return `<div id="pos-sheet"></div><h3>Panier</h3>${lh || '<div class="vide">Le panier est vide.</div>'}
    <div class="ptot"><span>Total</span><b>${c.fmt(t)}</b></div>
    <label>Client</label>
    <select id="pcl"><option value="">Client de passage</option>${cl.map(x => `<option value="${c.esc(x.id)}" ${x.id === etat.client ? "selected" : ""}>${c.esc(x.nom)} · ${c.esc(x.telephone || "")}</option>`).join("")}</select>
    <div class="pmode"><button data-a="vmode" data-m="comptant" class="${etat.mode === "comptant" ? "on" : ""}">Comptant</button><button data-a="vmode" data-m="credit" class="${etat.mode === "credit" ? "on" : ""}">À crédit</button></div>
    ${etat.mode === "credit" ? `<label>Montant payé maintenant</label><input id="ppaye" type="number" inputmode="decimal" min="0" step="any" placeholder="0" value="${c.esc(etat.paye)}">` : ""}
    <button class="btn" id="vs-ok" data-a="vsave">Valider la vente</button>
    <button class="btn" style="background:var(--line);box-shadow:none" data-a="vclear">Vider le panier</button>
    <button class="btn" style="background:none;box-shadow:none;color:var(--m)" data-a="vclose">Fermer</button>`;
}

function maj(c) {
  const g = c.$("pgrid");
  if (g) g.innerHTML = grille(c, rechP);
  majPill(c);
  if (c.$("pos-sheet") && !c.$("sheet").classList.contains("hide")) {
    lire(c);
    c.$("shc").innerHTML = feuille(c);
  }
}

export function vuePOS(c) {
  const ls = lignes(c), n = nbArt(ls);
  return `<h1>Caisse</h1>
  <div class="card"><div class="xsearch"><input id="ps" placeholder="Rechercher un produit" value="${c.esc(rechP)}"></div></div>
  <div id="pgrid" class="pgrid">${grille(c, rechP)}</div>
  <button id="ppill" class="${ls.length ? "" : "hide"}" data-a="vopen"><span>${c.ic("cart", 20)} ${n} article${n > 1 ? "s" : ""}</span><span>${c.fmt(totalDe(ls))}</span></button>`;
}

export function vueVentes(c) {
  const j = c.jour(0);
  const tous = c.ventesAll;
  const auj = tous.filter(v => v.jour === j && !v.annulee);
  const tot = auj.reduce((s, v) => s + (+v.total || 0), 0);
  const l = [...tous].sort((a, b) => String(b.creeLe).localeCompare(String(a.creeLe))).slice(0, 60);
  const lh = l.map(v => {
    const res = (v.lignes || []).map(x => `${x.qte} × ${c.esc(x.nom)}`).join(", ");
    const d = new Date(v.creeLe).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
    const bad = v.annulee
      ? '<span class="badge an">Annulée</span>'
      : ((+v.reste || 0) > 0
        ? `<span class="badge cr">Reste ${c.fmt(v.reste)}</span>`
        : '<span class="badge ok">Payé</span>');
    const btn = v.annulee ? "" : `<button class="vcan" data-a="vcancel" data-id="${c.esc(v.id)}">Annuler</button>`;
    return `<div class="vit ${v.annulee ? "an" : ""}"><div class="in"><b>${c.esc(v.clientNom || "Client de passage")}</b><small>${res}</small><small>${c.esc(d)}</small></div>
      <div class="vr"><b>${c.fmt(v.total)}</b>${bad}${btn}</div></div>`;
  }).join("");
  return `<h1>Ventes</h1>
  <div class="card"><div class="vtop"><div><small>Aujourd'hui</small><div class="big">${c.fmt(tot)}</div><small>${auj.length} vente${auj.length > 1 ? "s" : ""}</small></div>
    <button class="btn vnew" data-a="go" data-p="pos">+ Nouvelle vente</button></div></div>
  <small>7 derniers jours</small>
  <div style="margin-top:8px">${lh || '<div class="card vide">Aucune vente pour le moment.<br>Appuie sur « Nouvelle vente » pour commencer.</div>'}</div>`;
}

export function initPOS(c) {
  if (!styleOk) {
    const s = document.createElement("style");
    s.textContent = CSS;
    document.head.appendChild(s);
    styleOk = true;
  }
  const fermer = () => c.$("sheet").classList.add("hide");

  document.addEventListener("input", e => {
    if (e.target.id !== "ps") return;
    rechP = e.target.value;
    const g = c.$("pgrid");
    if (g) g.innerHTML = grille(c, rechP);
  });

  const ajouter = d => {
    const p = c.produits.find(x => x.id === d.id);
    if (!p) return;
    const st = +p.stock || 0, q = panier[d.id] || 0;
    if (q + 1 > st) { toast(st <= 0 ? "Produit en rupture de stock." : "Stock insuffisant : " + st + " disponible(s).", true); return; }
    panier[d.id] = q + 1;
    maj(c);
  };

  return {
    vadd: ajouter,
    vplus: ajouter,
    vminus: d => {
      lire(c);
      const q = (panier[d.id] || 0) - 1;
      if (q <= 0) delete panier[d.id]; else panier[d.id] = q;
      if (!Object.keys(panier).length) fermer();
      maj(c);
    },
    vclear: () => { panier = {}; fermer(); maj(c); },
    vopen: () => { c.$("shc").innerHTML = feuille(c); c.$("sheet").classList.remove("hide"); },
    vmode: d => { lire(c); etat.mode = d.m; maj(c); },
    vclose: fermer,

    vcancel: async d => {
      if (occupe) return;
      const v = c.ventesAll.find(x => x.id === d.id);
      if (!v || v.annulee) return;
      let msg = "Annuler cette vente de " + c.fmt(v.total) + " ?\nLes produits seront remis en stock.";
      if ((+v.paye || 0) > 0) msg += "\n\nLe client a déjà payé " + c.fmt(v.paye) + " : pense à le lui rembourser.";
      if (!confirm(msg)) return;
      const base = doc(c.db, "boutiques", c.auth.currentUser.uid);
      const vref = doc(base, "ventes", v.id);
      occupe = true;
      try {
        await runTransaction(c.db, async tx => {
          const vs = await tx.get(vref);
          if (!vs.exists()) throw new Error("absente");
          const vd = vs.data();
          if (vd.annulee) throw new Error("deja");
          const lg = vd.lignes || [];
          const refs = lg.map(l => doc(base, "produits", l.pid));
          const snaps = [];
          for (const r of refs) snaps.push(await tx.get(r));
          snaps.forEach((s, i) => {
            if (s.exists()) tx.update(refs[i], { stock: r2((+s.data().stock || 0) + (+lg[i].qte || 0)) });
          });
          tx.update(vref, { annulee: true, annuleeLe: new Date().toISOString(), resteAvant: r2(+vd.reste || 0), reste: 0 });
        });
        toast("Vente annulée : stock remis à jour");
      } catch (e) {
        if (e.message === "deja") alert("Cette vente est déjà annulée.");
        else if (e.message === "absente") alert("Cette vente n'existe plus.");
        else alert("Annulation impossible : " + (e.code || e.message));
      } finally {
        occupe = false;
      }
    },

    vsave: async () => {
      if (occupe) return;
      lire(c);
      const ls = lignes(c);
      if (!ls.length) { alert("Le panier est vide."); return; }
      const t = totalDe(ls);
      const cout = r2(ls.reduce((s, l) => s + l.qte * l.achat, 0));
      let clientId = "", clientNom = "";
      if (etat.client) {
        const cl = c.clients.find(x => x.id === etat.client);
        if (cl) { clientId = cl.id; clientNom = cl.nom; }
      }
      let paye = t;
      if (etat.mode === "credit") {
        if (!clientId) { alert("Choisis un client pour une vente à crédit."); return; }
        paye = parseFloat(etat.paye);
        if (isNaN(paye)) paye = 0;
        if (paye < 0 || paye > t) { alert("Le montant payé doit être compris entre 0 et le total."); return; }
        paye = r2(paye);
      }
      const reste = r2(t - paye);
      const maintenant = new Date().toISOString();
      const vente = {
        jour: c.jour(0), creeLe: maintenant,
        lignes: ls.map(l => ({ pid: l.pid, nom: l.nom, qte: l.qte, pu: l.pu, achat: l.achat })),
        total: t, cout, paye, reste, mode: reste > 0 ? "credit" : "comptant",
        clientId, clientNom,
        paiements: paye > 0 ? [{ montant: paye, date: maintenant }] : []
      };
      const base = doc(c.db, "boutiques", c.auth.currentUser.uid);
      occupe = true;
      const b = c.$("vs-ok"); if (b) b.disabled = true;
      try {
        await runTransaction(c.db, async tx => {
          const refs = ls.map(l => doc(base, "produits", l.pid));
          const snaps = [];
          for (const r of refs) snaps.push(await tx.get(r));
          snaps.forEach((s, i) => {
            if (!s.exists()) throw new Error("absent|" + ls[i].nom);
            const st = +s.data().stock || 0;
            if (st < ls[i].qte) throw new Error("stock|" + ls[i].nom + "|" + st);
          });
          snaps.forEach((s, i) => tx.update(refs[i], { stock: r2((+s.data().stock || 0) - ls[i].qte) }));
          tx.set(doc(collection(base, "ventes")), vente);
        });
        panier = {};
        etat = { client: "", mode: "comptant", paye: "" };
        fermer();
        maj(c);
        toast("Vente enregistrée : " + c.fmt(t));
      } catch (e) {
        const [k, nom, st] = String(e.message).split("|");
        if (k === "stock") alert("Stock insuffisant pour « " + nom + " » : il en reste " + st + ".");
        else if (k === "absent") alert("Le produit « " + nom + " » n'existe plus.");
        else alert("Vente impossible : " + (e.code || e.message));
      } finally {
        occupe = false;
        const b2 = c.$("vs-ok"); if (b2) b2.disabled = false;
      }
    }
  };
}
