import { doc, runTransaction } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const CSS = `
.dsearch{display:flex;align-items:center;gap:8px;background:#0a1428;border:1px solid var(--line);border-radius:10px;padding:0 10px;color:var(--m);margin-top:10px}
.dsearch:focus-within{outline:2px solid var(--a)}
.dsearch input{border:0;margin:0;background:none;padding:12px 0;outline:none!important}
.dh{display:flex;align-items:center;gap:10px;margin-bottom:8px}
.dh .in{flex:1;min-width:0}
.dh .in b{display:block;font-size:15px;word-break:break-word}
.dav{width:42px;height:42px;border-radius:50%;background:linear-gradient(135deg,var(--o),var(--r));display:grid;place-items:center;font-weight:800;font-size:14px;color:#fff;flex:none}
.dtot{font-weight:800;font-size:17px;color:var(--o);text-align:right}
.dsale{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--line)}
.dsale small{flex:1;min-width:0;word-break:break-word}
.dsale b{font-size:14px;white-space:nowrap}
.dact{display:flex;gap:8px;margin-top:10px}
.dact .btn,.dact a.btn{margin:0;padding:11px;font-size:14px;text-align:center;text-decoration:none;flex:1;display:block}
.dact .dcall{background:#16264a;box-shadow:none}
.toast{position:fixed;left:50%;transform:translateX(-50%);top:16px;background:var(--g);color:#06231d;padding:10px 16px;border-radius:12px;font-weight:700;z-index:99;max-width:90vw;text-align:center}
#sheet .sh{max-height:92vh;overflow:auto}
`;

const cle = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const r2 = x => Math.round((+x || 0) * 100) / 100;

let rech = "", cible = null, occupe = false, styleOk = false;

function toast(msg) {
  const t = document.createElement("div");
  t.className = "toast";
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

function groupes(c) {
  const m = {};
  c.dettes.filter(v => (+v.reste || 0) > 0).forEach(v => {
    const k = v.clientId || ("n:" + (v.clientNom || ""));
    m[k] = m[k] || { k, id: v.clientId || "", nom: v.clientNom || "Client", total: 0, ventes: [] };
    m[k].total = r2(m[k].total + (+v.reste || 0));
    m[k].ventes.push(v);
  });
  return Object.values(m)
    .map(g => ({ ...g, ventes: g.ventes.sort((a, b) => String(a.creeLe).localeCompare(String(b.creeLe))) }))
    .sort((a, b) => b.total - a.total);
}

function listeDettes(c, q) {
  const tous = groupes(c);
  if (!tous.length) return '<div class="card vide">Aucune dette en cours.<br>Les ventes à crédit apparaîtront ici.</div>';
  const k = cle(q);
  const g = tous.filter(x => !k || cle(x.nom).includes(k));
  if (!g.length) return '<div class="card vide">Aucun résultat.</div>';
  return g.map(x => {
    const cl = c.clients.find(y => y.id === x.id);
    const tel = cl ? String(cl.telephone || "").replace(/\D/g, "") : "";
    const ini = (x.nom || "?").split(/\s+/).slice(0, 2).map(w => w[0]).join("").toUpperCase();
    const lignes = x.ventes.map(v => {
      const d = new Date(v.creeLe).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });
      const res = (v.lignes || []).map(l => `${l.qte} × ${c.esc(l.nom)}`).join(", ");
      return `<div class="dsale"><small>${c.esc(d)} · ${res}</small><b>${c.fmt(v.reste)}</b></div>`;
    }).join("");
    return `<div class="card">
      <div class="dh"><div class="dav">${c.esc(ini)}</div>
        <div class="in"><b>${c.esc(x.nom)}</b><small>${x.ventes.length} vente${x.ventes.length > 1 ? "s" : ""} à crédit</small></div>
        <div class="dtot">${c.fmt(x.total)}</div></div>
      ${lignes}
      <div class="dact">
        ${tel ? `<a class="btn dcall" href="tel:${c.esc(tel)}">Appeler</a>` : ""}
        <button class="btn" data-a="dpay" data-k="${c.esc(x.k)}">Encaisser</button>
      </div></div>`;
  }).join("");
}

