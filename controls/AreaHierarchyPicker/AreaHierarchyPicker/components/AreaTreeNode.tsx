import * as React from "react";
import { Checkbox, IconButton, TooltipHost } from "@fluentui/react";
import type { AreaNode, SelectionMode } from "../core/types";

export interface AreaTreeNodeProps {
  node: AreaNode;
  depth: number;
  mode: SelectionMode;
  selectedIds: Set<string>;
  /** Nós marcados que já estão cobertos por um descendente marcado (spec §4.3). */
  coveredIds: Set<string>;
  expandedIds: Set<string>;
  /** `null` quando não há busca ativa: nesse caso tudo é visível. */
  visibleIds: Set<string> | null;
  disabled: boolean;
  onToggle: (node: AreaNode, checked: boolean) => void;
  onExpand: (id: string, expanded: boolean) => void;
}

const COVERED_TOOLTIP = "Coberto por uma seleção mais específica — não será gravado.";

/**
 * Linha da árvore, recursiva. Um nó por linha: chevron e, conforme o modo, checkbox ou linha
 * clicável.
 *
 * Modo múltiplo: marcar um filho NÃO marca o pai — o checkbox reflete apenas a seleção própria
 * do nó (spec §5.2). O ancestral marcado que ficou coberto vira indeterminado + esmaecido, para
 * que a supressão não aconteça em silêncio.
 *
 * Modo único: sem checkbox. Clicar na linha escolhe a área; clicar de novo desmarca.
 */
export const AreaTreeNode: React.FC<AreaTreeNodeProps> = (props) => {
  const { node, depth, mode, selectedIds, coveredIds, expandedIds, visibleIds, disabled } = props;

  if (visibleIds && !visibleIds.has(node.id)) return null;

  const hasChildren = node.children.length > 0;
  const expanded = expandedIds.has(node.id);
  const checked = selectedIds.has(node.id);
  const single = mode === "single";
  const covered = !single && checked && coveredIds.has(node.id);

  let content: React.ReactNode;
  if (single) {
    content = (
      <button
        type="button"
        className={"ahp-node__select" + (checked ? " ahp-node__select--selected" : "")}
        aria-pressed={checked}
        disabled={disabled}
        onClick={() => props.onToggle(node, !checked)}
      >
        {node.name}
      </button>
    );
  } else {
    const checkbox = (
      <Checkbox
        className={"ahp-checkbox" + (covered ? " ahp-checkbox--covered" : "")}
        label={node.name}
        checked={checked}
        indeterminate={covered}
        disabled={disabled}
        onChange={(_, value) => props.onToggle(node, value === true)}
      />
    );
    content = covered ? <TooltipHost content={COVERED_TOOLTIP}>{checkbox}</TooltipHost> : checkbox;
  }

  return (
    <div
      className="ahp-node"
      role="treeitem"
      aria-selected={checked}
      aria-expanded={hasChildren ? expanded : undefined}
    >
      <div className="ahp-node__row" style={{ paddingLeft: depth * 20 }}>
        {hasChildren ? (
          <IconButton
            className="ahp-node__chevron"
            iconProps={{ iconName: expanded ? "ChevronDown" : "ChevronRight" }}
            ariaLabel={(expanded ? "Recolher " : "Expandir ") + node.name}
            onClick={() => props.onExpand(node.id, !expanded)}
          />
        ) : (
          <span className="ahp-node__chevron ahp-node__chevron--empty" />
        )}
        {content}
      </div>

      {hasChildren && expanded ? (
        <div role="group">
          {node.children.map((child) => (
            <AreaTreeNode {...props} key={child.id} node={child} depth={depth + 1} />
          ))}
        </div>
      ) : null}
    </div>
  );
};
