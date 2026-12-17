import { describe, expect, it, vi } from "vitest";
import { loadLevel, loadTree } from "../AreaHierarchyPicker/data/loadTree";
import { ID, NAME } from "./fixtures";

type Response = ComponentFramework.WebApi.RetrieveMultipleResponse;

/** WebAPI de mentira: devolve as páginas na ordem em que foram registradas. */
function fakeWebApi(pages: Record<string, Response[]>): ComponentFramework.WebApi {
  const cursor: Record<string, number> = {};
  return {
    retrieveMultipleRecords: vi.fn(async (entity: string) => {
      const index = cursor[entity] ?? 0;
      cursor[entity] = index + 1;
      const page = pages[entity]?.[index];
      if (!page) throw new Error("página inesperada para " + entity);
      return page;
    }),
  } as unknown as ComponentFramework.WebApi;
}

const page = (entities: ComponentFramework.WebApi.Entity[], nextLink = ""): Response =>
  ({ entities, nextLink }) as Response;

describe("loadLevel", () => {
  it("segue nextLink até o fim e concatena as páginas", async () => {
    const webAPI = fakeWebApi({
      contoso_diretoria: [
        page([{ contoso_diretoriaid: ID.comercial }], "https://org.crm/api/data/v9.2/contoso_diretorias?$skiptoken=abc"),
        page([{ contoso_diretoriaid: ID.operacoes }]),
      ],
    });

    const all = await loadLevel(webAPI, "contoso_diretoria", "?$select=contoso_diretoriaid");

    expect(all).toHaveLength(2);
    expect(webAPI.retrieveMultipleRecords).toHaveBeenCalledTimes(2);
    // A segunda chamada usa só a query do nextLink, não a URL absoluta.
    expect(vi.mocked(webAPI.retrieveMultipleRecords).mock.calls[1][1]).toBe("?$skiptoken=abc");
  });

  it("para quando nextLink vem vazio", async () => {
    const webAPI = fakeWebApi({ contoso_diretoria: [page([])] });
    await expect(loadLevel(webAPI, "contoso_diretoria", "?$select=x")).resolves.toEqual([]);
  });
});

describe("loadTree", () => {
  const source = {
    level1Entity: "contoso_diretoria",
    level2Entity: "contoso_gerenciageral",
    level3Entity: "contoso_gerencia",
  };

  it("cruza os três níveis lidos em paralelo", async () => {
    const webAPI = fakeWebApi({
      contoso_diretoria: [page([{ contoso_diretoriaid: ID.comercial, contoso_name: NAME.comercial }])],
      contoso_gerenciageral: [
        page([
          {
            contoso_gerenciageralid: ID.clientesDiretos,
            contoso_name: NAME.clientesDiretos,
            _contoso_diretoria_value: ID.comercial,
          },
        ]),
      ],
      contoso_gerencia: [
        page([
          {
            contoso_gerenciaid: ID.sul,
            contoso_name: NAME.sul,
            _contoso_gerenciageral_value: ID.clientesDiretos,
          },
        ]),
      ],
    });

    const tree = await loadTree({ ...source, webAPI });

    expect(tree.nodeCount).toBe(3);
    expect(tree.byId.get(ID.sul)?.path).toEqual([
      NAME.comercial,
      NAME.clientesDiretos,
      NAME.sul,
    ]);
  });

  it("falha a árvore inteira quando um nível falha, dizendo qual tabela (B11)", async () => {
    const webAPI = {
      retrieveMultipleRecords: vi.fn(async (entity: string) => {
        if (entity === "contoso_gerencia") throw new Error("403 Forbidden");
        return page([]);
      }),
    } as unknown as ComponentFramework.WebApi;

    await expect(loadTree({ ...source, webAPI })).rejects.toThrow(
      /contoso_gerencia.*403 Forbidden/,
    );
  });

  it("exige os nomes lógicos antes de consultar qualquer coisa", async () => {
    const webAPI = fakeWebApi({});
    await expect(
      loadTree({ ...source, level3Entity: "", webAPI }),
    ).rejects.toThrow(/level3Entity/);
    expect(webAPI.retrieveMultipleRecords).not.toHaveBeenCalled();
  });
});
