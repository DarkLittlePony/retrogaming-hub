// Seul fichier qui va chercher les données : si un jour on passe à une vraie API,
// on ne modifiera que ce fichier.

const URL_JEUX = "data/games.json";

export async function getGames() {
  const reponse = await fetch(URL_JEUX);
  if (!reponse.ok) {
    throw new Error(`Erreur ${reponse.status} en chargeant le catalogue`);
  }
  return reponse.json();
}

export async function getGame(id) {
  const jeux = await getGames();
  return jeux.find((jeu) => jeu.id === Number(id)) ?? null;
}
