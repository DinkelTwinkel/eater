// Utility functions for card system

const TIER_EMOJIS = {
    ratbones: '🦴',
    ironwood: '🪵',
    darksteel: '⚫',
    dragonbone: '🐉',
    mythic: '💜',
    legendary: '⭐',
    hell: '🔥'
};

const TIER_COLORS = {
    ratbones: '#8B4513',
    ironwood: '#708090',
    darksteel: '#4A4A4A',
    dragonbone: '#DAA520',
    mythic: '#9400D3',
    legendary: '#FFD700',
    hell: '#FF0000'
};

const TIER_VALUES = {
    ratbones: 1,
    ironwood: 2,
    darksteel: 3,
    dragonbone: 4,
    mythic: 5,
    legendary: 6,
    hell: 7
};

/**
 * Get emoji for a tier
 */
function getTierEmoji(tier) {
    return TIER_EMOJIS[tier] || '🎴';
}

/**
 * Get color for a tier
 */
function getTierColor(tier) {
    return TIER_COLORS[tier] || '#FFFFFF';
}

/**
 * Get numeric value for tier (for sorting/comparison)
 */
function getTierValue(tier) {
    return TIER_VALUES[tier] || 0;
}

/**
 * Compare two cards for sorting
 */
function compareCards(a, b) {
    // First sort by tier
    const tierDiff = getTierValue(b.tier) - getTierValue(a.tier);
    if (tierDiff !== 0) return tierDiff;
    
    // Then by power level
    return b.powerLevel - a.powerLevel;
}

/**
 * Format card for display
 */
function formatCard(card, detailed = false) {
    const emoji = getTierEmoji(card.tier);
    const base = `${emoji} **${card.tierName}** | ⚔ ${card.powerLevel}`;
    
    if (!detailed) {
        return base;
    }
    
    return `${base}\n*"${card.description.substring(0, 100)}${card.description.length > 100 ? '...' : ''}"*\n` +
           `📷 ${card.imageAuthorName} | ✍ ${card.textAuthorName}`;
}

/**
 * Calculate card value (for trading/economy)
 */
function calculateCardValue(card) {
    const tierMultiplier = getTierValue(card.tier);
    const powerBonus = card.powerLevel;
    const rarityBonus = tierMultiplier * 100;
    
    return Math.floor(rarityBonus + (powerBonus * tierMultiplier));
}

/**
 * Check if a trade is fair (within threshold)
 */
function isFairTrade(card1, card2, threshold = 0.3) {
    const value1 = calculateCardValue(card1);
    const value2 = calculateCardValue(card2);
    
    const diff = Math.abs(value1 - value2);
    const avg = (value1 + value2) / 2;
    
    return (diff / avg) <= threshold;
}

/**
 * Get rarity percentage
 */
function getRarityPercentage(tier) {
    const weights = {
        ratbones: 1000,
        ironwood: 500,
        darksteel: 100,
        dragonbone: 20,
        mythic: 10,
        legendary: 5,
        hell: 1
    };
    
    const totalWeight = Object.values(weights).reduce((sum, w) => sum + w, 0);
    const percentage = (weights[tier] / totalWeight) * 100;
    
    return percentage.toFixed(2);
}

/**
 * Format timestamp for display
 */
function formatTimestamp(date) {
    return `<t:${Math.floor(date.getTime() / 1000)}:R>`;
}

/**
 * Generate card statistics
 */
async function generateCardStats(cards) {
    const stats = {
        total: cards.length,
        byTier: {},
        averagePower: 0,
        highestPower: null,
        lowestPower: null,
        mostCommonTier: null,
        rarestOwned: null,
        totalValue: 0
    };
    
    // Initialize tier counts
    Object.keys(TIER_VALUES).forEach(tier => {
        stats.byTier[tier] = 0;
    });
    
    let totalPower = 0;
    let highestTierValue = 0;
    
    cards.forEach(card => {
        // Count by tier
        stats.byTier[card.tier] = (stats.byTier[card.tier] || 0) + 1;
        
        // Track power levels
        totalPower += card.powerLevel;
        
        if (!stats.highestPower || card.powerLevel > stats.highestPower.powerLevel) {
            stats.highestPower = card;
        }
        
        if (!stats.lowestPower || card.powerLevel < stats.lowestPower.powerLevel) {
            stats.lowestPower = card;
        }
        
        // Track rarest
        const tierValue = getTierValue(card.tier);
        if (tierValue > highestTierValue) {
            highestTierValue = tierValue;
            stats.rarestOwned = card;
        }
        
        // Calculate total value
        stats.totalValue += calculateCardValue(card);
    });
    
    // Calculate averages
    if (cards.length > 0) {
        stats.averagePower = Math.floor(totalPower / cards.length);
        
        // Find most common tier
        let maxCount = 0;
        Object.entries(stats.byTier).forEach(([tier, count]) => {
            if (count > maxCount) {
                maxCount = count;
                stats.mostCommonTier = tier;
            }
        });
    }
    
    return stats;
}

/**
 * Parse card ID for display
 */
function parseCardId(cardId) {
    // Format: TIER_TIMESTAMP_UUID
    const parts = cardId.split('_');
    if (parts.length >= 3) {
        return {
            tier: parts[0].toLowerCase(),
            timestamp: parseInt(parts[1]),
            uuid: parts.slice(2).join('_')
        };
    }
    return null;
}

/**
 * Create a card preview (text-based for Discord)
 */
function createCardPreview(card) {
    const border = '═'.repeat(30);
    const emoji = getTierEmoji(card.tier);
    
    return `\`\`\`
${border}
${emoji} ${card.tierName} CARD ${emoji}
${border}
Power Level: ⚔ ${card.powerLevel}

"${card.description.substring(0, 100)}${card.description.length > 100 ? '...' : ''}"

Image: ${card.imageAuthorName}
Text: ${card.textAuthorName}
Owner: ${card.ownerName}
${border}
\`\`\``;
}

/**
 * Check if user can afford card action
 */
function canAffordAction(userBalance, actionCost) {
    return userBalance >= actionCost;
}

/**
 * Generate collection badge based on cards owned
 */
function getCollectionBadge(cardCount) {
    if (cardCount >= 1000) return '👑 Card Emperor';
    if (cardCount >= 500) return '💎 Card Master';
    if (cardCount >= 250) return '🏆 Card Expert';
    if (cardCount >= 100) return '🥇 Card Collector';
    if (cardCount >= 50) return '🥈 Card Enthusiast';
    if (cardCount >= 25) return '🥉 Card Hobbyist';
    if (cardCount >= 10) return '🎯 Card Novice';
    if (cardCount >= 1) return '🌟 Card Beginner';
    return '📦 No Cards';
}

/**
 * Check if card is duplicate
 */
async function isDuplicate(Card, userId, cardData) {
    const existing = await Card.findOne({
        ownerId: userId,
        tier: cardData.tier,
        powerLevel: cardData.powerLevel,
        description: cardData.description
    });
    
    return !!existing;
}

/**
 * Format large numbers
 */
function formatNumber(num) {
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
    return num.toString();
}

module.exports = {
    getTierEmoji,
    getTierColor,
    getTierValue,
    compareCards,
    formatCard,
    calculateCardValue,
    isFairTrade,
    getRarityPercentage,
    formatTimestamp,
    generateCardStats,
    parseCardId,
    createCardPreview,
    canAffordAction,
    getCollectionBadge,
    isDuplicate,
    formatNumber,
    TIER_EMOJIS,
    TIER_COLORS,
    TIER_VALUES
};