import { initializeApp, deleteApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { doc, setDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { CONFIG, $, msgErr } from "./etat.js?v=1";

/* Crée un compte sans déconnecter le propriétaire (application Firebase secondaire) */
export async function creerCompte(email, mdp) {
  const sec = initializeApp(CONFIG, "sec-" + Date.now());
  try {
    const a = getAuth(sec);
    const c = await createUserWithEmailAndPassword(a, email, mdp);
    const uid = c.user.uid;
    await signOut(a);
    return uid;
  } finally {
    await deleteApp(sec);
  }
}

export function initConnexion(auth, db) {
  let mode = "login";
  const setMode = m => {
    mode = m;
    $("fr").classList.toggle("hide", m !== "reg");
    $("tl").classList.toggle("on", m === "login");
    $("tr").classList.toggle("on", m === "reg");
    $("go").textContent = m === "login" ? "Se connecter" : "Créer ma boutique";
    $("err").textContent = "";
  };
  $("tl").onclick = () => setMode("login");
  $("tr").onclick = () => setMode("reg");
  $("go").onclick = async () => {
    $("err").textContent = "";
    const email = $("em").value.trim(), pw = $("pw").value;
    try {
      if (mode === "login") {
        await signInWithEmailAndPassword(auth, email, pw);
      } else {
        const nom = $("rn").value.trim(), b = $("rb").value.trim();
        if (nom.length < 2 || b.length < 2) { $("err").textContent = "Entre ton nom et le nom de la boutique."; return; }
        const c = await createUserWithEmailAndPassword(auth, email, pw);
        await setDoc(doc(db, "boutiques", c.user.uid), {
          proprietaire: nom, nom: b, telephone: $("rt").value.trim(), devise: $("rd").value, creeLe: new Date().toISOString()
        });
      }
    } catch (e) { $("err").textContent = msgErr(e.code); }
  };
  $("forgot").onclick = async () => {
    const email = $("em").value.trim();
    if (!email) { $("err").textContent = "Écris d'abord ton e-mail."; return; }
    try { await sendPasswordResetEmail(auth, email); alert("E-mail de réinitialisation envoyé. Pense à regarder les spams."); }
    catch (e) { $("err").textContent = msgErr(e.code); }
  };
}
