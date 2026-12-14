import { getGames } from "./api.js";

const PAR_PAGE = 8;

const formulaire = document.querySelector("#filtres");
const compteur = document.querySelector("#compteur");
const statut = document.querySelector("#statut");
const grille = document.querySelector("#grille");
const pagination = document.querySelector("#pagination");

let jeux = [];

/* ---------- Tri ---------- */

const comparerTitres = (a, b) => a.titre.localeCompare(b.titre, "fr");

const tris = {
  titre: comparerTitres,
  "annee-asc": (a, b) => a.annee - b.annee || comparerTitres(a, b),
  "annee-desc": (a, b) => b.annee - a.annee || comparerTitres(a, b),
  note: (a, b) => (b.note ?? -1) - (a.note ?? -1) || comparerTitres(a, b),
};

/* ---------- URL (pour partager une recherche) ---------- */

function lireUrl() {
  const params = new URLSearchParams(location.search);
  return {
    q: params.get("q") ?? "",
    console: params.get("console") ?? "",
    annee: params.get("annee") ?? "",
    generation: params.get("generation") ?? "",
    tri: params.get("tri") ?? "titre",
    page: Math.max(1, parseInt(params.get("page"), 10) || 1),
  };
}

function ecrireUrl(etat) {
  const params = new URLSearchParams();
  if (etat.q) params.set("q", etat.q);
  if (etat.console) params.set("console", etat.console);
  if (etat.annee) params.set("annee", etat.annee);
  if (etat.generation) params.set("generation", etat.generation);
  if (etat.tri !== "titre") params.set("tri", etat.tri);
  if (etat.page > 1) params.set("page", etat.page);

  const texte = params.toString();
  history.replaceState(null, "", texte ? `?${texte}` : location.pathname);
}

/* ---------- Formulaire ---------- */

function lireFormulaire() {
  const donnees = new FormData(formulaire);
  return {
    q: donnees.get("q").trim(),
    console: donnees.get("console"),
    annee: donnees.get("annee"),
    generation: donnees.get("generation"),
    tri: donnees.get("tri"),
  };
}

function remplirListes() {
  const consoles = new Set();
  const annees = new Set();

  for (const jeu of jeux) {
    jeu.console.split(" / ").forEach((nom) => consoles.add(nom));
    annees.add(jeu.annee);
  }

  ajouterOptions("console", [...consoles].sort((a, b) => a.localeCompare(b, "fr")));
  ajouterOptions("annee", [...annees].sort((a, b) => a - b));
}

function ajouterOptions(idSelect, valeurs) {
  const select = document.querySelector(`#${idSelect}`);
  for (const valeur of valeurs) {
    const option = document.createElement("option");
    option.value = valeur;
    option.textContent = valeur;
    select.append(option);
  }
}

function appliquerUrlAuFormulaire() {
  const etat = lireUrl();
  formulaire.elements["q"].value = etat.q;
  formulaire.elements["console"].value = etat.console;
  formulaire.elements["annee"].value = etat.annee;
  formulaire.elements["generation"].value = etat.generation;
  formulaire.elements["tri"].value = etat.tri;
  return etat.page;
}

/* ---------- Filtrage ---------- */

