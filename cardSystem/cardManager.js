const Card = require('../models/CardSchema');
const { EmbedBuilder } = require('discord.js');

class CardManager {
    /**
     * Get a user's card collection
     * @param {String} userId - Discord user ID
     * @param {String} guildId - Discord guild ID
     * @param {Object} options - Filter options
     * @returns {Array} User's cards
     */
    async getUserCards(userId, guildId, options = {}) {
        const query = {
            cardOwnerId: userId,
            guildId
        };
        
        if (options.tier) {
            query.cardTier = options.tier;
        }
        
        if (options.tradeable !== undefined) {
            query.tradeable = options.tradeable;
        }
        
        const cards = await Card.find(query)
            .sort({ mintedAt: -1 })
            .limit(options.limit || 100);
        
        return cards;
    }
    
    /**
     * Get card collection statistics
     * @param {String} userId - Discord user ID
     * @param {String} guildId - Discord guild ID
     * @returns {Object} Statistics
     */
    async getUserCardStats(userId, guildId) {
        const cards = await this.getUserCards(userId, guildId);
        
        const stats = {
            total: cards.length,
            byTier: {},
            totalPower: 0,
            averagePower: 0,
            mostPowerful: null,
            rarest: null
        };
        
        // Count by tier and calculate power
        const tierPriority = ['hell', 'legendary', 'mythic', 'dragonbone', 'darksteel', 'ironwood', 'ratbones'];
        
        for (const card of cards) {
            stats.byTier[card.cardTier] = (stats.byTier[card.cardTier] || 0) + 1;
            stats.totalPower += card.powerLevel;
            
            if (!stats.mostPowerful || card.powerLevel > stats.mostPowerful.powerLevel) {
                stats.mostPowerful = card;
            }
            
            if (!stats.rarest || 
                tierPriority.indexOf(card.cardTier) < tierPriority.indexOf(stats.rarest.cardTier)) {
                stats.rarest = card;
            }
        }
        
        stats.averagePower = stats.total > 0 ? Math.floor(stats.totalPower / stats.total) : 0;
        
        return stats;
    }
    
    /**
     * Claim an unowned card
     * @param {String} userId - Discord user ID
     * @param {String} guildId - Discord guild ID
     * @param {String} tier - Optional tier filter
     * @returns {Object} Claimed card or null
     */
    async claimRandomCard(userId, guildId, tier = null) {
        const query = {
            guildId,
            cardOwnerId: null
        };
        
        if (tier) {
            query.cardTier = tier;
        }
        
        // Get all unowned cards
        const unownedCards = await Card.find(query);
        
        if (unownedCards.length === 0) {
            return null;
        }
        
        // Select a random card
        const randomIndex = Math.floor(Math.random() * unownedCards.length);
        const card = unownedCards[randomIndex];
        
        // Claim it
        card.cardOwnerId = userId;
        await card.save();
        
        return card;
    }
    
    /**
     * Trade a card between users
     * @param {String} cardId - Card unique ID
     * @param {String} fromUserId - Current owner
     * @param {String} toUserId - New owner
     * @returns {Boolean} Success
     */
    async tradeCard(cardId, fromUserId, toUserId) {
        const card = await Card.findOne({ 
            uniqueId: cardId,
            cardOwnerId: fromUserId,
            tradeable: true
        });
        
        if (!card) {
            return false;
        }
        
        await card.transferOwnership(toUserId);
        return true;
    }
    
    /**
     * Create a display embed for a card
     * @param {Object} card - Card document
     * @returns {EmbedBuilder} Discord embed
     */
    createCardEmbed(card) {
        const tierColors = {
            ratbones: '#8B4513',
            ironwood: '#708090',
            darksteel: '#2F4F4F',
            dragonbone: '#4B0082',
            mythic: '#FFD700',
            legendary: '#FF4500',
            hell: '#8B0000'
        };
        
        const embed = new EmbedBuilder()
            .setTitle(`${card.cardTier.toUpperCase()} CARD`)
            .setDescription(card.description)
            .setColor(tierColors[card.cardTier] || '#000000')
            .addFields(
                { name: 'Power Level', value: card.powerLevel.toString(), inline: true },
                { name: 'Card ID', value: card.uniqueId.substring(0, 8) + '...', inline: true },
                { name: 'Minted', value: new Date(card.mintedAt).toLocaleDateString(), inline: true }
            );
        
        if (card.imgurUrl) {
            embed.setImage(card.imgurUrl);
        }
        
        if (card.imageMessageAuthorName) {
            embed.addFields({ 
                name: 'Created by', 
                value: `Image: ${card.imageMessageAuthorName}${card.textMessageAuthorName ? `\nText: ${card.textMessageAuthorName}` : ''}`,
                inline: false 
            });
        }
        
        return embed;
    }
    
