// Restaurar backup do "Discord World Backup" (Foundry v13)
// A restauração agora fica em Configurações → Configurar módulos → "Importar arquivo de backup".
// Esta macro é só um atalho: crie uma macro do tipo "Script", cole este código e execute como GM.
const api = game.modules.get("discord-world-backup")?.api;
if (!api?.restoreBackup) return ui.notifications.error("Ative o módulo Discord World Backup neste mundo.");
api.restoreBackup();
