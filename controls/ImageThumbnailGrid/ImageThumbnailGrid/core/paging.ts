type DataSet = ComponentFramework.PropertyTypes.DataSet;

export const PAGE_SIZE = 250;

/**
 * Carrega todas as páginas do dataset. Sem isso, a grade mostra só a primeira página,
 * cujo tamanho vem da configuração da subgrade.
 *
 * Chame `step` a cada `updateView`: cada chamada dispara no máximo uma requisição.
 */
export class DataSetPager {
  private pageSizeSet = false;
  private waitingRefresh = false;
  private countBeforeRefresh = -1;
  private lastCount = -1;

  public step(dataset: DataSet): void {
    const paging = dataset.paging;
    if (!paging) return;

    if (dataset.loading) {
      this.waitingRefresh = false;
      return;
    }

    if (!paging.hasNextPage) {
      this.waitingRefresh = false;
      this.lastCount = -1;
      return;
    }

    const count = dataset.sortedRecordIds.length;

    if (!this.pageSizeSet) {
      this.pageSizeSet = true;
      this.waitingRefresh = true;
      this.countBeforeRefresh = count;
      paging.setPageSize(PAGE_SIZE);
      dataset.refresh();
      return;
    }

    // Uma renderização pode chegar entre o refresh() e o início do carregamento.
    if (this.waitingRefresh) {
      if (count === this.countBeforeRefresh) return;
      this.waitingRefresh = false;
    }

    // Nada novo chegou desde o último pedido: evita loop.
    if (count === this.lastCount) return;

    this.lastCount = count;
    paging.loadNextPage();
  }
}
