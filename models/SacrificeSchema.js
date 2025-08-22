const mongoose = require('mongoose');

const sacrificeSchema = new mongoose.Schema({
    guildId: {
        type: String,
        required: true
    },
    channelId: {
        type: String,
        required: true
    },
    sacrificeChannelId: {
        type: String,
        default: null
    },
    isSacrificing: {
        type: Boolean,
        default: false
    },
    lastSacrificeTime: {
        type: Date,
        default: null
    },
    nextSacrificeTime: {
        type: Date,
        default: null
    },
    totalGuildDevourPoints: {
        type: Number,
        default: 0
    },
    totalMessagesConsumed: {
        type: Number,
        default: 0
    },
    totalImagesConsumed: {
        type: Number,
        default: 0
    },
    sessionPoints: {
        type: Number,
        default: 0
    },
    contributors: [{
        userId: String,
        username: String,
        contributions: Number,
        reward: Number,
        rewarded: Boolean
    }],
    botMessageIds: [{
        messageId: String,
        channelId: String
    }],
    embedMessageId: {
        type: String,
        default: null
    },
    consumptionMessageId: {
        type: String,
        default: null
    },
    topTeethMessageId: {
        type: String,
        default: null
    },
    pendingImages: [{
        originalPath: String,
        originalUrl: String,
        authorUsername: String,
        authorId: String,
        processed: Boolean,
        reactions: {
            total: Number,
            uniqueUsers: Number
        }
    }],
    originalChannelName: {
        type: String,
        default: null
    },
    lastProcessedMessageId: {
        type: String,
        default: null
    },
    
    // New fields for card minting system
    consumedMessages: [{
        content: String,
        authorId: String,
        authorName: String,
        timestamp: Number
    }],
    
    mintedCards: [{
        card: {
            type: mongoose.Schema.Types.Mixed
        },
        totalCopies: Number,
        tier: {
            id: String,
            name: String,
            color: String
        },
        powerLevel: Number,
        imgurUrl: String,
        description: String,
        imageAuthor: String,
        textAuthor: String,
        owner: String
    }]
});

// Create compound index for guild and channel
sacrificeSchema.index({ guildId: 1, channelId: 1 }, { unique: true });

module.exports = mongoose.model('Sacrifice', sacrificeSchema);