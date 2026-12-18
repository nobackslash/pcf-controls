import { groupSelection } from "./selection";
import type { Catalog } from "./types";

const ELLIPSIS = "…";

/**
 * Texto gravado na coluna de resumo:
 *
 *   Grupo A: Item 1, Item 2; Grupo B: Item 3
 *
 * A ordem é alfabética, para que regravar a mesma escolha não altere o valor. O texto é só
 * para leitura: a escolha de verdade está na relação N:N, então cortar no tamanho da coluna
 * não perde nada.
 *
 * @returns `null` para escolha vazia, o que limpa a coluna.
 */
export function formatSummary(
  selectedIds: Iterable<string>,
  catalog: Catalog,
  maxLength: number,
): string | null {
  const text = groupSelection(selectedIds, catalog)
    .map((group) => group.groupName + ": " + group.items.map((p) => p.name).join(", "))
    .join("; ");
  if (!text) return null;
  if (maxLength > 0 && text.length > maxLength) {
    return text.slice(0, Math.max(0, maxLength - ELLIPSIS.length)) + ELLIPSIS;
  }
  return text;
}
