import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ThumbnailGrid, ThumbnailGridProps } from "../ImageThumbnailGrid/components/ThumbnailGrid";

afterEach(cleanup);

function setup(confirmed: boolean) {
  const ids = ["a", "b", "c"];
  const deleteRecord = vi.fn((_: string, id: string) =>
    id === "c" ? Promise.reject(new Error("sem permissão")) : Promise.resolve({})
  );
  const openConfirmDialog = vi.fn(() => Promise.resolve({ confirmed }));
  const refresh = vi.fn();
  const props = {
    dataset: {
      loading: false,
      sortedRecordIds: ids,
      records: Object.fromEntries(
        ids.map((id) => [id, { getFormattedValue: () => `Foto ${id}`, getNamedReference: () => id }])
      ),
      columns: [{ name: "nome", displayName: "Título", order: 0 }],
      getTargetEntityType: () => "contoso_foto",
      refresh,
    },
    webAPI: {
      retrieveRecord: (_: string, id: string) =>
        Promise.resolve({ contoso_imagem_url: id === "a" ? "/a.png" : null }),
      deleteRecord,
    },
    navigation: { openConfirmDialog },
    imageColumn: "contoso_imagem",
    thumbnailSize: 48,
    thumbnailMargin: 4,
    imageShape: "rounded",
    parentLookupColumn: "",
  } as unknown as ThumbnailGridProps;
  const view = render(<ThumbnailGrid {...props} />);
  return { view, deleteRecord, openConfirmDialog, refresh };
}

describe("ThumbnailGrid", () => {
  it("mostra a miniatura, ou um marcador quando não há imagem", async () => {
    const { view } = setup(true);
    await waitFor(() => expect(view.container.querySelectorAll("img")).toHaveLength(1));
    expect(screen.getAllByText("—")).toHaveLength(2);
  });

  it("não exclui quando o usuário cancela", async () => {
    const { deleteRecord, openConfirmDialog } = setup(false);
    fireEvent.click(screen.getByLabelText("Selecionar todos"));
    fireEvent.click(screen.getByText("Excluir (3)"));
    await waitFor(() => expect(openConfirmDialog).toHaveBeenCalled());
    expect(deleteRecord).not.toHaveBeenCalled();
    expect(screen.getByText("Excluir (3)")).toBeTruthy();
  });

  it("exclui ao confirmar e mantém selecionado o que falhou", async () => {
    const { deleteRecord, refresh } = setup(true);
    fireEvent.click(screen.getByLabelText("Selecionar todos"));
    fireEvent.click(screen.getByText("Excluir (3)"));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(deleteRecord).toHaveBeenCalledTimes(3);
    await waitFor(() => expect(screen.getByText("Excluir (1)")).toBeTruthy());
  });
});
