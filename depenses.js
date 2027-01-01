import { doc, collection, addDoc, updateDoc, deleteDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { notify } from "./ui.js?v=1";
import { assurerPeriode, barrePeriode, depensesP, periode, periodePrete, periodeErreur, nbJours } from "./periode.js?v=1";

const CATS = ["Loyer", "Transport", "Salaires", "Électricité et eau", "Téléphone et internet", "Achat de matériel", "Taxes et impôts", "Autres"];
const COUL = ["#1fa2ff", "#22d3b0", "#7c5cff", "#ffa94d", "#ff5d73", "#9b82ff", "#f5d04d", "#8fa1c4"];

const IC = {
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>'
};
const ico = (n, s = 18) =>
  `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;

const CSS = `
.etop{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px}
.etop h1{margin:0}
.ebtn{width:auto;margin:0;padding:11px 14px;display:flex;align-items:center;gap:6px;font-size:14px}
.esum{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:12px}
.esum .card{margin:0;padding:12px 10px;text-align:center}
.esum b{display:block;font-size:15px;margin-top:4px;word-break:break-word}
.ecat{margin:10px 0}
.ecat .l{display:flex;justify-content:space-between;gap:8px;font-size:13px;margin-bottom:4px}
.ebar{height:8px;background:#0a1428;border-radius:6px;overflow:hidden}
.ebar i{display:block;height:100%;border-radius:6px}
.eday{font-size:13px;color:var(--m);margin:14px 0 6px;text-transform:capitalize}
.eit{display:flex;align-items:center;gap:10px;background:linear-gradient(160deg,#101f3b,#0c172d);border:1px solid var(--line);border-radius:14px;padding:10px;margin-bottom:8px}
.edot{width:10px;height:10px;border-radius:50%;flex:none}
.eit .in{flex:1;min-width:0}
.eit .in b{display:block;font-size:14px}
.eit .in small{display:block;word-break:break-word}
.em{color:var(--r);font-size:14px;white-space:nowrap}
.eic{width:34px;height:34px;border:0;border-radius:10px;background:#16264a;color:var(--t);display:grid;place-items:center;flex:none}
#sheet .sh{max-height:92vh;overflow:auto}
`;

const r2 = x => Math.round((+x || 0) * 100) / 100;
const somme = l => r2(l.reduce((s, d) => s + (+d.montant || 0), 0));
const coul = cat => COUL[Math.max(0, CATS.indexOf(cat))] || COUL[COUL.length - 1];

let editId = null, occupe = false, styleOk = false;

function libJour(c, j) {
  if (j === c.jour(0)) return "Aujourd'hui";
  if (j === c.jour(-1)) return "Hier";
  const [y, m, d] = j.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

export function vueDepenses(c) {
  assurerPeriode(c);
  const entete = `<div class="etop"><h1>Dépenses</h1><button class="btn ebtn" data-a="eadd">${ico("plus")}Ajouter</button></div>` + barrePeriode();
  if (periodeErreur()) return entete + `<div class="card vide">Chargement impossible : ${c.esc(periodeErreur())}</div>`;
  if (!periodePrete()) return entete + '<div class="card vide">Chargement…</div>';

  const L = depensesP(), pr = periode();
  const total = somme(L), nb = L.length;
  const moy = r2(total / Math.max(1, nbJours(pr.from, pr.to)));

  const par = {};
  L.forEach(d => { const k = d.categorie || "Autres"; par[k] = r2((par[k] || 0) + (+d.montant || 0)); });
  const cats = Object.entries(par).sort((a, b) => b[1] - a[1]);
  const catH = cats.length
    ? cats.map(([k, v]) => {
        const p = total > 0 ? Math.round(v / total * 100) : 0;
        return `<div class="ecat"><div class="l"><span>${c.esc(k)}</span><b>${c.fmt(v)} · ${p}%</b></div><div class="ebar"><i style="width:${p}%;background:${coul(k)}"></i></div></div>`;
      }).join("")
    : '<div class="vide">Aucune dépense sur cette période.</div>';

  const tri = [...L].sort((a, b) => String(b.jour).localeCompare(String(a.jour)) || String(b.creeLe).localeCompare(String(a.creeLe)));
  let liste = "", dernier = "";
  tri.forEach(d => {
    if (d.jour !== dernier) { liste += `<div class="eday">${c.esc(libJour(c, d.jour))}</div>`; dernier = d.jour; }
    liste += `<div class="eit"><span class="edot" style="background:${coul(d.categorie)}"></span>
      <div class="in"><b>${c.esc(d.categorie || "Autres")}</b>${d.description ? `<small>${c.esc(d.description)}</small>` : ""}</div>
      <b class="em">− ${c.fmt(d.montant)}</b>
      <button class="eic" data-a="eedit" data-id="${c.esc(d.id)}">${ico("edit", 16)}</button>
      <button class="eic" data-a="edel" data-id="${c.esc(d.id)}">${ico("trash", 16)}</button></div>`;
  });

  return `${entete}
  <div class="esum">
    <div class="card"><small>Total</small><b>${c.fmt(total)}</b></div>
    <div class="card"><small>Dépenses</small><b>${nb}</b></div>
    <div class="card"><small>Moyenne / jour</small><b>${c.fmt(moy)}</b></div>
  </div>
  <div class="card"><div class="hd"><h3>Répartition par catégorie</h3></div>${catH}</div>
  ${liste ? `<h3>Historique</h3>${liste}` : ""}`;
}

export function initDepenses(c) {
  if (!styleOk) {
    const s = document.createElement("style");
    s.textContent = CSS;
    document.head.appendChild(s);
    styleOk = true;
  }
  const fermer = () => c.$("sheet").classList.add("hide");

  function formulaire(d) {
    editId = d ? d.id : null;
    const cat = d ? (d.categorie || "Autres") : CATS[0];
    c.$("shc").innerHTML = `<h3 style="margin-bottom:6px">${d ? "Modifier la dépense" : "Nouvelle dépense"}</h3>
      <label>Montant</label><input id="ef-m" type="number" inputmode="decimal" min="0" step="any" value="${d ? d.montant : ""}">
      <label>Catégorie</label><select id="ef-c">${CATS.map(k => `<option ${k === cat ? "selected" : ""}>${c.esc(k)}</option>`).join("")}</select>
      <label>Description (facultatif)</label><input id="ef-n" maxlength="80" value="${c.esc(d ? (d.description || "") : "")}">
      <label>Date</label><input id="ef-d" type="date" min="${c.jour(-730)}" max="${c.jour(0)}" value="${d ? d.jour : c.jour(0)}">
      <button class="btn" id="ef-ok" data-a="esave">Enregistrer</button>
      <button class="btn" style="background:var(--line);box-shadow:none" data-a="eclose">Annuler</button>`;
    c.$("sheet").classList.remove("hide");
  }

  return {
    eadd: () => formulaire(null),
    eedit: d => { const x = depensesP().find(i => i.id === d.id); if (x) formulaire(x); },
    eclose: fermer,
    edel: async d => {
      const x = depensesP().find(i => i.id === d.id);
      if (!x) return;
      if (confirm("Supprimer cette dépense de " + c.fmt(x.montant) + " ?")) {
        await deleteDoc(doc(c.db, "boutiques", c.auth.currentUser.uid, "depenses", d.id));
        notify("Dépense supprimée.", "ok");
      }
    },
    esave: async () => {
      if (occupe) return;
      const montant = r2(parseFloat(c.$("ef-m").value));
      const categorie = c.$("ef-c").value;
      const description = c.$("ef-n").value.trim().replace(/\s+/g, " ");
      const jr = c.$("ef-d").value || c.jour(0);
      if (isNaN(montant) || montant <= 0) { alert("Entre un montant supérieur à 0."); return; }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(jr)) { alert("Date invalide."); return; }
      if (jr > c.jour(0)) { alert("La date ne peut pas être dans le futur."); return; }
      if (jr < c.jour(-730)) { alert("La date est trop ancienne : 2 ans maximum."); return; }

      const data = { montant, categorie, description, jour: jr };
      const col = collection(c.db, "boutiques", c.auth.currentUser.uid, "depenses");
      occupe = true;
      c.$("ef-ok").disabled = true;
      try {
        if (editId) await updateDoc(doc(col, editId), data);
        else await addDoc(col, { ...data, creeLe: new Date().toISOString() });
        fermer();
        const pr = periode();
        if (jr < pr.from || jr > pr.to) notify("Dépense enregistrée au " + jr.slice(8) + "/" + jr.slice(5, 7) + " (hors de la période affichée).", "ok");
        else notify("Dépense enregistrée : " + c.fmt(montant), "ok");
      } catch (e) {
        alert("Enregistrement impossible : " + (e.code || e.message));
      } finally {
        occupe = false;
        const b = c.$("ef-ok");
        if (b) b.disabled = false;
      }
    }
  };
}
