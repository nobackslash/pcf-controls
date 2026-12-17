import { normalizeGuid, stripBraces } from "./guid";

/** Registro do formulário em que a subgrade está. */
export interface ParentContext {
  entityTypeName: string;
  entityId: string;
  entityRecordName: string;
}

interface ContextInfo {
  entityId?: string;
  entityTypeName?: string;
  entityRecordName?: string;
}

interface PageInput {
  pageType?: string;
  entityName?: string;
  entityId?: string;
}

interface FilterLike {
  conditions?: { attributeName?: string; value?: unknown }[];
  filters?: FilterLike[];
}

function fromContextInfo(info?: ContextInfo): ParentContext | undefined {
  if (!info?.entityId || !info.entityTypeName) return undefined;
  return {
    entityTypeName: info.entityTypeName,
    entityId: stripBraces(info.entityId),
    entityRecordName: info.entityRecordName ?? "",
  };
}

function fromPageInput(input?: PageInput): ParentContext | undefined {
  if (input?.pageType !== "entityrecord" || !input.entityName || !input.entityId) return undefined;
  return {
    entityTypeName: input.entityName,
    entityId: stripBraces(input.entityId),
    entityRecordName: "",
  };
}

function fromQueryString(search: string): ParentContext | undefined {
  const params = new URLSearchParams(search);
  const entityTypeName = params.get("etn");
  const id = params.get("id");
  if (!entityTypeName || !id) return undefined;
  return { entityTypeName, entityId: stripBraces(id), entityRecordName: "" };
}

function readPageInput(): PageInput | undefined {
  try {
    const xrm = (
      window as unknown as {
        Xrm?: { Utility?: { getPageContext?: () => { input?: PageInput } } };
      }
    ).Xrm;
    return xrm?.Utility?.getPageContext?.()?.input;
  } catch {
    return undefined;
  }
}

/** Resolve o registro pai: contexto do controle, depois Xrm, depois a URL. */
export function resolveParentContext(mode: ComponentFramework.Mode): ParentContext | undefined {
  const { contextInfo } = mode as unknown as { contextInfo?: ContextInfo };
  return (
    fromContextInfo(contextInfo) ??
    fromPageInput(readPageInput()) ??
    fromQueryString(window.location.search)
  );
}

/** Procura no filtro da exibição a coluna comparada com o GUID do pai. */
export function findLookupInFilter(
  filter: FilterLike | null | undefined,
  parentId: string
): string | undefined {
  if (!filter) return undefined;
  const target = normalizeGuid(parentId);

  for (const { attributeName, value } of filter.conditions ?? []) {
    const values: unknown[] = Array.isArray(value) ? value : [value];
    const matches = values.some((v) => typeof v === "string" && normalizeGuid(v) === target);
    if (matches && attributeName) return attributeName.toLowerCase();
  }

  for (const child of filter.filters ?? []) {
    const found = findLookupInFilter(child, parentId);
    if (found) return found;
  }
  return undefined;
}

/** Procura num registro da Web API o `_coluna_value` que aponta para o pai. */
export function findLookupInRecord(
  record: Record<string, unknown> | undefined,
  parentId: string
): string | undefined {
  const target = normalizeGuid(parentId);
  for (const [key, value] of Object.entries(record ?? {})) {
    const match = /^_(.+)_value$/.exec(key);
    if (match && typeof value === "string" && normalizeGuid(value) === target) {
      return match[1].toLowerCase();
    }
  }
  return undefined;
}

export interface NewRecordRequest {
  options: ComponentFramework.NavigationApi.EntityFormOptions;
  parameters?: Record<string, string>;
}

/** Monta a abertura da criação rápida já vinculada ao pai. */
export function buildNewRecordRequest(
  entityName: string,
  parent: ParentContext | undefined,
  lookupColumn: string
): NewRecordRequest {
  const options: ComponentFramework.NavigationApi.EntityFormOptions = {
    entityName,
    useQuickCreateForm: true,
  };
  if (!parent) return { options };

  const id = stripBraces(parent.entityId);
  options.createFromEntity = {
    entityType: parent.entityTypeName,
    id,
    name: parent.entityRecordName,
  };

  const column = lookupColumn.trim().toLowerCase();
  if (!column) return { options };

  return {
    options,
    parameters: {
      [column]: id,
      [`${column}name`]: parent.entityRecordName,
      [`${column}type`]: parent.entityTypeName,
    },
  };
}
