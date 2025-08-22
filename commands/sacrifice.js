const { SlashCommandBuilder } = require('discord.js');
const sacrificeClock = require('../patterns/sacrificeClock');
const Sacrifice = require('../models/SacrificeSchema');
const serversConfig = require('../data/servers.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('sacrifice')
        .setDescription('Manage the sacrifice system')
        .addSubcommand(subcommand =>
            subcommand
                .setName('status')
                .setDescription('Check when the next sacrifice will occur'))
        .addSubcommand(subcommand =>
            subcommand
                .setName('force')
                .setDescription('Force start a sacrifice (Admin only)')),
    
    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();
        
        // Get sacrifice channel for this guild
        const serverConfig = serversConfig.find(s => s.guildId === interaction.guild.id);
        if (!serverConfig?.sacrificeChannelId) {
            return interaction.reply({
                content: '❌ No sacrifice channel configured for this server.',
                ephemeral: true
            });
        }
        
        if (subcommand === 'status') {
            // Check sacrifice status
            const sacrificeData = await Sacrifice.findOne({
                guildId: interaction.guild.id,
                channelId: serverConfig.sacrificeChannelId
            });
            
            if (!sacrificeData) {
                return interaction.reply({
                    content: '⏰ No sacrifice data found. The first sacrifice will be scheduled soon!',
                    ephemeral: true
                });
            }
            
            if (sacrificeData.isSacrificing) {
                return interaction.reply({
                    content: '🔥 **A SACRIFICE IS CURRENTLY IN PROGRESS!** 🔥\n*The void is feeding...*',
                    ephemeral: false
                });
            }
            
            const nextTime = sacrificeData.nextSacrificeTime 
                ? new Date(sacrificeData.nextSacrificeTime).getTime() 
                : null;
            
            if (!nextTime) {
                return interaction.reply({
                    content: '⏰ Next sacrifice will be scheduled after the current one completes.',
                    ephemeral: true
                });
            }
            
            const timeLeft = nextTime - Date.now();
            
            if (timeLeft <= 0) {
                return interaction.reply({
                    content: '🔥 **SACRIFICE IS IMMINENT!** 🔥\n*The void hungers... it begins soon!*',
                    ephemeral: false
                });
            }
            
            // Format time remaining
            const days = Math.floor(timeLeft / (1000 * 60 * 60 * 24));
            const hours = Math.floor((timeLeft % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
            const minutes = Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60));
            const seconds = Math.floor((timeLeft % (1000 * 60)) / 1000);
            
            let timeString = '';
            if (days > 0) timeString += `${days} day${days !== 1 ? 's' : ''}, `;
            if (hours > 0) timeString += `${hours} hour${hours !== 1 ? 's' : ''}, `;
            if (minutes > 0) timeString += `${minutes} minute${minutes !== 1 ? 's' : ''}, `;
            timeString += `${seconds} second${seconds !== 1 ? 's' : ''}`;
            
            // Add flavor text based on time remaining
            let flavorText = '';
            if (days > 0) {
                flavorText = '\n*The void slumbers peacefully... for now.*';
            } else if (hours > 12) {
                flavorText = '\n*The hunger stirs in the darkness.*';
            } else if (hours > 6) {
                flavorText = '\n*The void begins to wake...*';
            } else if (hours > 1) {
                flavorText = '\n*The hunger grows stronger!*';
            } else if (minutes > 30) {
                flavorText = '\n*The void\'s appetite is insatiable!*';
            } else if (minutes > 10) {
                flavorText = '\n⚠️ *THE HUNGER IS OVERWHELMING!* ⚠️';
            } else {
                flavorText = '\n🔥 **THE FEAST APPROACHES!** 🔥';
            }
            
            // Get total devour points
            const totalPoints = sacrificeData.totalGuildDevourPoints || 0;
            
            return interaction.reply({
                content: `⏰ **Next Sacrifice In:** ${timeString}${flavorText}\n\n` +
                         `📊 **Total Power Consumed:** ${totalPoints} points\n` +
                         `📍 **Channel:** <#${serverConfig.sacrificeChannelId}>`,
                ephemeral: false
            });
            
        } else if (subcommand === 'force') {
            // Check admin permissions
            if (!interaction.member.permissions.has('Administrator')) {
                return interaction.reply({
                    content: '❌ You need Administrator permissions to force a sacrifice!',
                    ephemeral: true
                });
            }
            
            // Check if sacrifice is already running
            const sacrificeData = await Sacrifice.findOne({
                guildId: interaction.guild.id,
                channelId: serverConfig.sacrificeChannelId,
                isSacrificing: true
            });
            
            if (sacrificeData) {
                return interaction.reply({
                    content: '⚠️ A sacrifice is already in progress!',
                    ephemeral: true
                });
            }
            
            await interaction.reply({
                content: '🔥 **FORCING THE SACRIFICE!** 🔥\n*The void awakens at your command...*',
                ephemeral: false
            });
            
            // Force the sacrifice
            const result = await sacrificeClock.forceSacrifice(interaction.guild);
            
            if (!result) {
                await interaction.followUp({
                    content: '❌ Failed to start sacrifice. Check console for errors.',
                    ephemeral: true
                });
            }
        }
    }
};
