import { Bot, InlineKeyboard } from 'grammy';

const BOT_TOKEN = process.env.BOT_TOKEN;
const WEBAPP_URL = process.env.WEBAPP_URL; // public https URL of the mini app

if (!BOT_TOKEN) { console.error('Set BOT_TOKEN'); process.exit(1); }
if (!WEBAPP_URL) { console.error('Set WEBAPP_URL (public https)'); process.exit(1); }

const bot = new Bot(BOT_TOKEN);

// /start [ref<id>]  -> greet + open web app; pass referral into the app via start_param
bot.command('start', async (ctx) => {
  const payload = ctx.match || '';                 // e.g. "ref123456"
  const url = payload ? `${WEBAPP_URL}#tgWebAppStartParam=${encodeURIComponent(payload)}` : WEBAPP_URL;
  const kb = new InlineKeyboard().webApp('🏠 Открыть Мой Двор', url);
  const myId = ctx.from.id;
  await ctx.reply(
    'Добро пожаловать в *Мой Двор* 🏡\n\n' +
    'Обустрой квартиру мечты, заведи семью и копи скидку на *настоящую* квартиру.\n\n' +
    `Зови друзей — оба получаете бонус к скидке:\n` +
    `\`https://t.me/${ctx.me.username}?start=ref${myId}\``,
    { parse_mode: 'Markdown', reply_markup: kb }
  );
});

bot.command('invite', async (ctx) => {
  await ctx.reply(`Твоя ссылка-приглашение:\nhttps://t.me/${ctx.me.username}?start=ref${ctx.from.id}`);
});

bot.catch((err) => console.error('bot error', err));
bot.start();
console.log('Bot started');
