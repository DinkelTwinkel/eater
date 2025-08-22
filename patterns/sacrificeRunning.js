const Sacrifice = require('../models/SacrificeSchema');
const Currency = require('../models/currency');
const { EmbedBuilder, PermissionFlagsBits, AttachmentBuilder } = require('discord.js');
const canvas = require('canvas');
const sharp = require('sharp');
const fs = require('fs').promises;
const path = require('path');
const { 
    startCountdownTimer, 
    stopCountdownTimer, 
    initializeTimer,
    setSacrificeAppearance,
    resetBotAppearance 
} = require('./sacrificeTimer');

// Import card minting system
const { mintCard } = require('../cardSystem/cardMinter');

const rewardMult = 5;

// OPTIMIZED TIMING SETTINGS
const ANIMATION_DELAYS = {
    BETWEEN_MESSAGES: 200,      // Reduced from 500ms
    TEXT_CONSUME: 500,          // Reduced from 1500ms
    IMAGE_STAGE: 800,           // Reduced from 2000ms
    FINAL_DISPLAY: 1000,        // For final results
    BATCH_DELAY: 100            // Tiny delay for batch operations
};

// Process messages in batches for speed
const BATCH_SIZE = 5;

// Color variations for consumption (dark reds and oranges)
const CONSUMPTION_COLORS = [
    '#8B0000', // Dark Red
    '#B22222', // Firebrick
    '#DC143C', // Crimson
    '#CD5C5C', // Indian Red
    '#FF4500', // Orange Red
    '#FF6347', // Tomato
    '#FF8C00', // Dark Orange
    '#D2691E', // Chocolate
    '#A0522D', // Sienna
    '#8B4513'  // Saddle Brown
];

// Channel name variations during sacrifice
const SACRIFICE_CHANNEL_NAMES = [
    '⬛⬛⬛⬛⬛⬛⬛⬛⬛',
    '🔥🔥🔥🔥🔥🔥🔥🔥🔥',
    '💀💀💀💀💀💀💀💀💀',
    '⚫⚫⚫⚫⚫⚫⚫⚫⚫',
    '🌑🌑🌑🌑🌑🌑🌑🌑🌑',
    '🩸🩸🩸🩸🩸🩸🩸🩸🩸',
    '👁️👁️👁️👁️👁️👁️👁️👁️👁️',
    'ＶＯＩＤＶＯＩＤ',
    'ＨＵＮＧＥＲＩＮＧ',
    'ＣＯＮＳＵＭＩＮＧ',
    'ＤＥＶＯＵＲＩＮＧ'
];

// Consumption dialogues (including "getting stronger" style)
const CONSUMPTION_DIALOGUES = [
    "*The void tastes the offering...*",
    "*Ancient hunger awakens...*",
    "*The abyss feeds slowly...*",
    "*Reality tears at the edges...*",
    "*The darkness consumes all...*",
    "*Shadows devour the light...*",
    "*The ritual demands sacrifice...*",
    "*Mmm... delicious souls...*",
    "*The hunger grows stronger...*",
    "*Feeding time...*",
    "*I feel myself getting stronger...*",
    "*Power courses through the void...*",
    "*Yes... YES! More power!*",
    "*My strength increases...*",
    "*The void expands with new energy...*",
    "*I can feel the power flowing...*",
    "*Growing... evolving... consuming...*",
    "*Each bite makes me stronger...*"
];

// Burp variations when something is consumed
const BURP_DIALOGUES = [
    "*Burp* That hit the spot...",
    "*BELCH* Tasty...",
    "*Burrrp* More, MORE!",
    "*Gulp* Down it goes...",
    "*BURP* Delicious...",
    "*Chomp chomp* Gone!",
    "*Nom nom nom*",
    "*CRUNCH* Consumed!",
    "*BURP* I grow stronger...",
    "*Belch* Power gained!"
];

// Final burp dialogue variations
const FINAL_BURP_VARIATIONS = [
    "That was tasty! See you tomorrow same time...",
    "Mmm, delicious feast! Until tomorrow...",
    "What a meal! Same time tomorrow?",
    "I'm stuffed! See you tomorrow for seconds...",
    "That hit the spot! Tomorrow we feast again...",
    "Excellent offerings! The void awaits tomorrow's meal...",
    "Satisfied... for now. See you tomorrow!",
    "Full belly! Tomorrow brings more hunger...",
    "My power has grown! Tomorrow I hunger for more...",
    "The void is pleased! Until tomorrow's feast..."
];

// Teeth emojis
const TEETH_TOP = '🔻🔻🔻🔻🔻🔻🔻🔻🔻🔻🔻🔻🔻🔻🔻';
const TEETH_BOTTOM = '🔺🔺🔺🔺🔺🔺🔺🔺🔺🔺🔺🔺🔺🔺🔺';

// Timeout protection - auto-save and continue
let consumptionTimeout = null;
let lastActivityTime = Date.now();

// Helper function to safely update sacrifice data with retry
async function updateSacrificeData(guildId, channelId, updates, retries = 3) {
    for (let i = 0; i < retries; i++) {
        try {
            const result = await Sacrifice.findOneAndUpdate(
                { guildId: guildId, channelId: channelId },
                updates,
                { new: true, runValidators: true }
            );
            lastActivityTime = Date.now();
            return result;
        } catch (err) {
            if (err.name === 'VersionError' && i < retries - 1) {
                await delay(100 * (i + 1)); // Exponential backoff
                continue;
            }
            throw err;
        }
    }
}

