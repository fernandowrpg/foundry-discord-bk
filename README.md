# Discord World Backup (Foundry VTT v13)

Backup automático dos dados do mundo enviado para um webhook do Discord.

## Instalação
No Foundry: **Add-on Modules → Install Module**, cole no campo *Manifest URL*:

```
https://github.com/fernandowrpg/foundry-discord-bk/releases/latest/download/module.json
```

## Uso
1. Ative o módulo no mundo.
2. Em **Configurações do módulo**, cole a URL do webhook do Discord (fica salva só no seu usuário).
3. Ao abrir a mesa como GM, o backup roda se já tiver passado o intervalo (padrão 24h). Há também o botão **Fazer backup agora**.

O backup inclui atores, itens, cenas, diários, tabelas, playlists, macros, cartas, combates, pastas, compêndios do mundo e configurações. Não inclui imagens/áudio. Arquivos acima de 9 MB são enviados em partes.

## Restauração
Em **Configurações → Configurar módulos → Discord World Backup**, clique em **Importar arquivo de backup** (só GM). Selecione o `.json.gz` baixado do Discord (ou todas as partes `.partNN` de uma vez), escolha **Mesclar** (só cria o que não existe) ou **Substituir** (apaga o atual e recria), marque as coleções, compêndios e/ou configurações e confirme. Depois recarregue a página (F5).

Também dá para chamar por macro: `game.modules.get("discord-world-backup").api.restoreBackup()` (veja [`restore-macro.js`](restore-macro.js)).

## Publicar nova versão
Suba o campo `version` no `module.json` (ex.: `1.1.1`) e faça push na `main`. O workflow cria a tag `v<versão>` e a release com `module.json` e `module.zip`. Se a tag da versão já existir, nada é publicado.

Também funciona enviando a tag manualmente: `git tag v1.1.1 && git push origin v1.1.1`.
