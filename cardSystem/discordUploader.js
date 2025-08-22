const { AttachmentBuilder } = require('discord.js');

// Discord channel ID for card storage
const CARD_STORAGE_CHANNEL_ID = '1408167643504054333';

/**
 * Upload an image buffer to Discord channel
 * @param {Client} client - Discord client instance
 * @param {Buffer} imageBuffer - The image buffer to upload
 * @param {string} filename - Name for the file
 * @param {string} description - Optional description
 * @returns {Promise<string|null>} - The Discord attachment URL or null if failed
 */
async function uploadImage(client, imageBuffer, filename = 'card.png', description = 'Minted from the void') {
    try {
        // Get the storage channel
        const channel = await client.channels.fetch(CARD_STORAGE_CHANNEL_ID);
        
        if (!channel) {
            console.error('❌ Card storage channel not found! Channel ID:', CARD_STORAGE_CHANNEL_ID);
            return null;
        }
        
        // Create attachment from buffer
        const attachment = new AttachmentBuilder(imageBuffer, { 
            name: filename,
            description: description 
        });
        
        // Send the image to the channel
        const message = await channel.send({
            content: `🎴 **Card Minted** - ${new Date().toISOString()}`,
            files: [attachment]
        });
        
        // Get the attachment URL
        if (message.attachments.size > 0) {
            const uploadedAttachment = message.attachments.first();
            const imageUrl = uploadedAttachment.url;
            
            console.log(`✅ Card uploaded to Discord: ${imageUrl}`);
            return imageUrl;
        } else {
            console.error('❌ No attachment found in sent message');
            return null;
        }
        
    } catch (error) {
        console.error('❌ Error uploading to Discord:', error);
        
        // Try alternative approach
        return await uploadImageAlternative(client, imageBuffer, filename);
    }
}

/**
 * Alternative upload method with error handling
 */
async function uploadImageAlternative(client, imageBuffer, filename) {
    try {
        const channel = await client.channels.fetch(CARD_STORAGE_CHANNEL_ID).catch(() => null);
        
        if (!channel) {
            // Try to find channel in guild caches
            for (const guild of client.guilds.cache.values()) {
                const foundChannel = guild.channels.cache.get(CARD_STORAGE_CHANNEL_ID);
                if (foundChannel) {
                    const attachment = new AttachmentBuilder(imageBuffer, { name: filename });
                    const message = await foundChannel.send({
                        content: `🎴 Card Minted (Retry) - ${new Date().toISOString()}`,
                        files: [attachment]
                    });
                    
                    if (message.attachments.size > 0) {
                        return message.attachments.first().url;
                    }
                }
            }
            
            console.error('❌ Could not find storage channel in any guild');
            return null;
        }
        
        console.error('❌ Alternative upload also failed');
        return null;
        
    } catch (error) {
        console.error('❌ Alternative upload error:', error);
        return null;
    }
}

/**
 * Upload multiple images in batch
 */
async function uploadBatch(client, imageBuffers) {
    const uploadPromises = imageBuffers.map((buffer, index) => 
        uploadImage(client, buffer, `card_${Date.now()}_${index}.png`)
    );
    
    try {
        const results = await Promise.allSettled(uploadPromises);
        return results.map(result => 
            result.status === 'fulfilled' ? result.value : null
        );
    } catch (error) {
        console.error('Batch upload error:', error);
        return [];
    }
}

/**
 * Delete a card image from Discord (if we have the message ID)
 */
async function deleteImage(client, messageId) {
    try {
        const channel = await client.channels.fetch(CARD_STORAGE_CHANNEL_ID);
        if (!channel) return false;
        
        const message = await channel.messages.fetch(messageId);
        if (message) {
            await message.delete();
            return true;
        }
        return false;
        
    } catch (error) {
        console.error('Error deleting from Discord:', error);
        return false;
    }
}

/**
 * Create a storage channel if it doesn't exist (helper function)
 */
async function ensureStorageChannel(guild) {
    try {
        // Try to fetch the channel first
        let channel = guild.channels.cache.get(CARD_STORAGE_CHANNEL_ID);
        
        if (!channel) {
            // Channel doesn't exist, try to fetch it
            channel = await guild.channels.fetch(CARD_STORAGE_CHANNEL_ID).catch(() => null);
        }
        
        if (!channel) {
            console.log('⚠️ Card storage channel not found. Please ensure channel ID 1408167643504054333 exists.');
            console.log('   Or create a new channel and update CARD_STORAGE_CHANNEL_ID in discordUploader.js');
        }
        
        return channel;
        
    } catch (error) {
        console.error('Error ensuring storage channel:', error);
        return null;
    }
}

/**
 * Test the upload functionality
 */
async function testUpload(client) {
    try {
        const { createCanvas } = require('canvas');
        
        // Create a simple test image
        const canvas = createCanvas(200, 100);
        const ctx = canvas.getContext('2d');
        
        ctx.fillStyle = '#FF0000';
        ctx.fillRect(0, 0, 200, 100);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '20px Arial';
        ctx.fillText('TEST CARD', 50, 50);
        
        const buffer = canvas.toBuffer('image/png');
        
        const url = await uploadImage(client, buffer, 'test_card.png', 'Test upload');
        
        if (url) {
            console.log('✅ Test upload successful:', url);
            return true;
        } else {
            console.log('❌ Test upload failed');
            return false;
        }
        
    } catch (error) {
        console.error('Test upload error:', error);
        return false;
    }
}

module.exports = {
    uploadImage,
    uploadBatch,
    deleteImage,
    ensureStorageChannel,
    testUpload,
    CARD_STORAGE_CHANNEL_ID
};