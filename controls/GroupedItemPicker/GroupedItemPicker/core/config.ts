/** Configuração do controle, vinda das propriedades do formulário. */
export interface PickerConfig {
  groupEntity: string;
  itemEntity: string;
  /** Nome do esquema da relação N:N, que também é o nome da propriedade de navegação. */
  relationshipName: string;
  /** Lookup do item para o grupo, no formato da Web API: `_contoso_grupo_value`. */
  groupLookupValue: string;
}

export interface RawConfig {
  groupEntity?: string | null;
  itemEntity?: string | null;
  relationshipName?: string | null;
  groupLookup?: string | null;
}

function clean(value: string | null | undefined): string | null {
  const trimmed = (value ?? "").trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Aceita o lookup nas duas formas: o nome lógico da coluna (`contoso_grupo`), que é o que
 * aparece no maker portal, ou o formato da Web API (`_contoso_grupo_value`).
 */
export function toLookupValueAttr(value: string): string {
  const lower = value.toLowerCase();
  return /^_.+_value$/.test(lower) ? lower : "_" + lower + "_value";
}

/**
 * @throws com a lista do que falta, para a mensagem aparecer no formulário em vez de uma
 * lista vazia sem explicação.
 */
export function resolveConfig(raw: RawConfig): PickerConfig {
  const groupEntity = clean(raw.groupEntity)?.toLowerCase() ?? null;
  const itemEntity = clean(raw.itemEntity)?.toLowerCase() ?? null;
  const relationshipName = clean(raw.relationshipName);

  const missing: string[] = [];
  if (!groupEntity) missing.push("tabela do grupo (groupEntity)");
  if (!itemEntity) missing.push("tabela do item (itemEntity)");
  if (!relationshipName) missing.push("relação N:N (relationshipName)");
  if (missing.length > 0) {
    throw new Error("Configuração incompleta do controle. Preencha: " + missing.join(", ") + ".");
  }

  const lookup = clean(raw.groupLookup) ?? (groupEntity as string);
  return {
    groupEntity: groupEntity as string,
    itemEntity: itemEntity as string,
    relationshipName: relationshipName as string,
    groupLookupValue: toLookupValueAttr(lookup),
  };
}
