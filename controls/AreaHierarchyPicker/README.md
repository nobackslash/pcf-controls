# AreaHierarchyPicker

Seletor em árvore para uma hierarquia de três tabelas do Dataverse, como diretoria, gerência geral e gerência. Grava a escolha como texto numa coluna de várias linhas.

![Janela de seleção com busca e árvore de áreas, com duas áreas marcadas](docs/screenshot.png)

<sub>Dados fictícios.</sub>

## Recursos

- Árvore de três níveis com busca sem acento e sem diferença de maiúsculas
- Seleção de várias áreas, com caixa de seleção, ou de uma só, com clique na linha
- Seleção em qualquer nível: uma diretoria inteira, uma gerência geral ou uma gerência
- Janela com **OK** e **Cancelar**: o formulário só muda quando você confirma
- Árvore recarregada a cada abertura da janela, para mostrar áreas criadas em outras telas
- Coluna opcional com os mesmos caminhos em GUID, que mantém a seleção quando uma área é renomeada ou muda de lugar
- Caminhos que não existem mais continuam gravados e aparecem marcados no resumo, para remoção manual
- Respeita formulário somente leitura e segurança de coluna

## Formato do valor

`_` separa os níveis de um caminho e `|` separa os caminhos. Os caminhos saem em ordem alfabética, para que salvar sem mudanças não altere o valor.

```
Dir. Comercial_GG Vendas_Ger Contas Norte|Dir. Operações
```

Um caminho com menos de três níveis significa a área como um todo. Quando uma área e uma área abaixo dela estão marcadas, só a mais específica é gravada. A outra fica esmaecida na árvore, com uma dica explicando o motivo.

Seleção vazia grava `null`, para que a obrigatoriedade do formulário funcione.

## Propriedades

| Propriedade | Tipo | Obrigatória | Padrão | Descrição |
|---|---|---|---|---|
| `selectionValue` | Várias linhas | Sim | | Coluna que recebe os nomes das áreas escolhidas |
| `selectionIds` | Várias linhas | Não | | Coluna que recebe os mesmos caminhos em GUID. Recomendada e não precisa aparecer no formulário |
| `level1Entity` | Texto | Sim | | Nome lógico da tabela do topo, ex.: `contoso_diretoria` |
| `level2Entity` | Texto | Sim | | Nome lógico da tabela do 2º nível, ex.: `contoso_gerenciageral` |
| `level3Entity` | Texto | Sim | | Nome lógico da tabela do 3º nível, ex.: `contoso_gerencia` |
| `selectionMode` | Opção | Não | `multiple` | `multiple` ou `single` |
| `dialogTitle` | Texto | Não | Selecionar áreas | Título da janela de seleção |
| `nameAttribute` | Texto | Não | `<prefixo>_name` | Coluna com o nome de cada área, igual nas três tabelas |
| `level2ParentAttribute` | Texto | Não | nome da tabela do 1º nível | Lookup do 2º nível para o 1º, ex.: `contoso_diretoria` |
| `level3ParentAttribute` | Texto | Não | nome da tabela do 2º nível | Lookup do 3º nível para o 2º |

Por padrão, o controle deduz as colunas pelos nomes das tabelas: a chave de `contoso_diretoria` é `contoso_diretoriaid`, o nome é `contoso_name` e o lookup no nível de baixo é `contoso_diretoria`. Preencha as três últimas propriedades só quando suas colunas fugirem disso. Os lookups aceitam o nome lógico (`contoso_pai`) ou o formato da Web API (`_contoso_pai_value`).

## Configuração

1. Crie na tabela do formulário uma coluna de texto de várias linhas para os nomes e, se quiser, outra para os GUIDs. Use um tamanho máximo generoso, como 100.000.
2. Importe a solução da [release](../../../../releases?q=AreaHierarchyPicker).
3. No editor do formulário, selecione a coluna dos nomes e abra **Componentes > Obter mais componentes**. Adicione **Seletor Hierárquico de Área**.
4. Preencha as três tabelas com o nome lógico, não com o nome de exibição, e ligue `selectionIds` à coluna de GUIDs.
5. Salve e publique.

## Limitações

- Nomes de área com `_` ou `|` quebram o formato. O controle avisa quando encontra um.
- Só carrega registros ativos. Uma área inativada passa a aparecer como caminho que não existe mais.
- Registros de 2º ou 3º nível sem pai ficam fora da árvore, com um aviso na janela.
- Se o valor passar do tamanho da coluna, o **OK** fica bloqueado com o número de caracteres excedentes.
- Não funciona offline: sem a Web API, mostra uma mensagem de erro.
- Se uma das três consultas falhar, a árvore inteira não carrega, para não permitir uma seleção incompleta.
- Textos da interface só em português.

## Histórico

Veja o [CHANGELOG](CHANGELOG.md).
