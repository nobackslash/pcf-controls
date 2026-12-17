/**
 * Derivação dos nomes de coluna a partir dos nomes lógicos das tabelas.
 *
 * Os nomes lógicos das três tabelas vêm da configuração do form (propriedades de input do
 * manifest), então o controle não os embute. Os nomes das COLUNAS seguem a convenção
 * documentada na seção 2.2 da spec:
 *
 *   tabela `<p>_diretoria`  -> PK `<p>_diretoriaid`, nome `<p>_name`
 *   lookup do filho para ela -> `_<p>_diretoria_value`
 *
 * A convenção é o padrão do Dataverse para tabelas criadas pelo maker, mas o nome do lookup
 * pode ter sido customizado. Por isso as três derivações são sobrescrevíveis por propriedades
 * opcionais do manifest — nome de coluna errado falha em runtime, não em build.
 */

export interface LevelSchema {
  /** Logical name singular, usado em `retrieveMultiple`. */
  entity: string;
  /** Coluna de PK. */
  idAttr: string;
  /** Coluna de nome primário. */
  nameAttr: string;
  /** Coluna do lookup para o pai, no formato `_<lookup>_value`. `null` no nível 1. */
  parentAttr: string | null;
}

export interface SchemaOverrides {
  nameAttribute?: string | null;
  level2ParentAttribute?: string | null;
  level3ParentAttribute?: string | null;
}

/** Prefixo do publisher de um logical name (`contoso_diretoria` -> `contoso`). */
export function publisherPrefix(entity: string): string | null {
  const index = entity.indexOf("_");
  return index > 0 ? entity.slice(0, index) : null;
}

function defaultNameAttr(entity: string): string {
  const prefix = publisherPrefix(entity);
  return prefix ? prefix + "_name" : "name";
}

function defaultParentAttr(parentEntity: string): string {
  return "_" + parentEntity + "_value";
}

function clean(value: string | null | undefined): string | null {
  const trimmed = (value ?? "").trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Aceita o lookup nas duas formas: o nome lógico da coluna (`contoso_parente`), que é o que
 * aparece no maker portal, ou o formato da Web API (`_contoso_parente_value`). Nome lógico nunca
 * começa com `_`, então as duas formas não se confundem.
 */
export function toLookupValueAttr(value: string): string {
  return /^_.+_value$/.test(value) ? value : "_" + value + "_value";
}

function lookupOverride(value: string | null | undefined): string | null {
  const cleaned = clean(value);
  return cleaned ? toLookupValueAttr(cleaned) : null;
}

/**
 * @throws se algum dos três nomes lógicos estiver vazio — sem eles não há consulta possível
 * e falhar cedo, com mensagem, é melhor que uma árvore vazia sem explicação.
 */
export function deriveSchema(
  level1Entity: string,
  level2Entity: string,
  level3Entity: string,
  overrides: SchemaOverrides = {},
): [LevelSchema, LevelSchema, LevelSchema] {
  const entities = [clean(level1Entity), clean(level2Entity), clean(level3Entity)];
  const missing = entities
    .map((entity, index) => (entity ? null : "level" + (index + 1) + "Entity"))
    .filter((name): name is string => name !== null);
  if (missing.length > 0) {
    throw new Error(
      "Configuração incompleta do controle: informe o nome lógico das tabelas em " +
        missing.join(", ") +
        ".",
    );
  }

  const [e1, e2, e3] = entities as [string, string, string];
  const nameAttr = clean(overrides.nameAttribute);

  return [
    {
      entity: e1,
      idAttr: e1 + "id",
      nameAttr: nameAttr ?? defaultNameAttr(e1),
      parentAttr: null,
    },
    {
      entity: e2,
      idAttr: e2 + "id",
      nameAttr: nameAttr ?? defaultNameAttr(e2),
      parentAttr: lookupOverride(overrides.level2ParentAttribute) ?? defaultParentAttr(e1),
    },
    {
      entity: e3,
      idAttr: e3 + "id",
      nameAttr: nameAttr ?? defaultNameAttr(e3),
      parentAttr: lookupOverride(overrides.level3ParentAttribute) ?? defaultParentAttr(e2),
    },
  ];
}

/**
 * Monta a query OData de um nível (spec §6.1). `statecode eq 0` traz só registros ativos —
 * o efeito colateral está no caso B4.
 */
export function buildQuery(schema: LevelSchema): string {
  const select = [schema.idAttr, schema.nameAttr, schema.parentAttr]
    .filter((attr): attr is string => attr !== null)
    .join(",");
  return (
    "?$select=" +
    select +
    "&$filter=statecode eq 0" +
    "&$orderby=" +
    schema.nameAttr +
    " asc"
  );
}
