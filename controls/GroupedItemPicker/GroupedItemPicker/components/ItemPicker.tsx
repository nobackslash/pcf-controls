import * as React from "react";
import { DefaultButton, MessageBar, MessageBarType, Spinner, SpinnerSize } from "@fluentui/react";
import {
  initialBuffer,
  lossOnSwitch,
  sameSelection,
  setMany,
  switchGroup,
  toggleItem,
  type SelectionBuffer,
} from "../core/selection";
import { formatSummary } from "../core/summary";
import type { GroupMode } from "../core/types";
import { describeError, type LoadResult, type PickerService, type RecordRef } from "../data/service";
import { ItemPickerDialog, type PendingSwitch } from "./ItemPickerDialog";
import { SelectionSummary } from "./SelectionSummary";

export interface ItemPickerProps {
  record: RecordRef | null;
  service: PickerService;
  mode: GroupMode;
  title: string;
  disabled: boolean;
  readable: boolean;
  /** Resumo gravado na coluna, mostrado enquanto a relação N:N carrega. */
  savedSummary: string | null;
  summaryAttribute: string | null;
  summaryMaxLength: number;
}

const EMPTY_BUFFER: SelectionBuffer = { selectedIds: new Set(), activeGroupId: null };
const DEFAULT_TITLE = "Selecionar itens";

/**
 * Raiz do controle: resumo no formulário e janela de escolha.
 *
 * A escolha fica na relação N:N, não na coluna do formulário. Por isso o OK grava direto no
 * servidor (associa, desassocia e atualiza o resumo) e o formulário não fica com alteração
 * pendente.
 */
