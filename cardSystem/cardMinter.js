const Card = require('../models/CardSchema');
const { v4: uuidv4 } = require('uuid');

// Try to load canvas-based generator, fall back if canvas fails
let cardGenerator;
try {
    cardGenerator = require('./cardGenerator');
    console.log('✅ Using full card generator with canvas');
} catch (err) {
    console.log('⚠️  Canvas not available, using fallback generator');
    cardGenerator = require('./cardGenerator');
}

const discordUploader = require('./discordUploader');

// Rarity tiers with weights
const RARITIES = [
    { id: 'ratbones', name: 'RATBONES', weight: 1000, color: '#8B4513', powerRange: [1, 100] },
    { id: 'ironwood', name: 'IRONWOOD', weight: 500, color: '#708090', powerRange: [50, 300] },
    { id: 'darksteel', name: 'DARKSTEEL', weight: 100, color: '#4A4A4A', powerRange: [200, 600] },
    { id: 'dragonbone', name: 'DRAGONBONE', weight: 20, color: '#DAA520', powerRange: [500, 1200] },
    { id: 'mythic', name: 'MYTHIC', weight: 10, color: '#9400D3', powerRange: [1000, 2500] },
    { id: 'legendary', name: 'LEGENDARY', weight: 5, color: '#FFD700', powerRange: [2000, 5000] },
    { id: 'hell', name: 'HELL', weight: 1, color: '#FF0000', powerRange: [4500, 9999] }
];

/**
 * Calculate tier based on unique reactor count
 */
function calculateTier(uniqueReactors) {
    // Base roll with bonus for more reactors
    const bonusMultiplier = 1 + (uniqueReactors * 0.15); // 15% bonus per unique reactor
    const totalWeight = RARITIES.reduce((sum, r) => sum + r.weight, 0);
    
    // Adjust weights based on reactor count
    const adjustedRarities = RARITIES.map(rarity => {
        let adjustedWeight = rarity.weight;
        
        // Higher tiers get bigger bonuses from reactions
        if (rarity.id === 'hell') adjustedWeight *= Math.min(bonusMultiplier * 3, 10);
        else if (rarity.id === 'legendary') adjustedWeight *= Math.min(bonusMultiplier * 2.5, 8);
        else if (rarity.id === 'mythic') adjustedWeight *= Math.min(bonusMultiplier * 2, 6);
        else if (rarity.id === 'dragonbone') adjustedWeight *= Math.min(bonusMultiplier * 1.5, 4);
        else if (rarity.id === 'darksteel') adjustedWeight *= Math.min(bonusMultiplier * 1.2, 3);
        else if (rarity.id === 'ironwood') adjustedWeight *= Math.min(bonusMultiplier, 2);
        
        return { ...rarity, adjustedWeight };
    });
    
    const adjustedTotal = adjustedRarities.reduce((sum, r) => sum + r.adjustedWeight, 0);
    const roll = Math.random() * adjustedTotal;
    
    let accumulator = 0;
    for (const rarity of adjustedRarities) {
        accumulator += rarity.adjustedWeight;
        if (roll <= accumulator) {
            return RARITIES.find(r => r.id === rarity.id);
        }
    }
    
    return RARITIES[0]; // Default to lowest tier
}

/**
 * Roll power level based on tier
 */
function rollPowerLevel(tier) {
    const [min, max] = tier.powerRange;
    
    // Use a curved distribution for more interesting power levels
    const curve = Math.pow(Math.random(), 2); // Bias towards lower values
    const inverseCurve = 1 - curve; // But sometimes get high values
    
    const useCurve = Math.random() > 0.3; // 70% chance of lower values
    const finalRoll = useCurve ? curve : inverseCurve;
    
    return Math.floor(min + (finalRoll * (max - min)));
}

/**
 * Main function to mint a card
 */
