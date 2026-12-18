# pcf-controls

Componentes [PCF](https://learn.microsoft.com/power-apps/developer/component-framework/overview) (Power Apps Component Framework) para aplicativos model-driven do Power Apps e Dataverse.

Cada componente é independente: tem a própria versão, solução e release.

## Instalação

Vale para todos os componentes. O README de cada um lista as propriedades que ele pede.

1. Abra [Releases](../../releases) e baixe a solução do componente:
   - `NomeDoComponente_X.Y.Z_managed.zip` para homologação e produção
   - `NomeDoComponente_X.Y.Z.zip` para desenvolvimento
2. No [Power Apps](https://make.powerapps.com), escolha o ambiente e abra **Soluções > Importar solução**. Selecione o arquivo e conclua a importação.
3. Abra o formulário da tabela no editor e selecione a coluna ou a subgrade que vai usar o componente.
4. No painel de propriedades, abra **Componentes > Obter mais componentes**, escolha o componente e clique em **Adicionar**.
5. Preencha as propriedades do componente. Nomes de tabela e de coluna são sempre o nome lógico, como `contoso_projeto`, e não o nome de exibição.
6. Salve e publique o formulário.

Para atualizar, importe a versão nova da solução no mesmo ambiente. A configuração dos formulários é mantida.

## Componentes

### Image Thumbnail Grid

Grade que substitui a subgrade e mostra a miniatura de uma coluna de Imagem de cada registro.

[![Grade com miniaturas, seleção e botões Novo e Excluir](controls/ImageThumbnailGrid/docs/screenshot.png)](controls/ImageThumbnailGrid)

[Documentação](controls/ImageThumbnailGrid) · [Download](../../releases?q=ImageThumbnailGrid)

### Area Hierarchy Picker

Seletor em árvore de três níveis, como diretoria, gerência geral e gerência, que grava a escolha como texto em uma coluna.

[![Janela de seleção com busca e árvore de áreas, com duas áreas marcadas](controls/AreaHierarchyPicker/docs/screenshot.png)](controls/AreaHierarchyPicker)

[Documentação](controls/AreaHierarchyPicker) · [Download](../../releases?q=AreaHierarchyPicker)

### Grouped Item Picker

Seletor de um grupo e de vários itens dele, como um fabricante e os produtos dele, gravado numa relação N:N.

[![Janela de seleção com um grupo escolhido, a lista de itens dele e dois itens marcados](controls/GroupedItemPicker/docs/screenshot.png)](controls/GroupedItemPicker)

[Documentação](controls/GroupedItemPicker) · [Download](../../releases?q=GroupedItemPicker)

## Desenvolvimento

Requer Node.js 22 e .NET SDK 8. Os comandos rodam na pasta do componente:

```bash
cd controls/NomeDoComponente
npm ci
npm start           # ambiente de teste local
npm run lint
npm run typecheck
npm test
npm run solution    # gera os .zip em solution/bin/Release
```

Para incluir um componente ou publicar uma versão, veja o [guia de padronização](docs/padrao.md).
