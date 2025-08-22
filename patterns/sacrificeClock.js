const Sacrifice = require('../models/SacrificeSchema');
const serversConfig = require('../data/servers.json');
const sacrificeRunner = require('./sacrificeRunning');

// Timer role ID
const TIMER_ROLE_ID = '1407873040330784929';

// Color variations for timer (dark reds and oranges)
const TIMER_COLORS = [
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

// Store active clocks for each guild
const activeClocks = new Map();

class SacrificeClock {
    constructor(guild) {
        this.guild = guild;
        this.intervalId = null;
        this.lastColorChange = Date.now();
        this.currentColorIndex = 0;
        this.lastNickname = null;
        this.isResuming = false; // Track if we're resuming a sacrifice
        
        // Get sacrifice channel from servers.json
        const serverConfig = serversConfig.find(s => s.guildId === guild.id);
        this.sacrificeChannelId = serverConfig?.sacrificeChannelId;
        
        if (!this.sacrificeChannelId) {
            console.log(`No sacrifice channel configured for guild ${guild.id}`);
        }
    }
    
    async start() {
        // Clear any existing interval
        if (this.intervalId) {
            clearInterval(this.intervalId);
        }
        
        // Initial update
        await this.update();
        
        // Update every 5 seconds for more responsive countdown
        this.intervalId = setInterval(() => this.update(), 5000);
        
        console.log(`Started sacrifice clock for guild ${this.guild.id}`);
    }
    
    stop() {
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }
        console.log(`Stopped sacrifice clock for guild ${this.guild.id}`);
    }
    
    async update() {
        try {
            if (!this.sacrificeChannelId) return;
            
            // Get sacrifice data for this channel
            const sacrificeData = await Sacrifice.findOne({
                guildId: this.guild.id,
                channelId: this.sacrificeChannelId
            });
            
            // If no sacrifice data exists, create it with initial timer
            if (!sacrificeData) {
                const nextTime = new Date(Date.now() + 24 * 60 * 60 * 1000);
                await Sacrifice.create({
                    guildId: this.guild.id,
                    channelId: this.sacrificeChannelId,
                    sacrificeChannelId: this.sacrificeChannelId,
                    nextSacrificeTime: nextTime,
                    botMessageIds: []
                });
                console.log(`Created initial sacrifice data for guild ${this.guild.id}`);
                return;
            }
            
            // Check if currently sacrificing
            if (sacrificeData.isSacrificing) {
                // Make sure nickname shows sacrifice mode
                await this.updateNickname('???');
                await this.updateRoleColor('#000000'); // Black during sacrifice
                
                // Check if we need to resume an interrupted sacrifice
                if (!this.isResuming) {
                    console.log(`🔄 Detected incomplete sacrifice in guild ${this.guild.id}, resuming...`);
                    this.isResuming = true;
                    
                    // Get the sacrifice channel
                    const channel = this.guild.channels.cache.get(this.sacrificeChannelId);
                    if (channel) {
                        // Stop the clock during sacrifice
                        this.stop();
                        
                        // Resume the sacrifice
                        console.log(`Resuming sacrifice in channel ${channel.name}`);
                        sacrificeRunner(this.guild, channel, false).then(() => {
                            console.log('Sacrifice resumed and completed');
                            this.isResuming = false;
                            // Restart clock after sacrifice completes
                            setTimeout(() => this.start(), 5000);
                        }).catch(err => {
                            console.error('Error resuming sacrifice:', err);
                            this.isResuming = false;
                            // Restart clock even on error
                            setTimeout(() => this.start(), 5000);
                        });
                    } else {
                        console.error(`Sacrifice channel ${this.sacrificeChannelId} not found for resume`);
                        this.isResuming = false;
                        
                        // Reset the sacrifice state since we can't resume
                        sacrificeData.isSacrificing = false;
                        await sacrificeData.save();
                    }
                }
                return;
            }
            
            // Calculate time until next sacrifice
            const nextSacrificeTime = sacrificeData.nextSacrificeTime 
                ? new Date(sacrificeData.nextSacrificeTime).getTime()
                : null;
            
            if (!nextSacrificeTime) {
                // No next sacrifice scheduled, set one for 24 hours from now
                const nextTime = new Date(Date.now() + 24 * 60 * 60 * 1000);
                sacrificeData.nextSacrificeTime = nextTime;
                await sacrificeData.save();
                console.log(`Set next sacrifice time for guild ${this.guild.id}`);
                return;
            }
            
            const now = Date.now();
            const timeLeft = nextSacrificeTime - now;
            
            // Check if it's time to sacrifice
            if (timeLeft <= 0) {
                console.log(`⏰ TIME TO SACRIFICE in guild ${this.guild.id}!`);
                
                // Get the sacrifice channel
                const channel = this.guild.channels.cache.get(this.sacrificeChannelId);
                if (!channel) {
                    console.error(`Sacrifice channel ${this.sacrificeChannelId} not found`);
                    return;
                }
                
                // Stop the clock during sacrifice
                this.stop();
                
                // Start the sacrifice
                console.log(`Starting automatic sacrifice in channel ${channel.name}`);
                await sacrificeRunner(this.guild, channel, false);
                
                // Restart clock after sacrifice completes
                setTimeout(() => this.start(), 5000);
                return;
            }
            
            // Update countdown display
            await this.updateCountdown(timeLeft);
            
            // Update role color every 30 seconds
            if (Date.now() - this.lastColorChange > 30000) {
                this.currentColorIndex = (this.currentColorIndex + 1) % TIMER_COLORS.length;
                await this.updateRoleColor(TIMER_COLORS[this.currentColorIndex]);
                this.lastColorChange = Date.now();
            }
            
        } catch (err) {
            console.error(`Error updating sacrifice clock for guild ${this.guild.id}:`, err);
        }
    }
    
    async updateCountdown(timeLeft) {
        // Calculate time components
        const days = Math.floor(timeLeft / (1000 * 60 * 60 * 24));
        const hours = Math.floor((timeLeft % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((timeLeft % (1000 * 60)) / 1000);
        
        // Determine nickname based on time left
        let nickname;
        
        if (days > 0) {
            nickname = `${days}D ${hours}H LEFT`;
        } else if (hours > 12) {
            nickname = `${hours} HOURS LEFT`;
        } else if (hours > 1) {
            nickname = `${hours}H ${minutes}M LEFT`;
        } else if (hours === 1) {
            nickname = `1 HOUR ${minutes}M LEFT`;
        } else if (minutes > 30) {
            nickname = `${minutes} MINUTES LEFT`;
        } else if (minutes > 10) {
            nickname = `${minutes}M ${seconds}S LEFT`;
        } else if (minutes > 1) {
            nickname = `⚠️ ${minutes} MIN ${seconds}S ⚠️`;
        } else if (minutes === 1) {
            nickname = `⚠️ 1 MIN ${seconds}S ⚠️`;
        } else if (seconds > 30) {
            nickname = `🔥 ${seconds} SECONDS 🔥`;
        } else if (seconds > 10) {
            nickname = `💀 ${seconds} SECONDS 💀`;
        } else {
            nickname = `☠️ ${seconds} ☠️`;
        }
        
        await this.updateNickname(nickname);
    }
    
    async updateNickname(nickname) {
        try {
            const botMember = this.guild.members.cache.get(this.guild.client.user.id);
            if (botMember && botMember.nickname !== nickname) {
                await botMember.setNickname(nickname);
                this.lastNickname = nickname;
            }
        } catch (err) {
            // Silently handle permission errors
            if (err.code !== 50013) {
                console.log(`Could not update nickname in guild ${this.guild.id}:`, err.message);
            }
        }
    }
    
    async updateRoleColor(color) {
        try {
            const role = this.guild.roles.cache.get(TIMER_ROLE_ID);
            if (role) {
                await role.setColor(color);
            }
        } catch (err) {
            // Silently handle permission errors
            if (err.code !== 50013) {
                console.log(`Could not update role color in guild ${this.guild.id}:`, err.message);
            }
        }
    }
}

// Start clock for a guild
function startClock(guild) {
    // Stop existing clock if any
    stopClock(guild.id);
    
    // Create and start new clock
    const clock = new SacrificeClock(guild);
    activeClocks.set(guild.id, clock);
    clock.start();
    
    return clock;
}

// Stop clock for a guild
function stopClock(guildId) {
    const clock = activeClocks.get(guildId);
    if (clock) {
        clock.stop();
        activeClocks.delete(guildId);
    }
}

// Initialize clocks for all guilds
async function initializeAllClocks(client) {
    console.log('🕐 Initializing sacrifice clocks for all guilds...');
    
    // First, check for any incomplete sacrifices
    console.log('🔍 Checking for incomplete sacrifices...');
    for (const guild of client.guilds.cache.values()) {
        try {
            const serverConfig = serversConfig.find(s => s.guildId === guild.id);
            if (!serverConfig?.sacrificeChannelId) continue;
            
            // Check if there's an incomplete sacrifice
            const sacrificeData = await Sacrifice.findOne({
                guildId: guild.id,
                channelId: serverConfig.sacrificeChannelId
            });
            
            if (sacrificeData && sacrificeData.isSacrificing) {
                console.log(`⚠️ Found incomplete sacrifice in ${guild.name}`);
                
                const channel = guild.channels.cache.get(serverConfig.sacrificeChannelId);
                if (channel) {
                    console.log(`🔄 Resuming incomplete sacrifice in ${channel.name}...`);
                    
                    // Resume the sacrifice directly
                    try {
                        await sacrificeRunner(guild, channel, false);
                        console.log(`✅ Successfully resumed and completed sacrifice in ${guild.name}`);
                    } catch (err) {
                        console.error(`❌ Failed to resume sacrifice in ${guild.name}:`, err);
                        // Reset the sacrifice state on error
                        sacrificeData.isSacrificing = false;
                        await sacrificeData.save();
                    }
                } else {
                    console.error(`Sacrifice channel not found, resetting sacrifice state for ${guild.name}`);
                    sacrificeData.isSacrificing = false;
                    await sacrificeData.save();
                }
            }
        } catch (err) {
            console.error(`Error checking incomplete sacrifice for guild ${guild.id}:`, err);
        }
    }
    
    // Now start the clocks
    console.log('⏰ Starting sacrifice clocks...');
    for (const guild of client.guilds.cache.values()) {
        try {
            // Check if this guild has a sacrifice channel configured
            const serverConfig = serversConfig.find(s => s.guildId === guild.id);
            if (serverConfig?.sacrificeChannelId) {
                startClock(guild);
                console.log(`✅ Started sacrifice clock for ${guild.name}`);
            } else {
                console.log(`⏭️ Skipping ${guild.name} - no sacrifice channel configured`);
            }
        } catch (err) {
            console.error(`Failed to start clock for guild ${guild.id}:`, err);
        }
    }
    
    console.log(`🕐 Sacrifice clocks initialized for ${activeClocks.size} guilds`);
}

// Check if a sacrifice is due for a specific guild
async function checkSacrifice(guild) {
    const clock = activeClocks.get(guild.id);
    if (clock) {
        await clock.update();
    }
}

// Force trigger a sacrifice for testing
async function forceSacrifice(guild) {
    const serverConfig = serversConfig.find(s => s.guildId === guild.id);
    if (!serverConfig?.sacrificeChannelId) {
        console.log('No sacrifice channel configured for this guild');
        return false;
    }
    
    const channel = guild.channels.cache.get(serverConfig.sacrificeChannelId);
    if (!channel) {
        console.log('Sacrifice channel not found');
        return false;
    }
    
    console.log(`Force triggering sacrifice in ${channel.name}`);
    
    // Stop the clock during sacrifice
    stopClock(guild.id);
    
    // Run the sacrifice
    await sacrificeRunner(guild, channel, true);
    
    // Restart the clock
    setTimeout(() => startClock(guild), 5000);
    
    return true;
}

module.exports = {
    startClock,
    stopClock,
    initializeAllClocks,
    checkSacrifice,
    forceSacrifice,
    activeClocks
};
