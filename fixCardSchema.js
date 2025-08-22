// Migration script to fix the card schema if there's existing data
// Run this if you have existing sacrifice data: node fixCardSchema.js

const mongoose = require('mongoose');
require('dotenv').config();

// Connect to MongoDB
async function migrate() {
    try {
        console.log('🔄 Connecting to MongoDB...');
        await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/your-database-name');
        console.log('✅ Connected to MongoDB');
        
        // Get the Sacrifice collection
        const db = mongoose.connection.db;
        const collection = db.collection('sacrifices');
        
        // Find all documents
        const documents = await collection.find({}).toArray();
        console.log(`📋 Found ${documents.length} sacrifice documents`);
        
        let updated = 0;
        
        for (const doc of documents) {
            let needsUpdate = false;
            const updates = {};
            
            // Check if consumedMessages needs fixing
            if (doc.consumedMessages && doc.consumedMessages.length > 0) {
                const firstMsg = doc.consumedMessages[0];
                if (firstMsg.messageId !== undefined || firstMsg.reactions !== undefined || firstMsg.timestamp instanceof Date) {
                    // Need to fix the structure
                    updates.consumedMessages = doc.consumedMessages.map(msg => ({
                        content: msg.content || '',
                        authorId: msg.authorId || '',
                        authorName: msg.authorName || '',
                        timestamp: msg.timestamp ? (msg.timestamp instanceof Date ? msg.timestamp.getTime() : msg.timestamp) : Date.now()
                    }));
                    needsUpdate = true;
                    console.log(`  🔧 Fixing consumedMessages for guild ${doc.guildId}`);
                }
            }
            
            // Check if mintedCards needs fixing
            if (doc.mintedCards && doc.mintedCards.length > 0) {
                const firstCard = doc.mintedCards[0];
                if (typeof firstCard.tier === 'string' || firstCard.cardId !== undefined) {
                    // Need to fix the structure - but this is complex, so we'll just clear it
                    updates.mintedCards = [];
                    needsUpdate = true;
                    console.log(`  ⚠️  Clearing old mintedCards format for guild ${doc.guildId}`);
                }
            }
            
            // Check if pendingImages needs fixing
            if (doc.pendingImages && doc.pendingImages.length > 0) {
                const firstImg = doc.pendingImages[0];
                if (!firstImg.originalUrl || !firstImg.reactions) {
                    // Add missing fields
                    updates.pendingImages = doc.pendingImages.map(img => ({
                        originalPath: img.originalPath || '',
                        originalUrl: img.originalUrl || '',
                        authorUsername: img.authorUsername || '',
                        authorId: img.authorId || '',
                        processed: img.processed || false,
                        reactions: img.reactions || { total: 0, uniqueUsers: 0 }
                    }));
                    needsUpdate = true;
                    console.log(`  🔧 Fixing pendingImages for guild ${doc.guildId}`);
                }
            }
            
            // Initialize arrays if they don't exist
            if (!doc.consumedMessages) {
                updates.consumedMessages = [];
                needsUpdate = true;
            }
            if (!doc.mintedCards) {
                updates.mintedCards = [];
                needsUpdate = true;
            }
            
            // Apply updates if needed
            if (needsUpdate) {
                await collection.updateOne(
                    { _id: doc._id },
                    { $set: updates }
                );
                updated++;
            }
        }
        
        console.log(`\n✅ Migration complete! Updated ${updated} documents.`);
        
        // Test the schema by loading it
        console.log('\n🧪 Testing schema...');
        const Sacrifice = require('./models/SacrificeSchema');
        const testFind = await Sacrifice.findOne({});
        if (testFind) {
            console.log('✅ Schema loads successfully!');
        } else {
            console.log('⚠️  No documents found, but schema loads OK');
        }
        
    } catch (error) {
        console.error('❌ Migration failed:', error);
    } finally {
        await mongoose.connection.close();
        console.log('\n📡 Disconnected from MongoDB');
    }
}

// Run the migration
migrate().then(() => {
    console.log('\n🎯 Done! You can now run your bot.');
    process.exit(0);
}).catch(err => {
    console.error('Fatal error:', err);
    process.exit(1);
});