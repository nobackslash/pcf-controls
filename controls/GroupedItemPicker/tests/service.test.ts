import { describe, expect, it, vi } from "vitest";
import {
  API_PATH,
  associateBody,
  associateUrl,
  disassociateUrl,
  type FetchLike,
} from "../GroupedItemPicker/data/relationship";
import { createService, selectedItemsQuery, toEntityInfo } from "../GroupedItemPicker/data/service";
import { M, P } from "./fixtures";

type Entity = ComponentFramework.WebApi.Entity;
type Response = ComponentFramework.WebApi.RetrieveMultipleResponse;

const RECORD = { entityName: "contoso_projeto", id: "{CCCCCCCC-0000-0000-0000-000000000001}" };
const RECORD_ID = "cccccccc-0000-0000-0000-000000000001";
const LOOKUP = "_contoso_grupo_value";
/** Base da Web API montada como o código monta: endereço do ambiente + caminho. */
const API = "https://org.crm.dynamics.com" + API_PATH;

const METADATA: Record<string, unknown> = {
  contoso_grupo: {
    EntitySetName: "contoso_grupos",
    PrimaryIdAttribute: "contoso_grupoid",
    PrimaryNameAttribute: "contoso_name",
  },
  contoso_item: {
    EntitySetName: "contoso_items",
    PrimaryIdAttribute: "contoso_itemid",
    PrimaryNameAttribute: "contoso_name",
  },
  contoso_projeto: {
    EntitySetName: "contoso_projetos",
    PrimaryIdAttribute: "contoso_projetoid",
    PrimaryNameAttribute: "contoso_name",
  },
};

const CONFIG = {
  groupEntity: "contoso_grupo",
  itemEntity: "contoso_item",
  relationshipName: "contoso_projeto_contoso_item",
};

const page = (entities: Entity[], nextLink = ""): Response => ({ entities, nextLink }) as Response;

/** Web API de mentira que responde pelo tipo de consulta. */
function fakeWebApi(linked: Entity[]) {
  return {
    retrieveMultipleRecords: vi.fn(async (entity: string, query: string) => {
      if (entity === "contoso_grupo") {
        return page([
          { contoso_grupoid: M.acme.toUpperCase(), contoso_name: "Acme" },
          { contoso_grupoid: M.globex, contoso_name: "Globex" },
        ]);
      }
      if (query.includes("/any(")) return page(linked);
      return page([
        { contoso_itemid: P.firewall, contoso_name: "Firewall", [LOOKUP]: M.acme },
        { contoso_itemid: P.storage, contoso_name: "Storage", [LOOKUP]: M.globex },
      ]);
    }),
    updateRecord: vi.fn(async () => ({ id: RECORD_ID, entityType: "contoso_projeto" })),
  };
}

function okFetch(): FetchLike & ReturnType<typeof vi.fn> {
  return vi.fn(async () => ({ ok: true, status: 204, statusText: "" }) as Response & globalThis.Response) as never;
}

function service(webAPI: ReturnType<typeof fakeWebApi>, fetchFn: FetchLike) {
  return createService(
    {
      webAPI: webAPI as unknown as ComponentFramework.WebApi,
      getEntityMetadata: async (name) => METADATA[name],
      fetch: fetchFn,
      clientUrl: "https://org.crm.dynamics.com/",
    },
    CONFIG,
  );
}

