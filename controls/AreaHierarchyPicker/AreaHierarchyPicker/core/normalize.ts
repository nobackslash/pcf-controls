import { KEY_SEP, LOCALE } from "./constants";

/**
 * Chave de casamento tolerante (spec §7.2): sem espaço nas pontas, sem espaço
 * duplo, sem acento e sem caixa. É o que permite ao controle curar sozinho
 * divergências de digitação entre a string gravada e o nome canônico do registro.
 */
export function normalize(s: string): string {
  return s
    .trim()
    .replace(/\s+/g, " ")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase(LOCALE);
}

/**
 * Normaliza um GUID vindo da WebAPI ou da coluna espelho: sem chaves, sem espaço,
 * caixa baixa. O Dataverse devolve GUIDs sem chaves, mas valor gravado por fluxo
 * pode vir em qualquer forma.
 */
export function normalizeId(id: string): string {
  return id.trim().replace(/^\{|\}$/g, "").toLowerCase();
}

/** Chave de índice de um caminho por nome. */
export function pathKeyOf(path: string[]): string {
  return path.map(normalize).join(KEY_SEP);
}

/** Chave de índice de um caminho por GUID. */
export function idPathKeyOf(idPath: string[]): string {
  return idPath.map(normalizeId).join(KEY_SEP);
}
