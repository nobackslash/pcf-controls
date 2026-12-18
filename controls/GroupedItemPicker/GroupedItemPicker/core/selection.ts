import { compareNames } from "./text";
import type { Catalog, GroupMode, Item } from "./types";

/**
 * Escolha em edição na janela. Só vira gravação no OK, para que cada clique não dispare
 * uma ida ao servidor.
 */
export interface SelectionBuffer {
  selectedIds: Set<string>;
  /** Grupo cujos itens estão na lista. */
  activeGroupId: string | null;
}

/** Grupos que têm algum item marcado, na ordem do catálogo. */
export function groupsInSelection(selectedIds: Set<string>, catalog: Catalog): string[] {
  const ids = new Set<string>();
  for (const id of selectedIds) {
    const item = catalog.itemsById.get(id);
    if (item) ids.add(item.groupId);
  }
  return catalog.groups.map((m) => m.id).filter((id) => ids.has(id));
}

/** Abre a janela com a escolha gravada e o primeiro grupo dela em foco. */
export function initialBuffer(selectedIds: Iterable<string>, catalog: Catalog): SelectionBuffer {
  const ids = new Set(selectedIds);
  const [first] = groupsInSelection(ids, catalog);
  return { selectedIds: ids, activeGroupId: first ?? null };
}

/** Quantos itens marcados seriam perdidos ao trocar para `groupId` no modo `single`. */
export function lossOnSwitch(
  buffer: SelectionBuffer,
  groupId: string,
  catalog: Catalog,
): Item[] {
  const lost: Item[] = [];
  for (const id of buffer.selectedIds) {
    const item = catalog.itemsById.get(id);
    if (item && item.groupId !== groupId) lost.push(item);
  }
  return lost.sort((a, b) => compareNames(a.name, b.name));
}

/**
 * Troca o grupo em foco. No modo `single`, os itens de outros grupos saem da
 * escolha. A tela pede confirmação antes de chamar isto quando há perda (`lossOnSwitch`).
 */
export function switchGroup(
  buffer: SelectionBuffer,
  groupId: string,
  mode: GroupMode,
  catalog: Catalog,
): SelectionBuffer {
  if (mode === "multiple") return { ...buffer, activeGroupId: groupId };
  const selectedIds = new Set<string>();
  for (const id of buffer.selectedIds) {
    if (catalog.itemsById.get(id)?.groupId === groupId) selectedIds.add(id);
  }
  return { selectedIds, activeGroupId: groupId };
}

export function toggleItem(
  buffer: SelectionBuffer,
  itemId: string,
  checked: boolean,
): SelectionBuffer {
  const selectedIds = new Set(buffer.selectedIds);
  if (checked) selectedIds.add(itemId);
  else selectedIds.delete(itemId);
  return { ...buffer, selectedIds };
}

/** Marca ou desmarca de uma vez os itens visíveis (respeita a busca). */
export function setMany(
  buffer: SelectionBuffer,
  itemIds: string[],
  checked: boolean,
): SelectionBuffer {
  const selectedIds = new Set(buffer.selectedIds);
  for (const id of itemIds) {
    if (checked) selectedIds.add(id);
    else selectedIds.delete(id);
  }
  return { ...buffer, selectedIds };
}

export interface SelectionDiff {
  add: string[];
  remove: string[];
}

/** O que associar e desassociar para sair de `current` e chegar em `desired`. */
export function diffSelection(current: Iterable<string>, desired: Iterable<string>): SelectionDiff {
  const from = new Set(current);
  const to = new Set(desired);
  return {
    add: Array.from(to).filter((id) => !from.has(id)).sort(),
    remove: Array.from(from).filter((id) => !to.has(id)).sort(),
  };
}

export function sameSelection(a: Iterable<string>, b: Iterable<string>): boolean {
  const diff = diffSelection(a, b);
  return diff.add.length === 0 && diff.remove.length === 0;
}

/** Itens marcados, separados por grupo, na ordem do catálogo. */
export function groupSelection(
  selectedIds: Iterable<string>,
  catalog: Catalog,
): { groupId: string; groupName: string; active: boolean; items: Item[] }[] {
  const ids = new Set(selectedIds);
  const groups = [];
  for (const group of catalog.groups) {
    const items = (catalog.itemsByGroup.get(group.id) ?? []).filter((p) =>
      ids.has(p.id),
    );
    if (items.length > 0) {
      groups.push({
        groupId: group.id,
        groupName: group.name,
        active: group.active,
        items,
      });
    }
  }
  return groups;
}
