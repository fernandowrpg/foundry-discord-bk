// Restauração de backups do "Discord World Backup" (Foundry v13).
// Aceita o .json.gz (ou .json) ou todas as partes (.part00, .part01...) de uma vez.

export async function restoreBackup() {
  if (!game.user.isGM) return ui.notifications.error("Só o GM pode restaurar.");

  const ORDER = ["folders", "actors", "items", "journal", "tables", "playlists",
    "macros", "cards", "scenes", "combats", "messages"];

  const content = `
    <p>Selecione o arquivo <b>.json.gz</b> ou todas as partes <b>.partNN</b>.</p>
    <input type="file" name="files" multiple>
    <hr>
    <label><input type="radio" name="mode" value="merge" checked> <b>Mesclar</b>: só cria o que não existe (seguro)</label><br>
    <label><input type="radio" name="mode" value="replace"> <b>Substituir</b>: apaga o atual e recria do backup</label>
    <hr>
    <label><input type="checkbox" name="packs" checked> Restaurar compêndios do mundo</label><br>
    <label><input type="checkbox" name="settings"> Restaurar configurações do mundo</label>
    <p><i>Escolha as coleções:</i></p>
    ${ORDER.map(c => `<label style="display:inline-block;width:32%"><input type="checkbox" name="col" value="${c}" ${c === "messages" ? "" : "checked"}> ${c}</label>`).join("")}
  `;

  const opts = await foundry.applications.api.DialogV2.wait({
    window: { title: "Restaurar backup" },
    content,
    buttons: [
      { action: "ok", label: "Restaurar", default: true,
        callback: (ev, btn) => {
          const f = btn.form;
          return {
            files: [...f.elements.files.files],
            mode: f.elements.mode.value,
            packs: f.elements.packs.checked,
            settings: f.elements.settings.checked,
            cols: [...f.querySelectorAll('input[name="col"]:checked')].map(i => i.value)
          };
        } },
      { action: "cancel", label: "Cancelar" }
    ],
    rejectClose: false
  });
  if (!opts || opts === "cancel") return;
  if (!opts.files.length) return ui.notifications.warn("Nenhum arquivo selecionado.");

  // Junta as partes na ordem do nome e descompacta
  const files = opts.files.sort((a, b) => a.name.localeCompare(b.name));
  let blob = new Blob(files);
  let text;
  if (files[0].name.endsWith(".json")) text = await blob.text();
  else text = await new Response(blob.stream().pipeThrough(new DecompressionStream("gzip"))).text();
  const data = JSON.parse(text);

  const ok = await foundry.applications.api.DialogV2.confirm({
    window: { title: "Confirmar" },
    content: `<p>Backup de <b>${data.meta.title}</b> (${data.meta.date.slice(0, 10)}),
      sistema ${data.meta.system} ${data.meta.systemVersion}.</p>
      <p>Modo: <b>${opts.mode === "replace" ? "SUBSTITUIR (apaga o atual!)" : "mesclar"}</b>. Continuar?</p>`
  });
  if (!ok) return;

  if (data.meta.system !== game.system.id)
    ui.notifications.warn(`Backup é do sistema ${data.meta.system}, este mundo usa ${game.system.id}.`);

  // Pastas precisam ser criadas do pai para o filho
  function sortFolders(list) {
    const byId = new Map(list.map(f => [f._id, f]));
    const depth = f => { let d = 0, p = f.folder; while (p && byId.has(p) && d < 50) { d++; p = byId.get(p).folder; } return d; };
    return [...list].sort((a, b) => depth(a) - depth(b));
  }

  async function restoreInto(cls, existingIds, docs, packOpt = {}) {
    if (opts.mode === "replace" && existingIds.length)
      await cls.deleteDocuments(existingIds, { ...packOpt });
    const have = new Set(opts.mode === "replace" ? [] : existingIds);
    const toCreate = docs.filter(d => !have.has(d._id));
    for (let i = 0; i < toCreate.length; i += 100)
      await cls.createDocuments(toCreate.slice(i, i + 100), { keepId: true, ...packOpt });
    return toCreate.length;
  }

  const report = [];
  try {
    for (const name of ORDER) {
      if (!opts.cols.includes(name)) continue;
      let docs = data.collections[name];
      if (!docs?.length) continue;
      const col = game[name];
      if (!col) continue;
      const cls = col.documentClass;
      if (name === "folders") docs = sortFolders(docs);
      const n = await restoreInto(cls, col.map(d => d.id), docs);
      report.push(`${name}: ${n}`);
    }

    if (opts.packs) {
      for (const [key, p] of Object.entries(data.packs ?? {})) {
        let pack = game.packs.get(key);
        if (!pack) {
          const { label, type, name } = p.metadata;
          pack = await foundry.documents.collections.CompendiumCollection.createCompendium({ label, type, name });
        }
        if (pack.locked) await pack.configure({ locked: false });
        const index = await pack.getIndex();
        const n = await restoreInto(pack.documentClass, index.map(i => i._id), p.documents, { pack: pack.collection });
        report.push(`compêndio ${key}: ${n}`);
      }
    }

    if (opts.settings) {
      let n = 0;
      for (const s of data.settings ?? []) {
        const [ns, ...rest] = s.key.split(".");
        const key = rest.join(".");
        if (!game.settings.settings.has(s.key)) continue; // módulo não instalado
        try { await game.settings.set(ns, key, JSON.parse(s.value)); n++; } catch (e) { console.warn("restore setting", s.key, e); }
      }
      report.push(`configurações: ${n}`);
    }

    ChatMessage.create({ whisper: [game.user.id], content: `<b>Backup restaurado</b><br>${report.join("<br>")}` });
    ui.notifications.info("Restauração concluída. Recarregue a página (F5).");
  } catch (err) {
    console.error(err);
    ui.notifications.error(`Falha na restauração: ${err.message}. Restaurado até aqui: ${report.join(", ")}`);
  }
}
