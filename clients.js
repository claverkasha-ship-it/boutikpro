import { doc, collection, runTransaction, updateDoc, deleteDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const IC = {
  search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>'
};
const ico = (n, s = 18) =>
  `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;

const CSS = `
.cav{width:44px;height:44px;border-radius:50%;background:linear-gradient(135deg,var(--p),var(--a));display:grid;place-items:center;font-weight:800;font-size:14px;color:#fff;flex:none}
a.pic{text-decoration:none}
.cbar{display:flex;gap:8px;align-items:center;margin-bottom:8px}
.csearch{flex:1;display:flex;align-items:center;gap:8px;background:#0a1428;border:1px solid var(--line);border-radius:10px;padding:0 10px;color:var(--m)}
.csearch:focus-within{outline:2px solid var(--a)}
.csearch input{border:0;margin:0;background:none;padding:12px 0;outline:none!important}
.cbtn{width:auto;margin:0;padding:11px 14px;display:flex;align-items:center;gap:6px;font-size:14px}
.cit{display:flex;align-items:center;gap:10px;background:linear-gradient(160deg,#101f3b,#0c172d);border:1px solid var(--line);border-radius:14px;padding:10px;margin-bottom:8px}
.cit .in{flex:1;min-width:0}
.cit .in b{display:block;font-size:14px;word-break:break-word}
.cic{width:36px;height:36px;border:0;border-radius:10px;background:#16264a;color:var(--t);display:grid;place-items:center;flex:none;text-decoration:none}
#sheet .sh{max-height:92vh;overflow:auto}
`;

const cle = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const normTel = s => {
  let d = String(s || "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("243")) d = "0" + d.slice(3);
  return d;
};

let rech = "", editId = null, occupe = false, styleOk = false;

export function listeClients(c, q) {
  if (!c.clients.length) return '<div class="card vide">Aucun client pour le moment.<br>Appuie sur « Ajouter » pour créer le premier.</div>';
  const k = cle(q), kd = String(q || "").replace(/\D/g, "");
  const l = c.clients
    .filter(x => !k || cle(x.nom).includes(k) || (kd && normTel(x.telephone).includes(kd)))
    .sort((a, b) => String(a.nom).localeCompare(String(b.nom), "fr"));
  if (!l.length) return '<div class="card vide">Aucun résultat.</div>';
  return l.map(x => {
    const ini = (x.nom || "?").split(/\s+/).slice(0, 2).map(w => w[0]).join("").toUpperCase();
    const tel = normTel(x.telephone);
    return `<div class="cit">
      <div class="cav">${c.esc(ini)}</div>
      <div class="in"><b>${c.esc(x.nom)}</b><small>${c.esc(x.telephone || "")}${x.adresse ? " · " + c.esc(x.adresse) : ""}</small></div>
      ${tel ? `<a class="cic" href="tel:${c.esc(tel)}">${ico("phone")}</a>` : ""}
      <button class="cic" data-a="cedit" data-id="${c.esc(x.id)}">${ico("edit")}</button>
      <button class="cic" data-a="cdel" data-id="${c.esc(x.id)}">${ico("trash")}</button>
    </div>`;
  }).join("");
}

export function vueClients(c) {
  const n = c.clients.length;
  return `<h1>Clients</h1>
  <div class="card">
    <div class="cbar">
      <div class="csearch">${ico("search")}<input id="cq" placeholder="Nom ou numéro" value="${c.esc(rech)}"></div>
      <button class="btn cbtn" data-a="cadd">${ico("plus")}Ajouter</button>
    </div>
    <small>${n} client${n > 1 ? "s" : ""}</small>
  </div>
  <div id="clist">${listeClients(c, rech)}</div>`;
}

export function initClients(c) {
  if (!styleOk) {
    const s = document.createElement("style");
    s.textContent = CSS;
    document.head.appendChild(s);
    styleOk = true;
  }
  const fermer = () => c.$("sheet").classList.add("hide");

  document.addEventListener("input", e => {
    if (e.target.id !== "cq") return;
    rech = e.target.value;
    const l = c.$("clist");
    if (l) l.innerHTML = listeClients(c, rech);
  });

  function formulaire(x) {
    editId = x ? x.id : null;
    c.$("shc").innerHTML = `<h3 style="margin-bottom:6px">${x ? "Modifier le client" : "Nouveau client"}</h3>
      <label>Nom du client</label><input id="cf-nom" maxlength="60" value="${c.esc(x ? x.nom : "")}">
      <label>Téléphone</label><input id="cf-tel" type="tel" inputmode="tel" maxlength="20" value="${c.esc(x ? x.telephone : "")}">
      <label>Adresse (facultatif)</label><input id="cf-adr" maxlength="80" value="${c.esc(x ? (x.adresse || "") : "")}">
      <button class="btn" id="cf-ok" data-a="csave">Enregistrer</button>
      <button class="btn" style="background:var(--line);box-shadow:none" data-a="cclose">Annuler</button>`;
    c.$("sheet").classList.remove("hide");
  }

  return {
    cadd: () => formulaire(null),
    cedit: d => { const x = c.clients.find(i => i.id === d.id); if (x) formulaire(x); },
    cclose: fermer,
    cdel: async d => {
      const x = c.clients.find(i => i.id === d.id);
      if (!x) return;
      if (confirm("Supprimer le client « " + x.nom + " » ?")) {
        await deleteDoc(doc(c.db, "boutiques", c.auth.currentUser.uid, "clients", d.id));
      }
    },
    csave: async () => {
      if (occupe) return;
      const nom = c.$("cf-nom").value.trim().replace(/\s+/g, " ");
      const tel = normTel(c.$("cf-tel").value);
      const adresse = c.$("cf-adr").value.trim().replace(/\s+/g, " ");
      if (nom.length < 2) { alert("Écris le nom du client."); return; }
      if (!/^[0-9]{9,15}$/.test(tel)) { alert("Numéro de téléphone invalide (9 à 15 chiffres)."); return; }
      const dup = c.clients.find(x => x.id !== editId && normTel(x.telephone) === tel);
      if (dup) { alert("Ce numéro appartient déjà au client « " + dup.nom + " »."); return; }

      const data = { nom, telephone: tel, adresse };
      const col = collection(c.db, "boutiques", c.auth.currentUser.uid, "clients");
      occupe = true;
      c.$("cf-ok").disabled = true;
      try {
        if (editId) {
          await updateDoc(doc(col, editId), data);
        } else {
          const creeLe = new Date().toISOString();
          await runTransaction(c.db, async tx => {
            const r = doc(col, tel);
            const s = await tx.get(r);
            if (s.exists()) throw new Error("doublon");
            tx.set(r, { ...data, creeLe });
          });
        }
        fermer();
      } catch (e) {
        if (e.message === "doublon") alert("Un client avec ce numéro existe déjà.");
        else alert("Enregistrement impossible : " + (e.code || e.message));
      } finally {
        occupe = false;
        const b = c.$("cf-ok");
        if (b) b.disabled = false;
      }
    }
  };
}
