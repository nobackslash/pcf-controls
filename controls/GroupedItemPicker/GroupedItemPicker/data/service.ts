import { buildCatalog } from "../core/catalog";
import { resolveConfig, type PickerConfig, type RawConfig } from "../core/config";
import { diffSelection } from "../core/selection";
import { normalizeGuid } from "../core/text";
import type { Catalog, Group, Item } from "../core/types";
import { associate, disassociate, type FetchLike, type RelationshipTarget } from "./relationship";

/** Teto de páginas: 50 x 5000 registros. Guarda contra `nextLink` em laço. */
const MAX_PAGES = 50;
const FORMATTED = "@OData.Community.Display.V1.FormattedValue";

type WebApi = ComponentFramework.WebApi;
type Entity = ComponentFramework.WebApi.Entity;

/** O que o controle precisa saber de cada tabela. */
export interface EntityInfo {
  entitySetName: string;
  primaryId: string;
  primaryName: string;
}

interface RawMetadata {
  EntitySetName?: string;
  PrimaryIdAttribute?: string;
  PrimaryNameAttribute?: string;
}

export interface ServiceDeps {
  webAPI: WebApi;
  getEntityMetadata: (entityName: string) => Promise<unknown>;
  fetch: FetchLike;
  /** Endereço do ambiente. Vazio usa a origem da página. */
  clientUrl: string;
}

/** Registro do formulário em que o controle está. */
export interface RecordRef {
  entityName: string;
  id: string;
}

export interface LoadResult {
  catalog: Catalog;
  /** Itens ligados ao registro. Vazio quando o registro ainda não foi salvo. */
  selectedIds: string[];
}

export interface SummaryTarget {
  /** Nome lógico da coluna de resumo; `null` quando não se sabe (ex.: harness local). */
  attribute: string | null;
  value: string | null;
}

export interface PickerService {
  load(record: RecordRef | null): Promise<LoadResult>;
  save(record: RecordRef, desiredIds: string[], summary: SummaryTarget): Promise<void>;
}

/**
 * `nextLink` vem como URL absoluta. A API aceita a query relativa, com o `$skiptoken`.
 */
function toQuery(nextLink: string | undefined): string | undefined {
  if (!nextLink) return undefined;
  const index = nextLink.indexOf("?");
  return index >= 0 ? nextLink.slice(index) : nextLink;
}

/** Lê todas as páginas de uma consulta. */
export async function loadAll(webAPI: WebApi, entity: string, options: string): Promise<Entity[]> {
  const all: Entity[] = [];
  let query: string | undefined = options;
  for (let page = 0; page < MAX_PAGES && query; page++) {
    const response = await webAPI.retrieveMultipleRecords(entity, query);
    all.push(...response.entities);
    query = toQuery(response.nextLink);
  }
  return all;
}

export function describeError(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  const message = (error as { message?: unknown } | null)?.message;
  return typeof message === "string" ? message : "erro desconhecido";
}

async function withContext<T>(label: string, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    throw new Error(label + ": " + describeError(error));
  }
}

export function toEntityInfo(entityName: string, raw: unknown): EntityInfo {
  const meta = (raw ?? {}) as RawMetadata;
  if (!meta.EntitySetName) {
    throw new Error(
      "A tabela " + entityName + " não foi encontrada. Confira o nome lógico na configuração.",
    );
  }
  return {
    entitySetName: meta.EntitySetName,
    primaryId: meta.PrimaryIdAttribute || entityName + "id",
    primaryName: meta.PrimaryNameAttribute || "name",
  };
}

export function groupsQuery(info: EntityInfo): string {
  return (
    "?$select=" +
    info.primaryId +
    "," +
    info.primaryName +
    "&$filter=statecode eq 0&$orderby=" +
    info.primaryName +
    " asc"
  );
}

export function activeItemsQuery(info: EntityInfo, lookupValue: string): string {
  return (
    "?$select=" +
    [info.primaryId, info.primaryName, lookupValue].join(",") +
    "&$filter=statecode eq 0 and " +
    lookupValue +
    " ne null"
  );
}

/**
 * Itens ligados ao registro, ativos ou não. A propriedade de navegação de uma N:N tem o
 * nome do esquema da relação dos dois lados, então o filtro parte do item.
 */
export function selectedItemsQuery(
  info: EntityInfo,
  lookupValue: string,
  relationshipName: string,
  recordPrimaryId: string,
  recordId: string,
): string {
  return (
    "?$select=" +
    [info.primaryId, info.primaryName, lookupValue, "statecode"].join(",") +
    "&$filter=" +
    relationshipName +
    "/any(o:o/" +
    recordPrimaryId +
    " eq " +
    normalizeGuid(recordId) +
    ")"
  );
}

