import { ENTRY_SEP, PATH_SEP } from "./constants";
import { idPathKeyOf, normalizeId, pathKeyOf } from "./normalize";
import { dedupeAndSort, entryFromNode, orphanEntry } from "./selection";
import type { AreaNode, SelectionEntry, TreeData } from "./types";

/**
 * Quebra a string em caminhos, de forma tolerante (caso B6): valor gravado por fluxo pode
 * vir com espaço em volta dos separadores e com entradas vazias.
 */
export function splitEntries(value: string | null | undefined): string[][] {
  if (!value) return [];
  return value
    .split(ENTRY_SEP)
    .map((path) =>
      path
        .split(PATH_SEP)
        .map((segment) => segment.trim())
        .filter((segment) => segment.length > 0),
    )
    .filter((path) => path.length > 0);
}

/**
 * Reidrata a seleção a partir das duas colunas (spec §7.2, §7.4, B14).
 *
 * Ordem de resolução:
 *  1. GUID — a coluna espelho é a fonte de verdade do controle. Resolveu, o nome vindo da
 *     coluna legível é ignorado e o caminho é reescrito canônico (é assim que rename se cura).
 *  2. Nome, com casamento tolerante (sem acento, sem caixa, sem espaço duplo).
 *  3. Órfã — preservada verbatim, nunca descartada e nunca "adivinhada" (§7.3).
 *
 * Quando as duas colunas têm a mesma contagem, o pareamento é posicional: o nome do índice
 * `i` só é usado se o GUID do índice `i` não resolver. Quando divergem em contagem (registro
 * antigo, gravação por fluxo, órfã sem GUID), cai para a união dos dois conjuntos — assim
 * nenhuma seleção some por desalinhamento.
 */
/**
 * Resolve um caminho de GUIDs pela FOLHA, não pelo caminho inteiro: o GUID da folha é o que
 * identifica o registro, e o caminho atual dele é o que a árvore disser. Assim a seleção
 * sobrevive tanto a um rename quanto a uma gerência movida para outra gerência geral (§7.1).
 * O casamento pelo caminho completo fica como reforço para quando a folha não existir mais.
 */
function resolveById(idPath: string[], tree: TreeData): AreaNode | undefined {
  const leaf = idPath[idPath.length - 1];
  return (
    tree.byId.get(normalizeId(leaf)) ?? tree.byIdPathKey.get(idPathKeyOf(idPath))
  );
}

export function parse(
  names: string | null,
  ids: string | null,
  tree: TreeData,
): SelectionEntry[] {
  const namePaths = splitEntries(names);
  const idPaths = splitEntries(ids);
  const entries: SelectionEntry[] = [];
  const consumedNameKeys = new Set<string>();
  const aligned = idPaths.length > 0 && idPaths.length === namePaths.length;

  for (let i = 0; i < idPaths.length; i++) {
    const idPath = idPaths[i];
    const node = resolveById(idPath, tree);
    const fallbackNames = aligned ? namePaths[i] : null;

    if (node) {
      entries.push(entryFromNode(node));
      if (fallbackNames) consumedNameKeys.add(pathKeyOf(fallbackNames));
      continue;
    }

    if (fallbackNames) {
      consumedNameKeys.add(pathKeyOf(fallbackNames));
      const byName = tree.byPathKey.get(pathKeyOf(fallbackNames));
      entries.push(byName ? entryFromNode(byName) : orphanEntry(fallbackNames, idPath));
      continue;
    }

    // Sem contraparte legível: preserva o caminho de GUIDs como órfã, para não apagar dado.
    entries.push(orphanEntry(idPath, idPath));
  }

  for (const namePath of namePaths) {
    const key = pathKeyOf(namePath);
    if (consumedNameKeys.has(key)) continue;
    consumedNameKeys.add(key);
    const node = tree.byPathKey.get(key);
    if (node) {
      if (entries.some((entry) => entry.nodeId === node.id)) continue;
      entries.push(entryFromNode(node));
    } else {
      entries.push(orphanEntry(namePath));
    }
  }

  return dedupeAndSort(entries);
}
