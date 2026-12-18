import { describe, expect, it } from "vitest";
import { buildCatalog } from "../GroupedItemPicker/core/catalog";
import { resolveConfig, toLookupValueAttr } from "../GroupedItemPicker/core/config";
import {
  diffSelection,
  groupSelection,
  initialBuffer,
  lossOnSwitch,
  sameSelection,
  setMany,
  switchGroup,
  toggleItem,
} from "../GroupedItemPicker/core/selection";
import { formatSummary } from "../GroupedItemPicker/core/summary";
import { normalizeSearch } from "../GroupedItemPicker/core/text";
import { NO_GROUP } from "../GroupedItemPicker/core/types";
import { M, P, catalog, groups, items } from "./fixtures";

describe("buildCatalog", () => {
  it("ordena grupos e itens em português, com números em ordem natural", () => {
    const c = catalog();
    expect(c.groups.map((m) => m.name)).toEqual(["Acme", "Globex"]);
    expect(c.itemsByGroup.get(M.acme)?.map((p) => p.name)).toEqual([
      "Firewall",
      "Switch 2",
      "Switch 10",
    ]);
  });

  it("preenche o nome do grupo no item", () => {
    expect(catalog().itemsById.get(P.storage)?.groupName).toBe("Globex");
  });

  it("deixa de fora item ativo de grupo inativo", () => {
    const c = buildCatalog(
      [groups[1]],
      [...items, { id: P.legacy, name: "Velho", groupId: M.initech, groupName: "", active: true }],
      [],
    );
    expect(c.itemsById.has(P.legacy)).toBe(false);
    expect(c.groupsById.has(M.initech)).toBe(false);
  });

  it("mantém o que o registro já usa, mesmo inativo, e marca como inativo", () => {
    const c = catalog([
      { id: P.legacy, name: "Velho", groupId: M.initech, groupName: "Initech", active: false },
      { id: P.firewall, name: "Firewall", groupId: M.acme, groupName: "Acme", active: false },
    ]);
    expect(c.groupsById.get(M.initech)).toEqual({ id: M.initech, name: "Initech", active: false });
    expect(c.itemsById.get(P.legacy)?.active).toBe(false);
    // estava na leitura de ativos, mas a leitura dos selecionados diz que foi inativado
    expect(c.itemsById.get(P.firewall)?.active).toBe(false);
  });

  it("agrupa selecionado sem grupo em um grupo próprio", () => {
    const c = catalog([
      { id: P.legacy, name: "Órfão", groupId: NO_GROUP, groupName: "", active: true },
    ]);
    expect(c.groupsById.get(NO_GROUP)?.name).toBe("(sem grupo)");
  });
});

describe("seleção", () => {
  it("abre com o primeiro grupo da escolha em foco", () => {
    const c = catalog();
    expect(initialBuffer([P.storage, P.firewall], c).activeGroupId).toBe(M.acme);
    expect(initialBuffer([], c).activeGroupId).toBeNull();
  });

  it("modo single: trocar de grupo tira os itens do anterior", () => {
    const c = catalog();
    const buffer = initialBuffer([P.firewall, P.switch], c);
    expect(lossOnSwitch(buffer, M.globex, c).map((p) => p.name)).toEqual(["Firewall", "Switch 10"]);

    const next = switchGroup(buffer, M.globex, "single", c);
    expect(next.activeGroupId).toBe(M.globex);
    expect(next.selectedIds.size).toBe(0);
  });

  it("modo single: voltar ao mesmo grupo não perde nada", () => {
    const c = catalog();
    const buffer = initialBuffer([P.firewall], c);
    expect(lossOnSwitch(buffer, M.acme, c)).toEqual([]);
  });

  it("modo multiple: trocar de grupo só muda o foco", () => {
    const c = catalog();
    const next = switchGroup(initialBuffer([P.firewall], c), M.globex, "multiple", c);
    expect(Array.from(next.selectedIds)).toEqual([P.firewall]);
    expect(next.activeGroupId).toBe(M.globex);
  });

  it("marca, desmarca e marca vários sem mutar o buffer anterior", () => {
    const c = catalog();
    const start = initialBuffer([], c);
    const one = toggleItem(start, P.firewall, true);
    expect(start.selectedIds.size).toBe(0);
    const all = setMany(one, [P.switch, P.router], true);
    expect(all.selectedIds.size).toBe(3);
    expect(setMany(all, [P.firewall, P.switch], false).selectedIds).toEqual(new Set([P.router]));
  });

  it("diff diz o que associar e desassociar", () => {
    expect(diffSelection([P.firewall, P.switch], [P.switch, P.storage])).toEqual({
      add: [P.storage],
      remove: [P.firewall],
    });
    expect(sameSelection([P.firewall, P.switch], [P.switch, P.firewall])).toBe(true);
  });

  it("agrupa a escolha na ordem do catálogo", () => {
    const groups = groupSelection([P.storage, P.switch, P.firewall], catalog());
    expect(groups.map((g) => [g.groupName, g.items.map((p) => p.name)])).toEqual([
      ["Acme", ["Firewall", "Switch 10"]],
      ["Globex", ["Storage"]],
    ]);
  });
});

describe("formatSummary", () => {
  it("formata por grupo, em ordem alfabética", () => {
    expect(formatSummary([P.storage, P.switch, P.firewall], catalog(), 4000)).toBe(
      "Acme: Firewall, Switch 10; Globex: Storage",
    );
  });

  it("escolha vazia limpa a coluna", () => {
    expect(formatSummary([], catalog(), 4000)).toBeNull();
  });

  it("corta no tamanho da coluna com reticências", () => {
    const text = formatSummary([P.storage, P.switch, P.firewall], catalog(), 12);
    expect(text).toBe("Acme: Firew…");
    expect(text?.length).toBe(12);
  });
});

describe("resolveConfig", () => {
  it("deduz o lookup pelo nome da tabela do grupo", () => {
    expect(
      resolveConfig({
        groupEntity: " Contoso_Grupo ",
        itemEntity: "contoso_item",
        relationshipName: "contoso_projeto_contoso_item",
      }),
    ).toEqual({
      groupEntity: "contoso_grupo",
      itemEntity: "contoso_item",
      relationshipName: "contoso_projeto_contoso_item",
      groupLookupValue: "_contoso_grupo_value",
    });
  });

  it("aceita o lookup no formato lógico ou da Web API", () => {
    expect(toLookupValueAttr("contoso_marca")).toBe("_contoso_marca_value");
    expect(toLookupValueAttr("_contoso_marca_value")).toBe("_contoso_marca_value");
  });

  it("lista tudo o que falta na configuração", () => {
    expect(() => resolveConfig({ groupEntity: "x_a" })).toThrow(
      /itemEntity.*relationshipName/,
    );
  });
});

describe("normalizeSearch", () => {
  it("ignora acento, maiúsculas e espaços extras", () => {
    expect(normalizeSearch("  Gestão   de ACESSO ")).toBe("gestao de acesso");
  });
});
