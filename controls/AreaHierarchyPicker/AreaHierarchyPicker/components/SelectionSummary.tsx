import * as React from "react";
import { Icon, TooltipHost } from "@fluentui/react";
import { PATH_SEP } from "../core/constants";
import type { SelectionEntry } from "../core/types";

export interface SelectionSummaryProps {
  entries: SelectionEntry[];
  /** Quantos chips mostrar antes de resumir o resto em "+N". */
  maxChips?: number;
  onRemove?: (entry: SelectionEntry) => void;
}

const ORPHAN_TOOLTIP = "Área não encontrada na taxonomia atual. Valor preservado como estava.";

/** Resumo do estado fechado: chips com o último segmento e o caminho completo no tooltip. */
export const SelectionSummary: React.FC<SelectionSummaryProps> = ({
  entries,
  maxChips = 6,
  onRemove,
}) => {
  if (entries.length === 0) {
    return <span className="ahp-summary__empty">Nenhuma área selecionada</span>;
  }

  const shown = entries.slice(0, maxChips);
  const rest = entries.length - shown.length;

  return (
    <div className="ahp-summary">
      {shown.map((entry) => (
        <TooltipHost
          key={(entry.nodeId ?? "orphan") + ":" + entry.path.join(PATH_SEP)}
          content={entry.orphan ? ORPHAN_TOOLTIP + " " + entry.path.join(" > ") : entry.path.join(" > ")}
        >
          <span className={"ahp-chip" + (entry.orphan ? " ahp-chip--orphan" : "")}>
            {entry.orphan ? <Icon iconName="Warning" className="ahp-chip__icon" /> : null}
            <span className="ahp-chip__text">{entry.path[entry.path.length - 1]}</span>
            {onRemove ? (
              <button
                type="button"
                className="ahp-chip__remove"
                aria-label={"Remover " + entry.path.join(" > ")}
                onClick={() => onRemove(entry)}
              >
                <Icon iconName="Cancel" />
              </button>
            ) : null}
          </span>
        </TooltipHost>
      ))}
      {rest > 0 ? <span className="ahp-chip ahp-chip--more">{"+" + rest}</span> : null}
    </div>
  );
};
