const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder } = require('discord.js');
const Card = require('../models/CardSchema');
const cardUtils = require('./cardUtils');

// Command: View your cards
const viewCardsCommand = {
    data: new SlashCommandBuilder()
        .setName('cards')
        .setDescription('View and manage your card collection')
        .addSubcommand(subcommand =>
            subcommand
                .setName('view')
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
                .setName('info')
                .setDescription('Get detailed information about a specific card')
                .addStringOption(option =>
                    option.setName('card_id')
                        .setDescription('The unique card ID')
                        .setRequired(true)))
        .addSubcommand(subcommand =>
            subcommand
                .setName('trade')
                .setDescription('Trade a card with another user')
                .addUserOption(option =>
                    option.setName('user')
                        .setDescription('User to trade with')
                        .setRequired(true))
                .addStringOption(option =>
                    option.setName('your_card')
                        .setDescription('Your card ID to trade')
                        .setRequired(true))
                .addStringOption(option =>
                    option.setName('their_card')
                        .setDescription('Their card ID you want')
                        .setRequired(true)))
        .addSubcommand(subcommand =>
            subcommand
                .setName('gift')
                .setDescription('Gift a card to another user')
                .addUserOption(option =>
                    option.setName('user')
                        .setDescription('User to gift to')
                        .setRequired(true))
                .addStringOption(option =>
                    option.setName('card_id')
                        .setDescription('Card ID to gift')
                        .setRequired(true)))
        .addSubcommand(subcommand =>
            subcommand
                .setName('leaderboard')
                .setDescription('View the rarest cards in the server'))
        .addSubcommand(subcommand =>
            subcommand
                .setName('stats')
                .setDescription('View your card collection statistics')),
    
    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();
        
        switch (subcommand) {
            case 'view':
                await handleViewCards(interaction);
                break;
            case 'info':
                await handleCardInfo(interaction);
                break;
            case 'trade':
                await handleTrade(interaction);
                break;
            case 'gift':
                await handleGift(interaction);
                break;
            case 'leaderboard':
                await handleLeaderboard(interaction);
                break;
            case 'stats':
                await handleStats(interaction);
                break;
        }
    }
};

// Handle viewing cards
async function handleViewCards(interaction) {
    await interaction.deferReply();
    
    const userId = interaction.user.id;
    const guildId = interaction.guild.id;
    const tierFilter = interaction.options.getString('tier');
    
    try {
        // Build query
        const query = { ownerId: userId, guildId: guildId };
        if (tierFilter) {
            query.tier = tierFilter;
        }
        
        // Get cards with aggregation to group duplicates
        const cards = await Card.aggregate([
            { $match: query },
            {
                $group: {
                    _id: {
                        tier: '$tier',
                        tierName: '$tierName',
                        powerLevel: '$powerLevel',
                        imgurUrl: '$imgurUrl',
                        description: '$description'
                    },
                    count: { $sum: 1 },
                    firstCard: { $first: '$$ROOT' }
                }
            },
            { $sort: { '_id.tier': 1, '_id.powerLevel': -1 } },
            { $limit: 25 }
        ]);
        
        if (cards.length === 0) {
            const noCardsEmbed = new EmbedBuilder()
                .setTitle('📦 No Cards Found')
                .setDescription(tierFilter ? 
                    `You don't have any ${tierFilter.toUpperCase()} cards yet!` : 
                    'You don\'t have any cards yet! Participate in sacrifices to earn cards.')
                .setColor('#FF0000');
            
            return await interaction.editReply({ embeds: [noCardsEmbed] });
        }
        
        // Create paginated embed
        const pages = [];
        const cardsPerPage = 5;
        
        for (let i = 0; i < cards.length; i += cardsPerPage) {
            const pageCards = cards.slice(i, i + cardsPerPage);
            const embed = new EmbedBuilder()
                .setTitle(`🎴 ${interaction.user.username}'s Card Collection`)
                .setColor(cardUtils.getTierColor(pageCards[0]._id.tier))
                .setFooter({ text: `Page ${Math.floor(i / cardsPerPage) + 1}/${Math.ceil(cards.length / cardsPerPage)}` });
            
            if (tierFilter) {
                embed.setDescription(`Showing ${tierFilter.toUpperCase()} cards`);
            }
            
            pageCards.forEach(card => {
                const cardData = card.firstCard;
                const count = card.count > 1 ? ` x${card.count}` : '';
                
                embed.addFields({
                    name: `${cardUtils.getTierEmoji(card._id.tier)} ${card._id.tierName}${count} | ⚔ ${card._id.powerLevel}`,
                    value: `*"${card._id.description.substring(0, 100)}${card._id.description.length > 100 ? '...' : ''}"*\n` +
                           `ID: \`${cardData.uniqueCardId.substring(0, 20)}...\``,
                    inline: false
                });
            });
            
            pages.push(embed);
        }
        
        // Send first page with navigation buttons if multiple pages
        if (pages.length === 1) {
            await interaction.editReply({ embeds: [pages[0]] });
        } else {
            const row = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                        .setCustomId('prev_page')
                        .setLabel('Previous')
                        .setStyle(ButtonStyle.Primary)
                        .setEmoji('⬅️')
                        .setDisabled(true),
                    new ButtonBuilder()
                        .setCustomId('next_page')
                        .setLabel('Next')
                        .setStyle(ButtonStyle.Primary)
                        .setEmoji('➡️')
                        .setDisabled(pages.length === 1)
                );
            
            const message = await interaction.editReply({ 
                embeds: [pages[0]], 
                components: [row] 
            });
            
            // Set up pagination collector
            const collector = message.createMessageComponentCollector({ 
                time: 60000 
            });
            
            let currentPage = 0;
            
            collector.on('collect', async i => {
                if (i.user.id !== interaction.user.id) {
                    return i.reply({ 
                        content: 'These buttons aren\'t for you!', 
                        ephemeral: true 
                    });
                }
                
                if (i.customId === 'prev_page') {
                    currentPage = Math.max(0, currentPage - 1);
                } else if (i.customId === 'next_page') {
                    currentPage = Math.min(pages.length - 1, currentPage + 1);
                }
                
                row.components[0].setDisabled(currentPage === 0);
                row.components[1].setDisabled(currentPage === pages.length - 1);
                
                await i.update({ 
                    embeds: [pages[currentPage]], 
                    components: [row] 
                });
            });
            
            collector.on('end', () => {
                interaction.editReply({ components: [] }).catch(() => {});
            });
        }
        
    } catch (error) {
        console.error('Error viewing cards:', error);
        await interaction.editReply({
            content: '❌ An error occurred while fetching your cards.',
            embeds: []
        });
    }
}