async function mintCard({
    client,  // Discord client for uploading
    imagePath,
    imageUrl,
    consumedMessages,
    reactions,
    imageAuthor,
    guildId,
    channelId,
    sacrificeData
}) {
    try {
        console.log('🎴 Starting card minting process...');
        
        // Check if Discord client is provided
        if (!client) {
            console.error('❌ Discord client not provided for card minting!');
            return null;
        }
        
        // Count unique reactors
        const uniqueReactors = reactions?.uniqueUsers || 0;
        const totalReactions = reactions?.total || 0;
        
        // Decide if we should mint (higher chance with more reactions)
        const mintChance = Math.min(0.1 + (uniqueReactors * 0.15), 0.9); // 10% base, +15% per reactor, max 90%
        
        if (Math.random() > mintChance) {
            console.log(`🎴 Card mint failed (${(mintChance * 100).toFixed(1)}% chance)`);
            return null;
        }
        
        console.log(`🎴 Card mint succeeded! (${(mintChance * 100).toFixed(1)}% chance)`);
        
        // Calculate tier
        const tier = calculateTier(uniqueReactors);
        console.log(`🎴 Rolled tier: ${tier.name} (${uniqueReactors} unique reactors)`);
        
        // Roll power level
        const powerLevel = rollPowerLevel(tier);
        console.log(`🎴 Rolled power level: ${powerLevel}`);
        
        // Select random consumed message for description
        const validMessages = consumedMessages.filter(msg => 
            msg.content && msg.content.trim().length > 0
        );
        
        if (validMessages.length === 0) {
            console.log('🎴 No valid messages for description, using default');
            validMessages.push({
                content: '*The void whispers ancient secrets...*',
                authorName: 'The Void',
                authorId: 'system'
            });
        }
        
        const selectedMessage = validMessages[Math.floor(Math.random() * validMessages.length)];
        
        // Truncate description if needed
        let description = selectedMessage.content;
        if (description.length > 200) {
            description = description.substring(0, 197) + '...';
        }
        
        // Determine card owner (person who triggered the sacrifice or random contributor)
        let ownerId, ownerName;
        if (sacrificeData?.contributors && sacrificeData.contributors.length > 0) {
            const randomContributor = sacrificeData.contributors[
                Math.floor(Math.random() * sacrificeData.contributors.length)
            ];
            ownerId = randomContributor.userId;
            ownerName = randomContributor.username;
        } else {
            ownerId = imageAuthor.id;
            ownerName = imageAuthor.name;
        }
        
        console.log(`🎴 Card owner: ${ownerName}`);
        
        // Generate the card image
        console.log('🎴 Generating card image...');
        const cardBuffer = await cardGenerator.generateCard({
            imagePath,
            tier,
            powerLevel,
            description,
            imageAuthorName: imageAuthor.name,
            textAuthorName: selectedMessage.authorName
        });
        
        // Upload to Discord channel
        console.log('🎴 Uploading to Discord...');
        const filename = `${tier.id}_${Date.now()}_${uuidv4().substring(0, 8)}.png`;
        const discordUrl = await discordUploader.uploadImage(client, cardBuffer, filename);
        
        if (!discordUrl) {
            throw new Error('Failed to upload card to Discord');
        }
        
        console.log(`🎴 Card uploaded: ${discordUrl}`);
        
        // Create card entries based on tier weight
        const cards = [];
        const baseCardData = {
            tier: tier.id,
            tierName: tier.name,
            powerLevel,
            imgurUrl: discordUrl,  // Using the same field name for compatibility
            originalImageUrl: imageUrl,
            description,
            imageAuthorId: imageAuthor.id,
            imageAuthorName: imageAuthor.name,
            textAuthorId: selectedMessage.authorId,
            textAuthorName: selectedMessage.authorName,
            ownerId,
            ownerName,
            guildId,
            channelId,
            reactionCount: totalReactions,
            uniqueReactors,
            tradeable: true
        };
        
        // Generate unique entries based on weight
        const entriesToCreate = Math.min(tier.weight, 100); // Cap at 100 for database efficiency
        console.log(`🎴 Creating ${entriesToCreate} card entries for ${tier.name} tier`);
        
        for (let i = 0; i < entriesToCreate; i++) {
            const uniqueCardId = `${tier.id.toUpperCase()}_${Date.now()}_${uuidv4()}`;
            
            const cardEntry = new Card({
                ...baseCardData,
                uniqueCardId,
                cardNumber: i + 1,
                setId: `SACRIFICE_${Date.now()}`
            });
            
            cards.push(cardEntry);
        }
        
        // Save all cards to database
        const savedCards = await Card.insertMany(cards);
        console.log(`🎴 Successfully minted ${savedCards.length} copies of ${tier.name} card!`);
        
        // Return the first card as the display card
        return {
            card: savedCards[0],
            totalCopies: savedCards.length,
            tier,
            powerLevel,
            imgurUrl: discordUrl,
            description,
            imageAuthor: imageAuthor.name,
            textAuthor: selectedMessage.authorName,
            owner: ownerName
        };
        
    } catch (error) {
        console.error('🎴 Error minting card:', error);
        return null;
    }
}

/**
 * Batch mint multiple cards
 */
async function batchMintCards(client, mintRequests) {
    const mintedCards = [];
    
    for (const request of mintRequests) {
        try {
            // Add client to each request
            const result = await mintCard({ ...request, client });
            if (result) {
                mintedCards.push(result);
            }
        } catch (error) {
            console.error('Error in batch minting:', error);
        }
    }
    
    return mintedCards;
}

module.exports = {
    mintCard,
    batchMintCards,
    RARITIES,
    calculateTier,
    rollPowerLevel
};