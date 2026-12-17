# ImageThumbnailGrid

Substitui a subgrade padrão de aplicativos model-driven por uma grade que mostra a miniatura de uma coluna de Imagem do Dataverse.

![Grade com miniaturas, título, álbum e data, com dois registros selecionados](docs/screenshot.png)

<sub>Dados fictícios.</sub>

## Recursos

- Miniatura em formato quadrado, arredondado ou circular
- Todos os registros da exibição, sem depender do número de linhas da subgrade
- Botão **Novo**, que abre a criação rápida já vinculada ao registro do formulário
- Seleção múltipla e exclusão em lote, com confirmação
- Clique na primeira coluna para abrir o registro

## Propriedades

| Propriedade | Tipo | Obrigatória | Padrão | Descrição |
|---|---|---|---|---|
| `imageColumn` | Texto | Sim | | Nome lógico da coluna de Imagem, ex.: `contoso_foto` |
| `thumbnailSize` | Inteiro | Não | `48` | Largura e altura, em pixels |
| `thumbnailMargin` | Inteiro | Não | `4` | Espaço ao redor da miniatura, em pixels |
| `imageShape` | Opção | Não | `rounded` | `rounded`, `round` ou `square` |
| `parentLookupColumn` | Texto | Não | | Nome lógico do lookup que aponta para o registro do formulário, ex.: `contoso_projetoid` |

Sem `parentLookupColumn`, o controle tenta descobrir a coluna pelo filtro da exibição ou por um registro existente. Preencha quando a tabela tiver mais de um lookup para o mesmo pai, ou quando a subgrade puder começar vazia.

## Configuração

1. Importe a solução da [release](../../../../releases?q=ImageThumbnailGrid).
2. No editor do formulário, selecione a subgrade e abra **Componentes > Obter mais componentes**. Adicione **Image Thumbnail Grid**.
3. Preencha `imageColumn` com o nome lógico, não com o nome de exibição.
4. Salve e publique.

As demais colunas e a ordenação vêm da exibição usada na subgrade.

## Limitações

- Faz uma requisição por registro para obter a miniatura. Exibições com muitas centenas de registros demoram mais para carregar.
- Se uma exclusão falhar, por falta de permissão por exemplo, o registro continua na grade e selecionado, sem mensagem de erro.
- Textos da interface só em português.

## Histórico

Veja o [CHANGELOG](CHANGELOG.md).