// Handle card info
async function handleCardInfo(interaction) {
    await interaction.deferReply();
    
    const cardId = interaction.options.getString('card_id');
    
    try {
        const card = await Card.findOne({ uniqueCardId: cardId });
        
        if (!card) {
            return await interaction.editReply({
                content: '❌ Card not found. Please check the card ID and try again.'
            });
        }
        
        const embed = new EmbedBuilder()
            .setTitle(`🎴 ${card.tierName} Card`)
            .setColor(cardUtils.getTierColor(card.tier))
            .setImage(card.imgurUrl)
            .setDescription(`*"${card.description}"*`)
            .addFields(
                { name: '⚔ Power Level', value: `${card.powerLevel}`, inline: true },
                { name: '👤 Owner', value: `<@${card.ownerId}>`, inline: true },
                { name: '🎯 Tier', value: card.tierName, inline: true },
                { name: '📷 Image By', value: card.imageAuthorName, inline: true },
                { name: '✍ Text By', value: card.textAuthorName, inline: true },
                { name: '📅 Minted', value: `<t:${Math.floor(card.mintedAt.getTime() / 1000)}:R>`, inline: true }
            )
            .setFooter({ text: `Card ID: ${card.uniqueCardId}` });
        
        if (card.reactionCount > 0) {
            embed.addFields({
                name: '💫 Mint Stats',
                value: `Reactions: ${card.reactionCount} | Unique Reactors: ${card.uniqueReactors}`,
                inline: false
            });
        }
        
        await interaction.editReply({ embeds: [embed] });
        
    } catch (error) {
        console.error('Error getting card info:', error);
        await interaction.editReply({
            content: '❌ An error occurred while fetching card information.'
        });
    }
}