export function toGroup(entity: Entity, info: EntityInfo): Group {
  return {
    id: normalizeGuid(String(entity[info.primaryId] ?? "")),
    name: String(entity[info.primaryName] ?? ""),
    active: true,
  };
}

export function toItem(entity: Entity, info: EntityInfo, lookupValue: string): Item {
  const group = entity[lookupValue];
  const state = entity.statecode;
  return {
    id: normalizeGuid(String(entity[info.primaryId] ?? "")),
    name: String(entity[info.primaryName] ?? ""),
    groupId: group ? normalizeGuid(String(group)) : "",
    groupName: String(entity[lookupValue + FORMATTED] ?? ""),
    active: state === undefined || state === null || state === 0,
  };
}

export function createService(deps: ServiceDeps, raw: RawConfig): PickerService {
  const metadata = new Map<string, Promise<EntityInfo>>();

  function info(entityName: string): Promise<EntityInfo> {
    let cached = metadata.get(entityName);
    if (!cached) {
      cached = withContext("Falha ao ler a definição da tabela " + entityName, async () =>
        toEntityInfo(entityName, await deps.getEntityMetadata(entityName)),
      );
      // Erro não fica em cache: o "Tentar de novo" precisa poder consultar outra vez.
      cached.catch(() => metadata.delete(entityName));
      metadata.set(entityName, cached);
    }
    return cached;
  }

  async function loadSelected(
    config: PickerConfig,
    item: EntityInfo,
    record: RecordRef,
  ): Promise<Item[]> {
    const recordInfo = await info(record.entityName);
    const entities = await withContext("Falha ao ler os itens do registro", () =>
      loadAll(
        deps.webAPI,
        config.itemEntity,
        selectedItemsQuery(
          item,
          config.groupLookupValue,
          config.relationshipName,
          recordInfo.primaryId,
          record.id,
        ),
      ),
    );
    return entities.map((e) => toItem(e, item, config.groupLookupValue));
  }

  return {
    async load(record) {
      const config = resolveConfig(raw);
      const [groupInfo, itemInfo] = await Promise.all([
        info(config.groupEntity),
        info(config.itemEntity),
      ]);

      const [groups, items, selected] = await Promise.all([
        withContext("Falha ao ler a tabela " + config.groupEntity, () =>
          loadAll(deps.webAPI, config.groupEntity, groupsQuery(groupInfo)),
        ),
        withContext("Falha ao ler a tabela " + config.itemEntity, () =>
          loadAll(
            deps.webAPI,
            config.itemEntity,
            activeItemsQuery(itemInfo, config.groupLookupValue),
          ),
        ),
        record ? loadSelected(config, itemInfo, record) : Promise.resolve([]),
      ]);

      const catalog = buildCatalog(
        groups.map((e) => toGroup(e, groupInfo)),
        items.map((e) => toItem(e, itemInfo, config.groupLookupValue)),
        selected,
      );
      return { catalog, selectedIds: selected.map((p) => p.id) };
    },

    /**
     * Grava a escolha. Compara com o que está no servidor agora, e não com o que a tela abriu,
     * para não tentar associar de novo um item que outra pessoa já ligou.
     */
    async save(record, desiredIds, summary) {
      const config = resolveConfig(raw);
      const [itemInfo, recordInfo] = await Promise.all([
        info(config.itemEntity),
        info(record.entityName),
      ]);

      const current = await loadSelected(config, itemInfo, record);
      const diff = diffSelection(
        current.map((p) => p.id),
        desiredIds.map(normalizeGuid),
      );

      const target: RelationshipTarget = {
        clientUrl: deps.clientUrl,
        recordSet: recordInfo.entitySetName,
        recordId: normalizeGuid(record.id),
        relationshipName: config.relationshipName,
        itemSet: itemInfo.entitySetName,
      };

      for (const id of diff.remove) {
        await withContext("Falha ao remover um item", () => disassociate(deps.fetch, target, id));
      }
      for (const id of diff.add) {
        await withContext("Falha ao incluir um item", () => associate(deps.fetch, target, id));
      }

      if (summary.attribute) {
        await withContext("Os itens foram gravados, mas o resumo não", () =>
          deps.webAPI.updateRecord(record.entityName, normalizeGuid(record.id), {
            [summary.attribute as string]: summary.value,
          }),
        );
      }
    },
  };
}
