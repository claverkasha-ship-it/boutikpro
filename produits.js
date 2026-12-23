import { doc, collection, runTransaction, updateDoc, deleteDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const IC = {
  search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>'
};
const ico = (n, s = 18) =>
  `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;

const CSS = `
.pbar{display:flex;gap:8px;align-items:center;margin-bottom:8px}
.psearch{flex:1;display:flex;align-items:center;gap:8px;background:#0a1428;border:1px solid var(--line);border-radius:10px;padding:0 10px;color:var(--m)}
.psearch:focus-within{outline:2px solid var(--a)}
.psearch input{border:0;margin:0;background:none;padding:12px 0;outline:none!important}
.pbtn{width:auto;margin:0;padding:11px 14px;display:flex;align-items:center;gap:6px;font-size:14px}
.pit{display:flex;align-items:center;gap:10px;background:linear-gradient(160deg,#101f3b,#0c172d);border:1px solid var(--line);border-radius:14px;padding:10px;margin-bottom:8px}
.pph{width:46px;height:46px;border-radius:12px;background:#0a1428;display:grid;place-items:center;color:var(--a);overflow:hidden;flex:none}
.pph img{width:100%;height:100%;object-fit:cover}
.pph.big{width:72px;height:72px}
.pit .in{flex:1;min-width:0}
.pit .in b{display:block;font-size:14px;word-break:break-word}
.pst{text-align:center;min-width:56px}
.pst b{display:block;font-size:16px}
.pst small{font-size:10px}
.pst.ok b{color:var(--g)}
.pst.bas b{color:var(--o)}
.pst.rup b{color:var(--r)}
.pic{width:36px;height:36px;border:0;border-radius:10px;background:#16264a;color:var(--t);display:grid;place-items:center;flex:none}
.p2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.pphoto{display:flex;align-items:center;gap:12px;margin:8px 0}
.pfile{background:#16264a;color:var(--t);padding:10px 14px;border-radius:10px;font-size:14px;margin:0;display:inline-block}
#sheet .sh{max-height:92vh;overflow:auto}
`;

const cle = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const slug = s => cle(s).replace(/ /g, "-").slice(0, 60) || ("produit-" + Date.now());

let rech = "", photoTmp = "", editId = null, occupe = false, styleOk = false;

function etat(p) {
  const s = +p.stock || 0, seuil = p.seuil ?? 5;
  if (s <= 0) return ["rup", "Rupture"];
  if (s <= seuil) return ["bas", "Stock bas"];
  return ["ok", "En stock"];
}

function reduire(file) {
  return new Promise((ok, ko) => {
    const fr = new FileReader();
    fr.onerror = () => ko(new Error("lecture"));
    fr.onload = () => {
      const img = new Image();
      img.onerror = () => ko(new Error("image"));
      img.onload = () => {
        const S = 160, cv = document.createElement("canvas");
        cv.width = S; cv.height = S;
        const m = Math.min(img.width, img.height);
        cv.getContext("2d").drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, S, S);
        ok(cv.toDataURL("image/jpeg", 0.7));
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}

export function listeProduits(c, q) {
  if (!c.produits.length) return '<div class="card vide">Aucun produit pour le moment.<br>Appuie sur « Ajouter » pour créer le premier.</div>';
  const k = cle(q);
  const l = c.produits
    .filter(p => !k || cle(p.nom).includes(k))
    .sort((a, b) => String(a.nom).localeCompare(String(b.nom), "fr"));
  if (!l.length) return '<div class="card vide">Aucun résultat.</div>';
  return l.map(p => {
    const [cls, lib] = etat(p);
    return `<div class="pit">
      <div class="pph">${p.photo ? `<img src="${c.esc(p.photo)}" alt="">` : c.ic("box", 22)}</div>
      <div class="in"><b>${c.esc(p.nom)}</b><small>Achat ${c.fmt(p.achat)} · Vente ${c.fmt(p.vente)}</small></div>
      <div class="pst ${cls}"><b>${(+p.stock || 0).toLocaleString("fr-FR")}</b><small>${lib}</small></div>
      <button class="pic" data-a="pedit" data-id="${c.esc(p.id)}">${ico("edit")}</button>
      <button class="pic" data-a="pdel" data-id="${c.esc(p.id)}">${ico("trash")}</button>
    </div>`;
  }).join("");
}

export function vueProduits(c) {
  const n = c.produits.length;
  const bas = c.produits.filter(p => etat(p)[0] !== "ok").length;
  return `<h1>Produits</h1>
  <div class="card">
    <div class="pbar">
      <div class="psearch">${ico("search")}<input id="pq" placeholder="Rechercher un produit" value="${c.esc(rech)}"></div>
      <button class="btn pbtn" data-a="padd">${ico("plus")}Ajouter</button>
    </div>
    <small>${n} produit${n > 1 ? "s" : ""}${bas ? " · " + bas + " à surveiller" : ""}</small>
  </div>
  <div id="plist">${listeProduits(c, rech)}</div>`;
}

export function initProduits(c) {
  if (!styleOk) {
    const s = document.createElement("style");
    s.textContent = CSS;
    document.head.appendChild(s);
    styleOk = true;
  }
  const fermer = () => c.$("sheet").classList.add("hide");

  document.addEventListener("input", e => {
    if (e.target.id !== "pq") return;
    rech = e.target.value;
    const l = c.$("plist");
    if (l) l.innerHTML = listeProduits(c, rech);
  });
  document.addEventListener("change", async e => {
    if (e.target.id !== "pf-photo" || !e.target.files[0]) return;
    try {
      photoTmp = await reduire(e.target.files[0]);
      c.$("pf-prev").innerHTML = `<img src="${photoTmp}" alt="">`;
    } catch (err) { alert("Photo illisible. Essaie une autre image."); }
  });

  function formulaire(p) {
    editId = p ? p.id : null;
    photoTmp = p && p.photo ? p.photo : "";
    c.$("shc").innerHTML = `<h3 style="margin-bottom:6px">${p ? "Modifier le produit" : "Nouveau produit"}</h3>
      <div class="pphoto">
        <div class="pph big" id="pf-prev">${photoTmp ? `<img src="${c.esc(photoTmp)}" alt="">` : c.ic("box", 28)}</div>
        <label class="pfile">Choisir une photo<input id="pf-photo" type="file" accept="image/*" hidden></label>
      </div>
      <label>Nom du produit</label><input id="pf-nom" maxlength="60" value="${c.esc(p ? p.nom : "")}">
      <div class="p2">
        <div><label>Prix d'achat</label><input id="pf-achat" type="number" inputmode="decimal" min="0" step="any" value="${p ? p.achat : ""}"></div>
        <div><label>Prix de vente</label><input id="pf-vente" type="number" inputmode="decimal" min="0" step="any" value="${p ? p.vente : ""}"></div>
      </div>
      <div class="p2">
        <div><label>Stock</label><input id="pf-stock" type="number" inputmode="decimal" min="0" step="any" value="${p ? p.stock : ""}"></div>
        <div><label>Alerte stock bas</label><input id="pf-seuil" type="number" inputmode="decimal" min="0" step="any" value="${p ? (p.seuil ?? 5) : 5}"></div>
      </div>
      <button class="btn" id="pf-ok" data-a="psave">Enregistrer</button>
      <button class="btn" style="background:var(--line);box-shadow:none" data-a="pclose">Annuler</button>`;
    c.$("sheet").classList.remove("hide");
  }

  return {
    padd: () => formulaire(null),
    pedit: d => { const p = c.produits.find(x => x.id === d.id); if (p) formulaire(p); },
    pclose: fermer,
    pdel: async d => {
      const p = c.produits.find(x => x.id === d.id);
      if (!p) return;
      if (confirm("Supprimer « " + p.nom + " » ?")) {
        await deleteDoc(doc(c.db, "boutiques", c.auth.currentUser.uid, "produits", d.id));
      }
    },
    psave: async () => {
      if (occupe) return;
      const nom = c.$("pf-nom").value.trim().replace(/\s+/g, " ");
      const achat = parseFloat(c.$("pf-achat").value);
      const vente = parseFloat(c.$("pf-vente").value);
      const stock = parseFloat(c.$("pf-stock").value);
      const seuil = parseFloat(c.$("pf-seuil").value);
      if (nom.length < 2) { alert("Écris le nom du produit."); return; }
      if ([achat, vente, stock].some(x => isNaN(x) || x < 0)) { alert("Entre le prix d'achat, le prix de vente et le stock (nombres positifs)."); return; }
      const k = cle(nom);
      if (c.produits.some(p => p.id !== editId && cle(p.nom) === k)) { alert("Ce produit existe déjà dans ta liste."); return; }
      if (vente < achat && !confirm("Le prix de vente est inférieur au prix d'achat. Continuer ?")) return;

      const data = { nom, achat, vente, stock, seuil: isNaN(seuil) || seuil < 0 ? 5 : seuil, photo: photoTmp };
      const col = collection(c.db, "boutiques", c.auth.currentUser.uid, "produits");
      occupe = true;
      c.$("pf-ok").disabled = true;
      try {
        if (editId) {
          await updateDoc(doc(col, editId), data);
        } else {
          const creeLe = new Date().toISOString();
          await runTransaction(c.db, async tx => {
            const r = doc(col, slug(nom));
            const s = await tx.get(r);
            if (!s.exists()) { tx.set(r, { ...data, creeLe }); return; }
            if (cle(s.data().nom) === k) throw new Error("doublon");
            tx.set(doc(col), { ...data, creeLe });
          });
        }
        fermer();
      } catch (e) {
        if (e.message === "doublon") alert("Ce produit existe déjà dans ta liste.");
        else alert("Enregistrement impossible : " + (e.code || e.message));
      } finally {
        occupe = false;
        const b = c.$("pf-ok");
        if (b) b.disabled = false;
      }
    }
  };
}
