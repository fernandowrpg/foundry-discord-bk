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
Crie uma macro do tipo **Script** com o conteúdo de [`restore-macro.js`](restore-macro.js) e execute como GM. Selecione o `.json.gz` (ou todas as partes `.partNN`) e escolha **Mesclar** ou **Substituir**.

## Publicar nova versão
```
git tag v1.0.1 && git push origin v1.0.1
```
O workflow gera a release com `module.json` e `module.zip`.