// Handle trading
async function handleTrade(interaction) {
    await interaction.deferReply();
    
    const targetUser = interaction.options.getUser('user');
    const yourCardId = interaction.options.getString('your_card');
    const theirCardId = interaction.options.getString('their_card');
    
    if (targetUser.id === interaction.user.id) {
        return await interaction.editReply({
            content: '❌ You cannot trade with yourself!'
        });
    }
    
    if (targetUser.bot) {
        return await interaction.editReply({
            content: '❌ You cannot trade with bots!'
        });
    }
    
    try {
        // Verify both cards exist and ownership
        const yourCard = await Card.findOne({ 
            uniqueCardId: yourCardId, 
            ownerId: interaction.user.id,
            guildId: interaction.guild.id
        });
        
        const theirCard = await Card.findOne({ 
            uniqueCardId: theirCardId, 
            ownerId: targetUser.id,
            guildId: interaction.guild.id
        });
        
        if (!yourCard) {
            return await interaction.editReply({
                content: '❌ You don\'t own that card or it doesn\'t exist!'
            });
        }
        
        if (!theirCard) {
            return await interaction.editReply({
                content: '❌ They don\'t own that card or it doesn\'t exist!'
            });
        }
        
        if (!yourCard.tradeable || !theirCard.tradeable) {
            return await interaction.editReply({
                content: '❌ One or both cards are not tradeable!'
            });
        }
        
        // Create trade offer embed
        const tradeEmbed = new EmbedBuilder()
            .setTitle('🤝 Trade Offer')
            .setDescription(`${interaction.user} wants to trade with ${targetUser}!`)
            .setColor('#00FF00')
            .addFields(
                {
                    name: `${interaction.user.username} offers:`,
                    value: `${cardUtils.getTierEmoji(yourCard.tier)} **${yourCard.tierName}** | ⚔ ${yourCard.powerLevel}\n*"${yourCard.description.substring(0, 50)}..."*`,
                    inline: true
                },
                {
                    name: `${targetUser.username} offers:`,
                    value: `${cardUtils.getTierEmoji(theirCard.tier)} **${theirCard.tierName}** | ⚔ ${theirCard.powerLevel}\n*"${theirCard.description.substring(0, 50)}..."*`,
                    inline: true
                }
            )
            .setFooter({ text: 'Trade expires in 60 seconds' });
        
        const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('accept_trade')
                    .setLabel('Accept')
                    .setStyle(ButtonStyle.Success)
                    .setEmoji('✅'),
                new ButtonBuilder()
                    .setCustomId('decline_trade')
                    .setLabel('Decline')
                    .setStyle(ButtonStyle.Danger)
                    .setEmoji('❌')
            );
        
        const message = await interaction.editReply({
            content: `${targetUser}, you have a trade offer!`,
            embeds: [tradeEmbed],
            components: [row]
        });
        
        // Set up collector for trade response
        const collector = message.createMessageComponentCollector({
            filter: i => i.user.id === targetUser.id,
            time: 60000,
            max: 1
        });
        
        collector.on('collect', async i => {
            if (i.customId === 'accept_trade') {
                // Execute the trade
                try {
                    // Update card ownership
                    yourCard.ownerId = targetUser.id;
                    yourCard.ownerName = targetUser.username;
                    yourCard.tradeHistory.push({
                        fromUserId: interaction.user.id,
                        toUserId: targetUser.id,
                        tradedAt: new Date(),
                        tradeValue: theirCard.powerLevel
                    });
                    
                    theirCard.ownerId = interaction.user.id;
                    theirCard.ownerName = interaction.user.username;
                    theirCard.tradeHistory.push({
                        fromUserId: targetUser.id,
                        toUserId: interaction.user.id,
                        tradedAt: new Date(),
                        tradeValue: yourCard.powerLevel
                    });
                    
                    await yourCard.save();
                    await theirCard.save();
                    
                    const successEmbed = new EmbedBuilder()
                        .setTitle('✅ Trade Successful!')
                        .setDescription(`The trade between ${interaction.user} and ${targetUser} has been completed!`)
                        .setColor('#00FF00')
                        .setTimestamp();
                    
                    await i.update({
                        embeds: [successEmbed],
                        components: []
                    });
                    
                } catch (error) {
                    console.error('Trade execution error:', error);
                    await i.update({
                        content: '❌ An error occurred while executing the trade.',
                        embeds: [],
                        components: []
                    });
                }
                
            } else if (i.customId === 'decline_trade') {
                const declineEmbed = new EmbedBuilder()
                    .setTitle('❌ Trade Declined')
                    .setDescription(`${targetUser} declined the trade offer.`)
                    .setColor('#FF0000');
                
                await i.update({
                    embeds: [declineEmbed],
                    components: []
                });
            }
        });
        
        collector.on('end', collected => {
            if (collected.size === 0) {
                const expiredEmbed = new EmbedBuilder()
                    .setTitle('⏰ Trade Expired')
                    .setDescription('The trade offer has expired.')
                    .setColor('#FFA500');
                
                interaction.editReply({
                    embeds: [expiredEmbed],
                    components: []
                }).catch(() => {});
            }
        });
        
    } catch (error) {
        console.error('Error handling trade:', error);
        await interaction.editReply({
            content: '❌ An error occurred while processing the trade.'
        });
    }
}

