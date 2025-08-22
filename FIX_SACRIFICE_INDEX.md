# Fixing MongoDB Sacrifice Index Issue

## Problem
You're getting this error:
```
MongoServerError: E11000 duplicate key error collection: dio.sacrifices index: guildId_1 dup key: { guildId: "1183979706329092236" }
```

This happens because there's an old unique index on just `guildId` that prevents multiple sacrifice channels per guild.

## Solution

### Quick Fix (Recommended)
Run the fix script from your bot directory:
```bash
node fixSacrificeIndex.js
```

This script will:
1. Connect to your MongoDB database
2. Remove the old unique index on `guildId`
3. Ensure the correct compound index on `guildId + channelId` exists
4. Show you the indexes before and after the fix

### Manual Fix (Alternative)
If you prefer to fix it manually using MongoDB Compass or mongosh:

1. Connect to your MongoDB database
2. Navigate to the `sacrifices` collection
3. Go to the Indexes tab
4. Drop the index named `guildId_1`
5. Keep the compound index on `guildId + channelId`

### Using mongosh:
```javascript
// Connect to your database
use dio  // or your database name

// Drop the problematic index
db.sacrifices.dropIndex("guildId_1")

// Verify the compound index exists
db.sacrifices.getIndexes()
```

## Why This Happened
The sacrifice system was updated to support multiple sacrifice channels per guild, but the old unique index on just `guildId` remained in the database from a previous version.

## Prevention
The code has been updated to:
1. Handle this error gracefully with a workaround
2. Provide clear error messages when it occurs
3. Prevent creating the wrong index in the future

## After Fixing
Once you've run the fix, your bot will be able to:
- Have multiple sacrifice channels per guild
- Track sacrifices independently per channel
- Maintain separate timers for each sacrifice channel
