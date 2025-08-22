const Card = require('../models/CardSchema');
const CardRenderer = require('./cardRenderer');
const { v4: uuidv4 } = require('uuid');
const FormData = require('form-data');
const fetch = require('node-fetch');
const fs = require('fs').promises;
const path = require('path');

// Rarity tiers configuration
const RARITIES = [
    { id: 'ratbones', name: 'RATBONES', weight: 1000, powerMin: 1, powerMax: 100 },
    { id: 'ironwood', name: 'IRONWOOD', weight: 500, powerMin: 50, powerMax: 300 },
    { id: 'darksteel', name: 'DARKSTEEL', weight: 100, powerMin: 200, powerMax: 600 },
    { id: 'dragonbone', name: 'DRAGONBONE', weight: 20, powerMin: 500, powerMax: 1500 },
    { id: 'mythic', name: 'MYTHIC', weight: 10, powerMin: 1000, powerMax: 3000 },
    { id: 'legendary', name: 'LEGENDARY', weight: 5, powerMin: 2500, powerMax: 5000 },
    { id: 'hell', name: 'HELL', weight: 1, powerMin: 6666, powerMax: 9999 }
];

// Imgur configuration (you'll need to set these in environment variables)
const IMGUR_CLIENT_ID = process.env.IMGUR_CLIENT_ID || 'YOUR_IMGUR_CLIENT_ID';

class CardMintingSystem {
    constructor() {
        this.renderer = new CardRenderer();
    }

    /**
     * Main minting process
     * @param {Object} data - Contains image, consumedMessages, reactionCount, guildId, etc.
     * @returns {Array} Array of minted cards
     */
    async mintCards(data) {
        const {
            imageBuffer,
            imageAuthorId,
            imageAuthorName,
            consumedMessages,
            reactionData,
            guildId
        } = data;

        console.log(`🎴 Starting card minting process...`);
        
        const mintedCards = [];
        const mintBatchId = uuidv4();

        try {
            // Determine if we should mint (RNG check)
            if (!this.shouldMintCard(reactionData)) {
                console.log('❌ Card minting check failed - no cards minted');
                return [];
            }

            // Roll for tier based on unique user reactions
            const tier = this.rollTier(reactionData.uniqueUserCount);
            console.log(`🎲 Rolled tier: ${tier.name}`);

            // Roll for power level
            const powerLevel = this.rollPowerLevel(tier);
            console.log(`⚡ Rolled power level: ${powerLevel}`);

            // Select random consumed message for description
            const description = this.selectDescription(consumedMessages);
            const textAuthor = description.author;
            console.log(`📝 Selected description from: ${textAuthor?.name || 'Unknown'}`);

            // Render the card
            console.log('🎨 Rendering card...');
            const cardBuffer = await this.renderer.renderCard({
                tier: tier.id,
                powerLevel,
                imageBuffer,
                description: description.text,
                imageAuthorName,
                textAuthorName: textAuthor?.name
            });

            // Upload to Imgur
            console.log('📤 Uploading to Imgur...');
            const imgurUrl = await this.uploadToImgur(cardBuffer);
            
            if (!imgurUrl) {
                throw new Error('Failed to upload card to Imgur');
            }

            console.log(`✅ Card uploaded: ${imgurUrl}`);

            // Create multiple card entries based on tier weight
            console.log(`📦 Creating ${tier.weight} card entries...`);
            
            for (let i = 0; i < tier.weight; i++) {
                const uniqueId = `${tier.id.toUpperCase()}_${Date.now()}_${uuidv4()}`;
                
                const cardData = {
                    uniqueId,
                    cardTier: tier.id,
                    powerLevel,
                    imgurUrl,
                    description: description.text.substring(0, 500),
                    imageMessageAuthorId: imageAuthorId,
                    imageMessageAuthorName: imageAuthorName,
                    textMessageAuthorId: textAuthor?.id || null,
                    textMessageAuthorName: textAuthor?.name || null,
                    guildId,
                    mintBatch: mintBatchId,
                    cardOwnerId: null // Start unowned
                };

                try {
                    const card = await Card.create(cardData);
                    
                    // Only add the first one to the minted cards array for display
                    if (i === 0) {
                        mintedCards.push({
                            cardId: card.uniqueId,
                            tier: tier.id,
                            tierName: tier.name,
                            powerLevel,
                            imgurUrl,
                            description: description.text,
                            totalCopies: tier.weight,
                            mintedAt: new Date()
                        });
                    }
                } catch (err) {
                    console.error(`Failed to create card entry ${i + 1}/${tier.weight}:`, err);
                }
            }

            console.log(`✨ Successfully minted ${tier.weight} copies of ${tier.name} card!`);
            
        } catch (error) {
            console.error('❌ Card minting failed:', error);
        }

        return mintedCards;
    }

    /**
     * Determine if a card should be minted based on reactions
     * @param {Object} reactionData - Contains reaction counts and user data
     * @returns {Boolean}
     */
    shouldMintCard(reactionData) {
        if (!reactionData || reactionData.totalReactions === 0) {
            return false;
        }

        // Base chance increases with reactions
        const baseChance = Math.min(0.1 + (reactionData.uniqueUserCount * 0.1), 0.8);
        const roll = Math.random();
        
        console.log(`🎲 Mint chance: ${(baseChance * 100).toFixed(1)}% | Roll: ${(roll * 100).toFixed(1)}%`);
        
        return roll < baseChance;
    }

