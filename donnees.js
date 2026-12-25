import { doc, collection, query, where, orderBy, limit, onSnapshot } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { notify } from "./ui.js?v=1";
import { E, raz, jour, fmt, esc, msgErr, $ } from "./etat.js?v=1";

let unsubs = [];

export function arreter() {
  unsubs.forEach(u => u());
  unsubs = [];
  raz();
}

export function demarrer(db, bid, role, rendre, synchro) {
  arreter();
  const base = doc(db, "boutiques", bid);
  const err = e => { $("v").innerHTML = '<div class="card vide">' + esc(msgErr(e.code)) + "</div>"; };
  const since = jour(-6), since30 = jour(-29);
  const liste = s => s.docs.map(d => ({ id: d.id, ...d.data() }));
  let premiere = true;

  unsubs = [
    onSnapshot(base, s => { E.boutique = s.exists() ? s.data() : null; rendre(); synchro(); }, err),
    onSnapshot(collection(base, "produits"), s => { E.produits = liste(s); rendre(); synchro(); }, err),
    onSnapshot(query(collection(base, "ventes"), where("jour", ">=", since30)), s => {
      const t = liste(s);
      E.ventesAll = t.filter(v => v.jour >= since);
      E.ventes = E.ventesAll.filter(v => !v.annulee);
      E.ventes30 = t.filter(v => !v.annulee);
      rendre();
    }, err),
    onSnapshot(collection(base, "clients"), s => { E.clients = liste(s); rendre(); }, err),
    onSnapshot(query(collection(base, "ventes"), where("reste", ">", 0)), s => {
      E.dettes = liste(s).sort((a, b) => String(b.creeLe).localeCompare(String(a.creeLe)));
      rendre();
    }, err),
    onSnapshot(collection(base, "vitrine"), s => { E.vitrine = liste(s); rendre(); synchro(); }, err),
    onSnapshot(query(collection(base, "commandes"), orderBy("creeLe", "desc"), limit(30)), s => {
      if (!premiere) {
        s.docChanges().forEach(ch => {
          if (ch.type === "added") { const o = ch.doc.data(); notify("Nouvelle commande de " + o.nom + " : " + fmt(o.total), "ok"); }
        });
      }
      premiere = false;
      E.commandes = liste(s);
      rendre();
    }, err)
  ];
  if (role !== "caissier") {
    unsubs.push(onSnapshot(query(collection(base, "depenses"), where("jour", ">=", since30)), s => { E.depenses = liste(s); rendre(); }, err));
  }
  if (role === "proprio") {
    unsubs.push(onSnapshot(collection(base, "equipe"), s => { E.membres = liste(s); rendre(); }, err));
  }
}
