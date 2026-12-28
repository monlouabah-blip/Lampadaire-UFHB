const base = supabase.createClient(SUPABASE_URL, SUPABASE_CLE);
const $ = (s) => document.querySelector(s);
const COULEURS = { eteint: "#252525", clignote: "#d95f0e", allume: "#fec44f", repare: "#ffffff" };
const NOMS = { eteint: "Éteint", clignote: "Clignote", allume: "Allumé", repare: "Réparé", en_attente: "En attente", valide: "Validé", rejete: "Rejeté" };

// Carte
const carte = L.map("carte").setView([5.345, -3.986], 16);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19, attribution: "© OpenStreetMap"
}).addTo(carte);
const points = L.layerGroup().addTo(carte);
let repereGps = null; // marqueur du signalement en cours

// Fabrique un élément avec du texte (jamais de HTML venant du public)
function el(balise, texte) {
  const e = document.createElement(balise);
  if (texte) e.textContent = texte;
  return e;
}

async function lienPhoto(nom) {
  const { data } = await base.storage.from("photos").createSignedUrl(nom, 3600);
  return data?.signedUrl;
}

async function chargerCarte() {
  const { data, error } = await base.from("signalement").select("*").in("statut", ["valide", "repare"]);
  if (error) { $("#compteur").textContent = "Impossible de charger la carte."; return; }
  points.clearLayers();
  for (const s of data) {
    const genre = s.statut === "repare" ? "repare" : s.etat;
    const m = L.circleMarker([s.latitude, s.longitude], { radius: 9, color: "#222", weight: 1, fillColor: COULEURS[genre], fillOpacity: 1 });
    const bulle = el("div");
    bulle.append(el("strong", NOMS[genre]), el("div", s.repere), el("small", new Date(s.cree_le).toLocaleDateString("fr-FR")));
    m.bindPopup(bulle).addTo(points);
    m.on("popupopen", async () => {
      if (!s.photo || bulle.querySelector("img")) return;
      const url = await lienPhoto(s.photo);
      if (!url) return;
      const img = el("img"); img.src = url; img.width = 200; img.alt = "Photo du lampadaire";
      img.onload = () => m.getPopup().update();
      bulle.append(img);
    });
  }
  const n = data.filter((s) => s.statut === "valide" && s.etat !== "allume").length;
  $("#compteur").textContent = `${n} lampadaire(s) à réparer`;
}

// Signalement
function placer(lat, lng) {
  if (!repereGps) repereGps = L.marker([lat, lng], { draggable: true }).addTo(carte);
  repereGps.setLatLng([lat, lng]);
  carte.setView([lat, lng], 18);
}

$("#btn-signaler").onclick = () => {
  $("#form-signal .message").textContent = "";
  $("#position").textContent = "Recherche de ta position…";
  navigator.geolocation.getCurrentPosition(
    (p) => { placer(p.coords.latitude, p.coords.longitude); $("#position").textContent = `Position trouvée (précision ${Math.round(p.coords.accuracy)} m).`; },
    () => { const c = carte.getCenter(); placer(c.lat, c.lng); $("#position").textContent = "GPS indisponible : ferme, centre la carte sur le lampadaire, puis recommence."; },
    { enableHighAccuracy: true, timeout: 15000 }
  );
  $("#boite-signal").showModal();
};

// Réduit la photo à 1000 px (et retire les données cachées de l'appareil)
async function reduire(fichier) {
  const image = await createImageBitmap(fichier);
  const k = Math.min(1, 1000 / Math.max(image.width, image.height));
  const toile = el("canvas");
  toile.width = Math.round(image.width * k);
  toile.height = Math.round(image.height * k);
  toile.getContext("2d").drawImage(image, 0, 0, toile.width, toile.height);
  return new Promise((ok) => toile.toBlob(ok, "image/jpeg", 0.8));
}

