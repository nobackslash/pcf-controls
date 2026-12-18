/** Remove as chaves que o formulário coloca em volta do GUID. */
export function stripBraces(id: string): string {
  return id.replace(/[{}]/g, "");
}

/** Forma única para comparar GUIDs vindos de camadas diferentes. */
export function normalizeGuid(id: string): string {
  return stripBraces(id).trim().toLowerCase();
}

/** Texto para busca: sem acento, sem diferença de maiúsculas, espaços colapsados. */
export function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

const collator = new Intl.Collator("pt-BR", { sensitivity: "base", numeric: true });

/** Ordem alfabética em português, com números em ordem natural (Modelo 2 antes de Modelo 10). */
export function compareNames(a: string, b: string): number {
  return collator.compare(a, b);
}
