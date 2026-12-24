/** Que faire quand le compte connecté n'a pas pu être chargé ? */
export type SuiteEchec =
  | "FIN_DE_SESSION" // jeton refusé : il faut se reconnecter
  | "OUBLIER_DOSSIER" // le dossier mémorisé n'est plus accessible : réessayer sans lui
  | "REESSAYER"; // panne passagère : la session reste valable

export function suiteEchecSession(statut: number | undefined, dossierMemorise: boolean): SuiteEchec {
  if (statut === 401) return "FIN_DE_SESSION";
  if (statut === 403) return dossierMemorise ? "OUBLIER_DOSSIER" : "FIN_DE_SESSION";
  return "REESSAYER";
}
