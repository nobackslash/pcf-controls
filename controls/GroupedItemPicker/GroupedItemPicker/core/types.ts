/** Grupo do cadastro. `active: false` só aparece quando um registro já usa algum item dele. */
export interface Group {
  id: string;
  name: string;
  active: boolean;
}

/** Item do cadastro, sempre ligado a um grupo. */
export interface Item {
  id: string;
  name: string;
  /** GUID do grupo, ou `NO_GROUP` quando o lookup está vazio. */
  groupId: string;
  groupName: string;
  active: boolean;
}

/** Catálogo pronto para a tela: grupos ordenados e itens separados por grupo. */
export interface Catalog {
  groups: Group[];
  groupsById: Map<string, Group>;
  itemsByGroup: Map<string, Item[]>;
  itemsById: Map<string, Item>;
}

/** `single`: itens de um grupo só. `multiple`: de vários. */
export type GroupMode = "single" | "multiple";

/** Chave do grupo dos itens selecionados que perderam o grupo. */
export const NO_GROUP = "";
export const NO_GROUP_NAME = "(sem grupo)";
