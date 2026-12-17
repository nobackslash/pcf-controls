import { describe, expect, it } from "vitest";
import { parse, splitEntries } from "../AreaHierarchyPicker/core/parse";
import { serializeIds, serializeNames } from "../AreaHierarchyPicker/core/serialize";
import { buildEntries, projectForCommit } from "../AreaHierarchyPicker/core/selection";
import { buildTree } from "../AreaHierarchyPicker/core/tree";
import { ID, NAME, level1, level2, level3, node, sampleTree } from "./fixtures";

const tree = sampleTree();
const sul = node(tree, ID.sul);
const norte = node(tree, ID.norte);

const pathOf = (...parts: string[]) => parts.join("_");
const sulNames = pathOf(NAME.comercial, NAME.clientesDiretos, NAME.sul);
const sulIds = pathOf(ID.comercial, ID.clientesDiretos, ID.sul);

describe("splitEntries", () => {
  it("aceita espaço em volta dos separadores e ignora entradas vazias (B6)", () => {
    expect(splitEntries(" A _ B | | C |")).toEqual([["A", "B"], ["C"]]);
  });

  it("string vazia ou nula vira lista vazia", () => {
    expect(splitEntries(null)).toEqual([]);
    expect(splitEntries("")).toEqual([]);
    expect(splitEntries("|_|")).toEqual([]);
  });
});

describe("parse", () => {
  it("round-trip: serializa e reidrata os mesmos nós", () => {
    const entries = buildEntries([sul, norte], []);
    const back = parse(serializeNames(entries), serializeIds(entries), tree);
    expect(back.map((e) => e.nodeId).sort()).toEqual([sul.id, norte.id].sort());
    expect(back.every((e) => !e.orphan)).toBe(true);
  });

  it("resolve por nome quando a coluna de GUID está vazia", () => {
    const entries = parse(sulNames, null, tree);
    expect(entries).toHaveLength(1);
    expect(entries[0].nodeId).toBe(sul.id);
    expect(entries[0].idPath).toEqual([ID.comercial, ID.clientesDiretos, ID.sul]);
  });

  it("repreenche o GUID a partir do nome no próximo commit", () => {
    const entries = parse(sulNames, null, tree);
    expect(serializeIds(entries)).toBe(sulIds);
  });

  it("casa sem acento, sem caixa e com espaço duplo, regravando canônico (§7.2)", () => {
    const sujo = "dir.  comercial_GG CLIENTES DIRETOS_ger contas - equipe sul";
    const entries = parse(sujo, null, tree);
    expect(entries[0].nodeId).toBe(sul.id);
    expect(serializeNames(entries)).toBe(sulNames);
  });

  it("o GUID vence quando a área foi renomeada (B2/B14)", () => {
    const renamed = buildTree(
      level1,
      level2,
      level3.map((r) => (r.id === ID.sul ? { ...r, name: "Ger Contas Sul" } : r)),
    );
    const entries = parse(sulNames, sulIds, renamed);
    expect(entries).toHaveLength(1);
    expect(entries[0].orphan).toBe(false);
    expect(serializeNames(entries)).toContain("Ger Contas Sul");
  });

  it("o GUID vence quando a gerência mudou de gerência geral", () => {
    const moved = buildTree(
      level1,
      level2,
      level3.map((r) => (r.id === ID.sul ? { ...r, parentId: ID.servicos } : r)),
    );
    const entries = parse(sulNames, sulIds, moved);
    expect(serializeNames(entries)).toBe(pathOf(NAME.comercial, NAME.servicos, NAME.sul));
  });

  it("preserva caminho que não resolve nem por GUID nem por nome (§7.3)", () => {
    const entries = parse("Dir. Extinta_GG Sumida", null, tree);
    expect(entries).toHaveLength(1);
    expect(entries[0].orphan).toBe(true);
    expect(entries[0].nodeId).toBeNull();
    expect(serializeNames(entries)).toBe("Dir. Extinta_GG Sumida");
  });

  it("nunca adivinha o nó mais parecido", () => {
    const entries = parse("Dir. Comercial_GG Clientes Dire", null, tree);
    expect(entries[0].orphan).toBe(true);
  });

  it("caminhos válidos sobrevivem ao lixo em volta", () => {
    const entries = parse("||" + sulNames + "|Dir. Fantasma|", null, tree);
    expect(entries.filter((e) => !e.orphan)).toHaveLength(1);
    expect(entries.filter((e) => e.orphan)).toHaveLength(1);
  });

  it("colunas com contagens diferentes viram a união dos dois conjuntos", () => {
    const entries = parse(
      sulNames + "|Dir. Extinta",
      sulIds,
      tree,
    );
    expect(entries).toHaveLength(2);
    expect(entries.filter((e) => e.orphan)).toHaveLength(1);
    expect(entries.filter((e) => e.nodeId === sul.id)).toHaveLength(1);
  });

  it("não duplica quando o mesmo nó vem pelas duas colunas", () => {
    expect(parse(sulNames, sulIds, tree)).toHaveLength(1);
  });

  it("mantém pai e filho marcados quando a string veio assim de fora", () => {
    const value = pathOf(NAME.comercial, NAME.clientesDiretos) + "|" + sulNames;
    const entries = parse(value, null, tree);
    expect(entries).toHaveLength(2);
    // ...mas a supressão volta a valer na hora de gravar (D3).
    expect(serializeNames(projectForCommit(entries))).toBe(sulNames);
  });

  it("seleção vazia devolve lista vazia", () => {
    expect(parse(null, null, tree)).toEqual([]);
  });

  it("é estável: parse → serialize → parse produz a mesma string", () => {
    const first = serializeNames(parse(sulNames + "|" + NAME.operacoes, null, tree));
    const second = serializeNames(parse(first, null, tree));
    expect(second).toBe(first);
  });
});
