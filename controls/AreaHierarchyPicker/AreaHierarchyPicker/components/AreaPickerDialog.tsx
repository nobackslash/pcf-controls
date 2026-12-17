import * as React from "react";
import {
  DefaultButton,
  Dialog,
  DialogFooter,
  DialogType,
  IconButton,
  MessageBar,
  MessageBarType,
  PrimaryButton,
  SearchBox,
  Spinner,
  SpinnerSize,
} from "@fluentui/react";
import { searchTree } from "../core/search";
import type { AreaNode, SelectionMode, TreeData } from "../core/types";
import { AreaTreeNode } from "./AreaTreeNode";
import { computeCovered, expandedForSelection, type SelectionBuffer } from "./buffer";

/** Título quando a propriedade `dialogTitle` não foi preenchida no form. */
const DEFAULT_TITLE = "Selecionar áreas";

/** Acima disso a lista renderizada fica pesada — ver caso B12 (virtualizar). */
const LARGE_TREE_THRESHOLD = 2000;

export interface AreaPickerDialogProps {
  tree: TreeData | null;
  loading: boolean;
  error: string | null;
  buffer: SelectionBuffer;
  mode: SelectionMode;
  title: string;
  /** Mensagem que impede o commit (caso B7, valor maior que a coluna). */
  commitError: string | null;
  onToggle: (node: AreaNode, checked: boolean) => void;
  onRefresh: () => void;
  onOk: () => void;
  onCancel: () => void;
}

export const AreaPickerDialog: React.FC<AreaPickerDialogProps> = (props) => {
  const { tree, loading, error, buffer, mode } = props;
  const selectionCount = buffer.selectedIds.size + buffer.orphans.length;
  const title = props.title.trim() || DEFAULT_TITLE;
  const [query, setQuery] = React.useState("");
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set());
  const seededFor = React.useRef<TreeData | null>(null);

  // Ancestrais dos nós marcados abrem sozinhos, uma vez por árvore carregada.
  React.useEffect(() => {
    if (!tree || seededFor.current === tree) return;
    seededFor.current = tree;
    setExpanded(expandedForSelection(buffer.selectedIds, tree));
  }, [tree, buffer.selectedIds]);

  const search = React.useMemo(
    () => searchTree(tree ? tree.roots : [], query),
    [tree, query],
  );
  const covered = React.useMemo(
    () => (tree ? computeCovered(buffer.selectedIds, tree) : new Set<string>()),
    [tree, buffer.selectedIds],
  );

  const onExpand = React.useCallback((id: string, open: boolean) => {
    setExpanded((current) => {
      const next = new Set(current);
      if (open) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  // Durante a busca, os ancestrais dos casamentos entram expandidos sem alterar o estado
  // manual do usuário — ao limpar a busca, a árvore volta como ele deixou.
  const effectiveExpanded = React.useMemo(() => {
    if (!search.active) return expanded;
    const next = new Set(expanded);
    for (const id of search.expand) next.add(id);
    return next;
  }, [expanded, search]);

  return (
    <Dialog
      hidden={false}
      onDismiss={props.onCancel}
      minWidth={520}
      maxWidth={720}
      dialogContentProps={{ type: DialogType.normal, title }}
      modalProps={{ isBlocking: true, className: "ahp-dialog" }}
    >
      <div className="ahp-dialog__toolbar">
        <SearchBox
          className="ahp-search"
          placeholder="Buscar área"
          value={query}
          onChange={(_, value) => setQuery(value ?? "")}
          onClear={() => setQuery("")}
          disabled={!tree}
        />
        <IconButton
          iconProps={{ iconName: "Refresh" }}
          ariaLabel="Atualizar a lista de áreas"
          title="Atualizar a lista de áreas"
          disabled={loading}
          onClick={props.onRefresh}
        />
      </div>

      {error ? (
        <MessageBar
          messageBarType={MessageBarType.error}
          actions={<DefaultButton onClick={props.onRefresh}>Tentar de novo</DefaultButton>}
        >
          {error}
        </MessageBar>
      ) : null}

      {tree && tree.separatorViolations.length > 0 ? (
        <MessageBar messageBarType={MessageBarType.severeWarning}>
          {tree.separatorViolations.length +
            " área(s) têm `_` ou `|` no nome e corrompem o valor gravado. " +
            "Corrija o cadastro antes de usar o seletor."}
        </MessageBar>
      ) : null}

      {tree && tree.unlinked.length > 0 ? (
        <MessageBar messageBarType={MessageBarType.warning}>
          {tree.unlinked.length +
            " área(s) estão fora da árvore por não terem o vínculo com o nível acima preenchido."}
        </MessageBar>
      ) : null}

      {tree && tree.nodeCount > LARGE_TREE_THRESHOLD ? (
        <MessageBar messageBarType={MessageBarType.info}>
          {"Taxonomia grande (" + tree.nodeCount + " áreas). Use a busca para filtrar."}
        </MessageBar>
      ) : null}

      {mode === "single" && selectionCount > 1 ? (
        <MessageBar messageBarType={MessageBarType.warning}>
          {"Este registro tem " +
            selectionCount +
            " áreas gravadas, mas o controle está configurado para uma área só. " +
            "Escolher uma área substitui todas."}
        </MessageBar>
      ) : null}

      {props.commitError ? (
        <MessageBar messageBarType={MessageBarType.error}>{props.commitError}</MessageBar>
      ) : null}

      {loading ? (
        <div className="ahp-tree__loading">
          <Spinner size={SpinnerSize.small} label="Carregando áreas..." labelPosition="right" />
        </div>
      ) : null}

      <div
        className="ahp-tree"
        role="tree"
        aria-label={title}
        aria-multiselectable={mode === "multiple"}
      >
        {tree
          ? tree.roots.map((root) => (
              <AreaTreeNode
                key={root.id}
                node={root}
                depth={0}
                mode={mode}
                selectedIds={buffer.selectedIds}
                coveredIds={covered}
                expandedIds={effectiveExpanded}
                visibleIds={search.active ? search.visible : null}
                disabled={false}
                onToggle={props.onToggle}
                onExpand={onExpand}
              />
            ))
          : null}
        {tree && search.active && search.matchCount === 0 ? (
          <div className="ahp-tree__empty">Nenhuma área encontrada para "{query}".</div>
        ) : null}
        {tree && tree.roots.length === 0 && !loading && !error ? (
          <div className="ahp-tree__empty">Nenhuma área ativa encontrada.</div>
        ) : null}
      </div>

      <DialogFooter>
        <PrimaryButton onClick={props.onOk} disabled={!tree}>
          OK
        </PrimaryButton>
        <DefaultButton onClick={props.onCancel}>Cancelar</DefaultButton>
      </DialogFooter>
    </Dialog>
  );
};