export function vueDettes(c) {
  const g = groupes(c);
  const tot = r2(g.reduce((s, x) => s + x.total, 0));
  return `<h1>Dettes</h1>
  <div class="card">
    <small>Total à recevoir</small>
    <div class="big" style="color:var(--o)">${c.fmt(tot)}</div>
    <small>${g.length} client${g.length > 1 ? "s" : ""} débiteur${g.length > 1 ? "s" : ""}</small>
    <div class="dsearch">${c.ic("users", 18)}<input id="dq" placeholder="Rechercher un client" value="${c.esc(rech)}"></div>
  </div>
  <div id="dlist">${listeDettes(c, rech)}</div>`;
}

export function initDettes(c) {
  if (!styleOk) {
    const s = document.createElement("style");
    s.textContent = CSS;
    document.head.appendChild(s);
    styleOk = true;
  }
  const fermer = () => c.$("sheet").classList.add("hide");

  document.addEventListener("input", e => {
    if (e.target.id !== "dq") return;
    rech = e.target.value;
    const l = c.$("dlist");
    if (l) l.innerHTML = listeDettes(c, rech);
  });

  return {
    dpay: d => {
      const g = groupes(c).find(x => x.k === d.k);
      if (!g) { alert("Cette dette n'existe plus."); return; }
      cible = d.k;
      c.$("shc").innerHTML = `<h3 style="margin-bottom:4px">Encaisser un paiement</h3>
        <small>${c.esc(g.nom)} · dette totale ${c.fmt(g.total)}</small>
        <label>Montant reçu</label>
        <input id="dmont" type="number" inputmode="decimal" min="0" step="any" value="${g.total}">
        <button class="btn" id="d-ok" data-a="dsave">Enregistrer le paiement</button>
        <button class="btn" style="background:var(--line);box-shadow:none" data-a="dclose">Annuler</button>`;
      c.$("sheet").classList.remove("hide");
    },
    dclose: fermer,
    dsave: async () => {
      if (occupe) return;
      const g = groupes(c).find(x => x.k === cible);
      if (!g) { alert("Cette dette n'existe plus."); fermer(); return; }
      const m = r2(parseFloat(c.$("dmont").value));
      if (isNaN(m) || m <= 0) { alert("Entre un montant supérieur à 0."); return; }
      if (m > g.total + 0.001) { alert("Le montant dépasse la dette (" + c.fmt(g.total) + ")."); return; }
      const base = doc(c.db, "boutiques", c.auth.currentUser.uid);
      const refs = g.ventes.map(v => doc(base, "ventes", v.id));
      const maintenant = new Date().toISOString();
      occupe = true;
      const b = c.$("d-ok"); if (b) b.disabled = true;
      try {
        await runTransaction(c.db, async tx => {
          const snaps = [];
          for (const r of refs) snaps.push(await tx.get(r));
          let reste = m;
          snaps.forEach((s, i) => {
            if (!s.exists() || reste <= 0) return;
            const v = s.data();
            const du = r2(+v.reste || 0);
            if (du <= 0) return;
            const p = r2(Math.min(du, reste));
            reste = r2(reste - p);
            tx.update(refs[i], {
              paye: r2((+v.paye || 0) + p),
              reste: r2(du - p),
              paiements: [...(v.paiements || []), { montant: p, date: maintenant }]
            });
          });
          if (reste > 0.009) throw new Error("trop");
        });
        fermer();
        toast("Paiement enregistré : " + c.fmt(m));
      } catch (e) {
        if (e.message === "trop") alert("La dette a changé entre-temps. Vérifie le montant et réessaie.");
        else alert("Paiement impossible : " + (e.code || e.message));
      } finally {
        occupe = false;
        const b2 = c.$("d-ok"); if (b2) b2.disabled = false;
      }
    }
  };
}
