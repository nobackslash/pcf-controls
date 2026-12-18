import * as React from "react";
import { groupSelection } from "../core/selection";
import type { Catalog } from "../core/types";

export interface SelectionSummaryProps {
  selectedIds: string[];
  catalog: Catalog;
}

/** Itens escolhidos, separados por grupo, como aparecem no formulário. */
export const SelectionSummary: React.FC<SelectionSummaryProps> = (props) => {
  const groups = groupSelection(props.selectedIds, props.catalog);

  if (groups.length === 0) {
    return <div className="gip-summary__empty">Nenhum item selecionado</div>;
  }

  return (
    <div className="gip-summary">
      {groups.map((group) => (
        <div className="gip-group" key={group.groupId || "none"}>
          <div className="gip-group__title">
            {group.groupName}
            {group.active ? null : <span className="gip-tag">inativo</span>}
          </div>
          <div className="gip-chips">
            {group.items.map((item) => (
              <span
                key={item.id}
                className={"gip-chip" + (item.active ? "" : " gip-chip--inactive")}
                title={item.active ? item.name : item.name + " (inativo no cadastro)"}
              >
                {item.name}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};