$("#form-signal").onsubmit = async (ev) => {
  ev.preventDefault();
  const f = ev.target, message = f.querySelector(".message"), bouton = f.querySelector(".principal");
  if (!repereGps) { message.textContent = "Attends la position."; return; }
  const { lat, lng } = repereGps.getLatLng();
  if (lat < 5.2 || lat > 5.5 || lng < -4.1 || lng > -3.9) { message.textContent = "Cette position n'est pas à Abidjan."; return; }
  bouton.disabled = true; message.textContent = "";
  try {
    const nom = `${crypto.randomUUID()}.jpg`;
    const envoi = await base.storage.from("photos").upload(nom, await reduire(f.photo.files[0]), { contentType: "image/jpeg" });
    if (envoi.error) throw envoi.error;
    const { error } = await base.from("signalement").insert({ etat: f.etat.value, repere: f.repere.value.trim(), latitude: lat, longitude: lng, photo: nom });
    if (error) throw error;
    f.reset(); $("#boite-signal").close();
    alert("Merci ! Ton signalement apparaîtra après vérification.");
  } catch (e) {
    message.textContent = "Envoi impossible. Vérifie ta connexion et réessaie.";
    console.error(e);
  } finally { bouton.disabled = false; }
};

$("#boite-signal").onclose = () => { repereGps?.remove(); repereGps = null; };
document.querySelectorAll(".fermer").forEach((b) => (b.onclick = () => b.closest("dialog").close()));

// Admin
async function estAdmin() {
  const { data } = await base.rpc("est_admin");
  return data === true;
}

async function montrerAdmin() {
  $("#admin").hidden = false;
  const { data, error } = await base.from("signalement").select("*").neq("statut", "rejete").order("cree_le", { ascending: false });
  const liste = $("#liste");
  liste.replaceChildren();
  if (error) { liste.append(el("p", "Impossible de charger la liste.")); return; }
  if (!data.length) liste.append(el("p", "Aucun signalement."));
  data.sort((a, b) => (b.statut === "en_attente") - (a.statut === "en_attente"));
  for (const s of data) {
    const fiche = el("article"); fiche.className = "fiche";
    fiche.append(el("strong", `${NOMS[s.etat]} · ${NOMS[s.statut]}`), el("div", s.repere), el("small", new Date(s.cree_le).toLocaleString("fr-FR")));
    if (s.photo) lienPhoto(s.photo).then((url) => { if (url) { const i = el("img"); i.src = url; i.alt = "Photo"; fiche.querySelector("small").after(i); } });
    const bouton = (texte, action) => { const b = el("button", texte); b.onclick = action; fiche.append(b); };
    const changer = async (statut) => {
      const { error } = await base.from("signalement").update({ statut }).eq("id", s.id);
      if (error) return alert("Modification refusée.");
      montrerAdmin(); chargerCarte();
    };
    bouton("Voir", () => { carte.setView([s.latitude, s.longitude], 18); $("#carte").scrollIntoView(); });
    if (s.statut === "en_attente") { bouton("Valider", () => changer("valide")); bouton("Rejeter", () => changer("rejete")); }
    if (s.statut === "valide") bouton("Marquer réparé", () => changer("repare"));
    bouton("Supprimer", async () => {
      if (!confirm("Supprimer définitivement ce signalement ?")) return;
      if (s.photo) await base.storage.from("photos").remove([s.photo]);
      const { error } = await base.from("signalement").delete().eq("id", s.id);
      if (error) return alert("Suppression refusée.");
      montrerAdmin(); chargerCarte();
    });
    liste.append(fiche);
  }
}

$("#btn-admin").onclick = async () => {
  if (await estAdmin()) { await montrerAdmin(); $("#admin").scrollIntoView(); }
  else $("#boite-admin").showModal();
};

$("#form-connexion").onsubmit = async (ev) => {
  ev.preventDefault();
  const f = ev.target, message = f.querySelector(".message");
  const { error } = await base.auth.signInWithPassword({ email: f.email.value, password: f.mdp.value });
  if (error || !(await estAdmin())) { message.textContent = "Connexion refusée."; await base.auth.signOut(); return; }
  f.reset(); $("#boite-admin").close();
  await montrerAdmin(); $("#admin").scrollIntoView();
};

$("#btn-sortir").onclick = async () => { await base.auth.signOut(); $("#admin").hidden = true; };

chargerCarte();
