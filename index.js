const { Client, GatewayIntentBits, Partials } = require("discord.js");
const fs = require("fs");
require("dotenv").config();
const express = require("express");

// === KEEP-ALIVE (Render için) ===
const app = express();
app.get("/", (req, res) => res.send("✅ Bot Render üzerinde aktif ve çalışıyor!"));
app.listen(process.env.PORT || 3000, () => console.log("🌐 Keep-alive sunucusu aktif! 7/24 çalışıyor."));

// === DISCORD BOT ===
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildBans
  ],
  partials: [Partials.Message, Partials.Channel, Partials.Reaction],
});

// === AYARLAR ===
const prefix = "!";
const whitelistFile = "whitelist.json";
const logKanalID = "1439885587023921192";
const jailRolID = "1383174983605288992";
const komutYoneticiRolID = "1393925555707052074"; // Komutları kullanabilecek rol

// Dosya kontrolü
if (!fs.existsSync(whitelistFile)) fs.writeFileSync(whitelistFile, JSON.stringify([]));
let whitelist = JSON.parse(fs.readFileSync(whitelistFile));

// === KÜFÜR & REKLAM KELİMELERİ ===
const badWords = [
  "amk","aq","orospu","sikerim","mk","mal","piç","sg","yarrak","göt","ananı","sik",
  "amına","orosbu","pezevenk","gerizekalı","aptal","salak","sikeyim","siktir","oc","oç","oe"
];
const reklamLinkleri = ["discord.gg", "http", "https", ".com", ".net", ".xyz", ".org", ".gg"];

let kufurEngel = true;
let reklamEngel = true;

// === BACKUP & GUARD SYSTEM ===
const guardBackup = { roles: new Map(), channels: new Map() };

// Backup al
const backupGuild = (guild) => {
  guardBackup.roles.set(guild.id, guild.roles.cache.map(r => ({
    name: r.name, color: r.color, hoist: r.hoist,
    permissions: r.permissions.bitfield, position: r.position
  })));

  guardBackup.channels.set(guild.id, guild.channels.cache.map(c => ({
    name: c.name, type: c.type, parentId: c.parentId,
    position: c.position
  })));
};

// Başlangıç backup
client.on("ready", () => {
  client.guilds.cache.forEach(backupGuild);

  // DND ve durum
  setTimeout(async () => {
    await client.user.setActivity("Hatanra Cheat | Güvenlik aktif!", { type: 0 });
    await client.user.setStatus("dnd");
  }, 2000);

  console.log(`✅ ${client.user.tag} olarak giriş yapıldı!`);
});

// === CEZA FONKSİYONU ===
const jailMember = async (member, guild, sebep) => {
  try {
    await member.roles.set([]);
    await member.roles.add(jailRolID);
    const log = guild.channels.cache.get(logKanalID);
    if (log) log.send(`🚨 ${member.user.tag} (${member.id}) **${sebep}** nedeniyle jail'e gönderildi.`);
  } catch (err) {
    console.log("Cezalandırma hatası:", err);
  }
};