export const ItemPicker: React.FC<ItemPickerProps> = (props) => {
  const [data, setData] = React.useState<LoadResult | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [open, setOpen] = React.useState(false);
  const [buffer, setBuffer] = React.useState<SelectionBuffer>(EMPTY_BUFFER);
  const [saving, setSaving] = React.useState(false);
  const [dialogError, setDialogError] = React.useState<string | null>(null);
  const [pendingSwitch, setPendingSwitch] = React.useState<PendingSwitch | null>(null);

  const mounted = React.useRef(true);
  React.useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );

  const recordKey = props.record ? props.record.entityName + ":" + props.record.id : "";
  const requestId = React.useRef(0);

  /** @param keepBuffer recarga com a janela aberta: tira da escolha o que sumiu do cadastro. */
  const load = React.useCallback(
    async (keepBuffer: boolean): Promise<LoadResult | null> => {
      const request = ++requestId.current;
      setLoading(true);
      setError(null);
      try {
        const loaded = await props.service.load(props.record);
        if (!mounted.current || request !== requestId.current) return null;
        setData(loaded);
        if (keepBuffer) {
          setBuffer((current) => {
            const selectedIds = new Set(
              Array.from(current.selectedIds).filter((id) => loaded.catalog.itemsById.has(id)),
            );
            const active =
              current.activeGroupId !== null &&
              loaded.catalog.groupsById.has(current.activeGroupId)
                ? current.activeGroupId
                : null;
            return { selectedIds, activeGroupId: active };
          });
        }
        return loaded;
      } catch (caught) {
        if (mounted.current && request === requestId.current) setError(describeError(caught));
        return null;
      } finally {
        if (mounted.current && request === requestId.current) setLoading(false);
      }
    },
    // recordKey cobre a troca de registro; o objeto record muda a cada updateView.
    [props.service, recordKey],
  );

  React.useEffect(() => {
    void load(false);
  }, [load]);

  const openDialog = React.useCallback(() => {
    setDialogError(null);
    setPendingSwitch(null);
    setBuffer(data ? initialBuffer(data.selectedIds, data.catalog) : EMPTY_BUFFER);
    setOpen(true);
    // O cadastro muda em outra tela do app; a janela sempre abre com ele atualizado.
    void load(true).then((loaded) => {
      if (loaded && !data) setBuffer(initialBuffer(loaded.selectedIds, loaded.catalog));
    });
  }, [data, load]);

  const onSelectGroup = React.useCallback(
    (groupId: string) => {
      if (!data) return;
      const lost = props.mode === "single" ? lossOnSwitch(buffer, groupId, data.catalog) : [];
      if (lost.length > 0) {
        setPendingSwitch({
          groupId,
          groupName: data.catalog.groupsById.get(groupId)?.name ?? "",
          lost,
        });
        return;
      }
      setBuffer(switchGroup(buffer, groupId, props.mode, data.catalog));
    },
    [data, buffer, props.mode],
  );

  const onConfirmSwitch = React.useCallback(() => {
    if (!data || !pendingSwitch) return;
    setBuffer(switchGroup(buffer, pendingSwitch.groupId, props.mode, data.catalog));
    setPendingSwitch(null);
  }, [data, buffer, pendingSwitch, props.mode]);

  const onOk = React.useCallback(async () => {
    if (!data || !props.record) return;
    const desired = Array.from(buffer.selectedIds);
    if (sameSelection(data.selectedIds, desired)) {
      setOpen(false);
      return;
    }

    setSaving(true);
    setDialogError(null);
    try {
      await props.service.save(props.record, desired, {
        attribute: props.summaryAttribute,
        value: formatSummary(desired, data.catalog, props.summaryMaxLength),
      });
      await load(false);
      if (mounted.current) setOpen(false);
    } catch (caught) {
      if (!mounted.current) return;
      // Parte pode ter sido gravada: recarrega para a tela mostrar o que está no servidor.
      setDialogError(
        describeError(caught) +
          " Confira a escolha abaixo, que foi recarregada do servidor, e tente de novo.",
      );
      const loaded = await load(false);
      if (loaded && mounted.current) setBuffer(initialBuffer(loaded.selectedIds, loaded.catalog));
    } finally {
      if (mounted.current) setSaving(false);
    }
  }, [data, buffer, props.record, props.service, props.summaryAttribute, props.summaryMaxLength, load]);

  if (!props.readable) {
    return (
      <MessageBar messageBarType={MessageBarType.info}>
        Você não tem permissão para ver este campo.
      </MessageBar>
    );
  }

  if (!props.record) {
    return (
      <MessageBar messageBarType={MessageBarType.info}>
        Salve o registro para escolher os itens.
      </MessageBar>
    );
  }

  return (
    <div className="gip-root">
      {error && !open ? (
        <MessageBar
          messageBarType={MessageBarType.error}
          isMultiline
          actions={<DefaultButton onClick={() => void load(false)}>Tentar de novo</DefaultButton>}
        >
          {error}
        </MessageBar>
      ) : null}

      <div className="gip-closed">
        {data ? (
          <SelectionSummary selectedIds={data.selectedIds} catalog={data.catalog} />
        ) : loading ? (
          <div className="gip-summary__loading">
            <Spinner size={SpinnerSize.small} />
            <span>{props.savedSummary ?? "Carregando"}</span>
          </div>
        ) : null}
        <DefaultButton
          className="gip-open"
          iconProps={{ iconName: "GroupedList" }}
          text={props.title || DEFAULT_TITLE}
          disabled={props.disabled || !data}
          onClick={openDialog}
        />
      </div>

      {open ? (
        <ItemPickerDialog
          catalog={data?.catalog ?? null}
          mode={props.mode}
          title={props.title || DEFAULT_TITLE}
          buffer={buffer}
          loading={loading}
          saving={saving}
          error={dialogError ?? (error && open ? error : null)}
          pendingSwitch={pendingSwitch}
          onSelectGroup={onSelectGroup}
          onConfirmSwitch={onConfirmSwitch}
          onCancelSwitch={() => setPendingSwitch(null)}
          onToggle={(id, checked) => setBuffer((b) => toggleItem(b, id, checked))}
          onSetMany={(ids, checked) => setBuffer((b) => setMany(b, ids, checked))}
          onOk={() => void onOk()}
          onCancel={() => {
            setOpen(false);
            setPendingSwitch(null);
            setDialogError(null);
          }}
        />
      ) : null}
    </div>
  );
};
