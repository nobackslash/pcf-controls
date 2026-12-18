# GroupedItemPicker

Seletor em dois passos para uma relação N:N do Dataverse: escolha um grupo e marque vários itens dele, como um fabricante e os produtos dele, uma categoria e os serviços dela, ou um sistema e os módulos dele. A escolha fica gravada na relação N:N, e um resumo legível vai para uma coluna de texto.

![Janela de seleção com um grupo escolhido, a lista de itens dele e dois itens marcados](docs/screenshot.png)

<sub>Dados fictícios.</sub>

## Recursos

- Lista de grupos e, para o grupo escolhido, a lista de itens com busca sem acento e **Marcar todos**
- Um grupo por registro, com confirmação antes de desmarcar os itens do anterior, ou itens de vários grupos
- Grupos com itens marcados aparecem com a quantidade ao lado do nome
- O **OK** grava direto na relação N:N: o formulário não fica com alteração pendente
- Na gravação, compara com o que está no servidor, para não duplicar um vínculo feito por outra pessoa
- Resumo em texto, como `Grupo A: Item 1, Item 2; Grupo B: Item 3`, para views, relatórios e fluxos
- Cadastro relido a cada abertura da janela, para mostrar grupos e itens criados em outras telas
- Itens e grupos inativos somem da escolha, mas continuam visíveis, marcados como inativos, nos registros que já os usam
- Respeita formulário somente leitura e segurança de coluna

## Modelo de dados

```
contoso_grupo  1 ──── N  contoso_item  N ──── N  tabela do formulário
                                                  └ coluna de resumo (texto)
```

O registro não guarda o grupo: ele sai do lookup de cada item. Por isso trocar entre um e vários grupos é só uma propriedade do controle, sem migrar dados.

## Propriedades

| Propriedade | Tipo | Obrigatória | Padrão | Descrição |
|---|---|---|---|---|
| `summaryValue` | Texto ou várias linhas | Sim | | Coluna que recebe o resumo da escolha |
| `groupEntity` | Texto | Sim | | Nome lógico da tabela de grupos, ex.: `contoso_grupo` |
| `itemEntity` | Texto | Sim | | Nome lógico da tabela de itens, ex.: `contoso_item` |
| `relationshipName` | Texto | Sim | | Nome da relação N:N entre a tabela do formulário e a de itens, ex.: `contoso_projeto_contoso_item` |
| `groupMode` | Opção | Não | `single` | `single` (um grupo) ou `multiple` (vários) |
| `dialogTitle` | Texto | Não | Selecionar itens | Texto do botão e do título da janela |
| `groupLookup` | Texto | Não | nome da tabela de grupos | Lookup do item para o grupo, ex.: `contoso_grupo` |

O controle lê a chave, o nome e o EntitySetName de cada tabela nos metadados do Dataverse. O lookup aceita o nome lógico (`contoso_grupo`) ou o formato da Web API (`_contoso_grupo_value`).

O nome da relação diferencia maiúsculas e minúsculas. Para conferir o nome exato, abra no navegador, com o app aberto:

```
https://<ambiente>.crm.dynamics.com/api/data/v9.2/EntityDefinitions(LogicalName='contoso_item')/ManyToManyRelationships?$select=SchemaName,Entity1LogicalName,Entity2LogicalName
```

## Configuração

1. Crie a tabela de grupos e a tabela de itens. Na de itens, crie um lookup obrigatório para a de grupos. Se o lookup tiver o mesmo nome da tabela de grupos, a propriedade `groupLookup` fica em branco.
2. Crie a relação muitos-para-muitos entre a tabela do formulário e a de itens.
3. Na tabela do formulário, crie a coluna de resumo, de texto de várias linhas, e deixe ela opcional.
4. Importe a solução da [release](../../../../releases?q=GroupedItemPicker).
5. No editor do formulário, selecione a coluna de resumo e abra **Componentes > Obter mais componentes**. Adicione **Seletor de Grupo e Itens**.
6. Preencha as tabelas e a relação, salve e publique.
7. Dê aos usuários os privilégios **Acrescentar** e **Acrescentar a** nas duas tabelas da relação, e leitura nas tabelas de grupos e itens.

Para o cadastro, uma subgrade de itens no formulário do grupo é o caminho mais curto: quem mantém a lista cadastra os itens dentro do grupo.

## Limitações

- Registro novo precisa ser salvo antes da escolha, porque a relação N:N precisa do ID dele.
- O resumo é gravado no servidor no **OK**, então o valor da coluna na tela só atualiza quando o formulário recarrega. Não marque a coluna de resumo como obrigatória.
- Renomear um grupo ou item atualiza a tela na hora, mas o resumo de cada registro só muda na próxima vez que alguém alterar a escolha dele.
- O resumo é cortado com `…` no tamanho da coluna. A escolha completa continua na relação.
- Não funciona offline: a associação N:N usa a Web API.
- Excluir um item apaga o vínculo em todos os registros. Para tirar da lista, desative.
- Textos da interface só em português.

## Histórico

Veja o [CHANGELOG](CHANGELOG.md).