// Timeout protection function
function setupTimeoutProtection(guild, channel, sacrificeData) {
    if (consumptionTimeout) {
        clearInterval(consumptionTimeout);
    }
    
    consumptionTimeout = setInterval(async () => {
        const timeSinceLastActivity = Date.now() - lastActivityTime;
        
        // If no activity for 30 seconds, force continue
        if (timeSinceLastActivity > 30000 && sacrificeData.isSacrificing) {
            console.log('⚠️ Timeout protection activated - forcing continuation');
            try {
                // Force save current state
                await sacrificeData.save();
                
                // Try to resume
                const messages = await channel.messages.fetch({ limit: 1 });
                if (messages.size > 0) {
                    console.log('Messages still available, continuing consumption...');
                    lastActivityTime = Date.now();
                }
            } catch (err) {
                console.error('Timeout protection error:', err);
            }
        }
    }, 10000); // Check every 10 seconds
}

// Function to resume an incomplete sacrifice
async function resumeSacrifice(guild, channel, sacrificeData) {
    console.log(`Resuming incomplete sacrifice for channel ${channel.name}`);
    
    // Stop any countdown timer since we're in sacrifice mode
    stopCountdownTimer(guild.id);
    
    // Ensure bot appearance is set for sacrifice
    await setSacrificeAppearance(guild);
    
    try {
        // Try to fetch existing messages
        let topTeethMessage, consumptionMessage, embedMessage;
        
        try {
            if (sacrificeData.topTeethMessageId) {
                topTeethMessage = await channel.messages.fetch(sacrificeData.topTeethMessageId);
            }
        } catch (err) {
            console.log('Top teeth message not found, recreating...');
            topTeethMessage = await channel.send(TEETH_TOP);
            sacrificeData.topTeethMessageId = topTeethMessage.id;
        }
        
        try {
            if (sacrificeData.consumptionMessageId) {
                consumptionMessage = await channel.messages.fetch(sacrificeData.consumptionMessageId);
                
                // CLEAR ANY ATTACHMENTS FROM CRASHED STATE
                if (consumptionMessage.attachments.size > 0 || consumptionMessage.content !== '\u200B') {
                    console.log('Clearing consumption message from crash state...');
                    await consumptionMessage.edit({ content: '\u200B', files: [] });
                }
            }
        } catch (err) {
            console.log('Consumption message not found, recreating...');
            consumptionMessage = await channel.send('\u200B');
            sacrificeData.consumptionMessageId = consumptionMessage.id;
        }
        
        try {
            if (sacrificeData.embedMessageId) {
                embedMessage = await channel.messages.fetch(sacrificeData.embedMessageId);
            }
        } catch (err) {
            console.log('Embed message not found, recreating...');
            const resumeEmbed = new EmbedBuilder()
                .setTitle('🔥 RESUMING SACRIFICE 🔥')
                .setDescription('```\n*The ritual continues...*\n```')
                .setColor(CONSUMPTION_COLORS[0]);
            
            embedMessage = await channel.send({ 
                content: TEETH_BOTTOM,
                embeds: [resumeEmbed] 
            });
            sacrificeData.embedMessageId = embedMessage.id;
        }
        
        await sacrificeData.save();
        
        // Setup timeout protection
        setupTimeoutProtection(guild, channel, sacrificeData);
        
        // Continue the sacrifice process
        return continueSacrifice(guild, channel, sacrificeData, topTeethMessage, consumptionMessage, embedMessage);
        
    } catch (err) {
        console.error('Failed to resume sacrifice:', err);
        // Reset the sacrifice state
        sacrificeData.isSacrificing = false;
        await sacrificeData.save();
        return false;
    }
}

