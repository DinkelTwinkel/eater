// Fallback card generator that works without canvas
// This creates a simple placeholder image instead of the full Yu-Gi-Oh style card

/**
 * Generate a placeholder card buffer without canvas
 */
async function generateCard({
    imagePath,
    tier,
    powerLevel,
    description,
    imageAuthorName,
    textAuthorName
}) {
    try {
        console.log('⚠️  Using fallback card generator (no canvas)');
        
        // Create a simple colored pixel based on tier
        const tierColors = {
            ratbones: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', // Brown
            ironwood: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN0cnL6DwAC5QFNy8Hj6wAAAABJRU5ErkJggg==', // Gray
            darksteel: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNgYGD4DwABBAEAW4kP/QAAAABJRU5ErkJggg==', // Dark
            dragonbone: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5/hPwAIAgL/r1B6pgAAAABJRU5ErkJggg==', // Gold
            mythic: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP4z8DwHwAFAQH/t1B6pgAAAABJRU5ErkJggg==', // Purple
            legendary: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5/hPwAIAgL/r1B6pgAAAABJRU5ErkJggg==', // Gold
            hell: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==' // Red
        };
        
        // Get base64 for the tier, or use default
        const base64 = tierColors[tier.id] || tierColors.ratbones;
        
        // Log card details for debugging
        console.log(`📋 Card Details (Placeholder):`);
        console.log(`   Tier: ${tier.name}`);
        console.log(`   Power: ${powerLevel}`);
        console.log(`   Description: ${description.substring(0, 50)}...`);
        console.log(`   Image Author: ${imageAuthorName}`);
        console.log(`   Text Author: ${textAuthorName}`);
        
        // Return a buffer from the base64 image
        return Buffer.from(base64, 'base64');
        
    } catch (error) {
        console.error('Error in fallback card generator:', error);
        // Return a default 1x1 red pixel PNG
        const defaultBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==';
        return Buffer.from(defaultBase64, 'base64');
    }
}

// Export in the same format as the original
module.exports = {
    generateCard,
    TIER_COLORS: {
        ratbones: { border: '#8B4513', background: '#D2691E', text: '#FFFFFF', glow: '#CD853F' },
        ironwood: { border: '#708090', background: '#A9A9A9', text: '#FFFFFF', glow: '#C0C0C0' },
        darksteel: { border: '#2F4F4F', background: '#4A4A4A', text: '#FFFFFF', glow: '#696969' },
        dragonbone: { border: '#B8860B', background: '#DAA520', text: '#000000', glow: '#FFD700' },
        mythic: { border: '#6A0DAD', background: '#9400D3', text: '#FFFFFF', glow: '#DA70D6' },
        legendary: { border: '#FFD700', background: '#FFA500', text: '#000000', glow: '#FFFF00' },
        hell: { border: '#8B0000', background: '#FF0000', text: '#FFFFFF', glow: '#FF6347' }
    },
    CARD_WIDTH: 421,
    CARD_HEIGHT: 614
};