// === KOMUTLAR ===
client.on("messageCreate", async (message) => {
  if (!message.guild || message.author.bot) return;
  if (!message.content.startsWith(prefix)) return;

  const args = message.content.slice(prefix.length).trim().split(/ +/);
  const cmd = args.shift().toLowerCase();
  const member = message.member;

  if (!member.roles.cache.has(komutYoneticiRolID))
    return message.reply("❌ Bu komutu kullanma iznin yok.");

  // -- HELP KOMUTU --
  if (cmd === "help") {
    const helpMessage = `
📌 **Hatanra Guard Bot Komutları**

**!küfür-engel aç/kapa** - Küfür engelleme sistemini açar veya kapatır.  
**!reklam-engel aç/kapa** - Reklam engelleme sistemini açar veya kapatır.  
**!whitelist ekle <ID> <yetki>** - Kullanıcıyı whitelist'e ekler.  
**!whitelist sil <ID>** - Kullanıcıyı whitelist'ten siler.  
**!whitelist liste** - Whitelist listesini gösterir.  
**!backup** - Sunucunun yedeğini alır (roller, kanallar, isim, avatar).  
**!backup-yükle** - Alınmış backup'ı sunucuya yükler.  
**!help** - Tüm komutları ve açıklamalarını listeler.
`;
    return message.channel.send(helpMessage);
  }

  // -- KÜFÜR ENGEL --
  if (cmd === "küfür-engel") {
    if (args[0] === "aç") kufurEngel = true, message.reply("✅ Küfür engelleme açıldı.");
    else if (args[0] === "kapa") kufurEngel = false, message.reply("🚫 Küfür engelleme kapatıldı.");
    else message.reply("Kullanım: `!küfür-engel aç` veya `!küfür-engel kapa`");
  }

  // -- REKLAM ENGEL --
  if (cmd === "reklam-engel") {
    if (args[0] === "aç") reklamEngel = true, message.reply("✅ Reklam engelleme açıldı.");
    else if (args[0] === "kapa") reklamEngel = false, message.reply("🚫 Reklam engelleme kapatıldı.");
    else message.reply("Kullanım: `!reklam-engel aç` veya `!reklam-engel kapa`");
  }

  // -- WHITELIST --
  if (cmd === "whitelist") {
    const sub = args.shift();
    if (sub === "ekle") {
      const id = args[0];
      const yetki = args[1] || "normal";
      if (!id) return message.reply("❌ Kullanıcı ID girmelisin. `!whitelist ekle <id> <yetki>`");
      if (whitelist.find(w => w.id === id)) return message.reply("⚠️ Bu kullanıcı zaten whitelist'te.");
      whitelist.push({ id, yetki });
      fs.writeFileSync(whitelistFile, JSON.stringify(whitelist, null, 2));
      message.reply(`✅ <@${id}> whitelist'e **${yetki}** yetkisiyle eklendi.`);
    } 
    else if (sub === "sil") {
      const id = args[0];
      whitelist = whitelist.filter(w => w.id !== id);
      fs.writeFileSync(whitelistFile, JSON.stringify(whitelist, null, 2));
      message.reply(`🗑️ <@${id}> whitelist'ten silindi.`);
    } 
    else if (sub === "liste") {
      if (whitelist.length === 0) return message.reply("📭 Whitelist boş.");
      const list = whitelist.map(w => `<@${w.id}> — ${w.yetki}`).join("\n");
      message.reply(`📋 **Whitelist Listesi:**\n${list}`);
    } 
    else {
      message.reply("Kullanım: `!whitelist ekle/sil/liste`");
    }
  }

  // -- BACKUP --
  if (cmd === "backup") {
    const backup = {
      name: message.guild.name,
      iconURL: message.guild.iconURL(),
      roles: message.guild.roles.cache.map(r => ({
        name: r.name, color: r.color, hoist: r.hoist,
        permissions: r.permissions.bitfield, position: r.position
      })),
      channels: message.guild.channels.cache.map(c => ({
        name: c.name, type: c.type, parentId: c.parentId,
        position: c.position
      }))
    };
    fs.writeFileSync(`backup_${message.guild.id}.json`, JSON.stringify(backup, null, 2));
    message.reply("✅ Sunucu yedeği alındı!");
  }

  if (cmd === "backup-yükle") {
    const filePath = `backup_${message.guild.id}.json`;
    if (!fs.existsSync(filePath)) return message.reply("❌ Backup bulunamadı!");
    const backup = JSON.parse(fs.readFileSync(filePath));

    await message.guild.setName(backup.name);
    if (backup.iconURL) await message.guild.setIcon(backup.iconURL);

    for (const r of backup.roles) {
      if (!message.guild.roles.cache.some(role => role.name === r.name)) {
        await message.guild.roles.create({
          name: r.name, color: r.color, hoist: r.hoist,
          permissions: r.permissions, position: r.position
        });
      }
    }

    for (const c of backup.channels) {
      if (!message.guild.channels.cache.some(ch => ch.name === c.name)) {
        await message.guild.channels.create({
          name: c.name, type: c.type, parent: c.parentId || null,
          position: c.position
        });
      }
    }

    message.reply("✅ Backup sunucuya yüklendi!");
  }
});