// Main sacrifice function
module.exports = async (guild, channel, forceNew = false) => {
    try {
        // Get or create sacrifice data for this specific channel
        let sacrificeData = await Sacrifice.findOne({ 
            guildId: guild.id,
            channelId: channel.id 
        });
        
        if (!sacrificeData) {
            try {
                sacrificeData = await Sacrifice.create({ 
                    guildId: guild.id,
                    channelId: channel.id,
                    sacrificeChannelId: channel.id,
                    botMessageIds: []
                });
            } catch (err) {
                if (err.code === 11000 && err.message.includes('guildId_1')) {
                    // Old index issue - try to find by guildId and update
                    console.error('⚠️ Duplicate key error - old guildId index detected!');
                    console.error('Run: node fixSacrificeIndex.js to fix this issue');
                    
                    // Try to work around it by finding any existing record
                    sacrificeData = await Sacrifice.findOne({ guildId: guild.id });
                    if (sacrificeData) {
                        // Update it to use this channel
                        sacrificeData.channelId = channel.id;
                        sacrificeData.sacrificeChannelId = channel.id;
                        await sacrificeData.save();
                        console.log('Worked around the issue by updating existing record');
                    } else {
                        throw new Error('Database index issue - please run: node fixSacrificeIndex.js');
                    }
                } else {
                    throw err;
                }
            }
        }

        // Check if already sacrificing and not forcing new
        if (sacrificeData.isSacrificing && !forceNew) {
            console.log(`Sacrifice in progress for channel ${channel.name}, attempting to resume...`);
            return resumeSacrifice(guild, channel, sacrificeData);
        }

        // If forcing new, clean up old sacrifice
        if (forceNew && sacrificeData.isSacrificing) {
            console.log('Forcing new sacrifice, cleaning up old one...');
            sacrificeData.isSacrificing = false;
        }

        // Delete all previous bot messages
        if (sacrificeData.botMessageIds && sacrificeData.botMessageIds.length > 0) {
            for (const msgData of sacrificeData.botMessageIds) {
                try {
                    const msgChannel = guild.channels.cache.get(msgData.channelId);
                    if (msgChannel) {
                        const msg = await msgChannel.messages.fetch(msgData.messageId);
                        await msg.delete();
                    }
                } catch (err) {
                    // Message might already be deleted
                }
            }
        }

        // Clear bot message IDs array and reset state
        sacrificeData.botMessageIds = [];
        sacrificeData.contributors = [];
        sacrificeData.totalMessagesConsumed = 0;
        sacrificeData.totalImagesConsumed = 0;
        sacrificeData.pendingImages = [];
        sacrificeData.sessionPoints = 0;
        sacrificeData.embedMessageId = null;
        sacrificeData.consumptionMessageId = null;
        sacrificeData.topTeethMessageId = null;
        sacrificeData.consumedMessages = [];  // Initialize consumed messages array
        sacrificeData.mintedCards = [];        // Initialize minted cards array
        
        // Store original channel name
        sacrificeData.originalChannelName = channel.name;
        
        // Stop the countdown timer and set sacrifice appearance
        stopCountdownTimer(guild.id);
        await setSacrificeAppearance(guild);
        
        // Change channel name to random sacrifice name
        const randomChannelName = SACRIFICE_CHANNEL_NAMES[Math.floor(Math.random() * SACRIFICE_CHANNEL_NAMES.length)];
        try {
            await channel.setName(randomChannelName);
        } catch (err) {
            console.log('Could not change channel name:', err);
        }

        // Lock the sacrifice
        sacrificeData.isSacrificing = true;
        sacrificeData.sacrificeChannelId = channel.id;
        
        await sacrificeData.save();

        console.log(`Starting new sacrifice in channel ${channel.name} (${channel.id})`);

        // Lock the channel - prevent users from sending messages
        await channel.permissionOverwrites.edit(guild.roles.everyone, {
            SendMessages: false,
            SendMessagesInThreads: false,
            CreatePublicThreads: false,
            CreatePrivateThreads: false
        });

        // Create message structure with teeth as separate messages
        
        // 1. Create top teeth message
        const topTeethMessage = await channel.send(TEETH_TOP);
        sacrificeData.topTeethMessageId = topTeethMessage.id;
        sacrificeData.botMessageIds.push({
            messageId: topTeethMessage.id,
            channelId: channel.id
        });
        
        // 2. Create consumption message (will show content)
        const consumptionMessage = await channel.send('\u200B'); // Start empty
        sacrificeData.consumptionMessageId = consumptionMessage.id;
        sacrificeData.botMessageIds.push({
            messageId: consumptionMessage.id,
            channelId: channel.id
        });
        
        // 3. Create main embed message
        const initialEmbed = new EmbedBuilder()
            .setTitle('🔥 THE VOID HUNGERS 🔥')
            .setDescription('```\n*The ritual begins...*\n```')
            .setColor(CONSUMPTION_COLORS[0]);
        
        const embedMessage = await channel.send({ 
            content: TEETH_BOTTOM,
            embeds: [initialEmbed] 
        });
        sacrificeData.embedMessageId = embedMessage.id;
        sacrificeData.botMessageIds.push({
            messageId: embedMessage.id,
            channelId: channel.id
        });
        
        await sacrificeData.save();
        
        // Setup timeout protection
        setupTimeoutProtection(guild, channel, sacrificeData);

        // Continue with the sacrifice
        return continueSacrifice(guild, channel, sacrificeData, topTeethMessage, consumptionMessage, embedMessage);

    } catch (error) {
        console.error(`Error during sacrifice: ${error}`);
        
        // Clear timeout protection
        if (consumptionTimeout) {
            clearInterval(consumptionTimeout);
            consumptionTimeout = null;
        }
        
        // Attempt to unlock the channel on error
        try {
            await channel.permissionOverwrites.edit(guild.roles.everyone, {
                SendMessages: null,
                SendMessagesInThreads: null,
                CreatePublicThreads: null,
                CreatePrivateThreads: null
            });
            
            await updateSacrificeData(guild.id, channel.id, { isSacrificing: false });
        } catch (unlockError) {
            console.error(`Failed to unlock channel after error: ${unlockError}`);
        }

        return false;
    }
};

