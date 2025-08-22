# Sacrifice Feature Documentation

## Overview
The Sacrifice feature is a channel management system that periodically performs a "sacrifice ritual" by deleting all messages in a designated channel except for two sacred messages that mark the event.

## Features
- **Automated Scheduling**: Sacrifices occur every 24 hours by default
- **Channel Locking**: Prevents concurrent sacrifices using database locks
- **Message Archival**: Stores deleted messages in the database before removal
- **Crash Recovery**: Automatically unlocks channels if the bot crashes during sacrifice
- **Manual Controls**: Admin commands for status checks and manual triggers
- **Rate Limiting**: Respects Discord's rate limits to avoid API issues

## Setup

### 1. Configure servers.json
Add your server configuration to `data/servers.json`:
```json
{
    "guildId": "YOUR_GUILD_ID",
    "sushiChannelId": "SUSHI_CHANNEL_ID",
    "sacrificeChannelId": "SACRIFICE_CHANNEL_ID"
}
```

### 2. Database Schema
The feature uses MongoDB to store:
- Sacrifice state (locked/unlocked)
- Sacred messages (first and second messages)
- Archived messages before deletion
- Timing information (last/next sacrifice times)

### 3. Commands
The `/sacrifice` command provides several subcommands (Admin only):

- `/sacrifice status` - Check current sacrifice status and timing
- `/sacrifice run` - Manually trigger a sacrifice
- `/sacrifice schedule [hours]` - Set the next sacrifice time
- `/sacrifice cancel` - Unlock a stuck sacrifice

## How It Works

### Sacrifice Process
1. **Clock Check** (`sacrificeClock.js`): Checks if it's time to sacrifice
2. **Lock Channel**: Sets `isSacrificing` flag to prevent concurrent runs
3. **Create Sacred Messages**: Posts two messages that won't be deleted
4. **Fetch All Messages**: Retrieves all channel messages in batches
5. **Archive Messages**: Stores message data in MongoDB
6. **Bulk Delete**: Removes messages (respecting 14-day limit)
7. **Unlock Channel**: Releases the lock for future sacrifices

### Error Handling
- All operations wrapped in try-catch blocks
- Channel automatically unlocked on errors
- Detailed console logging for debugging
- Rate limit protection with delays

### Timing System
- Default interval: 24 hours
- Checks every 5 minutes for due sacrifices
- Immediate check on bot startup
- Configurable via commands

## Files Structure

```
├── index.js                    # Main bot file with sacrifice initialization
├── patterns/
│   ├── sacrificeClock.js      # Timing checker
│   └── sacrificeRunning.js    # Sacrifice execution logic
├── models/
│   └── SacrificeSchema.js     # MongoDB schema
├── commands/
│   └── sacrifice.js           # Slash commands
└── data/
    └── servers.json           # Server configuration
```

## Safety Features

1. **Message Preservation**: First and second messages are never deleted
2. **Archive Before Delete**: All messages stored in database
3. **14-Day Limit**: Respects Discord's bulk delete restrictions
4. **Rate Limiting**: Delays between operations to avoid hitting limits
5. **Lock System**: Prevents multiple sacrifices from running simultaneously

## Monitoring

The bot provides console logs for:
- Sacrifice start/completion
- Number of messages deleted
- Next sacrifice timing
- Any errors encountered

## Troubleshooting

### Sacrifice Stuck
Use `/sacrifice cancel` to unlock the channel if a sacrifice gets stuck.

### Messages Not Deleting
- Check if messages are older than 14 days (Discord limitation)
- Verify bot has proper permissions in the channel
- Check console for specific error messages

### Timing Issues
- Use `/sacrifice status` to check current timing
- Use `/sacrifice schedule` to manually set next time
- Verify MongoDB connection is stable

## Permissions Required
- Read Messages
- Send Messages
- Manage Messages (for deletion)
- Read Message History