    /**
     * Get unowned cards in a guild
     * @param {String} guildId - Discord guild ID
     * @param {Number} limit - Maximum cards to return
     * @returns {Array} Unowned cards
     */
    async getUnownedCards(guildId, limit = 10) {
        const cards = await Card.find({
            guildId,
            cardOwnerId: null
        })
        .sort({ mintedAt: -1 })
        .limit(limit);
        
        return cards;
    }
    
    /**
     * Get guild card statistics
     * @param {String} guildId - Discord guild ID
     * @returns {Object} Statistics
     */
    async getGuildCardStats(guildId) {
        const stats = {
            total: await Card.countDocuments({ guildId }),
            owned: await Card.countDocuments({ guildId, cardOwnerId: { $ne: null } }),
            unowned: await Card.countDocuments({ guildId, cardOwnerId: null }),
            byTier: {},
            topCollectors: []
        };
        
        // Count by tier
        const tiers = ['ratbones', 'ironwood', 'darksteel', 'dragonbone', 'mythic', 'legendary', 'hell'];
        for (const tier of tiers) {
            stats.byTier[tier] = await Card.countDocuments({ guildId, cardTier: tier });
        }
        
        // Get top collectors
        const collectors = await Card.aggregate([
            { $match: { guildId, cardOwnerId: { $ne: null } } },
            { $group: { 
                _id: '$cardOwnerId', 
                count: { $sum: 1 },
                totalPower: { $sum: '$powerLevel' }
            }},
            { $sort: { count: -1 } },
            { $limit: 10 }
        ]);
        
        stats.topCollectors = collectors;
        
        return stats;
    }
    
    /**
     * Search for cards by description
     * @param {String} guildId - Discord guild ID
     * @param {String} searchTerm - Search term
     * @param {Number} limit - Maximum results
     * @returns {Array} Matching cards
     */
    async searchCards(guildId, searchTerm, limit = 10) {
        const cards = await Card.find({
            guildId,
            description: { $regex: searchTerm, $options: 'i' }
        })
        .limit(limit);
        
        return cards;
    }
    
    /**
     * Get the most powerful cards in a guild
     * @param {String} guildId - Discord guild ID
     * @param {Number} limit - Number of cards to return
     * @returns {Array} Top cards by power
     */
    async getTopCardsByPower(guildId, limit = 10) {
        const cards = await Card.find({ guildId })
            .sort({ powerLevel: -1 })
            .limit(limit);
        
        return cards;
    }
    
    /**
     * Get recently minted cards
     * @param {String} guildId - Discord guild ID
     * @param {Number} hours - Hours to look back
     * @returns {Array} Recent cards
     */
    async getRecentCards(guildId, hours = 24) {
        const since = new Date(Date.now() - hours * 60 * 60 * 1000);
        
        const cards = await Card.find({
            guildId,
            mintedAt: { $gte: since }
        })
        .sort({ mintedAt: -1 });
        
        return cards;
    }
    
    /**
     * Destroy a card (remove from database)
     * @param {String} cardId - Card unique ID
     * @param {String} ownerId - Owner ID (for verification)
     * @returns {Boolean} Success
     */
    async destroyCard(cardId, ownerId) {
        const result = await Card.deleteOne({
            uniqueId: cardId,
            cardOwnerId: ownerId
        });
        
        return result.deletedCount > 0;
    }
    
    /**
     * Bulk claim cards for testing/admin purposes
     * @param {String} userId - User ID
     * @param {String} guildId - Guild ID
     * @param {Number} count - Number of cards to claim
     * @returns {Array} Claimed cards
     */
    async bulkClaimCards(userId, guildId, count = 10) {
        const claimed = [];
        
        for (let i = 0; i < count; i++) {
            const card = await this.claimRandomCard(userId, guildId);
            if (card) {
                claimed.push(card);
            } else {
                break; // No more unowned cards
            }
        }
        
        return claimed;
    }
}

module.exports = new CardManager();
