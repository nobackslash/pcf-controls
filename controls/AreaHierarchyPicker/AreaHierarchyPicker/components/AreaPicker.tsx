import * as React from "react";
import { DefaultButton, MessageBar, MessageBarType } from "@fluentui/react";
import { describeError } from "../data/loadTree";
import { parse, splitEntries } from "../core/parse";
import { entryKey, serializeIds, serializeNames } from "../core/serialize";
import { buildEntries, orphanEntry } from "../core/selection";
import { emptyTree } from "../core/tree";
import type { AreaNode, SelectionEntry, SelectionMode, TreeData } from "../core/types";
import { AreaPickerDialog } from "./AreaPickerDialog";
import { SelectionSummary } from "./SelectionSummary";
import {
  EMPTY_BUFFER,
  applyToggle,
  bufferFromEntries,
  rehydrateBuffer,
  selectedNodes,
  type SelectionBuffer,
} from "./buffer";

export interface AreaPickerProps {
  /** Valor cru da coluna legível. */
  namesValue: string | null;
  /** Valor cru da coluna espelho; `null` quando ela não está mapeada no form. */
  idsValue: string | null;
  disabled: boolean;
  /** `false` quando a segurança de coluna esconde o valor (caso B8). */
  readable: boolean;
  /** MaxLength da coluna legível, para o bloqueio do caso B7. */
  maxLength: number;
  /** Várias áreas com checkbox, ou uma área só, sem checkbox. */
  mode: SelectionMode;
  /** Título da janela, vindo da configuração do form. Vazio usa o texto padrão. */
  title: string;
  loadTree: () => Promise<TreeData>;
  onCommit: (names: string | null, ids: string | null) => void;
}

/**
 * Raiz do controle: resumo no form + Dialog de seleção.
 *
 * A árvore é carregada no `init` (para resolver os caminhos salvos e renderizar o resumo) e
 * RECARREGADA a cada abertura do Dialog — áreas são criadas por outras telas do app, então um
 * snapshot do momento em que o form abriu envelhece rápido (spec §6.3).
 */
export const AreaPicker: React.FC<AreaPickerProps> = (props) => {
  const [tree, setTree] = React.useState<TreeData | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [open, setOpen] = React.useState(false);
  const [buffer, setBuffer] = React.useState<SelectionBuffer>(EMPTY_BUFFER);
  const [commitError, setCommitError] = React.useState<string | null>(null);

  const mounted = React.useRef(true);
  const bufferRef = React.useRef(buffer);
  bufferRef.current = buffer;
  const treeRef = React.useRef<TreeData | null>(tree);
  treeRef.current = tree;

  React.useEffect(() => {
    return () => {
      mounted.current = false;
    };
  }, []);

  /** @param keepBuffer recarga com o Dialog aberto: preserva a seleção casando por GUID. */
  const load = React.useCallback(
    async (keepBuffer: boolean) => {
      setLoading(true);
      setError(null);
      try {
        const loaded = await props.loadTree();
        if (!mounted.current) return loaded;
        setTree(loaded);
        if (keepBuffer) setBuffer(rehydrateBuffer(bufferRef.current, loaded, treeRef.current));
        return loaded;
      } catch (caught) {
        if (mounted.current) setError(describeError(caught));
        return null;
      } finally {
        if (mounted.current) setLoading(false);
      }
    },
    [props.loadTree],
  );

  React.useEffect(() => {
    // Uma carga só, no init. As recargas seguintes vêm da abertura do Dialog.
    void load(false);
  }, []);

  /** Seleção efetivamente gravada, resolvida contra a árvore atual. */
  const committed = React.useMemo(
    () => parse(props.namesValue, props.idsValue, tree ?? emptyTree()),
    [props.namesValue, props.idsValue, tree],
  );

  // Antes da árvore existir, o resumo mostra o texto gravado sem marcá-lo como órfão —
  // "não sei ainda" é diferente de "não existe".
  const summaryEntries: SelectionEntry[] = React.useMemo(
    () =>
      tree
        ? committed
        : splitEntries(props.namesValue).map((path) => ({
            ...orphanEntry(path),
            orphan: false,
          })),
    [tree, committed, props.namesValue],
  );

  const openDialog = React.useCallback(() => {
    setBuffer(bufferFromEntries(committed));
    setCommitError(null);
    setOpen(true);
    void load(true);
  }, [committed, load]);

  const onToggle = React.useCallback(
    (node: AreaNode, checked: boolean) => {
      setCommitError(null);
      setBuffer((current) => applyToggle(current, node, checked, props.mode));
    },
    [props.mode],
  );

  const onOk = React.useCallback(() => {
    const current = bufferRef.current;
    const entries = buildEntries(selectedNodes(current.selectedIds, tree ?? emptyTree()), current.orphans);
    const names = serializeNames(entries);
    const ids = serializeIds(entries);

    // B7: truncar corromperia o último caminho, então o OK é bloqueado.
    if (names && names.length > props.maxLength) {
      setCommitError(
        "A seleção tem " +
          names.length +
          " caracteres e a coluna aceita " +
          props.maxLength +
          ". Remova " +
          (names.length - props.maxLength) +
          " caracteres em seleções para continuar.",
      );
      return;
    }

    props.onCommit(names, ids);
    setOpen(false);
  }, [tree, props.maxLength, props.onCommit]);

  const onCancel = React.useCallback(() => {
    setBuffer(EMPTY_BUFFER);
    setCommitError(null);
    setOpen(false);
  }, []);

  const removeEntry = React.useCallback(
    (entry: SelectionEntry) => {
      const target = entryKey(entry);
      const keep = committed.filter((item) => entryKey(item) !== target);
      props.onCommit(serializeNames(keep), serializeIds(keep));
    },
    [committed, props.onCommit],
  );

  if (!props.readable) {
    return (
      <MessageBar messageBarType={MessageBarType.info}>
        Você não tem permissão para ver este campo.
      </MessageBar>
    );
  }

  return (
    <div className="ahp-root">
      {error && !open ? (
        <MessageBar
          messageBarType={MessageBarType.error}
          actions={<DefaultButton onClick={() => void load(false)}>Tentar de novo</DefaultButton>}
        >
          {error}
        </MessageBar>
      ) : null}

      <SelectionSummaryBlock
        entries={summaryEntries}
        disabled={props.disabled}
        onOpen={openDialog}
        onRemove={props.disabled ? undefined : removeEntry}
      />

      {open ? (
        <AreaPickerDialog
          tree={tree}
          mode={props.mode}
          title={props.title}
          loading={loading}
          error={error}
          buffer={buffer}
          commitError={commitError}
          onToggle={onToggle}
          onRefresh={() => void load(true)}
          onOk={onOk}
          onCancel={onCancel}
        />
      ) : null}
    </div>
  );
};

interface SummaryBlockProps {
  entries: SelectionEntry[];
  disabled: boolean;
  onOpen: () => void;
  onRemove?: (entry: SelectionEntry) => void;
}

const SelectionSummaryBlock: React.FC<SummaryBlockProps> = (props) => {
  return (
    <div className="ahp-closed">
      <SelectionSummary entries={props.entries} onRemove={props.onRemove} />
      <DefaultButton
        className="ahp-open"
        iconProps={{ iconName: "Org" }}
        text="Selecionar áreas"
        disabled={props.disabled}
        onClick={props.onOpen}
      />
    </div>
  );
};
