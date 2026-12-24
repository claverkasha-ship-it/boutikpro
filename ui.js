const CSS = `
#toasts{position:fixed;top:12px;left:0;right:0;display:flex;flex-direction:column;align-items:center;gap:8px;z-index:200;pointer-events:none;padding:0 12px}
.nt{pointer-events:auto;display:flex;gap:12px;align-items:flex-start;width:100%;max-width:420px;background:#0f1a30;border:1px solid var(--line);border-left:4px solid var(--c);border-radius:14px;padding:12px 14px;box-shadow:0 12px 32px #000a;color:var(--t);animation:ntin .25s ease}
.nt.out{opacity:0;transform:translateY(-8px);transition:all .2s}
.nt.ok{--c:#22d3b0}
.nt.err{--c:#ff5d73}
.nt.warn{--c:#ffa94d}
.nt .nic{width:28px;height:28px;border-radius:50%;background:#ffffff12;color:var(--c);display:grid;place-items:center;flex:none}
.nt b{display:block;font-size:14px;margin-bottom:2px}
.nt span{display:block;font-size:13px;color:var(--m);white-space:pre-line;word-break:break-word;line-height:1.35}
@keyframes ntin{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:none}}
@keyframes ntfade{from{opacity:0}to{opacity:1}}
body .toast{top:14px;background:#0f1a30;color:var(--t);border:1px solid var(--line);border-left:4px solid var(--g);border-radius:14px;padding:12px 16px;box-shadow:0 12px 32px #000a;font-weight:600;text-align:left;max-width:min(420px,92vw);z-index:200}
body .toast::before{content:"✓";color:var(--g);font-weight:800;margin-right:10px}
body .toast.err{background:#0f1a30;color:var(--t);border-left-color:var(--r)}
body .toast.err::before{content:"!";color:var(--r)}
.ov{position:fixed;inset:0;background:#000b;z-index:300;display:grid;place-items:center;padding:20px;animation:ntfade .2s}
.dlg{width:100%;max-width:360px;background:#0f1a30;border:1px solid var(--line);border-radius:20px;padding:20px;text-align:center;box-shadow:0 20px 50px #000c}
.dlg .dic{width:52px;height:52px;margin:0 auto 12px;border-radius:50%;display:grid;place-items:center;background:#ffa94d26;color:var(--o)}
.dlg .dic.red{background:#ff5d7326;color:var(--r)}
.dlg h3{margin:0 0 8px;font-size:18px}
.dlg p{margin:0 0 16px;color:var(--m);white-space:pre-line;line-height:1.45;word-break:break-word}
.dbt{display:flex;gap:10px}
.dbt button{flex:1;border:0;border-radius:10px;padding:13px;font-size:15px;font-weight:700;font-family:inherit}
.dbt .n{background:#16264a;color:var(--t)}
.dbt .y{background:linear-gradient(135deg,var(--a),var(--g));color:#fff}
.dbt .y.red{background:linear-gradient(135deg,#ff5d73,#e0405a)}
`;

const st = document.createElement("style");
st.textContent = CSS;
document.head.appendChild(st);

const ATTR = 'viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"';
const SV = {
  ok: `<svg ${ATTR}><polyline points="20 6 9 17 4 12"/></svg>`,
  err: `<svg ${ATTR}><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
  warn: `<svg ${ATTR}><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`
};
const TITRES = { ok: "Succès", err: "Erreur", warn: "Attention" };
const DUREES = { ok: 3000, warn: 4500, err: 6000 };

function genre(m) {
  if (/impossible|erreur|refus|accès|n'existe|insuffisant|dépasse|trop |invalide|existe déjà|appartient déjà|rupture|incorrect/i.test(m)) return "err";
  if (/enregistr|annulée|supprimée|copiée|envoy|mis à jour|réussi/i.test(m)) return "ok";
  return "warn";
}

let zone = null;

export function notify(msg, type) {
  const g = type || genre(String(msg));
  if (!zone) {
    zone = document.createElement("div");
    zone.id = "toasts";
    document.body.appendChild(zone);
  }
  while (zone.children.length >= 3) zone.firstChild.remove();
  const el = document.createElement("div");
  el.className = "nt " + g;
  el.innerHTML = `<div class="nic">${SV[g]}</div><div><b>${TITRES[g]}</b><span></span></div>`;
  el.querySelector("span").textContent = String(msg);
  const fin = () => { el.classList.add("out"); setTimeout(() => el.remove(), 200); };
  el.onclick = fin;
  zone.appendChild(el);
  setTimeout(fin, DUREES[g]);
}

export function ask(msg) {
  return new Promise(resolve => {
    const rouge = /supprim|annuler cette vente/i.test(msg);
    const ov = document.createElement("div");
    ov.className = "ov";
    ov.innerHTML = `<div class="dlg">
      <div class="dic ${rouge ? "red" : ""}">${SV.warn.replace('width="16" height="16"', 'width="26" height="26"')}</div>
      <h3>Êtes-vous sûr ?</h3><p></p>
      <div class="dbt"><button class="n">Annuler</button><button class="y ${rouge ? "red" : ""}">Confirmer</button></div></div>`;
    ov.querySelector("p").textContent = String(msg);
    const fin = v => { document.removeEventListener("keydown", cle); ov.remove(); resolve(v); };
    const cle = e => { if (e.key === "Escape") fin(false); };
    ov.querySelector(".n").onclick = () => fin(false);
    ov.querySelector(".y").onclick = () => fin(true);
    ov.onclick = e => { if (e.target === ov) fin(false); };
    document.addEventListener("keydown", cle);
    document.body.appendChild(ov);
  });
}

window.alert = m => notify(m);
