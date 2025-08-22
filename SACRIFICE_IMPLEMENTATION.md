# Sacrifice Feature - Complete Implementation

## 🔥 Overview
The Sacrifice feature is an animated channel consumption system that visually "devours" messages one by one, rewarding contributors with coins based on their offerings.

## ✨ Key Features

### Visual Consumption Process
- **Text Messages**: Gradually removes characters in 5 stages (2 seconds each)
- **Images**: Downloads and progressively cuts from bottom to top in 5 "bites"
- **Threads**: Consumes thread messages first before the parent
- **Bot Messages**: Deleted but not consumed (no rewards)

### Reward System
- **Base Rewards**:
  - 1 coin per text message
  - 1 coin per thread message
  - 1-3 coins per image "bite" (5 bites total)
  - +1 coin per reaction from other users

### Persistent Messages
- **Consumption Message**: Shows content being devoured
- **Status Embed**: Real-time progress updates
- **Summary Embed**: Final rewards with dice roll animation

### Channel Locking
- Users can view but not send messages during sacrifice
- Automatic unlock after completion or on error
- Crash-resistant with database state tracking

## 📦 Installation

### 1. Install Dependencies
```bash
npm install mongoose sharp
```

### 2. Configure MongoDB
Ensure your `keys.json` has a valid MongoDB connection string:
```json
{
    "token": "YOUR_BOT_TOKEN",
    "mongourl": "mongodb://localhost:27017/your_database"
}
```

### 3. Set Up Channels
Update `data/servers.json`:
```json
[
    {
        "guildId": "YOUR_GUILD_ID",
        "sushiChannelId": "SUSHI_CHANNEL_ID",
        "sacrificeChannelId": "SACRIFICE_CHANNEL_ID"
    }
]
```

### 4. Register Commands
Run your command registration script to add the `/sacrifice` commands.

## 🎮 Commands

### Admin Commands
- `/sacrifice status` - Check current sacrifice status
- `/sacrifice run` - Manually trigger a normal sacrifice
- `/sacrifice force` - Force start (DEBUG - bypasses locks)
- `/sacrifice schedule [hours]` - Set next sacrifice time
- `/sacrifice cancel` - Unlock stuck sacrifice

## 🧪 Testing

### Quick Test Setup
1. Create a test channel with a few messages
2. Add some images and reactions
3. Use `/sacrifice force` to test immediately
4. Watch the consumption animation

### Test Scenarios
- **Text Only**: Post several text messages
- **With Images**: Add images to see cutting animation
- **With Threads**: Create message threads
- **With Reactions**: Add reactions to messages
- **Bot Messages**: Mix in bot messages (should be deleted, not consumed)

## 🔄 Process Flow

1. **Initialization**
   - Lock channel permissions
   - Create/retrieve persistent messages
   - Set database lock

2. **Consumption Loop**
   - Fetch all messages (oldest first)
   - For each message:
     - Process threads first
     - Count reactions
     - Animate consumption
     - Track contributor
     - Delete original

3. **Reward Distribution**
   - Roll dice for each contributor (1 to total contributions)
   - Update currency atomically
   - Animate reveal (0.5s per user)

4. **Cleanup**
   - Send completion message
   - Unlock channel
   - Schedule next sacrifice
   - Clear database lock

## ⚙️ Configuration

### Timing
- Default: 24 hours between sacrifices
- Check interval: 5 minutes
- Consumption delays: 2 seconds per stage
- Reward reveal: 0.5 seconds per contributor

### Permissions Required
- Read Messages
- Send Messages
- Manage Messages
- Manage Channels (for permission overwrites)
- Attach Files (for image processing)
- Embed Links

## 🐛 Troubleshooting

### Common Issues

#### "Sacrifice stuck"
```bash
/sacrifice cancel  # Removes database lock
/sacrifice force   # Force starts new sacrifice
```

#### "Images not processing"
- Ensure `sharp` is installed: `npm install sharp`
- Check bot has file attachment permissions
- Verify image URLs are accessible

#### "Channel not locking"
- Bot needs Manage Channels permission
- Check role hierarchy (bot role above @everyone)

#### "Rewards not saving"
- Verify MongoDB connection
- Check Currency schema exists
- Ensure atomic updates work

### Debug Tips
- Use `/sacrifice force` for immediate testing
- Check console logs for detailed errors
- Monitor MongoDB for state changes
- Test with small message batches first

## 📊 Database Schema

### Sacrifice Collection
- `isSacrificing`: Lock flag
- `consumptionMessageId`: Persistent consumption message
- `embedMessageId`: Status embed message
- `summaryMessageId`: Rewards summary message
- `contributors`: Array of user contributions
- `lastProcessedMessageId`: Resume point after crash
- `totalMessagesConsumed`: Statistics
- `totalImagesConsumed`: Statistics

### Currency Collection
- Updated atomically with rewards
- Creates user entry if doesn't exist

## 🔒 Safety Features

1. **Crash Recovery**
   - Persistent message IDs
   - Last processed message tracking
   - Automatic unlock on error

2. **Rate Limiting**
   - Delays between operations
   - Batch processing for threads
   - Sequential message handling

3. **Permission Safety**
   - Null permissions restore defaults
   - Error handling for missing permissions
   - Fallback for failed operations

## 📝 Notes

- The consumption animation is CPU-intensive for images
- Large channels (1000+ messages) may take time
- Thread consumption adds to parent message owner
- Bot messages don't contribute to rewards
- Self-reactions don't count for coins

## 🚀 Next Steps

1. Test with `/sacrifice force`
2. Monitor first automated run
3. Adjust timing with `/sacrifice schedule`
4. Check rewards distribution
5. Verify channel unlocks properly
