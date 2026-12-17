/** Tipos do domínio da árvore de áreas (spec §9). */

export type Level = 1 | 2 | 3;

/** Nó da árvore, já com o caminho completo calculado a partir da raiz. */
export interface AreaNode {
  id: string;
  name: string;
  level: Level;
  parentId: string | null;
  children: AreaNode[];
  /** `["Dir. Comercial", "GG Clientes Diretos", "Ger ..."]` */
  path: string[];
  /** `["a1b2...", "e5f6...", "c9d0..."]` — mesma profundidade de `path`. */
  idPath: string[];
  /** `path` normalizado e concatenado (chave de índice). */
  pathKey: string;
  /** `idPath` normalizado e concatenado (chave de índice). */
  idPathKey: string;
}

/**
 * Um caminho selecionado. Quando resolvido, `path` é o nome canônico do nó;
 * quando órfão, é o texto original que veio da coluna (spec §7.3 — nunca descartar).
 */
export interface SelectionEntry {
  path: string[];
  idPath: string[];
  nodeId: string | null;
  orphan: boolean;
}

/** Registro cru de qualquer um dos três níveis, já extraído da resposta da WebAPI. */
export interface RawRecord {
  id: string;
  name: string;
  /** GUID do pai; `null` no nível 1 ou quando o lookup está vazio (caso B5). */
  parentId: string | null;
}

/** Registro que ficou fora da árvore por não ter pai resolvível (caso B5). */
export interface UnlinkedRecord {
  id: string;
  name: string;
  level: Level;
  /** `null` quando o lookup está vazio; o GUID quando aponta para um pai inexistente. */
  parentId: string | null;
}

/** Nome que contém um separador e corromperia a string (caso B1 — bloqueante). */
export interface SeparatorViolation {
  id: string;
  name: string;
  level: Level;
  separator: string;
}

export interface TreeData {
  roots: AreaNode[];
  byId: Map<string, AreaNode>;
  byPathKey: Map<string, AreaNode>;
  byIdPathKey: Map<string, AreaNode>;
  /** Registros de nível 2/3 sem pai — não somem em silêncio (B5). */
  unlinked: UnlinkedRecord[];
  /** Nomes com `_` ou `|` (B1). */
  separatorViolations: SeparatorViolation[];
  /** Caminhos por nome que se repetem — o GUID distingue, a string não (B3). */
  duplicatePathKeys: string[];
  /** Total de nós na árvore, para o aviso de virtualização (B12). */
  nodeCount: number;
}

/** `multiple`: checkbox em cada nó. `single`: sem checkbox, um clique escolhe uma área. */
export type SelectionMode = "multiple" | "single";
