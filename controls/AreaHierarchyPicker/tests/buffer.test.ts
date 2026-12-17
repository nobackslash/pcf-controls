import { describe, expect, it } from "vitest";
import {
  bufferFromEntries,
  computeCovered,
  expandedForSelection,
  rehydrateBuffer,
  selectedNodes,
} from "../AreaHierarchyPicker/components/buffer";
import { parse } from "../AreaHierarchyPicker/core/parse";
import { orphanEntry } from "../AreaHierarchyPicker/core/selection";
import { buildTree } from "../AreaHierarchyPicker/core/tree";
import { ID, NAME, level1, level2, level3, sampleTree } from "./fixtures";

const tree = sampleTree();

describe("computeCovered", () => {
  it("marca o ancestral coberto por um descendente marcado", () => {
    const covered = computeCovered(new Set([ID.comercial, ID.clientesDiretos, ID.sul]), tree);
    expect([...covered].sort()).toEqual([ID.clientesDiretos, ID.comercial].sort());
  });

  it("não marca nada entre ramos diferentes", () => {
    expect(computeCovered(new Set([ID.servicos, ID.sul]), tree).size).toBe(0);
  });

  it("desmarcar o descendente descobre o ancestral", () => {
    expect(computeCovered(new Set([ID.clientesDiretos]), tree).size).toBe(0);
  });
});

describe("expandedForSelection", () => {
  it("abre os ancestrais dos nós marcados, mas não o próprio nó", () => {
    const expanded = expandedForSelection(new Set([ID.sul]), tree);
    expect([...expanded].sort()).toEqual([ID.clientesDiretos, ID.comercial].sort());
  });
});

describe("bufferFromEntries", () => {
  it("separa nós resolvidos de órfãs", () => {
    const entries = parse(
      NAME.comercial + "_" + NAME.clientesDiretos + "|Dir. Extinta",
      null,
      tree,
    );
    const buffer = bufferFromEntries(entries);
    expect([...buffer.selectedIds]).toEqual([ID.clientesDiretos]);
    expect(buffer.orphans.map((o) => o.path)).toEqual([["Dir. Extinta"]]);
  });
});

describe("rehydrateBuffer", () => {
  it("mantém a seleção casando por GUID depois de recarregar", () => {
    const reloaded = buildTree(level1, level2, level3);
    const buffer = rehydrateBuffer(
      { selectedIds: new Set([ID.sul]), orphans: [] },
      reloaded,
      tree,
    );
    expect([...buffer.selectedIds]).toEqual([ID.sul]);
  });

  it("promove órfã que passou a existir na taxonomia", () => {
    const buffer = rehydrateBuffer(
      { selectedIds: new Set(), orphans: [orphanEntry([NAME.comercial, NAME.clientesDiretos])] },
      tree,
    );
    expect([...buffer.selectedIds]).toEqual([ID.clientesDiretos]);
    expect(buffer.orphans).toHaveLength(0);
  });

  it("nó que sumiu da árvore vira órfã, não some (B4)", () => {
    const semSul = buildTree(level1, level2, level3.filter((r) => r.id !== ID.sul));
    const buffer = rehydrateBuffer(
      { selectedIds: new Set([ID.sul, ID.transporte]), orphans: [] },
      semSul,
      tree,
    );
    expect([...buffer.selectedIds]).toEqual([ID.transporte]);
    expect(buffer.orphans[0].path).toEqual([NAME.comercial, NAME.clientesDiretos, NAME.sul]);
  });

  it("órfã que continua sem resolver é preservada", () => {
    const buffer = rehydrateBuffer(
      { selectedIds: new Set(), orphans: [orphanEntry(["Dir. Extinta"])] },
      tree,
    );
    expect(buffer.orphans).toHaveLength(1);
  });
});

describe("selectedNodes", () => {
  it("ignora ids que não existem mais", () => {
    expect(selectedNodes(new Set([ID.sul, "nao-existe"]), tree)).toHaveLength(1);
  });
});
