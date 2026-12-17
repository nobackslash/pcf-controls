# pcf-controls

Componentes [PCF](https://learn.microsoft.com/power-apps/developer/component-framework/overview) (Power Apps Component Framework) para Power Apps e Dataverse.

Cada controle é independente: tem a própria versão, solução e release.

## Controles

| Controle | O que faz | Tipo | Download |
|---|---|---|---|
| [ImageThumbnailGrid](controls/ImageThumbnailGrid) | Grade com miniaturas de uma coluna de Imagem do Dataverse | Dataset, model-driven | [Releases](../../releases?q=ImageThumbnailGrid) |
| [AreaHierarchyPicker](controls/AreaHierarchyPicker) | Seletor em árvore de três níveis, gravado como texto | Campo, model-driven | [Releases](../../releases?q=AreaHierarchyPicker) |

[![Grade com miniaturas, seleção e botões Novo e Excluir](controls/ImageThumbnailGrid/docs/screenshot.png)](controls/ImageThumbnailGrid)

## Instalação

1. Baixe a solução do controle em [Releases](../../releases):
   - `*_managed.zip` para homologação e produção
   - `*.zip` sem sufixo para desenvolvimento
2. No [Power Apps](https://make.powerapps.com), abra **Soluções > Importar solução** e selecione o arquivo.
3. Siga a configuração no README do controle.

## Desenvolvimento

Requer Node.js 22 e .NET SDK 8. Os comandos rodam na pasta do controle:

```bash
cd controls/ImageThumbnailGrid
npm ci
npm start           # ambiente de teste local
npm run lint
npm run typecheck
npm test
npm run solution    # gera os .zip em solution/bin/Release
```

Para incluir um controle ou publicar uma versão, veja o [guia de padronização](docs/padrao.md).
