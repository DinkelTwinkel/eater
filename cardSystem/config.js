// Card System Configuration
// To use Imgur, get a Client ID from https://api.imgur.com/oauth2/addclient

module.exports = {
    // Imgur API Configuration
    imgur: {
        clientId: process.env.IMGUR_CLIENT_ID || 'YOUR_IMGUR_CLIENT_ID_HERE',
        // You can also use anonymous uploads without an account
        // Just need the client ID
    },
    
    // Card Minting Settings
    minting: {
        // Base chance to mint a card (0-1)
        baseChance: 0.1,
        
        // Additional chance per unique reactor
        chancePerReactor: 0.1,
        
        // Maximum minting chance
        maxChance: 0.8,
        
        // Minimum reactions needed to consider minting
        minReactions: 1
    },
    
    // Card Rarity Configuration
    rarities: [
        { 
            id: 'ratbones', 
            name: 'RATBONES', 
            weight: 1000,
            powerMin: 1,
            powerMax: 100,
            color: '#8B4513'
        },
        { 
            id: 'ironwood', 
            name: 'IRONWOOD', 
            weight: 500,
            powerMin: 50,
            powerMax: 300,
            color: '#708090'
        },
        { 
            id: 'darksteel', 
            name: 'DARKSTEEL', 
            weight: 100,
            powerMin: 200,
            powerMax: 600,
            color: '#2F4F4F'
        },
        { 
            id: 'dragonbone', 
            name: 'DRAGONBONE', 
            weight: 20,
            powerMin: 500,
            powerMax: 1500,
            color: '#4B0082'
        },
        { 
            id: 'mythic', 
            name: 'MYTHIC', 
            weight: 10,
            powerMin: 1000,
            powerMax: 3000,
            color: '#FFD700'
        },
        { 
            id: 'legendary', 
            name: 'LEGENDARY', 
            weight: 5,
            powerMin: 2500,
            powerMax: 5000,
            color: '#FF4500'
        },
        { 
            id: 'hell', 
            name: 'HELL', 
            weight: 1,
            powerMin: 6666,
            powerMax: 9999,
            color: '#8B0000'
        }
    ],
    
    // Card Storage Settings
    storage: {
        // Local storage directory for card images (fallback)
        localDirectory: './cards',
        
        // Maximum cards to display after sacrifice
        maxCardsToDisplay: 5,
        
        // Maximum card images to show
        maxCardImagesToShow: 3
    },
    
    // Card Display Settings
    display: {
        // Card dimensions (pixels)
        width: 421,
        height: 614,
        
        // Font settings
        titleFont: 'bold 24px Arial',
        descriptionFont: '14px Arial',
        powerFont: 'bold 28px Arial',
        authorFont: 'italic 11px Arial'
    }
};
