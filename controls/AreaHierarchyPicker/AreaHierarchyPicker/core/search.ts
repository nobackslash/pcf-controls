import { normalize } from "./normalize";
import type { AreaNode } from "./types";

export interface SearchResult {
  /** Nós que devem ficar visíveis. Vazio + `active === false` significa "mostrar tudo". */
  visible: Set<string>;
  /** Nós que devem estar expandidos para revelar os casamentos. */
  expand: Set<string>;
  active: boolean;
  matchCount: number;
}

const EMPTY: SearchResult = {
  visible: new Set(),
  expand: new Set(),
  active: false,
  matchCount: 0,
};

/**
 * Filtra a árvore por nome, em qualquer nível, sem acento e sem caixa (spec §5.2).
 *
 * Um nó que casa fica visível junto com seus ancestrais — que são expandidos automaticamente
 * — e com seus descendentes, para que dê para marcar uma gerência a partir de uma busca pela
 * gerência geral.
 */
export function searchTree(roots: AreaNode[], query: string): SearchResult {
  const term = normalize(query);
  if (term.length === 0) return EMPTY;

  const visible = new Set<string>();
  const expand = new Set<string>();
  let matchCount = 0;

  const walk = (node: AreaNode, ancestors: AreaNode[], insideMatch: boolean): void => {
    const isMatch = normalize(node.name).includes(term);
    if (isMatch) matchCount++;

    if (isMatch || insideMatch) {
      visible.add(node.id);
      for (const ancestor of ancestors) {
        visible.add(ancestor.id);
        expand.add(ancestor.id);
      }
    }

    const nextAncestors = [...ancestors, node];
    for (const child of node.children) walk(child, nextAncestors, insideMatch || isMatch);
  };

  for (const root of roots) walk(root, [], false);

  return { visible, expand, active: true, matchCount };
}
