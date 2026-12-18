import { compareNames } from "./text";
import {
  NO_GROUP,
  NO_GROUP_NAME,
  type Catalog,
  type Group,
  type Item,
} from "./types";

/**
 * Monta o catálogo da tela a partir de três leituras:
 *
 * - grupos ativos;
 * - itens ativos;
 * - itens já ligados ao registro, ativos ou não.
 *
 * Um item ativo de um grupo inativo fica fora: quem mantém o cadastro inativou o grupo para
 * ele sumir da escolha. A exceção é o que o registro já usa. Esses itens continuam visíveis,
 * marcados como inativos, para que a escolha antiga não desapareça em silêncio.
 */
export function buildCatalog(
  activeGroups: Group[],
  activeItems: Item[],
  selectedItems: Item[],
): Catalog {
  const groupsById = new Map<string, Group>();
  for (const group of activeGroups) {
    groupsById.set(group.id, { ...group, active: true });
  }

  const itemsById = new Map<string, Item>();
  for (const item of activeItems) {
    const group = groupsById.get(item.groupId);
    if (!group) continue;
    itemsById.set(item.id, { ...item, groupName: group.name, active: true });
  }

  for (const item of selectedItems) {
    let group = groupsById.get(item.groupId);
    if (!group) {
      group = {
        id: item.groupId,
        name:
          item.groupId === NO_GROUP
            ? NO_GROUP_NAME
            : item.groupName || NO_GROUP_NAME,
        active: false,
      };
      groupsById.set(group.id, group);
    }
    // A leitura dos selecionados traz o estado real do item; a dos ativos, não.
    const known = itemsById.get(item.id);
    itemsById.set(item.id, {
      ...(known ?? item),
      groupName: group.name,
      active: known ? known.active && item.active : item.active,
    });
  }

  const itemsByGroup = new Map<string, Item[]>();
  for (const item of itemsById.values()) {
    const list = itemsByGroup.get(item.groupId) ?? [];
    list.push(item);
    itemsByGroup.set(item.groupId, list);
  }
  for (const list of itemsByGroup.values()) {
    list.sort((a, b) => compareNames(a.name, b.name));
  }

  const groups = Array.from(groupsById.values()).sort((a, b) =>
    compareNames(a.name, b.name),
  );

  return { groups, groupsById, itemsByGroup, itemsById };
}

export function emptyCatalog(): Catalog {
  return buildCatalog([], [], []);
}
