/** Remove as chaves que o formulário coloca em volta do GUID. */
export function stripBraces(id: string): string {
  return id.replace(/[{}]/g, "");
}

/** Forma única para comparar GUIDs vindos de camadas diferentes. */
export function normalizeGuid(id: string): string {
  return stripBraces(id).toLowerCase();
}