describe("URLs da relação", () => {
  const target = {
    clientUrl: "https://org.crm.dynamics.com/",
    recordSet: "contoso_projetos",
    recordId: RECORD_ID,
    relationshipName: "contoso_projeto_contoso_item",
    itemSet: "contoso_items",
  };

  it("associa pelo $ref da propriedade de navegação", () => {
    expect(associateUrl(target)).toBe(
      API + "contoso_projetos(" +
        RECORD_ID +
        ")/contoso_projeto_contoso_item/$ref",
    );
    expect(JSON.parse(associateBody(target, P.firewall))).toEqual({
      "@odata.id": API + "contoso_items(" + P.firewall + ")",
    });
  });

  it("desassocia pelo $ref do item", () => {
    expect(disassociateUrl(target, P.firewall)).toBe(
      API + "contoso_projetos(" +
        RECORD_ID +
        ")/contoso_projeto_contoso_item(" +
        P.firewall +
        ")/$ref",
    );
  });

  it("sem endereço do ambiente, usa caminho relativo à página", () => {
    expect(associateUrl({ ...target, clientUrl: "" })).toMatch(/^\/api\/data\/v9\.2\//);
  });
});

describe("consultas", () => {
  it("filtra os itens do registro pela N:N, sem chaves no GUID", () => {
    const info = toEntityInfo("contoso_item", METADATA.contoso_item);
    expect(
      selectedItemsQuery(info, LOOKUP, "contoso_projeto_contoso_item", "contoso_projetoid", RECORD.id),
    ).toBe(
      "?$select=contoso_itemid,contoso_name,_contoso_grupo_value,statecode" +
        "&$filter=contoso_projeto_contoso_item/any(o:o/contoso_projetoid eq " +
        RECORD_ID +
        ")",
    );
  });

  it("tabela inexistente vira mensagem de configuração", () => {
    expect(() => toEntityInfo("contoso_x", {})).toThrow(/contoso_x.*nome lógico/);
  });
});

describe("load", () => {
  it("monta o catálogo e a escolha do registro, com GUIDs normalizados", async () => {
    const webAPI = fakeWebApi([
      {
        contoso_itemid: P.firewall.toUpperCase(),
        contoso_name: "Firewall",
        [LOOKUP]: M.acme,
        [LOOKUP + "@OData.Community.Display.V1.FormattedValue"]: "Acme",
        statecode: 0,
      },
    ]);
    const result = await service(webAPI, okFetch()).load(RECORD);

    expect(result.selectedIds).toEqual([P.firewall]);
    expect(result.catalog.groups.map((m) => m.name)).toEqual(["Acme", "Globex"]);
    expect(result.catalog.itemsById.get(P.firewall)?.groupName).toBe("Acme");
  });

  it("registro novo não consulta a N:N", async () => {
    const webAPI = fakeWebApi([]);
    const result = await service(webAPI, okFetch()).load(null);
    expect(result.selectedIds).toEqual([]);
    const queries = webAPI.retrieveMultipleRecords.mock.calls.map((c) => c[1] as string);
    expect(queries.some((q) => q.includes("/any("))).toBe(false);
  });

  it("erro na leitura diz qual tabela falhou", async () => {
    const webAPI = fakeWebApi([]);
    webAPI.retrieveMultipleRecords.mockImplementation(async (entity: string) => {
      if (entity === "contoso_grupo") throw new Error("403 Forbidden");
      return page([]);
    });
    await expect(service(webAPI, okFetch()).load(RECORD)).rejects.toThrow(
      /contoso_grupo.*403 Forbidden/,
    );
  });
});

describe("save", () => {
  it("associa e desassocia só a diferença com o servidor e grava o resumo", async () => {
    const webAPI = fakeWebApi([
      { contoso_itemid: P.firewall, contoso_name: "Firewall", [LOOKUP]: M.acme, statecode: 0 },
    ]);
    const fetchFn = okFetch();

    await service(webAPI, fetchFn).save(RECORD, [P.storage.toUpperCase()], {
      attribute: "contoso_resumoitens",
      value: "Globex: Storage",
    });

    const calls = fetchFn.mock.calls.map(([url, init]) => [(init as RequestInit).method, url]);
    expect(calls).toEqual([
      ["DELETE", expect.stringContaining("contoso_projeto_contoso_item(" + P.firewall + ")/$ref")],
      ["POST", expect.stringContaining("contoso_projetos(" + RECORD_ID + ")/contoso_projeto_contoso_item/$ref")],
    ]);
    expect(webAPI.updateRecord).toHaveBeenCalledWith("contoso_projeto", RECORD_ID, {
      contoso_resumoitens: "Globex: Storage",
    });
  });

  it("desassociar o que já não existe (404) não é erro", async () => {
    const webAPI = fakeWebApi([
      { contoso_itemid: P.firewall, contoso_name: "Firewall", [LOOKUP]: M.acme, statecode: 0 },
    ]);
    const fetchFn = vi.fn(async () => ({ ok: false, status: 404, statusText: "Not Found" })) as never;
    await expect(
      service(webAPI, fetchFn).save(RECORD, [], { attribute: null, value: null }),
    ).resolves.toBeUndefined();
    expect(webAPI.updateRecord).not.toHaveBeenCalled();
  });

  it("propaga a mensagem da Web API quando a associação falha", async () => {
    const webAPI = fakeWebApi([]);
    const fetchFn = vi.fn(async () => ({
      ok: false,
      status: 403,
      statusText: "Forbidden",
      json: async () => ({ error: { message: "Sem privilégio de Acrescentar" } }),
    })) as never;
    await expect(
      service(webAPI, fetchFn).save(RECORD, [P.firewall], { attribute: "x", value: "y" }),
    ).rejects.toThrow(/incluir um item: Sem privilégio de Acrescentar/);
    expect(webAPI.updateRecord).not.toHaveBeenCalled();
  });
});
