import { describe, expect, it } from "vitest";
import {
  buildNewRecordRequest,
  findLookupInFilter,
  findLookupInRecord,
} from "../ImageThumbnailGrid/core/parent";

const ID = "11111111-aaaa-4bbb-8ccc-222222222222";
const parent = { entityTypeName: "contoso_projeto", entityId: `{${ID}}`, entityRecordName: "Alfa" };

describe("vínculo com o registro pai", () => {
  it("acha o lookup em filtro aninhado, com GUID em outro formato", () => {
    const filter = {
      conditions: [{ attributeName: "statecode", value: 0 }],
      filters: [{ conditions: [{ attributeName: "Contoso_ProjetoId", value: [`{${ID.toUpperCase()}}`] }] }],
    };
    expect(findLookupInFilter(filter, ID)).toBe("contoso_projetoid");
    expect(findLookupInFilter(null, ID)).toBeUndefined();
  });

  it("acha o lookup no registro da Web API", () => {
    expect(findLookupInRecord({ contoso_nome: ID, _contoso_projetoid_value: ID }, ID)).toBe(
      "contoso_projetoid"
    );
  });

  it("monta os parâmetros da criação rápida", () => {
    expect(buildNewRecordRequest("contoso_foto", parent, "contoso_projetoid").parameters).toEqual({
      contoso_projetoid: ID,
      contoso_projetoidname: "Alfa",
      contoso_projetoidtype: "contoso_projeto",
    });
    expect(buildNewRecordRequest("contoso_foto", undefined, "").parameters).toBeUndefined();
  });
});