// Function to continue the sacrifice process
async function continueSacrifice(guild, channel, sacrificeData, topTeethMessage, consumptionMessage, embedMessage) {
    try {
        // Create temp directory for images
        const tempDir = path.join(process.cwd(), 'temp_sacrifice');
        await fs.mkdir(tempDir, { recursive: true });

        // Clean up any leftover files if starting fresh
        if (sacrificeData.totalMessagesConsumed === 0) {
            try {
                const files = await fs.readdir(tempDir);
                for (const file of files) {
                    await fs.unlink(path.join(tempDir, file)).catch(() => {});
                }
            } catch (err) {
                // Directory might not exist yet
            }
        }

        // Initialize consumed messages array if not exists
        if (!sacrificeData.consumedMessages) {
            sacrificeData.consumedMessages = [];
        }
        if (!sacrificeData.mintedCards) {
            sacrificeData.mintedCards = [];
        }

        // Process any pending images first
        if (sacrificeData.pendingImages && sacrificeData.pendingImages.length > 0) {
            const unprocessed = sacrificeData.pendingImages.filter(img => !img.processed);
            if (unprocessed.length > 0) {
                console.log(`Processing ${unprocessed.length} pending images...`);
                for (const imageInfo of unprocessed) {
                    let contributor = sacrificeData.contributors.find(c => c.userId === imageInfo.authorId);
                    if (!contributor) {
                        contributor = {
                            userId: imageInfo.authorId,
                            username: imageInfo.authorUsername,
                            contributions: 0,
                            reward: 0,
                            rewarded: false
                        };
                        sacrificeData.contributors.push(contributor);
                    }
                    
                    const imagePoints = await consumeImagesFast(sacrificeData, embedMessage, consumptionMessage, contributor, 0);
                    sacrificeData.sessionPoints += imagePoints;
                }
            }
        }

        // Track total points gained this session
        let sessionPoints = sacrificeData.sessionPoints || 0;

        // Process messages in batches for speed
        let hasMoreMessages = true;
        let colorIndex = 0;
        let messageBuffer = [];
        let noMessagesToConsume = false;

        // First check if there are ANY messages to consume
        const initialCheck = await channel.messages.fetch({ limit: 50 });
        const consumableMessages = Array.from(initialCheck.values()).filter(msg => 
            msg.id !== embedMessage.id &&
            msg.id !== consumptionMessage.id &&
            msg.id !== topTeethMessage.id &&
            !sacrificeData.botMessageIds.some(stored => stored.messageId === msg.id) &&
            !msg.author.bot  // Don't count bot messages as consumable
        );
        
        if (consumableMessages.length === 0) {
            console.log('No messages to consume, completing sacrifice immediately');
            noMessagesToConsume = true;
            hasMoreMessages = false;
        }

        while (hasMoreMessages && !noMessagesToConsume) {
            // Update activity time
            lastActivityTime = Date.now();
            
            // Fetch messages in larger batches
            const messages = await channel.messages.fetch({ limit: 20 });
            
            // Filter out protected messages
            const unprotectedMessages = Array.from(messages.values()).filter(msg => 
                msg.id !== embedMessage.id &&
                msg.id !== consumptionMessage.id &&
                msg.id !== topTeethMessage.id &&
                !sacrificeData.botMessageIds.some(stored => stored.messageId === msg.id)
            );
            
            // Check if there are any non-bot messages to consume
            const nonBotMessages = unprotectedMessages.filter(msg => !msg.author.bot);

            if (unprotectedMessages.length === 0 || nonBotMessages.length === 0) {
                // Clean up any remaining bot messages
                for (const msg of unprotectedMessages.filter(msg => msg.author.bot)) {
                    try {
                        await msg.delete();
                    } catch (err) {
                        console.log(`Failed to delete bot message: ${err}`);
                    }
                }
                hasMoreMessages = false;
                break;
            }

            // Process messages in batches
            const batch = unprotectedMessages.slice(0, BATCH_SIZE);
            
            for (const message of batch) {
                // If it's one of our old unprotected messages, delete it
                if (message.author.id === guild.members.me.id) {
                    try {
                        await message.delete();
                    } catch (err) {
                        console.log(`Failed to delete old bot message: ${err}`);
                    }
                    continue;
                }

                // Skip other bot messages (delete but don't consume)
                if (message.author.bot) {
                    try {
                        await message.delete();
                    } catch (err) {
                        console.log(`Failed to delete bot message: ${err}`);
                    }
                    continue;
                }

                // Track contributor
                let contributor = sacrificeData.contributors.find(c => c.userId === message.author.id);
                if (!contributor) {
                    contributor = {
                        userId: message.author.id,
                        username: message.author.username,
                        contributions: 0,
                        reward: 0,
                        rewarded: false
                    };
                    sacrificeData.contributors.push(contributor);
                }

                // Store consumed message data
                if (message.content) {
                    sacrificeData.consumedMessages.push({
                        content: message.content,
                        authorId: message.author.id,
                        authorName: message.author.username,
                        timestamp: message.createdTimestamp
                    });
                }

                // Process reactions for card minting
                let reactionData = {
                    total: 0,
                    uniqueUsers: new Set()
                };

                // Quick thread consumption (no animation)
                if (message.hasThread) {
                    const thread = message.thread;
                    try {
                        const threadMessages = await thread.messages.fetch({ limit: 100 });
                        
                        // Batch delete thread messages
                        const threadCount = threadMessages.filter(m => !m.author.bot).size;
                        contributor.contributions += threadCount * rewardMult;
                        sessionPoints += threadCount;
                        
                        // Store thread messages
                        for (const [, threadMsg] of threadMessages) {
                            if (!threadMsg.author.bot && threadMsg.content) {
                                sacrificeData.consumedMessages.push({
                                    content: `[THREAD] ${threadMsg.content}`,
                                    authorId: threadMsg.author.id,
                                    authorName: threadMsg.author.username,
                                    timestamp: threadMsg.createdTimestamp
                                });
                            }
                        }
                        
                        // Delete the thread
                        await thread.delete();
                    } catch (err) {
                        console.log(`Failed to process thread: ${err}`);
                    }
                }

                // Count reactions
                const reactions = message.reactions.cache;
                for (const [, reaction] of reactions) {
                    try {
                        const users = await reaction.users.fetch();
                        const filteredUsers = users.filter(user => user.id !== message.author.id && !user.bot);
                        reactionData.total += filteredUsers.size;
                        filteredUsers.forEach(user => reactionData.uniqueUsers.add(user.id));
                    } catch (err) {
                        console.log('Failed to fetch reaction users');
                    }
                }
                
                reactionData.uniqueUsers = reactionData.uniqueUsers.size;
                contributor.contributions += reactionData.total * rewardMult;
                sessionPoints += reactionData.total;

                // Add to message buffer for batch animation
                messageBuffer.push({
                    message: message,
                    contributor: contributor,
                    reactionData: reactionData,
                    colorIndex: colorIndex
                });
                
                colorIndex = (colorIndex + 1) % CONSUMPTION_COLORS.length;

                // Process images immediately
                if (message.attachments.size > 0) {
                    const imageAttachments = Array.from(message.attachments.values()).filter(
                        att => att.contentType?.startsWith('image/')
                    );
                    
                    if (imageAttachments.length > 0) {
                        for (const attachment of imageAttachments) {
                            try {
                                const response = await fetch(attachment.url);
                                const buffer = await response.arrayBuffer();
                                const imageBuffer = Buffer.from(buffer);
                                
                                const imagePath = path.join(tempDir, `img_${Date.now()}_${Math.random().toString(36).substring(7)}.png`);
                                await fs.writeFile(imagePath, imageBuffer);
                                
                                const imageInfo = {
                                    originalPath: imagePath,
                                    originalUrl: attachment.url,
                                    authorUsername: message.author.username,
                                    authorId: message.author.id,
                                    processed: false,
                                    reactions: reactionData
                                };
                                
                                sacrificeData.pendingImages.push(imageInfo);
                                
                                // Try to mint a card
                                const mintResult = await mintCard({
                                    client: guild.client,
                                    imagePath: imagePath,
                                    imageUrl: attachment.url,
                                    consumedMessages: sacrificeData.consumedMessages,
                                    reactions: reactionData,
                                    imageAuthor: {
                                        id: message.author.id,
                                        name: message.author.username
                                    },
                                    guildId: guild.id,
                                    channelId: channel.id,
                                    sacrificeData: sacrificeData
                                });
                                
                                if (mintResult) {
                                    console.log(`🎴 Successfully minted ${mintResult.tier.name} card!`);
                                    sacrificeData.mintedCards.push(mintResult);
                                }
                            } catch (err) {
                                console.error(`Failed to process image: ${err}`);
                            }
                        }
                        
                        sacrificeData.totalImagesConsumed += imageAttachments.length;
                        
                        // Fast consume images
                        const imagePoints = await consumeImagesFast(sacrificeData, embedMessage, consumptionMessage, contributor, colorIndex);
                        sessionPoints += imagePoints;
                    } else {
                        // Non-image attachment
                        contributor.contributions += 1 * rewardMult;
                        sessionPoints += 1;
                    }
                } else if (message.content) {
                    // Text message
                    contributor.contributions += 1 * rewardMult;
                    sessionPoints += 1;
                }
                
                // Delete message immediately
                try {
                    await message.delete();
                } catch (err) {
                    console.log(`Failed to delete message: ${err}`);
                }
                
                if (message.content || message.attachments.size > 0) {
                    sacrificeData.totalMessagesConsumed++;
                }
            }
            
            // Batch animate consumption
            if (messageBuffer.length > 0) {
                await batchConsumeAnimation(messageBuffer, embedMessage, consumptionMessage);
                messageBuffer = [];
            }
            
            // Save progress periodically
            sacrificeData.sessionPoints = sessionPoints;
            await updateSacrificeData(guild.id, channel.id, {
                contributors: sacrificeData.contributors,
                totalMessagesConsumed: sacrificeData.totalMessagesConsumed,
                totalImagesConsumed: sacrificeData.totalImagesConsumed,
                sessionPoints: sessionPoints,
                consumedMessages: sacrificeData.consumedMessages,
                mintedCards: sacrificeData.mintedCards,
                pendingImages: sacrificeData.pendingImages
            });
            
            // Tiny delay between batches
            await delay(ANIMATION_DELAYS.BATCH_DELAY);
        }

        // Clear timeout protection
        if (consumptionTimeout) {
            clearInterval(consumptionTimeout);
            consumptionTimeout = null;
        }

        // Complete the sacrifice
        await completeSacrifice(guild, channel, sacrificeData, sessionPoints, consumptionMessage, embedMessage, topTeethMessage);
        return true;

    } catch (error) {
        console.error(`Error continuing sacrifice: ${error}`);
        
        // Clear timeout protection
        if (consumptionTimeout) {
            clearInterval(consumptionTimeout);
            consumptionTimeout = null;
        }
        
        // Save current state and IMPORTANTLY set isSacrificing to false
        try {
            await updateSacrificeData(guild.id, channel.id, {
                isSacrificing: false,  // IMPORTANT: Set this to false on error!
                sessionPoints: sacrificeData.sessionPoints,
                consumedMessages: sacrificeData.consumedMessages,
                mintedCards: sacrificeData.mintedCards
            });
            console.log('Set isSacrificing to false after error in continueSacrifice');
        } catch (updateErr) {
            console.error('CRITICAL: Failed to update sacrifice data on error:', updateErr);
        }
        
        // Try to unlock the channel
        try {
            await channel.permissionOverwrites.edit(guild.roles.everyone, {
                SendMessages: null,
                SendMessagesInThreads: null,
                CreatePublicThreads: null,
                CreatePrivateThreads: null
            });
            console.log('Unlocked channel after error in continueSacrifice');
        } catch (unlockErr) {
            console.error('Failed to unlock channel:', unlockErr);
        }
        
        // Try to restore channel name
        if (sacrificeData.originalChannelName) {
            try {
                await channel.setName(sacrificeData.originalChannelName);
            } catch (nameErr) {
                console.log('Could not restore channel name');
            }
        }
        
        // Try to restore bot appearance
        try {
            await resetBotAppearance(guild);
        } catch (appearanceErr) {
            console.log('Could not restore bot appearance');
        }
        
        return false;
    }
}

