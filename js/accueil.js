// Écran d'accueil : affiché seulement à la première visite
let dejaVu = false;
try { dejaVu = localStorage.getItem("accueil-vu") === "oui"; } catch (e) {}
const accueil = document.querySelector("#accueil");
accueil.hidden = dejaVu;
document.querySelector("#btn-entrer").onclick = () => {
  accueil.hidden = true;
  try { localStorage.setItem("accueil-vu", "oui"); } catch (e) {}
};