    /**
     * Roll for card tier based on unique user reactions
     * @param {Number} uniqueUsers - Number of unique users who reacted
     * @returns {Object} Tier object
     */
    rollTier(uniqueUsers = 1) {
        // More unique users = better chances for rare tiers
        const bonus = Math.min(uniqueUsers - 1, 10) * 50; // Max +500 bonus
        
        // Calculate total weight with bonus
        const adjustedRarities = RARITIES.map(tier => ({
            ...tier,
            adjustedWeight: tier.weight + (tier.weight < 100 ? bonus * (tier.weight / 100) : 0)
        }));

        const totalWeight = adjustedRarities.reduce((sum, tier) => sum + tier.adjustedWeight, 0);
        let roll = Math.random() * totalWeight;
        
        // Select tier based on weighted random
        for (const tier of adjustedRarities) {
            roll -= tier.adjustedWeight;
            if (roll <= 0) {
                return tier;
            }
        }
        
        // Fallback to ratbones
        return RARITIES[0];
    }

    /**
     * Roll for power level within tier's range
     * @param {Object} tier - Tier object with powerMin and powerMax
     * @returns {Number}
     */
    rollPowerLevel(tier) {
        const range = tier.powerMax - tier.powerMin;
        
        // Use a slightly weighted distribution (favors middle values)
        const roll1 = Math.random();
        const roll2 = Math.random();
        const avgRoll = (roll1 + roll2) / 2;
        
        return Math.floor(tier.powerMin + (avgRoll * range));
    }

    /**
     * Select a random consumed message for the card description
     * @param {Array} messages - Array of consumed messages
     * @returns {Object} Selected message with text and author info
     */
    selectDescription(messages) {
        if (!messages || messages.length === 0) {
            return {
                text: "The void consumed this message before it could be read...",
                author: null
            };
        }

        // Filter out empty messages
        const validMessages = messages.filter(msg => msg.content && msg.content.trim().length > 0);
        
        if (validMessages.length === 0) {
            return {
                text: "[ The essence of emptiness itself ]",
                author: null
            };
        }

        // Random selection
        const selected = validMessages[Math.floor(Math.random() * validMessages.length)];
        
        return {
            text: selected.content,
            author: {
                id: selected.authorId,
                name: selected.authorName
            }
        };
    }

    /**
     * Upload card image to Imgur
     * @param {Buffer} imageBuffer - Card image buffer
     * @returns {String} Imgur URL or null if failed
     */
    async uploadToImgur(imageBuffer) {
        try {
            const form = new FormData();
            form.append('image', imageBuffer.toString('base64'));
            form.append('type', 'base64');
            form.append('title', 'Sacrificed Card');
            form.append('description', 'A card minted from the void');

            const response = await fetch('https://api.imgur.com/3/image', {
                method: 'POST',
                headers: {
                    'Authorization': `Client-ID ${IMGUR_CLIENT_ID}`,
                    ...form.getHeaders()
                },
                body: form
            });

            const data = await response.json();

            if (data.success) {
                return data.data.link;
            } else {
                console.error('Imgur upload failed:', data);
                
                // Fallback: Save locally and return local path
                return await this.saveCardLocally(imageBuffer);
            }
        } catch (error) {
            console.error('Imgur upload error:', error);
            
            // Fallback: Save locally
            return await this.saveCardLocally(imageBuffer);
        }
    }

    /**
     * Fallback method to save card locally if Imgur fails
     * @param {Buffer} imageBuffer - Card image buffer
     * @returns {String} Local file path
     */
    async saveCardLocally(imageBuffer) {
        try {
            const cardsDir = path.join(process.cwd(), 'cards');
            await fs.mkdir(cardsDir, { recursive: true });
            
            const filename = `card_${Date.now()}_${uuidv4()}.png`;
            const filepath = path.join(cardsDir, filename);
            
            await fs.writeFile(filepath, imageBuffer);
            
            console.log(`📁 Card saved locally: ${filepath}`);
            return filepath; // In production, this should be a URL to your server
            
        } catch (err) {
            console.error('Failed to save card locally:', err);
            return null;
        }
    }

    /**
     * Process multiple images for potential minting
     * @param {Array} pendingImages - Array of image data objects
     * @param {Array} consumedMessages - Array of consumed messages
     * @param {String} guildId - Guild ID
     * @returns {Array} All minted cards
     */
    async processPendingImages(pendingImages, consumedMessages, guildId) {
        const allMintedCards = [];
        
        for (const imageData of pendingImages) {
            if (imageData.processed) continue;
            
            try {
                // Read image buffer
                const imageBuffer = await fs.readFile(imageData.originalPath);
                
                // Get reaction data (this would come from the actual message)
                const reactionData = imageData.reactionData || {
                    totalReactions: imageData.reactions || 0,
                    uniqueUserCount: Math.max(1, Math.floor((imageData.reactions || 0) / 2))
                };
                
                // Attempt to mint cards
                const mintedCards = await this.mintCards({
                    imageBuffer,
                    imageAuthorId: imageData.authorId,
                    imageAuthorName: imageData.authorUsername,
                    consumedMessages,
                    reactionData,
                    guildId
                });
                
                allMintedCards.push(...mintedCards);
                
            } catch (err) {
                console.error(`Failed to process image for minting:`, err);
            }
        }
        
        return allMintedCards;
    }

    /**
     * Get card statistics for a guild
     * @param {String} guildId - Guild ID
     * @returns {Object} Statistics object
     */
    async getGuildCardStats(guildId) {
        const stats = {
            total: 0,
            byTier: {},
            unowned: 0,
            owned: 0
        };

        for (const tier of RARITIES) {
            const count = await Card.countDocuments({ guildId, cardTier: tier.id });
            stats.byTier[tier.id] = count;
            stats.total += count;
        }

        stats.unowned = await Card.countDocuments({ guildId, cardOwnerId: null });
        stats.owned = stats.total - stats.unowned;

        return stats;
    }
}

module.exports = CardMintingSystem;
