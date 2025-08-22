// Example integration for sacrifice clock system
// Add this to your bot's ready event or main file

const sacrificeClock = require('./patterns/sacrificeClock');

// In your bot's ready event:
client.on('ready', async () => {
    console.log(`${client.user.tag} is online!`);
    
    // Initialize sacrifice clocks for all guilds
    await sacrificeClock.initializeAllClocks(client);
});

// When bot joins a new guild:
client.on('guildCreate', async (guild) => {
    // Check if this guild has sacrifice configured
    const serversConfig = require('./data/servers.json');
    const serverConfig = serversConfig.find(s => s.guildId === guild.id);
    
    if (serverConfig?.sacrificeChannelId) {
        sacrificeClock.startClock(guild);
        console.log(`Started sacrifice clock for new guild: ${guild.name}`);
    }
});

// When bot leaves a guild:
client.on('guildDelete', async (guild) => {
    sacrificeClock.stopClock(guild.id);
    console.log(`Stopped sacrifice clock for guild: ${guild.name}`);
});

// Optional: Command to manually trigger sacrifice (for testing)
// Add this to your command handler
if (commandName === 'forcesacrifice') {
    // Check if user is admin/owner
    if (!message.member.permissions.has('ADMINISTRATOR')) {
        return message.reply('You need administrator permissions to force a sacrifice!');
    }
    
    const result = await sacrificeClock.forceSacrifice(message.guild);
    if (result) {
        message.reply('🔥 Sacrifice has been triggered!');
    } else {
        message.reply('❌ Could not trigger sacrifice. Check configuration.');
    }
}

// Optional: Command to check time until next sacrifice
if (commandName === 'sacrificetime') {
    const Sacrifice = require('./models/SacrificeSchema');
    const serversConfig = require('./data/servers.json');
    
    const serverConfig = serversConfig.find(s => s.guildId === message.guild.id);
    if (!serverConfig?.sacrificeChannelId) {
        return message.reply('No sacrifice channel configured for this server.');
    }
    
    const sacrificeData = await Sacrifice.findOne({
        guildId: message.guild.id,
        channelId: serverConfig.sacrificeChannelId
    });
    
    if (!sacrificeData || !sacrificeData.nextSacrificeTime) {
        return message.reply('No sacrifice scheduled yet.');
    }
    
    const timeLeft = new Date(sacrificeData.nextSacrificeTime).getTime() - Date.now();
    
    if (timeLeft <= 0) {
        message.reply('🔥 Sacrifice is imminent!');
    } else {
        const hours = Math.floor(timeLeft / (1000 * 60 * 60));
        const minutes = Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60));
        message.reply(`⏰ Next sacrifice in: ${hours}h ${minutes}m`);
    }
}

module.exports = { /* your exports */ };
