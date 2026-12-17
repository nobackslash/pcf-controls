import { describe, expect, it } from "vitest";
import { serializeIds, serializeNames } from "../AreaHierarchyPicker/core/serialize";
import {
  buildEntries,
  entryFromNode,
  orphanEntry,
  projectForCommit,
  suppressAncestors,
} from "../AreaHierarchyPicker/core/selection";
import { ID, NAME, node, sampleTree } from "./fixtures";

const tree = sampleTree();
const commercial = node(tree, ID.comercial);
const clientesDiretos = node(tree, ID.clientesDiretos);
const servicos = node(tree, ID.servicos);
const sul = node(tree, ID.sul);
const norte = node(tree, ID.norte);
const transporte = node(tree, ID.transporte);

const names = (...nodes: typeof sul[]) => serializeNames(buildEntries(nodes, []));
const ids = (...nodes: typeof sul[]) => serializeIds(buildEntries(nodes, []));

describe("serializeNames", () => {
  it("seleção única de nível 3 → 3 segmentos com `_`, sem `|`", () => {
    const value = names(sul);
    expect(value).toBe(NAME.comercial + "_" + NAME.clientesDiretos + "_" + NAME.sul);
    expect(value).not.toContain("|");
  });

  it("duas seleções → separadas por `|`, sem espaço e sem `|` final", () => {
    const value = names(sul, norte) as string;
    expect(value.split("|")).toHaveLength(2);
    expect(value).not.toMatch(/\s\|/);
    expect(value).not.toMatch(/\|\s/);
    expect(value.endsWith("|")).toBe(false);
  });

  it("nível 1 gera 1 segmento e nível 2 gera 2", () => {
    expect(names(commercial)).toBe(NAME.comercial);
    expect(names(clientesDiretos)).toBe(NAME.comercial + "_" + NAME.clientesDiretos);
  });

  it("pai + filho no mesmo ramo → só o filho (D3)", () => {
    expect(names(clientesDiretos, sul)).toBe(names(sul));
    expect(names(commercial, clientesDiretos, sul)).toBe(names(sul));
  });

  it("pai + filho de ramos diferentes → os dois caminhos", () => {
    const value = names(clientesDiretos, transporte) as string;
    expect(value.split("|")).toHaveLength(2);
    expect(value).toContain(NAME.clientesDiretos);
    expect(value).toContain(NAME.transporte);
  });

  it("desmarcar o filho devolve o pai à string", () => {
    expect(names(clientesDiretos, sul)).not.toContain(NAME.clientesDiretos + "|");
    expect(names(clientesDiretos)).toBe(NAME.comercial + "_" + NAME.clientesDiretos);
  });

  it("nenhuma seleção → null, não string vazia", () => {
    expect(serializeNames([])).toBeNull();
    expect(names()).toBeNull();
  });

  it("ordem é estável, independente da ordem de clique", () => {
    const a = names(transporte, sul, norte);
    const b = names(norte, transporte, sul);
    expect(a).toBe(b);
  });

  it("ordena por nome, segmento a segmento, em pt-BR", () => {
    const value = names(sul, norte) as string;
    expect(value.indexOf(NAME.norte)).toBeLessThan(value.indexOf(NAME.sul));
  });

  it("preserva entradas órfãs no valor legível", () => {
    const orphan = orphanEntry(["Dir. Extinta", "GG Sumida"]);
    const value = serializeNames(projectForCommit([entryFromNode(sul), orphan])) as string;
    expect(value).toContain("Dir. Extinta_GG Sumida");
  });
});

describe("serializeIds", () => {
  it("descreve o mesmo conjunto que a coluna legível", () => {
    const entries = buildEntries([sul, transporte], []);
    const nameValue = serializeNames(entries) as string;
    const idValue = serializeIds(entries) as string;
    expect(idValue.split("|")).toHaveLength(nameValue.split("|").length);
    expect(idValue.split("|")[0].split("_")).toHaveLength(3);
  });

  it("usa os GUIDs do caminho, da raiz até a folha", () => {
    expect(ids(sul)).toBe(ID.comercial + "_" + ID.clientesDiretos + "_" + ID.sul);
  });

  it("respeita a supressão de ancestral", () => {
    expect(ids(commercial, clientesDiretos, sul)).toBe(ids(sul));
  });

  it("omite órfãs, que não têm GUID", () => {
    const entries = projectForCommit([entryFromNode(sul), orphanEntry(["Dir. Extinta"])]);
    expect((serializeIds(entries) as string).split("|")).toHaveLength(1);
  });

  it("nenhuma seleção → null", () => {
    expect(serializeIds([])).toBeNull();
  });
});

describe("suppressAncestors", () => {
  it("não suprime entre ramos irmãos", () => {
    const kept = suppressAncestors([servicos, sul]);
    expect(kept.map((n) => n.id).sort()).toEqual([servicos.id, sul.id].sort());
  });

  it("deduplica nós repetidos", () => {
    expect(suppressAncestors([sul, sul])).toHaveLength(1);
  });

  it("é idempotente", () => {
    const once = suppressAncestors([commercial, clientesDiretos, sul]);
    expect(suppressAncestors(once)).toEqual(once);
  });
});
