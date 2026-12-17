/**
 * Separadores e constantes do formato de serialização (spec §4.1, D2).
 *
 * Os separadores são FIXOS no código, por decisão travada: separador configurável
 * abriria espaço para duas instâncias do controle gravando formatos diferentes na
 * mesma coluna.
 */

/** Separa níveis dentro de um caminho: `Diretoria_GerenciaGeral_Gerencia`. */
export const PATH_SEP = "_";

/** Separa caminhos entre si: `caminhoA|caminhoB`. */
export const ENTRY_SEP = "|";

/**
 * Separador usado apenas nas chaves internas de índice (`pathKey`, `idPathKey`).
 * Deliberadamente um caractere de controle (UNIT SEPARATOR), que não pode aparecer
 * num nome de área — assim a chave nunca é ambígua, mesmo que a varredura do caso B1
 * deixe passar um nome com `_`.
 */
export const KEY_SEP = String.fromCharCode(31);

/** Locale usado em toda comparação e normalização de texto. */
export const LOCALE = "pt-BR";
