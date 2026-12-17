import { buildQuery, deriveSchema, type LevelSchema } from "../core/schema";
import { buildTree } from "../core/tree";
import type { RawRecord, TreeData } from "../core/types";

/** Teto de páginas: 50 x 5000 registros. Guarda contra `nextLink` em laço. */
const MAX_PAGES = 50;

type WebApi = ComponentFramework.WebApi;
type Entity = ComponentFramework.WebApi.Entity;

/**
 * `nextLink` vem como URL absoluta. A API aceita a query relativa, que é a forma previsível:
 * o `entityType` continua sendo o que passamos, e o `$skiptoken` vai junto.
 */
function toQuery(nextLink: string | undefined): string | undefined {
  if (!nextLink) return undefined;
  const index = nextLink.indexOf("?");
  return index >= 0 ? nextLink.slice(index) : nextLink;
}

/**
 * Lê um nível inteiro, seguindo `nextLink` até o fim (spec §6.1).
 *
 * `retrieveMultipleRecords` devolve no máximo 5000 registros por página. Ignorar a paginação é
 * uma árvore silenciosamente incompleta no dia em que a tabela crescer.
 */
export async function loadLevel(
  webAPI: WebApi,
  entity: string,
  options: string,
): Promise<Entity[]> {
  const all: Entity[] = [];
  let query: string | undefined = options;

  for (let page = 0; page < MAX_PAGES && query; page++) {
    const response = await webAPI.retrieveMultipleRecords(entity, query);
    all.push(...response.entities);
    query = toQuery(response.nextLink);
  }

  return all;
}

function toRawRecord(entity: Entity, schema: LevelSchema): RawRecord {
  const parent = schema.parentAttr ? entity[schema.parentAttr] : null;
  return {
    id: String(entity[schema.idAttr] ?? ""),
    name: String(entity[schema.nameAttr] ?? ""),
    parentId: parent ? String(parent) : null,
  };
}

export interface TreeSource {
  webAPI: WebApi;
  level1Entity: string;
  level2Entity: string;
  level3Entity: string;
  nameAttribute?: string | null;
  level2ParentAttribute?: string | null;
  level3ParentAttribute?: string | null;
}

/**
 * Carrega as três tabelas em paralelo e monta a árvore.
 *
 * Falha de qualquer uma das três derruba a carga inteira, com a mensagem original (caso B11):
 * árvore parcial é pior que árvore nenhuma, porque o usuário salva uma seleção incompleta sem
 * perceber.
 */
export async function loadTree(source: TreeSource): Promise<TreeData> {
  const schemas = deriveSchema(
    source.level1Entity,
    source.level2Entity,
    source.level3Entity,
    {
      nameAttribute: source.nameAttribute,
      level2ParentAttribute: source.level2ParentAttribute,
      level3ParentAttribute: source.level3ParentAttribute,
    },
  );

  const [l1, l2, l3] = await Promise.all(
    schemas.map(async (schema) => {
      try {
        const entities = await loadLevel(source.webAPI, schema.entity, buildQuery(schema));
        return entities.map((entity) => toRawRecord(entity, schema));
      } catch (error) {
        throw new Error(
          "Falha ao ler a tabela " + schema.entity + ": " + describeError(error),
        );
      }
    }),
  );

  return buildTree(l1, l2, l3);
}

export function describeError(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  const message = (error as { message?: unknown } | null)?.message;
  return typeof message === "string" ? message : "erro desconhecido";
}
