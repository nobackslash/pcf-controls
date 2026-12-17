import { pathKeyOf } from "../core/normalize";
import { orphanEntry } from "../core/selection";
import type { AreaNode, SelectionEntry, SelectionMode, TreeData } from "../core/types";

/**
 * Buffer local do Dialog. Existe para que `notifyOutputChanged` só dispare no OK — sem ele o
 * form fica sujo no primeiro clique e cada marcação dispara um ciclo de `updateView`.
 */
export interface SelectionBuffer {
  selectedIds: Set<string>;
  /** Entradas que não resolveram contra a árvore; preservadas até remoção manual (§7.3). */
  orphans: SelectionEntry[];
}

export const EMPTY_BUFFER: SelectionBuffer = { selectedIds: new Set(), orphans: [] };

/** Constrói o buffer a partir das entradas já resolvidas contra a árvore. */
export function bufferFromEntries(entries: SelectionEntry[]): SelectionBuffer {
  const selectedIds = new Set<string>();
  const orphans: SelectionEntry[] = [];
  for (const entry of entries) {
    if (entry.nodeId) selectedIds.add(entry.nodeId);
    else orphans.push(entry);
  }
  return { selectedIds, orphans };
}

/**
 * Reaplica o buffer sobre uma árvore recém-carregada (spec §6.3): o casamento é por GUID, não
 * por posição. Órfãs que passaram a existir na taxonomia viram seleção normal; seleções cujo nó
 * sumiu da árvore (inativado, caso B4) viram órfãs, em vez de desaparecerem em silêncio.
 *
 * @param previous árvore de onde o buffer veio, usada só para recuperar o caminho de um nó que
 *                 sumiu. Sem ela, a seleção perdida não teria texto para preservar.
 */
export function rehydrateBuffer(
  buffer: SelectionBuffer,
  tree: TreeData,
  previous?: TreeData | null,
): SelectionBuffer {
  const selectedIds = new Set<string>();
  const orphans: SelectionEntry[] = [];

  for (const id of buffer.selectedIds) {
    const node = tree.byId.get(id);
    if (node) {
      selectedIds.add(node.id);
      continue;
    }
    const gone = previous?.byId.get(id);
    if (gone) orphans.push(orphanEntry(gone.path, gone.idPath));
  }

  for (const orphan of buffer.orphans) {
    const node =
      (orphan.idPath.length > 0
        ? tree.byId.get(orphan.idPath[orphan.idPath.length - 1])
        : undefined) ?? tree.byPathKey.get(pathKeyOf(orphan.path));
    if (node) selectedIds.add(node.id);
    else orphans.push(orphanEntry(orphan.path, orphan.idPath));
  }

  return { selectedIds, orphans };
}

/** Nós marcados cujo ramo já tem um descendente marcado (estado implícito, spec §4.3). */
export function computeCovered(selectedIds: Set<string>, tree: TreeData): Set<string> {
  const covered = new Set<string>();
  for (const id of selectedIds) {
    const node = tree.byId.get(id);
    if (!node) continue;
    for (let i = 0; i < node.idPath.length - 1; i++) {
      const ancestorId = node.idPath[i];
      if (selectedIds.has(ancestorId)) covered.add(ancestorId);
    }
  }
  return covered;
}

/** Ancestrais dos nós marcados — abertos ao carregar (spec §5.2). */
export function expandedForSelection(selectedIds: Set<string>, tree: TreeData): Set<string> {
  const expanded = new Set<string>();
  for (const id of selectedIds) {
    const node = tree.byId.get(id);
    if (!node) continue;
    for (let i = 0; i < node.idPath.length - 1; i++) expanded.add(node.idPath[i]);
  }
  return expanded;
}

/** Nós marcados, na ordem da árvore. */
export function selectedNodes(selectedIds: Set<string>, tree: TreeData): AreaNode[] {
  const nodes: AreaNode[] = [];
  for (const id of selectedIds) {
    const node = tree.byId.get(id);
    if (node) nodes.push(node);
  }
  return nodes;
}

/** Lê a propriedade de configuração. Qualquer coisa diferente de `single` é múltipla. */
export function toSelectionMode(raw: string | null | undefined): SelectionMode {
  return raw === "single" ? "single" : "multiple";
}

/**
 * Aplica um clique no buffer.
 *
 * No modo `single`, escolher uma área substitui tudo o que havia — inclusive órfãs e seleções
 * múltiplas gravadas antes de o controle mudar de modo. É uma troca feita pelo usuário, não um
 * descarte silencioso: enquanto ele não clica, o buffer continua com o valor original.
 */
export function applyToggle(
  buffer: SelectionBuffer,
  node: AreaNode,
  checked: boolean,
  mode: SelectionMode,
): SelectionBuffer {
  if (mode === "single" && checked) {
    return { selectedIds: new Set([node.id]), orphans: [] };
  }
  const selectedIds = new Set(buffer.selectedIds);
  if (checked) selectedIds.add(node.id);
  else selectedIds.delete(node.id);
  return { ...buffer, selectedIds };
}
