export const CONFIG = {
  apiKey: "AIzaSyCB2AxXf82fk3GO2uAOdLOmTN62EK83dmk",
  authDomain: "boutikpro-90e84.firebaseapp.com",
  projectId: "boutikpro-90e84",
  storageBucket: "boutikpro-90e84.firebasestorage.app",
  messagingSenderId: "228507538061",
  appId: "1:228507538061:web:6a1e855aa1882abc2608c4"
};

export const E = {
  boutiqueId: null, role: "proprio", moi: "", page: "dash",
  boutique: null, produits: [], ventes: [], ventesAll: [], ventes30: [], depenses: [],
  clients: [], dettes: [], membres: [], vitrine: [], commandes: []
};

export function raz() {
  E.boutique = null;
  E.produits = []; E.ventes = []; E.ventesAll = []; E.ventes30 = []; E.depenses = [];
  E.clients = []; E.dettes = []; E.membres = []; E.vitrine = []; E.commandes = [];
}

export const $ = id => document.getElementById(id);
export const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pad = n => String(n).padStart(2, "0");
export const jour = (o = 0) => { const d = new Date(); d.setDate(d.getDate() + o); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
export const lbl = j => { const [y, m, d] = j.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", ""); };
export const sum = (a, f) => a.reduce((s, x) => s + (+f(x) || 0), 0);

export const fmt = n => {
  n = Math.round((+n || 0) * 100) / 100;
  return E.boutique && E.boutique.devise === "USD"
    ? "$" + n.toLocaleString("fr-FR", { maximumFractionDigits: 2 })
    : n.toLocaleString("fr-FR", { maximumFractionDigits: 0 }) + " FC";
};

export const msgErr = c => ({
  "auth/invalid-credential": "E-mail ou mot de passe incorrect.", "auth/invalid-email": "E-mail invalide.",
  "auth/email-already-in-use": "Cet e-mail a déjà un compte.", "auth/weak-password": "Mot de passe trop court (6 caractères minimum).",
  "auth/network-request-failed": "Pas de connexion internet.", "auth/too-many-requests": "Trop d'essais. Réessaie plus tard.",
  "permission-denied": "Accès refusé : vérifie les règles de sécurité.",
  "unavailable": "Pas de connexion internet. Vérifie ton réseau."
}[c] || "Erreur : " + c);
