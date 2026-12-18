import * as React from "react";
import {
  Checkbox,
  DefaultButton,
  Dialog,
  DialogFooter,
  DialogType,
  Dropdown,
  Link,
  MessageBar,
  MessageBarType,
  PrimaryButton,
  SearchBox,
  Spinner,
  SpinnerSize,
  type IDropdownOption,
} from "@fluentui/react";
import { groupsInSelection, type SelectionBuffer } from "../core/selection";
import { normalizeSearch } from "../core/text";
import type { Catalog, GroupMode, Item } from "../core/types";

export interface PendingSwitch {
  groupId: string;
  groupName: string;
  lost: Item[];
}

export interface ItemPickerDialogProps {
  catalog: Catalog | null;
  mode: GroupMode;
  title: string;
  buffer: SelectionBuffer;
  loading: boolean;
  saving: boolean;
  error: string | null;
  pendingSwitch: PendingSwitch | null;
  onSelectGroup: (groupId: string) => void;
  onConfirmSwitch: () => void;
  onCancelSwitch: () => void;
  onToggle: (itemId: string, checked: boolean) => void;
  onSetMany: (itemIds: string[], checked: boolean) => void;
  onOk: () => void;
  onCancel: () => void;
}

function plural(count: number, one: string, many: string): string {
  return count + " " + (count === 1 ? one : many);
}

export const ItemPickerDialog: React.FC<ItemPickerDialogProps> = (props) => {
  const [query, setQuery] = React.useState("");
  const { catalog, buffer } = props;
  const activeId = buffer.activeGroupId;

  // A busca vale para um grupo; trocar de grupo começa do zero.
  React.useEffect(() => setQuery(""), [activeId]);

  const countByGroup = React.useMemo(() => {
    const counts = new Map<string, number>();
    if (!catalog) return counts;
    for (const id of buffer.selectedIds) {
      const item = catalog.itemsById.get(id);
      if (item) counts.set(item.groupId, (counts.get(item.groupId) ?? 0) + 1);
    }
    return counts;
  }, [catalog, buffer.selectedIds]);

  const options: IDropdownOption[] = React.useMemo(
    () =>
      (catalog?.groups ?? []).map((m) => {
        const count = countByGroup.get(m.id) ?? 0;
        return {
          key: m.id,
          text: m.name + (m.active ? "" : " (inativo)") + (count > 0 ? " · " + count : ""),
        };
      }),
    [catalog, countByGroup],
  );

  const items = React.useMemo(
    () => (catalog && activeId !== null ? catalog.itemsByGroup.get(activeId) ?? [] : []),
    [catalog, activeId],
  );

  const visible = React.useMemo(() => {
    const needle = normalizeSearch(query);
    return needle ? items.filter((p) => normalizeSearch(p.name).includes(needle)) : items;
  }, [items, query]);

  const mixed =
    props.mode === "single" && catalog
      ? groupsInSelection(buffer.selectedIds, catalog).length > 1
      : false;

  const busy = props.loading || props.saving;
  const total = buffer.selectedIds.size;
  const visibleIds = visible.map((p) => p.id);
  const allVisibleChecked = visible.length > 0 && visible.every((p) => buffer.selectedIds.has(p.id));

  return (
    <Dialog
      hidden={false}
      onDismiss={props.saving ? undefined : props.onCancel}
      minWidth={480}
      maxWidth={640}
      dialogContentProps={{ type: DialogType.normal, title: props.title }}
      modalProps={{ isBlocking: true, className: "gip-dialog" }}
    >
      {props.error ? (
        <MessageBar messageBarType={MessageBarType.error} isMultiline>
          {props.error}
        </MessageBar>
      ) : null}

      {mixed ? (
        <MessageBar messageBarType={MessageBarType.warning} isMultiline>
          Este registro tem itens de mais de um grupo. Ao trocar de grupo, ficam só os
          itens dele.
        </MessageBar>
      ) : null}

      <Dropdown
        label="Grupo"
        placeholder={catalog && catalog.groups.length === 0 ? "Nenhum grupo ativo" : "Escolha um grupo"}
        options={options}
        selectedKey={activeId}
        disabled={!catalog || busy || props.pendingSwitch !== null}
        onChange={(_, option) => {
          if (option) props.onSelectGroup(String(option.key));
        }}
      />

      {props.pendingSwitch ? (
        <MessageBar
          className="gip-confirm"
          messageBarType={MessageBarType.warning}
          isMultiline
          actions={
            <div>
              <PrimaryButton onClick={props.onConfirmSwitch}>Trocar</PrimaryButton>
              <DefaultButton onClick={props.onCancelSwitch}>Manter</DefaultButton>
            </div>
          }
        >
          Trocar para {props.pendingSwitch.groupName} desmarca{" "}
          {plural(props.pendingSwitch.lost.length, "item", "itens")}:{" "}
          {props.pendingSwitch.lost.map((p) => p.name).join(", ")}.
        </MessageBar>
      ) : null}

      {!catalog && props.loading ? (
        <Spinner className="gip-list__loading" size={SpinnerSize.medium} label="Carregando o cadastro" />
      ) : null}

      {catalog && activeId !== null && props.pendingSwitch === null ? (
        <div className="gip-items">
          <div className="gip-items__toolbar">
            <SearchBox
              className="gip-search"
              placeholder="Buscar item"
              value={query}
              onChange={(_, value) => setQuery(value ?? "")}
              disabled={busy || items.length === 0}
            />
            <Link
              disabled={busy || visible.length === 0}
              onClick={() => props.onSetMany(visibleIds, !allVisibleChecked)}
            >
              {allVisibleChecked ? "Desmarcar todos" : "Marcar todos"}
            </Link>
          </div>

          <div className="gip-list" role="group" aria-label="Itens do grupo">
            {items.length === 0 ? (
              <div className="gip-list__empty">Este grupo não tem itens ativos no cadastro.</div>
            ) : visible.length === 0 ? (
              <div className="gip-list__empty">Nenhum item encontrado para “{query}”.</div>
            ) : (
              visible.map((item) => (
                <Checkbox
                  key={item.id}
                  className="gip-item"
                  label={item.active ? item.name : item.name + " (inativo)"}
                  checked={buffer.selectedIds.has(item.id)}
                  disabled={busy}
                  onChange={(_, checked) => props.onToggle(item.id, Boolean(checked))}
                />
              ))
            )}
          </div>
        </div>
      ) : null}

      <DialogFooter>
        <span className="gip-footer__count">
          {props.saving ? (
            <Spinner size={SpinnerSize.small} label="Gravando" labelPosition="right" />
          ) : (
            plural(total, "item selecionado", "itens selecionados")
          )}
        </span>
        <PrimaryButton onClick={props.onOk} disabled={!catalog || busy || props.pendingSwitch !== null}>
          OK
        </PrimaryButton>
        <DefaultButton onClick={props.onCancel} disabled={props.saving}>
          Cancelar
        </DefaultButton>
      </DialogFooter>
    </Dialog>
  );
};
