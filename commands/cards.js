const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const cardManager = require('../cardSystem/cardManager');
const Card = require('../models/CardSchema');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('cards')
        .setDescription('Card collection commands')
        .addSubcommand(subcommand =>
            subcommand
                .setName('collection')
                .setDescription('View your card collection')
                .addStringOption(option =>
                    option.setName('tier')
                        .setDescription('Filter by tier')
                        .setRequired(false)
                        .addChoices(
                            { name: 'Ratbones', value: 'ratbones' },
                            { name: 'Ironwood', value: 'ironwood' },
                            { name: 'Darksteel', value: 'darksteel' },
                            { name: 'Dragonbone', value: 'dragonbone' },
                            { name: 'Mythic', value: 'mythic' },
                            { name: 'Legendary', value: 'legendary' },
                            { name: 'Hell', value: 'hell' }
                        )))
        .addSubcommand(subcommand =>
            subcommand
                .setName('claim')
                .setDescription('Claim a random unowned card'))
        .addSubcommand(subcommand =>
            subcommand
                .setName('stats')
                .setDescription('View your card statistics'))
        .addSubcommand(subcommand =>
            subcommand
                .setName('view')
                .setDescription('View a specific card')
                .addStringOption(option =>
                    option.setName('id')
                        .setDescription('Card ID (first 8 characters)')
                        .setRequired(true)))
        .addSubcommand(subcommand =>
            subcommand
                .setName('trade')
                .setDescription('Trade a card with another user')
                .addStringOption(option =>
                    option.setName('id')
                        .setDescription('Card ID to trade')
                        .setRequired(true))
                .addUserOption(option =>
                    option.setName('user')
                        .setDescription('User to trade with')
                        .setRequired(true)))
        .addSubcommand(subcommand =>
            subcommand
                .setName('guild')
                .setDescription('View guild card statistics'))
        .addSubcommand(subcommand =>
            subcommand
                .setName('top')
                .setDescription('View the most powerful cards'))
        .addSubcommand(subcommand =>
            subcommand
                .setName('recent')
                .setDescription('View recently minted cards')),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();
        const userId = interaction.user.id;
        const guildId = interaction.guild.id;

        switch (subcommand) {
            case 'collection': {
                await interaction.deferReply();
                
                const tier = interaction.options.getString('tier');
                const options = tier ? { tier } : {};
                const cards = await cardManager.getUserCards(userId, guildId, options);
                
                if (cards.length === 0) {
                    return interaction.editReply('You don\'t have any cards yet! Use `/cards claim` to get started.');
                }
                
                // Group cards by tier
                const cardsByTier = {};
                for (const card of cards) {
                    if (!cardsByTier[card.cardTier]) {
                        cardsByTier[card.cardTier] = [];
                    }
                    cardsByTier[card.cardTier].push(card);
                }
                
                const embed = new EmbedBuilder()
                    .setTitle(`${interaction.user.username}'s Card Collection`)
                    .setDescription(`Total Cards: ${cards.length}`)
                    .setColor('#FFD700')
                    .setTimestamp();
                
                const tierOrder = ['hell', 'legendary', 'mythic', 'dragonbone', 'darksteel', 'ironwood', 'ratbones'];
                for (const tier of tierOrder) {
                    if (cardsByTier[tier]) {
                        const tierCards = cardsByTier[tier];
                        const topCard = tierCards.sort((a, b) => b.powerLevel - a.powerLevel)[0];
                        embed.addFields({
                            name: `${tier.toUpperCase()} (${tierCards.length})`,
                            value: `Strongest: ${topCard.powerLevel} PWR\nID: ${topCard.uniqueId.substring(0, 8)}...`,
                            inline: true
                        });
                    }
                }
                
                return interaction.editReply({ embeds: [embed] });
            }
            
            case 'claim': {
                await interaction.deferReply();
                
                const card = await cardManager.claimRandomCard(userId, guildId);
                
                if (!card) {
                    return interaction.editReply('No unowned cards available! Wait for the next sacrifice.');
                }
                
                const embed = cardManager.createCardEmbed(card);
                embed.setTitle('🎉 CARD CLAIMED! 🎉');
                embed.setDescription(`You claimed a **${card.cardTier.toUpperCase()}** card!\n\n${card.description}`);
                
                return interaction.editReply({ embeds: [embed] });
            }
            
            case 'stats': {
                await interaction.deferReply();
                
                const stats = await cardManager.getUserCardStats(userId, guildId);
                
                const embed = new EmbedBuilder()
                    .setTitle(`${interaction.user.username}'s Card Statistics`)
                    .setColor('#00FF00')
                    .addFields(
                        { name: 'Total Cards', value: stats.total.toString(), inline: true },
                        { name: 'Total Power', value: stats.totalPower.toString(), inline: true },
                        { name: 'Average Power', value: stats.averagePower.toString(), inline: true }
                    );
                
                if (stats.total > 0) {
                    let tierBreakdown = '';
                    for (const [tier, count] of Object.entries(stats.byTier)) {
                        tierBreakdown += `${tier.toUpperCase()}: ${count}\n`;
                    }
                    embed.addFields({ name: 'Cards by Tier', value: tierBreakdown || 'None', inline: false });
                    
                    if (stats.rarest) {
                        embed.addFields({
                            name: 'Rarest Card',
                            value: `${stats.rarest.cardTier.toUpperCase()} - ${stats.rarest.powerLevel} PWR`,
                            inline: true
                        });
                    }
                    
                    if (stats.mostPowerful) {
                        embed.addFields({
                            name: 'Most Powerful',
                            value: `${stats.mostPowerful.cardTier.toUpperCase()} - ${stats.mostPowerful.powerLevel} PWR`,
                            inline: true
                        });
                    }
                }
                
                return interaction.editReply({ embeds: [embed] });
            }
            
            case 'view': {
                await interaction.deferReply();
                
                const cardIdPrefix = interaction.options.getString('id');
                
                // Find card by ID prefix
                const card = await Card.findOne({
                    uniqueId: { $regex: `^${cardIdPrefix}`, $options: 'i' },
                    guildId
                });
                
                if (!card) {
                    return interaction.editReply('Card not found! Check the ID and try again.');
                }
                
                const embed = cardManager.createCardEmbed(card);
                
                if (card.cardOwnerId) {
                    try {
                        const owner = await interaction.guild.members.fetch(card.cardOwnerId);
                        embed.setFooter({ text: `Owned by ${owner.user.username}` });
                    } catch {
                        embed.setFooter({ text: 'Owned by Unknown User' });
                    }
                } else {
                    embed.setFooter({ text: 'Unowned - Use /cards claim to claim it!' });
                }
                
                return interaction.editReply({ embeds: [embed] });
            }
            
            case 'trade': {
                await interaction.deferReply();
                
                const cardIdPrefix = interaction.options.getString('id');
                const targetUser = interaction.options.getUser('user');
                
                if (targetUser.id === userId) {
                    return interaction.editReply('You cannot trade with yourself!');
                }
                
                if (targetUser.bot) {
                    return interaction.editReply('You cannot trade with bots!');
                }
                
                // Find the card
                const card = await Card.findOne({
                    uniqueId: { $regex: `^${cardIdPrefix}`, $options: 'i' },
                    cardOwnerId: userId,
                    guildId
                });
                
                if (!card) {
                    return interaction.editReply('Card not found or you don\'t own this card!');
                }
                
                if (!card.tradeable) {
                    return interaction.editReply('This card is not tradeable!');
                }
                
                // Create trade confirmation embed
                const embed = new EmbedBuilder()
                    .setTitle('⚠️ Trade Confirmation Required')
                    .setDescription(`${targetUser}, ${interaction.user} wants to trade you this card:`)
                    .addFields(
                        { name: 'Card', value: `${card.cardTier.toUpperCase()}`, inline: true },
                        { name: 'Power', value: card.powerLevel.toString(), inline: true },
                        { name: 'ID', value: card.uniqueId.substring(0, 8) + '...', inline: true }
                    )
                    .setColor('#FFFF00')
                    .setFooter({ text: `${targetUser.username} must react with ✅ to accept the trade within 30 seconds` });
                
                if (card.imgurUrl) {
                    embed.setThumbnail(card.imgurUrl);
                }
                
                const message = await interaction.editReply({ 
                    content: `${targetUser}`,
                    embeds: [embed] 
                });
                
                await message.react('✅');
                await message.react('❌');
                
                const filter = (reaction, user) => {
                    return ['✅', '❌'].includes(reaction.emoji.name) && user.id === targetUser.id;
                };
                
                try {
                    const collected = await message.awaitReactions({ filter, max: 1, time: 30000, errors: ['time'] });
                    const reaction = collected.first();
                    
                    if (reaction.emoji.name === '✅') {
                        // Execute trade
                        const success = await cardManager.tradeCard(card.uniqueId, userId, targetUser.id);
                        
                        if (success) {
                            embed.setTitle('✅ Trade Successful!')
                                .setDescription(`${card.cardTier.toUpperCase()} card has been transferred to ${targetUser.username}!`)
                                .setColor('#00FF00')
                                .setFooter({ text: 'Trade completed' });
                        } else {
                            embed.setTitle('❌ Trade Failed')
                                .setDescription('Something went wrong during the trade.')
                                .setColor('#FF0000');
                        }
                    } else {
                        embed.setTitle('❌ Trade Declined')
                            .setDescription(`${targetUser.username} declined the trade.`)
                            .setColor('#FF0000');
                    }
                } catch {
                    embed.setTitle('⏰ Trade Expired')
                        .setDescription('The trade offer has expired.')
                        .setColor('#808080');
                }
                
                return interaction.editReply({ embeds: [embed] });
            }
            
            case 'guild': {
                await interaction.deferReply();
                
                const stats = await cardManager.getGuildCardStats(guildId);
                
                const embed = new EmbedBuilder()
                    .setTitle(`${interaction.guild.name} Card Statistics`)
                    .setColor('#9400D3')
                    .addFields(
                        { name: 'Total Cards', value: stats.total.toString(), inline: true },
                        { name: 'Owned', value: stats.owned.toString(), inline: true },
                        { name: 'Unowned', value: stats.unowned.toString(), inline: true }
                    );
                
                // Add tier breakdown
                let tierText = '';
                const tierOrder = ['hell', 'legendary', 'mythic', 'dragonbone', 'darksteel', 'ironwood', 'ratbones'];
                for (const tier of tierOrder) {
                    if (stats.byTier[tier] > 0) {
                        tierText += `${tier.toUpperCase()}: ${stats.byTier[tier]}\n`;
                    }
                }
                
                if (tierText) {
                    embed.addFields({ name: 'Cards by Tier', value: tierText, inline: false });
                }
                
                // Add top collectors
                if (stats.topCollectors.length > 0) {
                    let collectorText = '';
                    for (let i = 0; i < Math.min(5, stats.topCollectors.length); i++) {
                        const collector = stats.topCollectors[i];
                        try {
                            const user = await interaction.guild.members.fetch(collector._id);
                            collectorText += `${i + 1}. ${user.user.username}: ${collector.count} cards (${collector.totalPower} PWR)\n`;
                        } catch {
                            collectorText += `${i + 1}. Unknown: ${collector.count} cards\n`;
                        }
                    }
                    embed.addFields({ name: 'Top Collectors', value: collectorText, inline: false });
                }
                
                return interaction.editReply({ embeds: [embed] });
            }
            
            case 'top': {
                await interaction.deferReply();
                
                const topCards = await cardManager.getTopCardsByPower(guildId, 10);
                
                if (topCards.length === 0) {
                    return interaction.editReply('No cards have been minted yet!');
                }
                
                const embed = new EmbedBuilder()
                    .setTitle('🏆 Most Powerful Cards')
                    .setColor('#FFD700')
                    .setDescription('The strongest cards in the guild:');
                
                for (let i = 0; i < topCards.length; i++) {
                    const card = topCards[i];
                    let ownerName = 'Unowned';
                    
                    if (card.cardOwnerId) {
                        try {
                            const owner = await interaction.guild.members.fetch(card.cardOwnerId);
                            ownerName = owner.user.username;
                        } catch {
                            ownerName = 'Unknown';
                        }
                    }
                    
                    embed.addFields({
                        name: `#${i + 1} - ${card.powerLevel} PWR`,
                        value: `${card.cardTier.toUpperCase()} | Owner: ${ownerName}\nID: ${card.uniqueId.substring(0, 8)}...`,
                        inline: true
                    });
                }
                
                return interaction.editReply({ embeds: [embed] });
            }
            
            case 'recent': {
                await interaction.deferReply();
                
                const recentCards = await cardManager.getRecentCards(guildId, 24);
                
                if (recentCards.length === 0) {
                    return interaction.editReply('No cards have been minted in the last 24 hours.');
                }
                
                const embed = new EmbedBuilder()
                    .setTitle('🆕 Recently Minted Cards')
                    .setColor('#00FFFF')
                    .setDescription(`Cards minted in the last 24 hours: ${recentCards.length}`);
                
                // Group by tier
                const byTier = {};
                for (const card of recentCards) {
                    byTier[card.cardTier] = (byTier[card.cardTier] || 0) + 1;
                }
                
                let summary = '';
                for (const [tier, count] of Object.entries(byTier)) {
                    summary += `${tier.toUpperCase()}: ${count}\n`;
                }
                
                embed.addFields({ name: 'Breakdown by Tier', value: summary, inline: false });
                
                // Show the most recent 5 cards
                embed.addFields({ name: '\u200B', value: '**Most Recent Cards:**', inline: false });
                
                for (let i = 0; i < Math.min(5, recentCards.length); i++) {
                    const card = recentCards[i];
                    const timeAgo = Math.floor((Date.now() - new Date(card.mintedAt)) / (1000 * 60));
                    
                    embed.addFields({
                        name: `${card.cardTier.toUpperCase()} - ${card.powerLevel} PWR`,
                        value: `Minted ${timeAgo} minutes ago\nID: ${card.uniqueId.substring(0, 8)}...`,
                        inline: true
                    });
                }
                
                return interaction.editReply({ embeds: [embed] });
            }
        }
    },
};