// Handle gifting
async function handleGift(interaction) {
    await interaction.deferReply();
    
    const targetUser = interaction.options.getUser('user');
    const cardId = interaction.options.getString('card_id');
    
    if (targetUser.id === interaction.user.id) {
        return await interaction.editReply({
            content: '❌ You cannot gift cards to yourself!'
        });
    }
    
    if (targetUser.bot) {
        return await interaction.editReply({
            content: '❌ You cannot gift cards to bots!'
        });
    }
    
    try {
        const card = await Card.findOne({
            uniqueCardId: cardId,
            ownerId: interaction.user.id,
            guildId: interaction.guild.id
        });
        
        if (!card) {
            return await interaction.editReply({
                content: '❌ You don\'t own that card or it doesn\'t exist!'
            });
        }
        
        if (!card.tradeable) {
            return await interaction.editReply({
                content: '❌ This card cannot be gifted!'
            });
        }
        
        // Update ownership
        card.tradeHistory.push({
            fromUserId: interaction.user.id,
            toUserId: targetUser.id,
            tradedAt: new Date(),
            tradeValue: 0 // Gift has no trade value
        });
        
        card.ownerId = targetUser.id;
        card.ownerName = targetUser.username;
        
        await card.save();
        
        const giftEmbed = new EmbedBuilder()
            .setTitle('🎁 Card Gifted!')
            .setDescription(`${interaction.user} has gifted a card to ${targetUser}!`)
            .setColor('#FFD700')
            .addFields(
                { name: 'Card', value: `${cardUtils.getTierEmoji(card.tier)} **${card.tierName}**`, inline: true },
                { name: 'Power Level', value: `⚔ ${card.powerLevel}`, inline: true }
            )
            .setImage(card.imgurUrl)
            .setTimestamp();
        
        await interaction.editReply({ embeds: [giftEmbed] });
        
    } catch (error) {
        console.error('Error gifting card:', error);
        await interaction.editReply({
            content: '❌ An error occurred while gifting the card.'
        });
    }
}

// Handle leaderboard
async function handleLeaderboard(interaction) {
    await interaction.deferReply();
    
    try {
        // Get top 10 rarest cards in the server
        const rarestCards = await Card.find({ guildId: interaction.guild.id })
            .sort({ tier: -1, powerLevel: -1 })
            .limit(10);
        
        if (rarestCards.length === 0) {
            return await interaction.editReply({
                content: '📊 No cards have been minted in this server yet!'
            });
        }
        
        const embed = new EmbedBuilder()
            .setTitle('🏆 Rarest Cards Leaderboard')
            .setDescription('Top 10 rarest cards in this server')
            .setColor('#FFD700')
            .setTimestamp();
        
        rarestCards.forEach((card, index) => {
            embed.addFields({
                name: `${index + 1}. ${cardUtils.getTierEmoji(card.tier)} ${card.tierName} | ⚔ ${card.powerLevel}`,
                value: `Owner: <@${card.ownerId}>\n*"${card.description.substring(0, 50)}..."*`,
                inline: false
            });
        });
        
        await interaction.editReply({ embeds: [embed] });
        
    } catch (error) {
        console.error('Error showing leaderboard:', error);
        await interaction.editReply({
            content: '❌ An error occurred while fetching the leaderboard.'
        });
    }
}

// Handle stats
async function handleStats(interaction) {
    await interaction.deferReply();
    
    try {
        const stats = await Card.aggregate([
            { $match: { ownerId: interaction.user.id, guildId: interaction.guild.id } },
            {
                $group: {
                    _id: '$tier',
                    count: { $sum: 1 },
                    avgPower: { $avg: '$powerLevel' },
                    maxPower: { $max: '$powerLevel' }
                }
            }
        ]);
        
        const totalCards = stats.reduce((sum, s) => sum + s.count, 0);
        
        if (totalCards === 0) {
            return await interaction.editReply({
                content: '📊 You don\'t have any cards yet!'
            });
        }
        
        const embed = new EmbedBuilder()
            .setTitle(`📊 ${interaction.user.username}'s Card Statistics`)
            .setColor('#00FFFF')
            .addFields(
                { name: '📦 Total Cards', value: `${totalCards}`, inline: true },
                { name: '🎯 Unique Tiers', value: `${stats.length}`, inline: true }
            )
            .setTimestamp();
        
        // Add tier breakdown
        const tierOrder = ['hell', 'legendary', 'mythic', 'dragonbone', 'darksteel', 'ironwood', 'ratbones'];
        
        tierOrder.forEach(tierName => {
            const tierStat = stats.find(s => s._id === tierName);
            if (tierStat) {
                embed.addFields({
                    name: `${cardUtils.getTierEmoji(tierName)} ${tierName.toUpperCase()}`,
                    value: `Count: ${tierStat.count} | Avg Power: ${Math.floor(tierStat.avgPower)} | Max Power: ${tierStat.maxPower}`,
                    inline: false
                });
            }
        });
        
        await interaction.editReply({ embeds: [embed] });
        
    } catch (error) {
        console.error('Error showing stats:', error);
        await interaction.editReply({
            content: '❌ An error occurred while calculating your statistics.'
        });
    }
}

module.exports = {
    viewCardsCommand,
    handleViewCards,
    handleCardInfo,
    handleTrade,
    handleGift,
    handleLeaderboard,
    handleStats
};