// Example usage of the card minting system
// This can be used to test the system or mint cards outside of sacrifice

require('dotenv').config();
const { mintCard, RARITIES } = require('./cardMinter');
const path = require('path');

async function testCardMinting() {
    console.log('🎴 Testing Card Minting System...\n');
    
    // Example data that would come from a sacrifice
    const testData = {
        imagePath: path.join(__dirname, 'test_image.png'), // You'll need to provide a test image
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
        guildId: '999999999',
        channelId: '888888888',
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
            console.log(`   Imgur URL: ${result.imgurUrl}`);
            console.log(`   Card ID: ${result.card.uniqueCardId}`);
        } else {
            console.log('❌ Card minting failed (RNG did not succeed)');
            console.log('   This is normal - cards have a chance to fail minting');
        }
        
    } catch (error) {
        console.error('❌ Error during test:', error);
        console.log('\n🔧 Troubleshooting:');
        console.log('   1. Make sure IMGUR_CLIENT_ID is set in .env');
        console.log('   2. Ensure MongoDB is running and connected');
        console.log('   3. Check that all dependencies are installed');
        console.log('   4. Provide a valid test image at the specified path');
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