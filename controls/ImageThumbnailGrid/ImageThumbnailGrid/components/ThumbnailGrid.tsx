import {
  Checkbox,
  makeStyles,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableCellLayout,
  TableHeader,
  TableHeaderCell,
  TableRow,
  tokens,
  Toolbar,
  ToolbarButton,
} from "@fluentui/react-components";
import * as React from "react";
import {
  buildNewRecordRequest,
  findLookupInFilter,
  findLookupInRecord,
  ParentContext,
} from "../core/parent";

export type ImageShape = "round" | "rounded" | "square";

export interface ThumbnailGridProps {
  dataset: ComponentFramework.PropertyTypes.DataSet;
  webAPI: ComponentFramework.WebApi;
  navigation: ComponentFramework.Navigation;
  imageColumn: string;
  thumbnailSize: number;
  thumbnailMargin: number;
  imageShape: ImageShape;
  parentLookupColumn: string;
  parentContext?: ParentContext;
}

const BORDER_RADIUS: Record<ImageShape, string> = { round: "50%", rounded: "4px", square: "0" };

const useStyles = makeStyles({
  root: { width: "100%", overflowX: "auto" },
  thumbCell: { display: "flex", alignItems: "center", justifyContent: "flex-start" },
  placeholder: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: tokens.colorNeutralBackground3,
    color: tokens.colorNeutralForeground3,
    fontSize: tokens.fontSizeBase200,
  },
  clickable: { cursor: "pointer" },
  loadingRow: {
    display: "flex",
    alignItems: "center",
    columnGap: tokens.spacingHorizontalS,
    paddingTop: tokens.spacingVerticalM,
    paddingBottom: tokens.spacingVerticalM,
  },
  toolbar: { marginBottom: tokens.spacingVerticalS },
  selectCell: { width: "40px" },
});