// Function to complete the sacrifice
async function completeSacrifice(guild, channel, sacrificeData, sessionPoints, consumptionMessage, embedMessage, topTeethMessage) {

    sacrificeData.isSacrificing = false;
    await sacrificeData.save();

    try {
        // Clear the consumption message safely
        try {
            await consumptionMessage.edit({ content: '\u200B', files: [] });
        } catch (clearErr) {
            console.error('Failed to clear consumption message in complete:', clearErr);
            try {
                await consumptionMessage.edit('\u200B');
            } catch (err2) {
                console.error('Could not clear message at all:', err2);
            }
        }
        
        // Start reward calculation
        await embedMessage.edit({
            content: TEETH_BOTTOM,
            embeds: [new EmbedBuilder()
                .setTitle('🎲 ROLLING DICE 🎲')
                .setDescription('```\nCalculating rewards...\n```')
                .setColor('#FFD700')]
        });

        // Handle empty sacrifice (no messages consumed)
        if (!sacrificeData.contributors || sacrificeData.contributors.length === 0) {
            console.log('No contributors found - empty sacrifice');
            // Skip reward calculation and show empty result
        } else {
            // Calculate all rewards first
            for (const contributor of sacrificeData.contributors) {
                const reward = Math.floor(Math.random() * contributor.contributions) + 1;
                contributor.reward = reward;
                contributor.rewarded = true;
                
                // Get member tag
                let userTag;
                try {
                    const member = await guild.members.fetch(contributor.userId);
                    userTag = member.user.tag;
                } catch (err) {
                    userTag = contributor.username;
                }
                
                // Update currency
                await Currency.findOneAndUpdate(
                    { userId: contributor.userId },
                    { 
                        $inc: { money: reward },
                        $set: { usertag: userTag }
                    },
                    { upsert: true }
                );
            }
        }

        // Quick rolling animation
        let animText = "```\n🎲 ROLLING REWARDS 🎲\n";
        animText += "═".repeat(30) + "\n\n";
        
        for (const c of sacrificeData.contributors) {
            animText += `[${c.username}]: 🪙 ${c.reward} coins\n`;
        }
        
        animText += "```";
        
        await embedMessage.edit({ 
            content: TEETH_BOTTOM,
            embeds: [new EmbedBuilder()
                .setTitle('🎲 REWARDS CALCULATED 🎲')
                .setDescription(animText)
                .setColor('#FFD700')]
        });
        
        await delay(ANIMATION_DELAYS.FINAL_DISPLAY);

        // Update total guild devour points
        const finalData = await updateSacrificeData(guild.id, channel.id, {
            $inc: { totalGuildDevourPoints: sessionPoints }
        });

        // Update parent category name with total points
        if (channel.parent) {
            try {
                const newCategoryName = `🔥 HELLUNGI 『 ${finalData.totalGuildDevourPoints} 』`;
                await channel.parent.setName(newCategoryName);
            } catch (err) {
                console.log('Could not update category name:', err);
            }
        }

        // Show final results with stats
        let finalText = "```\n🍴 SACRIFICE COMPLETE 🍴\n";
        finalText += "═".repeat(30) + "\n\n";
        
        for (const c of sacrificeData.contributors) {
            finalText += `[${c.username}]: 🪙 ${c.reward} coins\n`;
        }
        
        finalText += "\n" + "─".repeat(30) + "\n";
        finalText += `Messages Devoured: ${sacrificeData.totalMessagesConsumed}\n`;
        finalText += `Images Consumed: ${sacrificeData.totalImagesConsumed}\n`;
        finalText += `Souls Harvested: ${sacrificeData.contributors.length}\n`;
        finalText += `Power Gained: +${sessionPoints} points\n`;
        finalText += `Total Power: ${finalData.totalGuildDevourPoints}\n`;
        
        // Add card minting info
        if (sacrificeData.mintedCards && sacrificeData.mintedCards.length > 0) {
            finalText += "\n" + "─".repeat(30) + "\n";
            finalText += `🎴 CARDS MINTED: ${sacrificeData.mintedCards.length}\n`;
        }
        finalText += "```";
        
        const finalEmbed = new EmbedBuilder()
            .setTitle('🍴 SACRIFICE COMPLETE')
            .setDescription(finalText)
            .setColor('#FFD700')
            .setFooter({ text: 'The void has been satisfied... for now.' })
            .setTimestamp();
        
        // Remove teeth from final embed
        await embedMessage.edit({ 
            content: '\u200B',
            embeds: [finalEmbed] 
        });

        // Delete the consumption message and top teeth
        try {
            await consumptionMessage.delete();
            await topTeethMessage.delete();
        } catch (err) {
            console.log('Could not delete sacrifice messages');
        }

        // Calculate next midnight for sacrifice BEFORE using it
        const now = new Date();
        const nextMidnight = new Date(now);
        nextMidnight.setHours(24, 0, 0, 0); // This sets it to midnight of the next day
        
        // If it's currently before 1 AM, allow sacrifice at today's midnight
        // Otherwise set for tomorrow's midnight
        if (now.getHours() < 1) {
            // It's just after midnight, set for tomorrow
            nextMidnight.setDate(nextMidnight.getDate() + 1);
        }
        
        const nextSacrificeTime = nextMidnight;
        console.log(`Next sacrifice scheduled for: ${nextSacrificeTime.toLocaleString()}`);

        // Display minted cards (fast)
        if (sacrificeData.mintedCards && sacrificeData.mintedCards.length > 0) {
            await channel.send('🎴 **CARDS MINTED FROM THE VOID** 🎴');
            
            for (const mintedCard of sacrificeData.mintedCards) {
                const cardEmbed = new EmbedBuilder()
                    .setTitle(`🎴 ${mintedCard.tier.name} CARD MINTED!`)
                    .setDescription(`**Power Level:** ${mintedCard.powerLevel}\n**Description:** *${mintedCard.description}*\n**Owner:** ${mintedCard.owner}`)
                    .setColor(mintedCard.tier.color || '#FFD700')
                    .setImage(mintedCard.imgurUrl)
                    .addFields(
                        { name: '📷 Image By', value: mintedCard.imageAuthor, inline: true },
                        { name: '✍ Text By', value: mintedCard.textAuthor, inline: true },
                        { name: '📦 Copies', value: `${mintedCard.totalCopies}`, inline: true }
                    )
                    .setFooter({ text: `Card ID: ${mintedCard.card.uniqueCardId}` });
                
                await channel.send({ embeds: [cardEmbed] });
                await delay(500); // Faster card display
            }
        }

        // Send final burp message with teeth and next sacrifice time
        const randomBurp = FINAL_BURP_VARIATIONS[Math.floor(Math.random() * FINAL_BURP_VARIATIONS.length)];
        const timeUntilNext = nextSacrificeTime.getTime() - Date.now();
        const hoursUntilNext = Math.floor(timeUntilNext / (1000 * 60 * 60));
        const minutesUntilNext = Math.floor((timeUntilNext % (1000 * 60 * 60)) / (1000 * 60));
        
        let timeMessage = '';
        if (hoursUntilNext > 0) {
            timeMessage = `⏰ Next feast in ${hoursUntilNext}h ${minutesUntilNext}m (midnight)`;
        } else {
            timeMessage = `⏰ Next feast in ${minutesUntilNext} minutes!`;
        }
        
        const burpMessage = await channel.send(`${TEETH_TOP}\n*Burp* 🔥 ${randomBurp}\n${timeMessage}\n${TEETH_BOTTOM}`);
        
        // Restore original channel name
        if (sacrificeData.originalChannelName) {
            try {
                await channel.setName(sacrificeData.originalChannelName);
            } catch (err) {
                console.log('Could not restore channel name:', err);
            }
        }
        
        // Restore bot appearance
        await resetBotAppearance(guild);

        // Clean up temp directory
        const tempDir = path.join(process.cwd(), 'temp_sacrifice');
        try {
            const files = await fs.readdir(tempDir);
            for (const file of files) {
                await fs.unlink(path.join(tempDir, file)).catch(() => {});
            }
        } catch (err) {
            console.log('No temp files to clean');
        }

        // Unlock the channel
        await channel.permissionOverwrites.edit(guild.roles.everyone, {
            SendMessages: null,
            SendMessagesInThreads: null,
            CreatePublicThreads: null,
            CreatePrivateThreads: null
        });

        // Final update to clear sacrifice state (nextSacrificeTime already calculated above)
        await updateSacrificeData(guild.id, channel.id, {
            isSacrificing: false,
            lastSacrificeTime: new Date(),
            pendingImages: [],
            sessionPoints: 0,
            consumedMessages: [],
            mintedCards: [],
            botMessageIds: [{
                messageId: burpMessage.id,
                channelId: channel.id
            }],
            $set: { nextSacrificeTime: nextSacrificeTime }
        });
        
        // Start countdown timer for next sacrifice
        if (nextSacrificeTime.getTime() > Date.now()) {
            startCountdownTimer(guild, nextSacrificeTime.getTime());
        }

        console.log(`Sacrifice complete. Consumed ${sacrificeData.totalMessagesConsumed} messages. Guild total: ${finalData.totalGuildDevourPoints} points. Minted ${sacrificeData.mintedCards?.length || 0} cards.`);
        
    } catch (error) {
        console.error(`Error completing sacrifice: ${error}`);
        
        // CRITICAL: Always set isSacrificing to false even on error
        try {
            await updateSacrificeData(guild.id, channel.id, {
                isSacrificing: false
            });
            console.log('Set isSacrificing to false after error in completeSacrifice');
        } catch (updateErr) {
            console.error('CRITICAL: Failed to set isSacrificing to false:', updateErr);
        }
        
        // Try to unlock the channel
        try {
            await channel.permissionOverwrites.edit(guild.roles.everyone, {
                SendMessages: null,
                SendMessagesInThreads: null,
                CreatePublicThreads: null,
                CreatePrivateThreads: null
            });
            console.log('Unlocked channel after error');
        } catch (unlockErr) {
            console.error('Failed to unlock channel after error:', unlockErr);
        }
        
        // Try to restore channel name
        if (sacrificeData.originalChannelName) {
            try {
                await channel.setName(sacrificeData.originalChannelName);
            } catch (nameErr) {
                console.log('Could not restore channel name after error');
            }
        }
        
        // Try to restore bot appearance
        try {
            await resetBotAppearance(guild);
        } catch (appearanceErr) {
            console.log('Could not restore bot appearance after error');
        }
        
        throw error;
    }
}

