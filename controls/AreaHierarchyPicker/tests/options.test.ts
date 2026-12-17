import { describe, expect, it } from "vitest";
import { applyToggle, toSelectionMode } from "../AreaHierarchyPicker/components/buffer";
import { deriveSchema, toLookupValueAttr } from "../AreaHierarchyPicker/core/schema";
import { buildEntries, orphanEntry } from "../AreaHierarchyPicker/core/selection";
import { serializeNames } from "../AreaHierarchyPicker/core/serialize";
import { ID, node, sampleTree } from "./fixtures";

const tree = sampleTree();
const sul = node(tree, ID.sul);
const transporte = node(tree, ID.transporte);
const clientesDiretos = node(tree, ID.clientesDiretos);

describe("toSelectionMode", () => {
  it("só `single` liga o modo de uma área", () => {
    expect(toSelectionMode("single")).toBe("single");
    expect(toSelectionMode("multiple")).toBe("multiple");
    expect(toSelectionMode(null)).toBe("multiple");
    expect(toSelectionMode("qualquer")).toBe("multiple");
  });
});

describe("applyToggle — modo múltiplo", () => {
  it("acumula seleções e mantém órfãs", () => {
    const orphans = [orphanEntry(["Dir. Extinta"])];
    let buffer = applyToggle({ selectedIds: new Set(), orphans }, sul, true, "multiple");
    buffer = applyToggle(buffer, transporte, true, "multiple");
    expect([...buffer.selectedIds].sort()).toEqual([sul.id, transporte.id].sort());
    expect(buffer.orphans).toHaveLength(1);
  });

  it("desmarca só o nó clicado", () => {
    const buffer = applyToggle(
      { selectedIds: new Set([sul.id, transporte.id]), orphans: [] },
      sul,
      false,
      "multiple",
    );
    expect([...buffer.selectedIds]).toEqual([transporte.id]);
  });
});

describe("applyToggle — modo único", () => {
  it("escolher uma área substitui a anterior", () => {
    let buffer = applyToggle({ selectedIds: new Set(), orphans: [] }, sul, true, "single");
    buffer = applyToggle(buffer, transporte, true, "single");
    expect([...buffer.selectedIds]).toEqual([transporte.id]);
  });

  it("substitui também seleções múltiplas e órfãs gravadas antes", () => {
    const buffer = applyToggle(
      { selectedIds: new Set([sul.id, transporte.id]), orphans: [orphanEntry(["X"])] },
      clientesDiretos,
      true,
      "single",
    );
    expect([...buffer.selectedIds]).toEqual([clientesDiretos.id]);
    expect(buffer.orphans).toHaveLength(0);
  });

  it("clicar de novo desmarca", () => {
    const buffer = applyToggle(
      { selectedIds: new Set([sul.id]), orphans: [] },
      sul,
      false,
      "single",
    );
    expect(buffer.selectedIds.size).toBe(0);
  });

  it("grava um caminho só, sem `|`, em qualquer nível", () => {
    const buffer = applyToggle({ selectedIds: new Set(), orphans: [] }, clientesDiretos, true, "single");
    const value = serializeNames(buildEntries([clientesDiretos], buffer.orphans)) as string;
    expect(value).not.toContain("|");
    expect(value.split("_")).toHaveLength(2);
  });
});

describe("lookup informado pelo nome lógico", () => {
  it("embrulha o nome lógico no formato da Web API", () => {
    expect(toLookupValueAttr("contoso_parente")).toBe("_contoso_parente_value");
  });

  it("aceita o formato da Web API como está", () => {
    expect(toLookupValueAttr("_contoso_parente_value")).toBe("_contoso_parente_value");
  });

  it("as duas formas produzem a mesma configuração", () => {
    const [, l2a, l3a] = deriveSchema("contoso_camponv1", "contoso_camponv2", "contoso_camponv3", {
      level2ParentAttribute: "contoso_parente",
      level3ParentAttribute: "contoso_parente",
    });
    const [, l2b, l3b] = deriveSchema("contoso_camponv1", "contoso_camponv2", "contoso_camponv3", {
      level2ParentAttribute: "_contoso_parente_value",
      level3ParentAttribute: " _contoso_parente_value ",
    });
    expect(l2a.parentAttr).toBe("_contoso_parente_value");
    expect(l3a.parentAttr).toBe("_contoso_parente_value");
    expect(l2b).toEqual(l2a);
    expect(l3b).toEqual(l3a);
  });
});
