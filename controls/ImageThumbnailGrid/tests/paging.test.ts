import { describe, expect, it } from "vitest";
import { DataSetPager } from "../ImageThumbnailGrid/core/paging";

function simulate(total: number, options: { ignoreSize?: boolean; noLoading?: boolean } = {}) {
  let size = 4;
  let shown = Math.min(size, total);
  const queue: (() => void)[] = [];
  const state = { total, loading: false };
  const dataset = {
    get loading() {
      return state.loading;
    },
    get sortedRecordIds() {
      return Array.from({ length: shown }, (_, i) => String(i));
    },
    refresh: () => queue.push(() => (shown = Math.min(size, state.total))),
    paging: {
      get hasNextPage() {
        return shown < state.total;
      },
      setPageSize: (n: number) => {
        if (!options.ignoreSize) size = n;
      },
      loadNextPage: () => queue.push(() => (shown = Math.min(shown + size, state.total))),
    },
  };
  const pager = new DataSetPager();
  const step = () => pager.step(dataset as unknown as ComponentFramework.PropertyTypes.DataSet);
  const settle = () => {
    step();
    for (let i = 0; queue.length > 0; i++) {
      if (i > 500) throw new Error("loop de paginação");
      const run = queue.shift()!;
      step(); // renderização antes de o carregamento começar
      if (!options.noLoading) {
        state.loading = true;
        step();
      }
      run();
      state.loading = false;
      step();
    }
    return shown;
  };
  return { settle, dataset, state };
}

describe("DataSetPager", () => {
  it.each([0, 3, 4, 12, 250, 251, 600])("carrega os %i registros", (total) => {
    expect(simulate(total).settle()).toBe(total);
  });

  it("funciona se o host não sinaliza loading ou ignora o tamanho da página", () => {
    expect(simulate(12, { noLoading: true }).settle()).toBe(12);
    expect(simulate(12, { ignoreSize: true }).settle()).toBe(12);
  });

  it("continua completo depois de incluir e excluir", () => {
    const sim = simulate(600);
    sim.settle();
    for (const total of [601, 598]) {
      sim.state.total = total;
      sim.dataset.refresh();
      expect(sim.settle()).toBe(total);
    }
  });
});