// Batch consume animation - show multiple messages at once
async function batchConsumeAnimation(messageBuffer, embedMessage, consumptionMessage) {
    if (messageBuffer.length === 0) return;
    
    // Show a quick preview of all messages
    let batchText = "```\n";
    for (const item of messageBuffer.slice(0, 5)) { // Show max 5 at once
        const text = item.message.content || "[media]";
        const preview = text.length > 50 ? text.substring(0, 50) + "..." : text;
        batchText += `[${item.message.author.username}]: ${preview}\n`;
    }
    batchText += "```";
    
    await consumptionMessage.edit(batchText);
    
    // Random consumption dialogue
    const dialogue = CONSUMPTION_DIALOGUES[Math.floor(Math.random() * CONSUMPTION_DIALOGUES.length)];
    const color = CONSUMPTION_COLORS[messageBuffer[0].colorIndex % CONSUMPTION_COLORS.length];
    
    await embedMessage.edit({
        content: TEETH_BOTTOM,
        embeds: [new EmbedBuilder()
            .setTitle('🔥 MASS CONSUMPTION 🔥')
            .setDescription(`\`\`\`\n${dialogue}\n\`\`\``)
            .setColor(color)]
    });
    
    await delay(ANIMATION_DELAYS.TEXT_CONSUME);
    
    // Clear consumption message
    await consumptionMessage.edit('\u200B');
    
    // Burp
    const burp = BURP_DIALOGUES[Math.floor(Math.random() * BURP_DIALOGUES.length)];
    await embedMessage.edit({
        content: TEETH_BOTTOM,
        embeds: [new EmbedBuilder()
            .setTitle('🔥 THE VOID HUNGERS 🔥')
            .setDescription(`\`\`\`\n${burp}\n\`\`\``)
            .setColor(color)]
    });
}