function normaliser(texte) {
  return texte
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function filtrer(etat) {
  const recherche = normaliser(etat.q);

  const resultats = jeux.filter((jeu) => {
    if (recherche && !normaliser(`${jeu.titre} ${jeu.editeur}`).includes(recherche)) {
      return false;
    }
    if (etat.console && !jeu.console.split(" / ").includes(etat.console)) {
      return false;
    }
    if (etat.annee && String(jeu.annee) !== etat.annee) {
      return false;
    }
    if (etat.generation && jeu.generation !== etat.generation) {
      return false;
    }
    return true;
  });

  return resultats.sort(tris[etat.tri] ?? tris.titre);
}

/* ---------- Affichage ---------- */

function creerCarte(jeu) {
  const carte = document.createElement("li");
  carte.className = "carte";

  const image = document.createElement("img");
  image.className = "jaquette";
  image.src = jeu.jaquette;
  image.alt = `Jaquette de ${jeu.titre}`;
  image.width = 300;
  image.height = 400;
  image.loading = "lazy";
  image.addEventListener("error", () => {
    const vide = document.createElement("div");
    vide.className = "jaquette jaquette--vide";
    vide.textContent = "Jaquette indisponible";
    image.replaceWith(vide);
  });

  const titre = document.createElement("h2");
  titre.textContent = jeu.titre;

  const infos = document.createElement("p");
  infos.textContent = `${jeu.console} · ${jeu.annee}`;

  const editeur = document.createElement("p");
  editeur.textContent = jeu.editeur;

  const note = document.createElement("p");
  note.className = "note";
  note.textContent = jeu.note === null ? "Non noté" : `★ ${Number(jeu.note).toFixed(1)}`;

  const lien = document.createElement("a");
  lien.className = "bouton";
  lien.href = `fiche.html?id=${jeu.id}`;
  lien.textContent = "Consulter la fiche";
  lien.setAttribute("aria-label", `Consulter la fiche de ${jeu.titre}`);

  carte.append(image, titre, infos, editeur, note, lien);
  return carte;
}

function creerBoutonPage(texte, page, desactive) {
  const bouton = document.createElement("button");
  bouton.type = "button";
  bouton.className = "bouton bouton--secondaire";
  bouton.textContent = texte;
  bouton.disabled = desactive;
  bouton.addEventListener("click", () => afficher(page, true));
  return bouton;
}

function afficherPagination(page, totalPages) {
  pagination.replaceChildren();
  if (totalPages <= 1) return;

  const position = document.createElement("span");
  position.textContent = `Page ${page} sur ${totalPages}`;

  pagination.append(
    creerBoutonPage("‹ Précédent", page - 1, page === 1),
    position,
    creerBoutonPage("Suivant ›", page + 1, page === totalPages)
  );
}

function afficher(page = 1, deplacerFocus = false) {
  const etat = { ...lireFormulaire(), page };
  const resultats = filtrer(etat);
  const totalPages = Math.max(1, Math.ceil(resultats.length / PAR_PAGE));
  etat.page = Math.min(Math.max(1, page), totalPages);

  ecrireUrl(etat);

  const debut = (etat.page - 1) * PAR_PAGE;
  grille.replaceChildren(...resultats.slice(debut, debut + PAR_PAGE).map(creerCarte));

  compteur.textContent =
    resultats.length === 0
      ? "Aucun jeu ne correspond à votre recherche. Modifiez les filtres ou réinitialisez-les."
      : `${resultats.length} ${resultats.length > 1 ? "jeux trouvés" : "jeu trouvé"}`;

  afficherPagination(etat.page, totalPages);

  if (deplacerFocus) {
    compteur.focus();
  }
}

/* ---------- Chargement et erreurs ---------- */

function afficherErreur() {
  statut.className = "statut statut--erreur";

  const message = document.createElement("p");
  message.textContent = "Impossible de charger le catalogue. Vérifiez votre connexion puis réessayez.";

  const bouton = document.createElement("button");
  bouton.type = "button";
  bouton.className = "bouton";
  bouton.textContent = "Réessayer";
  bouton.addEventListener("click", charger);

  statut.replaceChildren(message, bouton);
  grille.replaceChildren();
  pagination.replaceChildren();
  compteur.textContent = "";
}

async function charger() {
  statut.className = "statut";
  statut.textContent = "Chargement du catalogue…";

  try {
    jeux = await getGames();
  } catch (erreur) {
    console.error(erreur);
    afficherErreur();
    return;
  }

  statut.textContent = "";

  if (formulaire.elements["console"].options.length === 1) {
    remplirListes();
  }
  const page = appliquerUrlAuFormulaire();
  afficher(page);
}

/* ---------- Événements ---------- */

formulaire.addEventListener("input", () => afficher(1));
formulaire.addEventListener("submit", (evenement) => evenement.preventDefault());
formulaire.addEventListener("reset", () => setTimeout(() => afficher(1), 0));

charger();
