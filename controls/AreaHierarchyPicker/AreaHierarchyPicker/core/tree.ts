import { ENTRY_SEP, LOCALE, PATH_SEP } from "./constants";
import { idPathKeyOf, normalizeId, pathKeyOf } from "./normalize";
import type {
  AreaNode,
  Level,
  RawRecord,
  SeparatorViolation,
  TreeData,
  UnlinkedRecord,
} from "./types";

/** Árvore vazia — útil para renderizar antes da primeira carga terminar. */
export function emptyTree(): TreeData {
  return {
    roots: [],
    byId: new Map(),
    byPathKey: new Map(),
    byIdPathKey: new Map(),
    unlinked: [],
    separatorViolations: [],
    duplicatePathKeys: [],
    nodeCount: 0,
  };
}

function makeNode(record: RawRecord, level: Level, ancestor: AreaNode | null): AreaNode {
  const path = ancestor ? [...ancestor.path, record.name] : [record.name];
  const idPath = ancestor ? [...ancestor.idPath, record.id] : [record.id];
  return {
    id: normalizeId(record.id),
    name: record.name,
    level,
    parentId: ancestor ? ancestor.id : null,
    children: [],
    path,
    idPath: idPath.map(normalizeId),
    pathKey: pathKeyOf(path),
    idPathKey: idPathKeyOf(idPath),
  };
}

function byName(a: AreaNode, b: AreaNode): number {
  return a.name.localeCompare(b.name, LOCALE);
}

/**
 * Monta a árvore a partir dos três níveis já lidos (spec §6.2). Custo O(n).
 *
 * Nada é descartado em silêncio: registro sem pai vai para `unlinked` (B5), nome com
 * separador vai para `separatorViolations` (B1) e caminho por nome repetido vai para
 * `duplicatePathKeys` (B3).
 */
export function buildTree(level1: RawRecord[], level2: RawRecord[], level3: RawRecord[]): TreeData {
  const tree = emptyTree();
  const levels: RawRecord[][] = [level1, level2, level3];

  for (let i = 0; i < levels.length; i++) {
    const level = (i + 1) as Level;
    for (const record of levels[i]) {
      collectSeparatorViolations(record, level, tree.separatorViolations);

      const ancestor = level === 1 ? null : findParent(tree, record, level, tree.unlinked);
      if (level !== 1 && ancestor === null) continue;

      const node = makeNode(record, level, ancestor);
      if (ancestor) {
        ancestor.children.push(node);
      } else {
        tree.roots.push(node);
      }
      tree.byId.set(node.id, node);
      tree.byIdPathKey.set(node.idPathKey, node);

      if (tree.byPathKey.has(node.pathKey)) {
        tree.duplicatePathKeys.push(node.pathKey);
      } else {
        tree.byPathKey.set(node.pathKey, node);
      }
      tree.nodeCount++;
    }
  }

  tree.roots.sort(byName);
  for (const node of tree.byId.values()) node.children.sort(byName);

  return tree;
}

function findParent(
  tree: TreeData,
  record: RawRecord,
  level: Level,
  unlinked: UnlinkedRecord[],
): AreaNode | null {
  const parentId = record.parentId ? normalizeId(record.parentId) : null;
  const found = parentId ? tree.byId.get(parentId) ?? null : null;
  if (found && found.level === level - 1) return found;
  unlinked.push({ id: normalizeId(record.id), name: record.name, level, parentId });
  return null;
}

function collectSeparatorViolations(
  record: RawRecord,
  level: Level,
  out: SeparatorViolation[],
): void {
  for (const separator of [PATH_SEP, ENTRY_SEP]) {
    if (record.name.includes(separator)) {
      out.push({ id: normalizeId(record.id), name: record.name, level, separator });
    }
  }
}

/** Todos os nós, em pré-ordem. */
export function flatten(nodes: AreaNode[]): AreaNode[] {
  const out: AreaNode[] = [];
  const walk = (list: AreaNode[]): void => {
    for (const node of list) {
      out.push(node);
      walk(node.children);
    }
  };
  walk(nodes);
  return out;
}