// Fast image consumption - minimal animation
async function consumeImagesFast(sacrificeData, embedMessage, consumptionMessage, contributor, colorIndex) {
    const pendingImages = sacrificeData.pendingImages.filter(img => !img.processed);
    let pointsGained = 0;
    
    for (const imageInfo of pendingImages) {
        try {
            // Just show quick consumption without progressive cutting
            const imageBuffer = await fs.readFile(imageInfo.originalPath);
            
            // Show image briefly - wrapped in try-catch to prevent crashes
            try {
                const attachment = new AttachmentBuilder(imageInfo.originalPath);
                await consumptionMessage.edit({ files: [attachment] });
            } catch (attachErr) {
                console.error('Failed to show image:', attachErr);
                // Continue without showing the image
            }
            
            const dialogue = CONSUMPTION_DIALOGUES[Math.floor(Math.random() * CONSUMPTION_DIALOGUES.length)];
            await embedMessage.edit({
                content: TEETH_BOTTOM,
                embeds: [new EmbedBuilder()
                    .setTitle('🔥 DEVOURING IMAGE 🔥')
                    .setDescription(`\`\`\`\n${dialogue}\n\`\`\``)
                    .setColor(CONSUMPTION_COLORS[colorIndex % CONSUMPTION_COLORS.length])]
            });
            
            await delay(ANIMATION_DELAYS.IMAGE_STAGE);
            
            // Clear and burp - safely clear without crashing
            try {
                await consumptionMessage.edit({ content: '\u200B', files: [] });
            } catch (clearErr) {
                console.error('Failed to clear consumption message:', clearErr);
                // Try just editing content without touching files
                try {
                    await consumptionMessage.edit('\u200B');
                } catch (err2) {
                    console.error('Failed to clear message completely:', err2);
                }
            }
            
            const burp = BURP_DIALOGUES[Math.floor(Math.random() * BURP_DIALOGUES.length)];
            await embedMessage.edit({
                content: TEETH_BOTTOM,
                embeds: [new EmbedBuilder()
                    .setTitle('🔥 THE VOID HUNGERS 🔥')
                    .setDescription(`\`\`\`\n${burp}\n\`\`\``)
                    .setColor(CONSUMPTION_COLORS[(colorIndex + 1) % CONSUMPTION_COLORS.length])]
            });
            
            const points = Math.floor((Math.random() * 3) + 1);
            contributor.contributions += points * rewardMult;
            pointsGained += points;
            
            imageInfo.processed = true;
            await fs.unlink(imageInfo.originalPath).catch(() => {});
            
        } catch (err) {
            console.error(`Failed to process image: ${err}`);
            imageInfo.processed = true;
        }
    }
    
    await sacrificeData.save();
    return pointsGained;
}

// Helper delay function
function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// Re-export timer functions from sacrificeTimer module for backward compatibility
module.exports.startCountdownTimer = startCountdownTimer;
module.exports.stopCountdownTimer = stopCountdownTimer;
module.exports.initializeTimer = initializeTimer;