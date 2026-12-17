import { buildTree } from "../AreaHierarchyPicker/core/tree";
import type { RawRecord, TreeData } from "../AreaHierarchyPicker/core/types";

/** GUIDs legíveis, no formato certo, para facilitar a leitura das falhas. */
export const ID = {
  comercial: "11111111-1111-1111-1111-000000000001",
  operacoes: "11111111-1111-1111-1111-000000000002",
  clientesDiretos: "22222222-2222-2222-2222-000000000001",
  servicos: "22222222-2222-2222-2222-000000000002",
  logistica: "22222222-2222-2222-2222-000000000003",
  sul: "33333333-3333-3333-3333-000000000001",
  norte: "33333333-3333-3333-3333-000000000002",
  transporte: "33333333-3333-3333-3333-000000000003",
};

export const NAME = {
  comercial: "Dir. Comercial",
  operacoes: "Dir. Operações",
  clientesDiretos: "GG Clientes Diretos",
  servicos: "GG Serviços",
  logistica: "GG Logística",
  sul: "Ger Contas - Equipe Sul",
  norte: "Ger Contas - Equipe Norte",
  transporte: "Ger Transporte",
};

export const level1: RawRecord[] = [
  { id: ID.comercial, name: NAME.comercial, parentId: null },
  { id: ID.operacoes, name: NAME.operacoes, parentId: null },
];

export const level2: RawRecord[] = [
  { id: ID.clientesDiretos, name: NAME.clientesDiretos, parentId: ID.comercial },
  { id: ID.servicos, name: NAME.servicos, parentId: ID.comercial },
  { id: ID.logistica, name: NAME.logistica, parentId: ID.operacoes },
];

export const level3: RawRecord[] = [
  { id: ID.sul, name: NAME.sul, parentId: ID.clientesDiretos },
  { id: ID.norte, name: NAME.norte, parentId: ID.clientesDiretos },
  { id: ID.transporte, name: NAME.transporte, parentId: ID.servicos },
];

export function sampleTree(): TreeData {
  return buildTree(level1, level2, level3);
}

/** Atalho: pega o nó pelo GUID, com erro claro se o fixture estiver errado. */
export function node(tree: TreeData, id: string) {
  const found = tree.byId.get(id);
  if (!found) throw new Error("nó ausente no fixture: " + id);
  return found;
}
