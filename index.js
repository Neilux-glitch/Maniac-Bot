require("dotenv").config();

const {
  Client,
  GatewayIntentBits,
  AttachmentBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} = require("discord.js");

const { createCanvas, loadImage } = require("@napi-rs/canvas");

const fs = require("fs");
const https = require("https");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

const originalesMap = new Map();

const CHANNEL_ID = "1510020213825998959";

console.log("🟡 Bot iniciando...");

// DOWNLOAD
function download(url, path) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(path);

    https.get(url, (res) => {
      res.pipe(file);

      file.on("finish", () => {
        file.close();
        resolve();
      });

    }).on("error", (err) => {
      fs.unlink(path, () => {});
      reject(err);
    });
  });
}

// ROUND RECT
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// COLOR PROMEDIO
function getAverageColor(img) {
  const c = createCanvas(50, 50);
  const ctx = c.getContext("2d");

  ctx.drawImage(img, 0, 0, 50, 50);

  const data = ctx.getImageData(0, 0, 50, 50).data;

  let r = 0, g = 0, b = 0, count = 0;

  for (let i = 0; i < data.length; i += 4) {
    r += data[i];
    g += data[i + 1];
    b += data[i + 2];
    count++;
  }

  return {
    r: Math.floor(r / count),
    g: Math.floor(g / count),
    b: Math.floor(b / count)
  };
}

// READY
client.once("ready", () => {
  console.log(`🟢 Conectado como ${client.user.tag}`);
});

// MESSAGE
client.on("messageCreate", async (message) => {

  if (message.author.bot) return;
  if (message.channel.id !== CHANNEL_ID) return;

  const attachments = [...message.attachments.values()];

  if (attachments.length < 2) return;

  const isImage = (url) =>
    url.includes(".png") ||
    url.includes(".jpg") ||
    url.includes(".jpeg") ||
    url.includes(".webp");

  if (!attachments.every(a => isImage(a.url))) return;

  const avatar = attachments[0].url;
  const banner = attachments[1].url;

  try {

    await download(avatar, "./avatar.png");
    await download(banner, "./banner.png");

    const avatarImg = await loadImage("./avatar.png");
    const bannerImg = await loadImage("./banner.png");

    const canvas = createCanvas(900, 500);
    const ctx = canvas.getContext("2d");

    // fondo blur
    ctx.filter = "blur(18px)";
    ctx.drawImage(bannerImg, 0, 0, 900, 500);
    ctx.filter = "none";

    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(0, 0, 900, 500);

    // BANNER MÁS GRANDE
    roundRect(ctx, 120, 40, 760, 290, 35);
    ctx.save();
    ctx.clip();
    ctx.drawImage(bannerImg, 120, 40, 760, 290);
    ctx.restore();

    const color = getAverageColor(avatarImg);
    const neon = `rgba(${color.r},${color.g},${color.b},0.9)`;

    ctx.strokeStyle = neon;
    ctx.lineWidth = 6;
    ctx.shadowColor = neon;
    ctx.shadowBlur = 30;

    roundRect(ctx, 120, 40, 760, 290, 35);
    ctx.stroke();

    // AVATAR MÁS GRANDE
    ctx.save();
    ctx.beginPath();
    ctx.arc(200, 340, 110, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(avatarImg, 85, 225, 220, 220);
    ctx.restore();

    ctx.beginPath();
    ctx.arc(200, 340, 115, 0, Math.PI * 2);
    ctx.strokeStyle = neon;
    ctx.lineWidth = 5;
    ctx.shadowColor = neon;
    ctx.shadowBlur = 25;
    ctx.stroke();

    const attachment = new AttachmentBuilder(
      await canvas.encode("png"),
      { name: "profile.png" }
    );

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("originales")
        .setLabel("📂")
        .setStyle(ButtonStyle.Secondary)
    );

    const msg = await message.channel.send({
      content: `From: <@${message.author.id}>`,
      files: [attachment],
      components: [row]
    });

    originalesMap.set(msg.id, {
      userId: message.author.id,
      avatar,
      banner
    });

    await message.delete().catch(() => {});

    console.log("✅ perfil generado correctamente");

  } catch (err) {
    console.error("🔥 ERROR:", err);
  }
});

// BUTTON
client.on("interactionCreate", async (interaction) => {

  if (!interaction.isButton()) return;
  if (interaction.customId !== "originales") return;

  const data = originalesMap.get(interaction.message.id);

  if (!data) return interaction.reply({ content: "No encontrado", ephemeral: true });

  if (interaction.user.id !== data.userId)
    return interaction.reply({ content: "No puedes usar esto", ephemeral: true });

  await interaction.reply({
    files: [data.avatar, data.banner],
    ephemeral: true
  });
});

client.login(process.env.TOKEN);