export const ThumbnailGrid: React.FC<ThumbnailGridProps> = (props) => {
  const {
    dataset,
    webAPI,
    navigation,
    imageColumn,
    thumbnailSize,
    thumbnailMargin,
    imageShape,
    parentLookupColumn,
    parentContext,
  } = props;
  const styles = useStyles();

  // undefined = carregando; null = registro sem imagem
  const [imageUrls, setImageUrls] = React.useState<Record<string, string | null>>({});
  const [selected, setSelected] = React.useState<ReadonlySet<string>>(new Set<string>());
  const [deleting, setDeleting] = React.useState(false);
  const detectedLookup = React.useRef<string | null>(null);

  const entityName = dataset.getTargetEntityType();
  const recordIds = dataset.sortedRecordIds;
  const recordKey = recordIds.join(",");
  const allSelected = recordIds.length > 0 && selected.size === recordIds.length;
  const someSelected = selected.size > 0 && !allSelected;

  const columns = React.useMemo(
    () =>
      dataset.columns.filter((c) => c.name !== imageColumn).sort((a, b) => a.order - b.order),
    [dataset.columns, imageColumn]
  );

  // Descarta da seleção o que saiu da grade.
  React.useEffect(() => {
    setSelected((current) => {
      const valid = Array.from(current).filter((id) => recordIds.includes(id));
      return valid.length === current.size ? current : new Set(valid);
    });
  }, [recordKey]);

  // Busca a URL da miniatura só dos registros ainda não carregados.
  React.useEffect(() => {
    if (!imageColumn || dataset.loading) return undefined;
    const pending = recordIds.filter((id) => !(id in imageUrls));
    if (pending.length === 0) return undefined;

    let cancelled = false;
    const load = async () => {
      const urlColumn = `${imageColumn}_url`;
      const loaded = await Promise.all(
        pending.map(async (id): Promise<[string, string | null]> => {
          try {
            const record = await webAPI.retrieveRecord(entityName, id, `?$select=${urlColumn}`);
            const url: unknown = record[urlColumn];
            return [id, typeof url === "string" && url.length > 0 ? url : null];
          } catch {
            return [id, null];
          }
        })
      );
      if (cancelled) return;
      setImageUrls((current) => {
        const next = { ...current };
        loaded.forEach(([id, url]) => (next[id] = url));
        return next;
      });
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [entityName, imageColumn, recordKey, dataset.loading]);

  const toggleOne = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const toggleAll = () => setSelected(allSelected ? new Set<string>() : new Set(recordIds));

  /** Coluna configurada; senão, detecta pelo filtro da exibição ou por um registro existente. */
  const resolveLookupColumn = async (parent: ParentContext): Promise<string> => {
    const configured = parentLookupColumn.trim().toLowerCase();
    if (configured) return configured;
    if (detectedLookup.current !== null) return detectedLookup.current;

    let column: string | undefined;
    try {
      column = findLookupInFilter(dataset.filtering?.getFilter(), parent.entityId);
    } catch {
      // Filtro indisponível neste host: segue para a próxima tentativa.
    }
    if (!column && recordIds.length > 0) {
      try {
        const record = await webAPI.retrieveRecord(entityName, recordIds[0]);
        column = findLookupInRecord(record, parent.entityId);
      } catch {
        // Sem leitura do registro: abre a criação sem o vínculo preenchido.
      }
    }
    detectedLookup.current = column ?? "";
    return detectedLookup.current;
  };

  const createRecord = async () => {
    const lookup = parentContext ? await resolveLookupColumn(parentContext) : "";
    const { options, parameters } = buildNewRecordRequest(entityName, parentContext, lookup);
    try {
      const result = await navigation.openForm(options, parameters);
      if (result?.savedEntityReference) dataset.refresh();
    } catch (error) {
      console.info("[ImageThumbnailGrid] openForm não concluiu", error);
    }
  };

  const deleteSelected = async () => {
    const total = selected.size;
    if (total === 0) return;

    const answer = await navigation.openConfirmDialog({
      title: "Excluir registros",
      text:
        total === 1
          ? "Deseja excluir o registro selecionado? Esta ação não pode ser desfeita."
          : `Deseja excluir os ${total} registros selecionados? Esta ação não pode ser desfeita.`,
      confirmButtonLabel: "Excluir",
      cancelButtonLabel: "Cancelar",
    });
    if (!answer?.confirmed) return;

    setDeleting(true);
    try {
      const ids = Array.from(selected);
      const results = await Promise.all(
        ids.map((id) =>
          webAPI.deleteRecord(entityName, id).then(
            () => true,
            () => false
          )
        )
      );
      const deleted = ids.filter((_, i) => results[i]);
      setSelected((current) => new Set(Array.from(current).filter((id) => !deleted.includes(id))));
      setImageUrls((current) => {
        const next = { ...current };
        deleted.forEach((id) => delete next[id]);
        return next;
      });
      dataset.refresh();
    } finally {
      setDeleting(false);
    }
  };

  const renderThumbnail = (id: string) => {
    const url = imageUrls[id];
    if (url === undefined) return <Spinner size="extra-tiny" />;
    const box = {
      width: thumbnailSize,
      height: thumbnailSize,
      margin: thumbnailMargin,
      borderRadius: BORDER_RADIUS[imageShape] ?? BORDER_RADIUS.rounded,
    };
    return url ? (
      <img src={url} alt="" style={{ ...box, objectFit: "cover" }} />
    ) : (
      <div className={styles.placeholder} style={box}>
        —
      </div>
    );
  };

  return (
    <div className={styles.root}>
      <Toolbar className={styles.toolbar} aria-label="Ações">
        <ToolbarButton onClick={() => void createRecord()}>Novo</ToolbarButton>
        <ToolbarButton
          disabled={selected.size === 0 || deleting}
          onClick={() => void deleteSelected()}
        >
          {`Excluir (${selected.size})`}
        </ToolbarButton>
      </Toolbar>

      {dataset.loading ? (
        <div className={styles.loadingRow}>
          <Spinner size="tiny" /> Carregando...
        </div>
      ) : (
        <Table size="small" aria-label="Miniaturas">
          <TableHeader>
            <TableRow>
              <TableHeaderCell className={styles.selectCell}>
                <Checkbox
                  aria-label="Selecionar todos"
                  checked={allSelected ? true : someSelected ? "mixed" : false}
                  onChange={toggleAll}
                />
              </TableHeaderCell>
              <TableHeaderCell style={{ width: thumbnailSize + 2 * thumbnailMargin + 24 }}>
                Imagem
              </TableHeaderCell>
              {columns.map((column) => (
                <TableHeaderCell key={column.name}>{column.displayName}</TableHeaderCell>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {recordIds.map((id) => {
              const record = dataset.records[id];
              return (
                <TableRow key={id}>
                  <TableCell className={styles.selectCell}>
                    <Checkbox
                      aria-label="Selecionar registro"
                      checked={selected.has(id)}
                      onChange={() => toggleOne(id)}
                    />
                  </TableCell>
                  <TableCell>
                    <div className={styles.thumbCell}>{renderThumbnail(id)}</div>
                  </TableCell>
                  {columns.map((column, index) => (
                    <TableCell
                      key={column.name}
                      className={index === 0 ? styles.clickable : undefined}
                      onClick={
                        index === 0
                          ? () => dataset.openDatasetItem(record.getNamedReference())
                          : undefined
                      }
                    >
                      <TableCellLayout truncate>
                        {record.getFormattedValue(column.name)}
                      </TableCellLayout>
                    </TableCell>
                  ))}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </div>
  );
};
