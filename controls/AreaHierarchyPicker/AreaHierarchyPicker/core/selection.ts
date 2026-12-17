import { KEY_SEP } from "./constants";
import { idPathKeyOf, pathKeyOf } from "./normalize";
import { comparePath } from "./serialize";
import type { AreaNode, SelectionEntry } from "./types";

/** Converte um nó resolvido em entrada de seleção canônica. */
export function entryFromNode(node: AreaNode): SelectionEntry {
  return { path: [...node.path], idPath: [...node.idPath], nodeId: node.id, orphan: false };
}

/** Entrada que não resolveu contra a árvore — preservada verbatim (spec §7.3). */
export function orphanEntry(path: string[], idPath: string[] = []): SelectionEntry {
  return { path: [...path], idPath: [...idPath], nodeId: null, orphan: true };
}

/**
 * Remove ancestrais cobertos por descendentes selecionados (regra D3, spec §4.3).
 *
 * Roda na SERIALIZAÇÃO, não na marcação: o estado do checkbox continua sendo o que o
 * usuário clicou, e a supressão é só uma projeção na hora de gerar a string. É isso que
 * faz `Cancelar` restaurar exatamente o que existia e desmarcar um filho devolver o pai
 * ao valor.
 *
 * A supressão vale apenas dentro do mesmo ramo: marcar uma GG e uma gerência de outra GG
 * não suprime nada.
 */
export function suppressAncestors(selected: AreaNode[]): AreaNode[] {
  const unique = new Map<string, AreaNode>();
  for (const node of selected) unique.set(node.id, node);

  const covered = new Set<string>();
  for (const node of unique.values()) {
    // idPath termina no próprio nó — os ancestrais são todos os índices anteriores.
    for (let i = 0; i < node.idPath.length - 1; i++) {
      const ancestorId = node.idPath[i];
      if (unique.has(ancestorId)) covered.add(ancestorId);
    }
  }

  return [...unique.values()].filter((node) => !covered.has(node.id));
}

/**
 * Chave de comparação de parentesco entre duas entradas. Entradas com GUID completo se
 * comparam por GUID; as demais (órfãs resolvidas só por nome) caem para o nome.
 */
function ancestryKeys(entry: SelectionEntry): { key: string; prefixes: string[] } {
  const useIds = entry.idPath.length > 0 && entry.idPath.length === entry.path.length;
  const parts = useIds ? entry.idPath : entry.path;
  const keyOf = useIds ? idPathKeyOf : pathKeyOf;
  const scope = useIds ? "id" : "name";
  const prefixes: string[] = [];
  for (let i = 1; i < parts.length; i++) {
    prefixes.push(scope + KEY_SEP + keyOf(parts.slice(0, i)));
  }
  return { key: scope + KEY_SEP + keyOf(parts), prefixes };
}

/** Mesma regra de {@link suppressAncestors}, aplicada a entradas (inclui órfãs). */
export function suppressAncestorEntries(entries: SelectionEntry[]): SelectionEntry[] {
  const keyed = entries.map((entry) => ({ entry, ...ancestryKeys(entry) }));
  const present = new Set(keyed.map((item) => item.key));
  const covered = new Set<string>();
  for (const item of keyed) {
    for (const prefix of item.prefixes) {
      if (present.has(prefix)) covered.add(prefix);
    }
  }
  return keyed.filter((item) => !covered.has(item.key)).map((item) => item.entry);
}

/**
 * Dedup + ordem determinística, SEM supressão. É o que se aplica ao ler o valor gravado:
 * se um fluxo gravou pai e filho no mesmo ramo, os dois continuam marcados na UI (o pai
 * aparece como implícito) — a supressão só entra na hora de gravar de volta.
 */
export function dedupeAndSort(entries: SelectionEntry[]): SelectionEntry[] {
  const unique = new Map<string, SelectionEntry>();
  for (const entry of entries) {
    if (entry.path.length === 0 && entry.idPath.length === 0) continue;
    unique.set(ancestryKeys(entry).key, entry);
  }
  return [...unique.values()].sort(comparePath);
}

/**
 * Projeção final antes de gravar: dedup, supressão de ancestral e ordem determinística.
 * A ordem fixa é o que garante que reabrir e salvar sem mudar nada produza a mesma string
 * (spec §4.4).
 */
export function projectForCommit(entries: SelectionEntry[]): SelectionEntry[] {
  return suppressAncestorEntries(dedupeAndSort(entries)).sort(comparePath);
}

/**
 * Monta a projeção de commit a partir do buffer da UI: nós marcados + órfãs preservadas.
 */
export function buildEntries(selected: AreaNode[], orphans: SelectionEntry[]): SelectionEntry[] {
  return projectForCommit([...suppressAncestors(selected).map(entryFromNode), ...orphans]);
}
