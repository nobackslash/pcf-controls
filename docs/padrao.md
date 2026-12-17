# Guia de padronização

## Estrutura de um controle

```
controls/NomeDoControle/
├── NomeDoControle/               código-fonte
│   ├── ControlManifest.Input.xml
│   ├── index.ts                  só liga o framework ao componente
│   ├── components/               React
│   └── core/                     lógica sem interface, testável
├── tests/
├── docs/screenshot.png
├── solution/                     NomeDoControleSolution.cdsproj e src/
├── NomeDoControle.pcfproj
├── package.json
├── CHANGELOG.md
└── README.md
```

## Convenções

| Item | Padrão |
|---|---|
| Pasta, construtor e solução | `PascalCase`, o mesmo nome nos três |
| Namespace | `Nobackslash` |
| Publisher e prefixo | `nobackslash` e `nbs` |
| Versão | [SemVer](https://semver.org/lang/pt-BR/), por controle |
| Tag de release | `NomeDoControle-vX.Y.Z` |
| Scripts do `package.json` | `build`, `start`, `lint`, `typecheck`, `test`, `solution` |

Namespace, construtor e prefixo formam a identidade do controle no Dataverse. Mudar qualquer um deles cria outro controle, em vez de atualizar o existente.

## Dados e nomes

Este repositório não leva nome de empresa, cliente, projeto ou pessoa. Isso vale para código, manifest, solução, prints, commits e releases. Use `contoso_` nos exemplos de nome lógico e dados fictícios nos prints.

## Novo controle

1. Copie `controls/ImageThumbnailGrid` e troque o nome em pastas, arquivos e conteúdo.
2. Gere um GUID novo para o `ProjectGuid` do `.pcfproj` e outro para o do `.cdsproj`.
3. Volte as versões para `1.0.0` e limpe o `CHANGELOG.md`.
4. Escreva o README com: print, recursos, propriedades, configuração e limitações.
5. Inclua uma linha na tabela do README da raiz.

O CI encontra o controle sozinho pela pasta.

## Nova versão

1. Atualize a versão em três arquivos:
   - `ControlManifest.Input.xml` (`1.1.0`)
   - `package.json` (`1.1.0`)
   - `solution/src/Other/Solution.xml` (`1.1.0.0`)
2. Descreva a mudança no `CHANGELOG.md`, em uma seção `## 1.1.0`.
3. Depois do merge na `main`, crie a tag:

```bash
git tag ImageThumbnailGrid-v1.1.0
git push origin ImageThumbnailGrid-v1.1.0
```

O workflow confere as três versões, testa, gera as soluções e publica a release com o texto do changelog.
