import { ENTRY_SEP, LOCALE, PATH_SEP } from "./constants";
import { idPathKeyOf, pathKeyOf } from "./normalize";
import type { SelectionEntry } from "./types";

/**
 * Ordem determinística por caminho, segmento a segmento (spec §4.4).
 *
 * Sem ordem fixa, reabrir e salvar o registro sem mudar nada produz uma string diferente,
 * suja o form e gera ruído em auditoria e em gatilhos de fluxo.
 */
export function comparePath(a: SelectionEntry, b: SelectionEntry): number {
  const len = Math.min(a.path.length, b.path.length);
  for (let i = 0; i < len; i++) {
    const cmp = a.path[i].localeCompare(b.path[i], LOCALE);
    if (cmp !== 0) return cmp;
  }
  if (a.path.length !== b.path.length) return a.path.length - b.path.length;
  // Desempate para o caso B3 (irmãos homônimos): mesmo nome, GUIDs diferentes.
  return idPathKeyOf(a.idPath).localeCompare(idPathKeyOf(b.idPath));
}

function join(parts: string[][], separator: string): string | null {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of parts) {
    if (part.length === 0) continue;
    const text = part.join(separator);
    if (seen.has(text)) continue; // B3: dedup na projeção legível
    seen.add(text);
    out.push(text);
  }
  // Seleção vazia grava `null`, não string vazia — é o que faz `required` funcionar.
  return out.length > 0 ? out.join(ENTRY_SEP) : null;
}

/** Serializa a coluna legível. Ordena defensivamente: a ordem faz parte do contrato. */
export function serializeNames(entries: SelectionEntry[]): string | null {
  return join(
    [...entries].sort(comparePath).map((entry) => entry.path),
    PATH_SEP,
  );
}

/**
 * Serializa a coluna espelho de GUIDs (spec §7.4).
 *
 * Entradas órfãs não têm GUID e ficam de fora — a coluna legível continua sendo a que
 * preserva o texto original delas. Isso pode deixar as duas colunas com contagens
 * diferentes; `parse` trata esse desalinhamento explicitamente.
 */
export function serializeIds(entries: SelectionEntry[]): string | null {
  return join(
    [...entries]
      .sort(comparePath)
      .filter((entry) => entry.idPath.length > 0 && entry.idPath.length === entry.path.length)
      .map((entry) => entry.idPath),
    PATH_SEP,
  );
}

/** Chave estável de uma entrada, para comparar dois conjuntos de seleção. */
export function entryKey(entry: SelectionEntry): string {
  return entry.idPath.length > 0 ? idPathKeyOf(entry.idPath) : pathKeyOf(entry.path);
}
