import { describe, expect, it } from "vitest";
import { normalize } from "../AreaHierarchyPicker/core/normalize";
import { buildQuery, deriveSchema, publisherPrefix } from "../AreaHierarchyPicker/core/schema";
import { searchTree } from "../AreaHierarchyPicker/core/search";
import { buildTree, flatten } from "../AreaHierarchyPicker/core/tree";
import { ID, NAME, level1, level2, level3, node, sampleTree } from "./fixtures";

describe("normalize", () => {
  it("tira acento, caixa, espaço nas pontas e espaço duplo", () => {
    expect(normalize("  Dir.  OPERAÇÕES ")).toBe("dir. operacoes");
  });
});

describe("buildTree", () => {
  const tree = sampleTree();

  it("liga os três níveis e calcula o caminho a partir da raiz", () => {
    expect(tree.roots).toHaveLength(2);
    expect(node(tree, ID.sul).path).toEqual([NAME.comercial, NAME.clientesDiretos, NAME.sul]);
    expect(node(tree, ID.sul).idPath).toEqual([ID.comercial, ID.clientesDiretos, ID.sul]);
    expect(tree.nodeCount).toBe(8);
  });

  it("ordena irmãos por nome em pt-BR", () => {
    expect(tree.roots.map((r) => r.name)).toEqual([NAME.comercial, NAME.operacoes]);
    expect(node(tree, ID.clientesDiretos).children.map((c) => c.name)).toEqual([
      NAME.norte,
      NAME.sul,
    ]);
  });

  it("registra nível 2/3 sem pai em vez de descartar (B5)", () => {
    const orphaned = buildTree(
      level1,
      [...level2, { id: "44444444-4444-4444-4444-000000000001", name: "GG Solta", parentId: null }],
      level3,
    );
    expect(orphaned.unlinked.map((u) => u.name)).toEqual(["GG Solta"]);
    expect(orphaned.byPathKey.has(normalize("GG Solta"))).toBe(false);
  });

  it("registra nível 3 cujo pai não existe", () => {
    const orphaned = buildTree(level1, level2, [
      { id: ID.transporte, name: NAME.transporte, parentId: "55555555-5555-5555-5555-000000000001" },
    ]);
    expect(orphaned.unlinked).toHaveLength(1);
  });

  it("sinaliza nome que contém separador (B1 — bloqueante)", () => {
    const dirty = buildTree(
      [{ id: ID.comercial, name: "Dir_Comercial", parentId: null }],
      [{ id: ID.clientesDiretos, name: "GG A|B", parentId: ID.comercial }],
      [],
    );
    expect(dirty.separatorViolations.map((v) => v.separator).sort()).toEqual(["_", "|"]);
  });

  it("sinaliza irmãos homônimos sob o mesmo pai (B3)", () => {
    const twins = buildTree(level1, level2, [
      { id: ID.sul, name: "Ger Igual", parentId: ID.clientesDiretos },
      { id: ID.norte, name: "Ger Igual", parentId: ID.clientesDiretos },
    ]);
    expect(twins.duplicatePathKeys).toHaveLength(1);
    expect(twins.byIdPathKey.size).toBe(twins.nodeCount);
  });

  it("normaliza GUID com chaves e caixa alta", () => {
    const braced = buildTree(
      [{ id: "{" + ID.comercial.toUpperCase() + "}", name: NAME.comercial, parentId: null }],
      [{ id: ID.clientesDiretos, name: NAME.clientesDiretos, parentId: ID.comercial.toUpperCase() }],
      [],
    );
    expect(braced.unlinked).toHaveLength(0);
    expect(braced.byId.has(ID.comercial)).toBe(true);
  });

  it("flatten percorre em pré-ordem", () => {
    expect(flatten(tree.roots)).toHaveLength(tree.nodeCount);
  });
});

describe("searchTree", () => {
  const tree = sampleTree();

  it("casa sem acento e sem caixa, mantendo os ancestrais visíveis", () => {
    const result = searchTree(tree.roots, "servicos");
    expect(result.matchCount).toBe(1);
    expect(result.visible.has(ID.servicos)).toBe(true);
    expect(result.visible.has(ID.comercial)).toBe(true);
    expect(result.expand.has(ID.comercial)).toBe(true);
    expect(result.visible.has(ID.logistica)).toBe(false);
  });

  it("mantém os descendentes do nó que casou", () => {
    const result = searchTree(tree.roots, "clientes diretos");
    expect(result.visible.has(ID.sul)).toBe(true);
    expect(result.visible.has(ID.norte)).toBe(true);
  });

  it("busca vazia desliga o filtro", () => {
    expect(searchTree(tree.roots, "   ").active).toBe(false);
  });

  it("sem casamento, nada fica visível", () => {
    const result = searchTree(tree.roots, "zzz");
    expect(result.active).toBe(true);
    expect(result.visible.size).toBe(0);
  });
});

describe("deriveSchema", () => {
  it("deriva PK, nome primário e lookup pela convenção da spec §2.2", () => {
    const [l1, l2, l3] = deriveSchema("contoso_diretoria", "contoso_gerenciageral", "contoso_gerencia");
    expect(l1).toEqual({
      entity: "contoso_diretoria",
      idAttr: "contoso_diretoriaid",
      nameAttr: "contoso_name",
      parentAttr: null,
    });
    expect(l2.parentAttr).toBe("_contoso_diretoria_value");
    expect(l3.parentAttr).toBe("_contoso_gerenciageral_value");
  });

  it("aceita override dos nomes derivados", () => {
    const [, l2] = deriveSchema("contoso_diretoria", "contoso_gerenciageral", "contoso_gerencia", {
      nameAttribute: "contoso_nomearea",
      level2ParentAttribute: "_contoso_dir_value",
    });
    expect(l2.nameAttr).toBe("contoso_nomearea");
    expect(l2.parentAttr).toBe("_contoso_dir_value");
  });

  it("falha cedo e com mensagem quando falta nome lógico", () => {
    expect(() => deriveSchema("contoso_diretoria", "  ", "contoso_gerencia")).toThrow(/level2Entity/);
  });

  it("tabela sem prefixo usa `name`", () => {
    expect(publisherPrefix("account")).toBeNull();
    expect(deriveSchema("account", "contact", "task")[0].nameAttr).toBe("name");
  });

  it("monta a query do nível com select, filtro de ativos e ordenação", () => {
    const [, l2] = deriveSchema("contoso_diretoria", "contoso_gerenciageral", "contoso_gerencia");
    expect(buildQuery(l2)).toBe(
      "?$select=contoso_gerenciageralid,contoso_name,_contoso_diretoria_value" +
        "&$filter=statecode eq 0&$orderby=contoso_name asc",
    );
  });
});
