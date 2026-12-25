import { doc, writeBatch, updateDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { notify } from "./ui.js?v=1";

const ROLES = { gerant: "Gérant", caissier: "Caissier" };

const CSS = `
.qtop{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px}
.qtop h1{margin:0}
.qbtn{width:auto;margin:0;padding:11px 14px;font-size:14px}
.qinfo{font-size:13px;color:var(--m);line-height:1.5}
.qinfo b{color:var(--t)}
.qit{display:flex;align-items:center;gap:10px;background:linear-gradient(160deg,#101f3b,#0c172d);border:1px solid var(--line);border-radius:14px;padding:10px 12px;margin-bottom:8px}
.qit.off{opacity:.55}
.qav{width:42px;height:42px;border-radius:50%;background:linear-gradient(135deg,var(--p),var(--a));display:grid;place-items:center;font-weight:800;font-size:14px;color:#fff;flex:none}
.qit .in{flex:1;min-width:0}
.qit .in b{display:block;font-size:14px;word-break:break-word}
.qit .in small{display:block;word-break:break-all}
.qtag{display:inline-block;padding:3px 8px;border-radius:10px;font-size:11px;font-weight:700;margin-top:4px;background:#1fa2ff26;color:var(--a)}
.qtag.c{background:#ffa94d26;color:var(--o)}
.qtag.x{background:#ff5d7326;color:var(--r)}
.qact{border:0;background:#16264a;color:var(--t);border-radius:9px;padding:8px 10px;font-size:12px;font-family:inherit;flex:none}
#sheet .sh{max-height:92vh;overflow:auto}
`;

let occupe = false, styleOk = false;

export function vueEquipe(c) {
  const L = [...c.membres].sort((a, b) => String(a.nom).localeCompare(String(b.nom), "fr"));
  const items = L.map(m => {
    const ini = (m.nom || "?").split(/\s+/).slice(0, 2).map(w => w[0]).join("").toUpperCase();
    const act = m.actif === true;
    return `<div class="qit ${act ? "" : "off"}">
      <div class="qav">${c.esc(ini)}</div>
      <div class="in"><b>${c.esc(m.nom)}</b><small>${c.esc(m.email || "")}</small>
        <span class="qtag ${m.role === "caissier" ? "c" : ""}">${c.esc(ROLES[m.role] || m.role)}</span>
        ${act ? "" : '<span class="qtag x">Désactivé</span>'}</div>
      <button class="qact" data-a="qtog" data-id="${c.esc(m.id)}">${act ? "Désactiver" : "Réactiver"}</button>
    </div>`;
  }).join("");
  return `<div class="qtop"><h1>Équipe</h1><button class="btn qbtn" data-a="qadd">+ Ajouter</button></div>
  <div class="card qinfo"><b>Gérant</b> : voit tout (ventes, bénéfices, dépenses, bilan), gère les produits, les clients et les dettes, et peut annuler une vente.<br>
  <b>Caissier</b> : utilise la caisse, voit les ventes et les produits, ajoute des clients et encaisse les dettes. Il ne voit ni les bénéfices ni les dépenses.</div>
  ${items || '<div class="card vide">Aucun membre pour le moment.<br>Ajoute ton premier employé.</div>'}`;
}

export function initEquipe(c) {
  if (!styleOk) {
    const s = document.createElement("style");
    s.textContent = CSS;
    document.head.appendChild(s);
    styleOk = true;
  }
  const fermer = () => c.$("sheet").classList.add("hide");

  return {
    qadd: () => {
      c.$("shc").innerHTML = `<h3 style="margin-bottom:6px">Nouvel employé</h3>
        <label>Nom complet</label><input id="qf-nom" maxlength="60">
        <label>E-mail de connexion</label><input id="qf-mail" type="email" inputmode="email" autocapitalize="none" maxlength="80">
        <label>Mot de passe provisoire</label><input id="qf-mdp" type="text" maxlength="40" autocomplete="off" placeholder="6 caractères minimum">
        <label>Rôle</label>
        <select id="qf-role"><option value="caissier">Caissier</option><option value="gerant">Gérant</option></select>
        <small style="display:block;margin-top:8px">Communique l'e-mail et le mot de passe à l'employé. Il pourra le changer avec « Mot de passe oublié ».</small>
        <button class="btn" id="qf-ok" data-a="qsave">Créer le compte</button>
        <button class="btn" style="background:var(--line);box-shadow:none" data-a="qclose">Annuler</button>`;
      c.$("sheet").classList.remove("hide");
    },
    qclose: fermer,

    qtog: async d => {
      const m = c.membres.find(x => x.id === d.id);
      if (!m) return;
      if (m.actif === true && !confirm("Désactiver l'accès de " + m.nom + " ?\nIl ne pourra plus se connecter à la boutique.")) return;
      await updateDoc(doc(c.db, "boutiques", c.auth.currentUser.uid, "equipe", d.id), { actif: m.actif !== true });
      notify(m.actif === true ? m.nom + " est désactivé." : m.nom + " est réactivé.", "ok");
    },

    qsave: async () => {
      if (occupe) return;
      const nom = c.$("qf-nom").value.trim().replace(/\s+/g, " ");
      const email = c.$("qf-mail").value.trim().toLowerCase();
      const mdp = c.$("qf-mdp").value;
      const role = c.$("qf-role").value;
      if (nom.length < 2) { alert("Écris le nom de l'employé."); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { alert("E-mail invalide."); return; }
      if (mdp.length < 6) { alert("Le mot de passe doit avoir 6 caractères minimum."); return; }
      if (!ROLES[role]) { alert("Choisis un rôle."); return; }

      occupe = true;
      const b = c.$("qf-ok"); if (b) b.disabled = true;
      let uid = null;
      try {
        uid = await c.creerCompte(email, mdp);
        const bid = c.auth.currentUser.uid;
        const maintenant = new Date().toISOString();
        const lot = writeBatch(c.db);
        lot.set(doc(c.db, "boutiques", bid, "equipe", uid), { nom, email, role, actif: true, creeLe: maintenant });
        lot.set(doc(c.db, "utilisateurs", uid), { boutiqueId: bid, creeLe: maintenant });
        await lot.commit();
        fermer();
        notify("Compte créé pour " + nom + " (" + ROLES[role] + "). Communique-lui son e-mail et son mot de passe.", "ok");
      } catch (e) {
        const k = e.code || "";
        if (k === "auth/email-already-in-use") alert("Cet e-mail a déjà un compte : utilise un autre e-mail.");
        else if (k === "auth/invalid-email") alert("E-mail invalide.");
        else if (k === "auth/weak-password") alert("Mot de passe trop court (6 caractères minimum).");
        else if (k === "permission-denied" && uid) alert("Le compte a été créé mais son accès n'a pas pu être enregistré : vérifie les règles de sécurité (étape A).");
        else alert("Création impossible : " + (k || e.message));
      } finally {
        occupe = false;
        const b2 = c.$("qf-ok"); if (b2) b2.disabled = false;
      }
    }
  };
}
