const mongoose = require('mongoose');
const config = require('./keys.json');

async function fixSacrificeIndexes() {
    try {
        // Connect to MongoDB
        await mongoose.connect(config.mongourl, {
            useNewUrlParser: true,
            useUnifiedTopology: true
        });
        
        console.log('Connected to MongoDB');
        
        // Get the sacrifices collection
        const db = mongoose.connection.db;
        const collection = db.collection('sacrifices');
        
        // List current indexes
        console.log('\nCurrent indexes:');
        const indexes = await collection.indexes();
        indexes.forEach(index => {
            console.log(`- ${JSON.stringify(index)}`);
        });
        
        // Drop the problematic unique index on guildId only
        try {
            await collection.dropIndex('guildId_1');
            console.log('\n✅ Dropped the unique index on guildId');
        } catch (err) {
            if (err.code === 27) {
                console.log('\n⚠️ Index guildId_1 not found (may already be removed)');
            } else {
                console.log('\n❌ Error dropping index:', err.message);
            }
        }
        
        // Ensure the compound index exists
        try {
            await collection.createIndex(
                { guildId: 1, channelId: 1 }, 
                { unique: true }
            );
            console.log('✅ Ensured compound index on guildId + channelId exists');
        } catch (err) {
            if (err.code === 11000 || err.code === 85) {
                console.log('⚠️ Compound index already exists');
            } else {
                console.log('❌ Error creating compound index:', err.message);
            }
        }
        
        // List indexes after fix
        console.log('\nIndexes after fix:');
        const newIndexes = await collection.indexes();
        newIndexes.forEach(index => {
            console.log(`- ${JSON.stringify(index)}`);
        });
        
        console.log('\n✨ Index fix complete!');
        
    } catch (error) {
        console.error('Error fixing indexes:', error);
    } finally {
        await mongoose.disconnect();
        console.log('Disconnected from MongoDB');
    }
}

// Run the fix
fixSacrificeIndexes();