// === KÜFÜR & REKLAM ENGEL ===
client.on("messageCreate", async (message) => {
  if (!message.guild || message.author.bot) return;
  const isWhitelisted = whitelist.some(w => w.id === message.author.id);
  if (isWhitelisted) return;

  if (kufurEngel && badWords.some(w => message.content.toLowerCase().includes(w))) {
    await message.delete().catch(() => {});
    const log = message.guild.channels.cache.get(logKanalID);
    if (log) log.send(`🚫 ${message.author} küfür etti: ${message.content}`);

    message.member.kufurUyari = (message.member.kufurUyari || 0) + 1;
    const uyarı = message.member.kufurUyari;
    if (uyarı <= 2) message.channel.send(`${message.author} lütfen küfür etmeyin! (${uyarı}/2 uyarı)`);
    else {
      const dakika = (uyarı - 2) * 5;
      message.channel.send(`${message.author} küfür etmeye devam ettiği için ${dakika} dakika timeout aldı.`);
      await message.member.timeout(dakika * 60 * 1000, "Küfür (artarak timeout)");
    }
  }

  if (reklamEngel && reklamLinkleri.some(l => message.content.toLowerCase().includes(l))) {
    await message.delete().catch(() => {});
    const log = message.guild.channels.cache.get(logKanalID);
    if (log) log.send(`📢 ${message.author} reklam yaptı: ${message.content}`);
    message.channel.send(`${message.author}, reklam yapmak yasak!`);
  }
});

// === ROL VE KANAL GUARD ===
client.on("roleCreate", async (role) => {
  const yapan = (await role.guild.fetchAuditLogs({ type: 30 })).entries.first()?.executor;
  if (!yapan || whitelist.some(w => w.id === yapan.id)) return;
  await role.delete("Whitelist dışı rol oluşturma");
  await jailMember(role.guild.members.cache.get(yapan.id), role.guild, "Rol oluşturma");
  backupGuild(role.guild);
});

client.on("roleDelete", async (role) => {
  const yapan = (await role.guild.fetchAuditLogs({ type: 32 })).entries.first()?.executor;
  if (!yapan || whitelist.some(w => w.id === yapan.id)) return;
  await jailMember(role.guild.members.cache.get(yapan.id), role.guild, "Rol silme");

  const backup = guardBackup.roles.get(role.guild.id);
  const deletedRole = backup?.find(r => r.name === role.name);
  if (deletedRole) {
    await role.guild.roles.create({
      name: deletedRole.name,
      color: deletedRole.color,
      hoist: deletedRole.hoist,
      permissions: deletedRole.permissions,
      position: deletedRole.position,
      reason: "Rol yedekten geri yüklendi"
    });
  }
});

client.on("channelCreate", async (ch) => {
  const yapan = (await ch.guild.fetchAuditLogs({ type: 10 })).entries.first()?.executor;
  if (!yapan || whitelist.some(w => w.id === yapan.id)) return;
  await ch.delete("Whitelist dışı kanal oluşturma");
  await jailMember(ch.guild.members.cache.get(yapan.id), ch.guild, "Kanal oluşturma");
  backupGuild(ch.guild);
});

client.on("channelDelete", async (ch) => {
  const yapan = (await ch.guild.fetchAuditLogs({ type: 12 })).entries.first()?.executor;
  if (!yapan || whitelist.some(w => w.id === yapan.id)) return;
  await jailMember(ch.guild.members.cache.get(yapan.id), ch.guild, "Kanal silme");

  const backup = guardBackup.channels.get(ch.guild.id);
  const deletedChannel = backup?.find(c => c.name === ch.name);
  if (deletedChannel) {
    await ch.guild.channels.create({
      name: deletedChannel.name,
      type: deletedChannel.type,
      parent: deletedChannel.parentId || null,
      position: deletedChannel.position,
      reason: "Kanal yedekten geri yüklendi"
    });
  }
});

// === KICK / BAN GUARD ===
client.on("guildMemberRemove", async (member) => {
  const entry = await member.guild.fetchAuditLogs({ type: 20 }).then(a => a.entries.first());
  if (!entry) return;
  const yapan = entry.executor;
  if (!yapan || whitelist.some(w => w.id === yapan.id)) return;
  await jailMember(member.guild.members.cache.get(yapan.id), member.guild, "Kick atma");
});

client.on("guildBanAdd", async (ban) => {
  const entry = await ban.guild.fetchAuditLogs({ type: 22 }).then(a => a.entries.first());
  if (!entry) return;
  const yapan = entry.executor;
  if (!yapan || whitelist.some(w => w.id === yapan.id)) return;
  await jailMember(ban.guild.members.cache.get(yapan.id), ban.guild, "Ban atma");
});

// === BOT TOKENİ ===
client.login(process.env.TOKEN);

