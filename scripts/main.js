import { restoreBackup } from "./restore.js";

const MOD = "discord-world-backup";
const CHUNK = 9 * 1024 * 1024; // Discord: ~10 MB por arquivo sem boost
const CHECK_EVERY_MS = 60 * 60 * 1000; // verifica a cada 1h com a mesa aberta

const COLLECTIONS = ["folders", "actors", "items", "scenes", "journal", "tables",
  "playlists", "macros", "cards", "combats", "messages"];

Hooks.once("init", () => {
  // Escopo "user": a URL fica só na conta do GM, players não recebem.
  game.settings.register(MOD, "webhook", {
    name: "URL do webhook do Discord",
    hint: "Fica salva só no seu usuário (jogadores não veem).",
    scope: "user", config: true, type: String, default: ""
  });
  game.settings.register(MOD, "intervalHours", {
    name: "Intervalo entre backups (horas)",
    scope: "world", config: true, type: Number, default: 24
  });
  game.settings.register(MOD, "includeChat", {
    name: "Incluir mensagens do chat",
    scope: "world", config: true, type: Boolean, default: false
  });
  game.settings.register(MOD, "lastBackup", {
    scope: "world", config: false, type: Number, default: 0
  });
  game.settings.registerMenu(MOD, "runNow", {
    name: "Backup agora", label: "Fazer backup agora", icon: "fas fa-floppy-disk",
    type: RunNowApp, restricted: true
  });
  game.settings.registerMenu(MOD, "restore", {
    name: "Restaurar backup", label: "Importar arquivo de backup",
    hint: "Selecione o .json.gz (ou todas as partes .partNN) baixado do Discord e restaure os dados neste mundo.",
    icon: "fas fa-upload", type: RestoreApp, restricted: true
  });
});

class RunNowApp extends foundry.applications.api.ApplicationV2 {
  async render() { backupNow(true); return this; }
}

class RestoreApp extends foundry.applications.api.ApplicationV2 {
  async render() { restoreBackup(); return this; }
}

Hooks.once("ready", () => {
  game.modules.get(MOD).api = { backupNow, restoreBackup };
  if (!game.user.isGM) return;
  maybeBackup();
  setInterval(maybeBackup, CHECK_EVERY_MS);
});

function isResponsibleGM() {
  // Evita backups duplicados quando há mais de um GM conectado
  return game.users.activeGM?.isSelf ?? game.user.isGM;
}

async function maybeBackup() {
  if (!isResponsibleGM()) return;
  const hours = game.settings.get(MOD, "intervalHours");
  const last = game.settings.get(MOD, "lastBackup");
  if (Date.now() - last >= hours * 3600 * 1000) await backupNow(false);
}

async function collectData() {
  const includeChat = game.settings.get(MOD, "includeChat");
  const data = {
    meta: {
      world: game.world.id, title: game.world.title,
      system: game.system.id, systemVersion: game.system.version,
      foundry: game.version, date: new Date().toISOString(),
      modules: game.modules.filter(m => m.active).map(m => ({ id: m.id, version: m.version }))
    },
    settings: game.settings.storage.get("world")?.map(s => s.toObject()) ?? [],
    users: game.users.map(u => { const o = u.toObject(); delete o.password; return o; }),
    collections: {},
    packs: {}
  };
  for (const name of COLLECTIONS) {
    if (name === "messages" && !includeChat) continue;
    const col = game[name] ?? game.collections.get(name);
    if (col) data.collections[name] = col.map(d => d.toObject());
  }
  for (const pack of game.packs.filter(p => p.metadata.packageType === "world")) {
    const docs = await pack.getDocuments();
    data.packs[pack.collection] = { metadata: pack.metadata, documents: docs.map(d => d.toObject()) };
  }
  return data;
}

async function gzip(text) {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"));
  return await new Response(stream).blob();
}

async function send(webhook, content, blob, filename) {
  const form = new FormData();
  form.append("content", content);
  form.append("file", blob, filename);
  const res = await fetch(webhook, { method: "POST", body: form });
  if (!res.ok) throw new Error(`Discord respondeu ${res.status}: ${await res.text()}`);
}

async function backupNow(manual = false) {
  const webhook = game.settings.get(MOD, "webhook");
  if (!webhook?.startsWith("https://discord.com/api/webhooks/")) {
    if (manual || game.user.isGM) ui.notifications.warn("Backup: configure a URL do webhook nas configurações do módulo.");
    return;
  }
  try {
    if (manual) ui.notifications.info("Backup: gerando...");
    const data = await collectData();
    const blob = await gzip(JSON.stringify(data));
    const date = new Date().toISOString().slice(0, 10);
    const base = `${game.world.id}_${date}.json.gz`;
    const label = `📦 Backup **${game.world.title}** – ${date}`;

    if (blob.size <= CHUNK) {
      await send(webhook, label, blob, base);
    } else {
      const parts = Math.ceil(blob.size / CHUNK);
      for (let i = 0; i < parts; i++) {
        const part = blob.slice(i * CHUNK, (i + 1) * CHUNK);
        const n = String(i).padStart(2, "0");
        await send(webhook, `${label} (parte ${i + 1}/${parts})`, part, `${base}.part${n}`);
        await new Promise(r => setTimeout(r, 2000));
      }
    }
    await game.settings.set(MOD, "lastBackup", Date.now());
    ui.notifications.info(`Backup enviado ao Discord (${(blob.size / 1024 / 1024).toFixed(2)} MB).`);
  } catch (err) {
    console.error(`${MOD} |`, err);
    ui.notifications.error(`Backup falhou: ${err.message}`);
  }
}
