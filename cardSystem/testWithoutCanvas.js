// Test script that simulates card minting without requiring canvas
// This allows you to test the Discord upload and database parts

try {
    require('dotenv').config();
} catch (err) {
    console.log('⚠️  dotenv not found, using environment variables directly');
}

const { Client, GatewayIntentBits, AttachmentBuilder } = require('discord.js');
const discordUploader = require('./discordUploader');
const fs = require('fs').promises;
const path = require('path');

// Create a test Discord client
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

// Create a simple test image buffer without canvas
async function createTestImageBuffer() {
    // Create a simple 1x1 pixel PNG without canvas
    // This is a base64 encoded 1x1 red pixel PNG
    const base64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==';
    return Buffer.from(base64, 'base64');
}

async function testDiscordUpload() {
    console.log('🎴 Testing Discord Upload System (Without Canvas)...\n');
    
    try {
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
        
        // Create test image buffer
        console.log('🖼️ Creating test image buffer...');
        const imageBuffer = await createTestImageBuffer();
        console.log('✅ Test buffer created (placeholder image)\n');
        
        // Test upload
        console.log('📤 Testing Discord upload...');
        const filename = `test_card_${Date.now()}.png`;
        const uploadedUrl = await discordUploader.uploadImage(client, imageBuffer, filename);
        
        if (uploadedUrl) {
            console.log('✅ Upload successful!');
            console.log(`📍 Image URL: ${uploadedUrl}`);
            console.log(`📍 Check #${storageChannel.name} to see the uploaded image\n`);
            
            // Test database simulation
            console.log('💾 Simulating database storage...');
            const mockCard = {
                uniqueCardId: `TEST_${Date.now()}_MOCK`,
                tier: 'ironwood',
                tierName: 'IRONWOOD',
                powerLevel: 150,
                imgurUrl: uploadedUrl,  // Discord URL stored here
                description: 'Test card without canvas',
                imageAuthorId: '123456789',
                imageAuthorName: 'TestUser',
                textAuthorId: '987654321',
                textAuthorName: 'TextUser',
                ownerId: client.user.id,
                ownerName: client.user.username,
                guildId: storageChannel.guild.id,
                channelId: storageChannel.id,
                mintedAt: new Date()
            };
            
            console.log('✅ Mock card data created:');
            console.log(`   Card ID: ${mockCard.uniqueCardId}`);
            console.log(`   Tier: ${mockCard.tierName}`);
            console.log(`   Power: ${mockCard.powerLevel}`);
            console.log(`   URL: ${mockCard.imgurUrl}\n`);
            
            console.log('🎉 All systems functional!');
            console.log('   ✅ Discord upload working');
            console.log('   ✅ Channel access confirmed');
            console.log('   ✅ URL generation successful');
            console.log('\n⚠️  Note: This test used a placeholder image.');
            console.log('   Once canvas is fixed, real card images will be generated.');
            
        } else {
            console.error('❌ Upload failed');
        }
        
    } catch (error) {
        console.error('❌ Error during test:', error);
    } finally {
        // Disconnect from Discord
        await client.destroy();
        console.log('\n📡 Disconnected from Discord');
    }
}

// Run the test
testDiscordUpload().then(() => {
    console.log('\n🎴 Test complete!');
    process.exit(0);
}).catch(err => {
    console.error('Fatal error:', err);
    process.exit(1);
});