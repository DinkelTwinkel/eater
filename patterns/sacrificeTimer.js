// Simple timer functions that work with sacrificeClock.js
// This module now focuses on appearance management during sacrifices

// Note: sacrificeClock.js handles the main clock logic

// Timer role ID
const TIMER_ROLE_ID = '1407873040330784929';

// Color variations for timer (needed for resetBotAppearance)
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

// Legacy functions for backward compatibility
// The main clock in sacrificeClock.js handles continuous updates
async function startCountdownTimer(guild, timeUntilSacrifice) {
    // This function is kept for backward compatibility
    // The main clock system in sacrificeClock.js handles continuous countdown
    console.log('Legacy startCountdownTimer called - continuous clock managed by sacrificeClock.js');
}

function stopCountdownTimer(guildId) {
    // This function is kept for backward compatibility
    // The clock in sacrificeClock.js handles this automatically
    console.log('Legacy stopCountdownTimer called - clock aware of sacrifice mode');
}

async function initializeTimer(guild, sacrificeChannelId) {
    // This function is kept for backward compatibility
    // The clock system auto-initializes in sacrificeClock.js
    console.log('Legacy initializeTimer called - auto-managed by sacrificeClock.js');
    return true;
}

// Function to reset bot appearance during sacrifice
async function setSacrificeAppearance(guild) {
    try {
        const botMember = guild.members.cache.get(guild.client.user.id);
        if (botMember) {
            await botMember.setNickname('???');
        }
        
        const role = guild.roles.cache.get(TIMER_ROLE_ID);
        if (role) {
            await role.setColor(0x000000); // Black
        }
    } catch (err) {
        console.log('Could not update bot appearance for sacrifice:', err);
    }
}

// Function to reset bot appearance after sacrifice
async function resetBotAppearance(guild) {
    try {
        const botMember = guild.members.cache.get(guild.client.user.id);
        if (botMember) {
            await botMember.setNickname(null);
        }
        
        const role = guild.roles.cache.get(TIMER_ROLE_ID);
        if (role) {
            await role.setColor(TIMER_COLORS[0]); // Default color
        }
    } catch (err) {
        console.log('Could not reset bot appearance:', err);
    }
}

module.exports = {
    TIMER_ROLE_ID,
    startCountdownTimer,
    stopCountdownTimer,
    initializeTimer,
    setSacrificeAppearance,
    resetBotAppearance
};
