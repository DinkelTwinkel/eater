// Test file for Discord-based card minting system
// This file tests the card minting without requiring Imgur

// Try to load dotenv if it exists
try {
    require('dotenv').config();
} catch (err) {
    console.log('⚠️  dotenv not found, using environment variables directly');
}
const { Client, GatewayIntentBits } = require('discord.js');
const { mintCard, RARITIES } = require('./cardMinter');
const discordUploader = require('./discordUploader');
const path = require('path');
const fs = require('fs').promises;

// Create a test Discord client
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

async function createTestImage() {
    const { createCanvas } = require('canvas');
    
    // Create a test image
    const canvas = createCanvas(400, 300);
    const ctx = canvas.getContext('2d');
    
    // Gradient background
    const gradient = ctx.createLinearGradient(0, 0, 400, 300);
    gradient.addColorStop(0, '#FF6B6B');
    gradient.addColorStop(1, '#4ECDC4');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 400, 300);
    
    // Add some text
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 30px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('TEST IMAGE', 200, 150);
    ctx.font = '20px Arial';
    ctx.fillText('For Card Minting', 200, 180);
    
    // Save to file
    const buffer = canvas.toBuffer('image/png');
    const imagePath = path.join(__dirname, 'test_image.png');
    await fs.writeFile(imagePath, buffer);
    
    return imagePath;
}

async function testCardMinting() {
    console.log('🎴 Testing Discord Card Minting System...\n');
    
    // Log in to Discord
    console.log('📡 Connecting to Discord...');
    await client.login(process.env.DISCORD_TOKEN);
    console.log(`✅ Logged in as ${client.user.tag}\n`);
    
    // Test channel connectivity
    console.log('🔍 Testing channel access...');
    const storageChannel = await client.channels.fetch(discordUploader.CARD_STORAGE_CHANNEL_ID).catch(() => null);
    
    if (!storageChannel) {
        console.error(`❌ Cannot access channel ${discordUploader.CARD_STORAGE_CHANNEL_ID}`);
        console.log('   Please ensure:');
        console.log('   1. The channel ID is correct');
        console.log('   2. The bot has access to the channel');
        console.log('   3. The bot has permission to send messages and attach files');
        await client.destroy();
        return;
    }
    
    console.log(`✅ Channel found: #${storageChannel.name}\n`);
    
    // Create test image
    console.log('🖼️ Creating test image...');
    const testImagePath = await createTestImage();
    console.log('✅ Test image created\n');
    
    // Example data that would come from a sacrifice
    const testData = {
        client: client,  // Pass the Discord client
        imagePath: testImagePath,
        imageUrl: 'https://example.com/test_image.png',
        consumedMessages: [
            {
                content: 'The darkness consumes all light!',
                authorId: '123456789',
                authorName: 'TestUser1',
                timestamp: Date.now()
            },
            {
                content: 'I offer my soul to the void...',
                authorId: '987654321',
                authorName: 'TestUser2',
                timestamp: Date.now()
            },
            {
                content: '🔥🔥🔥 BURN IT ALL 🔥🔥🔥',
                authorId: '555555555',
                authorName: 'TestUser3',
                timestamp: Date.now()
            }
        ],
        reactions: {
            total: 5,
            uniqueUsers: 3  // This affects rarity chances
        },
        imageAuthor: {
            id: '111111111',
            name: 'ImagePoster'
        },
        guildId: storageChannel.guild.id,
        channelId: storageChannel.id,
        sacrificeData: {
            contributors: [
                {
                    userId: '123456789',
                    username: 'TestUser1'
                },
                {
                    userId: '987654321',
                    username: 'TestUser2'
                }
            ]
        }
    };
    
    try {
        console.log('📊 Rarity Tiers Available:');
        RARITIES.forEach(tier => {
            console.log(`   ${tier.name.padEnd(12)} - Weight: ${tier.weight}, Power: ${tier.powerRange[0]}-${tier.powerRange[1]}`);
        });
        console.log();
        
        console.log(`🎲 Attempting to mint with ${testData.reactions.uniqueUsers} unique reactors...`);
        console.log('   Base chance: 10%');
        console.log(`   Reaction bonus: +${testData.reactions.uniqueUsers * 15}%`);
        console.log(`   Total chance: ${Math.min(10 + (testData.reactions.uniqueUsers * 15), 90)}%\n`);
        
        const result = await mintCard(testData);
        
        if (result) {
            console.log('✅ Card Minted Successfully!\n');
            console.log('📋 Card Details:');
            console.log(`   Tier: ${result.tier.name}`);
            console.log(`   Power Level: ${result.powerLevel}`);
            console.log(`   Description: "${result.description}"`);
            console.log(`   Image Author: ${result.imageAuthor}`);
            console.log(`   Text Author: ${result.textAuthor}`);
            console.log(`   Owner: ${result.owner}`);
            console.log(`   Copies Created: ${result.totalCopies}`);
            console.log(`   Discord URL: ${result.imgurUrl}`);
            console.log(`   Card ID: ${result.card.uniqueCardId}`);
            
            console.log('\n📍 Card posted to Discord channel!');
            console.log(`   Check #${storageChannel.name} to see the card image`);
        } else {
            console.log('❌ Card minting failed (RNG did not succeed)');
            console.log('   This is normal - cards have a chance to fail minting');
            console.log('   With 3 unique reactors, there\'s a 55% chance');
        }
        
    } catch (error) {
        console.error('❌ Error during test:', error);
        console.log('\n🔧 Troubleshooting:');
        console.log('   1. Ensure MongoDB is running and connected');
        console.log('   2. Check that all dependencies are installed (canvas, uuid)');
        console.log('   3. Verify the bot has permissions in the storage channel');
    } finally {
        // Clean up test image
        try {
            await fs.unlink(testImagePath);
            console.log('\n🧹 Cleaned up test image');
        } catch (err) {
            // Ignore cleanup errors
        }
        
        // Disconnect from Discord
        await client.destroy();
        console.log('📡 Disconnected from Discord');
    }
}

// Run the test if this file is executed directly
if (require.main === module) {
    testCardMinting().then(() => {
        console.log('\n🎴 Test complete!');
        process.exit(0);
    }).catch(err => {
        console.error('Fatal error:', err);
        process.exit(1);
    });
}

module.exports = { testCardMinting };