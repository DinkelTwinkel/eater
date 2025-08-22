const mongoose = require('mongoose');

const cardSchema = new mongoose.Schema({
    // Unique identifier for each individual card instance
    uniqueCardId: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    
    // Card metadata
    tier: {
        type: String,
        required: true,
        enum: ['ratbones', 'ironwood', 'darksteel', 'dragonbone', 'mythic', 'legendary', 'hell']
    },
    
    tierName: {
        type: String,
        required: true
    },
    
    powerLevel: {
        type: Number,
        required: true,
        min: 1,
        max: 9999
    },
    
    // Visual data
    imgurUrl: {
        type: String,
        required: true
    },
    
    originalImageUrl: {
        type: String,
        default: null
    },
    
    description: {
        type: String,
        required: true,
        maxLength: 500
    },
    
    // Attribution
    imageAuthorId: {
        type: String,
        required: true
    },
    
    imageAuthorName: {
        type: String,
        required: true
    },
    
    textAuthorId: {
        type: String,
        required: true
    },
    
    textAuthorName: {
        type: String,
        required: true
    },
    
    // Ownership
    ownerId: {
        type: String,
        required: true,
        index: true
    },
    
    ownerName: {
        type: String,
        required: true
    },
    
    // Metadata
    guildId: {
        type: String,
        required: true,
        index: true
    },
    
    channelId: {
        type: String,
        required: true
    },
    
    mintedAt: {
        type: Date,
        default: Date.now
    },
    
    // Track reactions that influenced tier
    reactionCount: {
        type: Number,
        default: 0
    },
    
    uniqueReactors: {
        type: Number,
        default: 0
    },
    
    // Trading metadata
    tradeable: {
        type: Boolean,
        default: true
    },
    
    tradeHistory: [{
        fromUserId: String,
        toUserId: String,
        tradedAt: Date,
        tradeValue: Number
    }],
    
    // Card collection tracking
    setId: {
        type: String,
        default: null
    },
    
    cardNumber: {
        type: Number,
        default: null
    }
});

// Compound index for efficient queries
cardSchema.index({ guildId: 1, ownerId: 1 });
cardSchema.index({ tier: 1, guildId: 1 });
cardSchema.index({ mintedAt: -1 });

module.exports = mongoose.model('Card', cardSchema);