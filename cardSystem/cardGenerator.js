const { createCanvas, loadImage, registerFont } = require('canvas');
const path = require('path');
const fs = require('fs').promises;

// Card dimensions (Yu-Gi-Oh style proportions)
const CARD_WIDTH = 421;
const CARD_HEIGHT = 614;

// Color schemes for different tiers
const TIER_COLORS = {
    ratbones: { 
        border: '#8B4513', 
        background: '#D2691E', 
        text: '#FFFFFF',
        glow: '#CD853F'
    },
    ironwood: { 
        border: '#708090', 
        background: '#A9A9A9', 
        text: '#FFFFFF',
        glow: '#C0C0C0'
    },
    darksteel: { 
        border: '#2F4F4F', 
        background: '#4A4A4A', 
        text: '#FFFFFF',
        glow: '#696969'
    },
    dragonbone: { 
        border: '#B8860B', 
        background: '#DAA520', 
        text: '#000000',
        glow: '#FFD700'
    },
    mythic: { 
        border: '#6A0DAD', 
        background: '#9400D3', 
        text: '#FFFFFF',
        glow: '#DA70D6'
    },
    legendary: { 
        border: '#FFD700', 
        background: '#FFA500', 
        text: '#000000',
        glow: '#FFFF00'
    },
    hell: { 
        border: '#8B0000', 
        background: '#FF0000', 
        text: '#FFFFFF',
        glow: '#FF6347'
    }
};

/**
 * Draw text with word wrapping
 */
function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
    // Handle null/undefined text
    if (!text || typeof text !== 'string') {
        text = 'No description available';
    }
    
    const words = text.split(' ');
    let line = '';
    let currentY = y;
    let lines = [];
    
    for (let n = 0; n < words.length; n++) {
        const word = words[n];
        const testLine = line + word + ' ';
        const metrics = ctx.measureText(testLine);
        const testWidth = metrics.width;
        
        // Handle single words that are too long
        if (ctx.measureText(word).width > maxWidth) {
            // Break long words
            if (line) {
                lines.push(line.trim());
                line = '';
            }
            // Split the long word
            let tempWord = word;
            while (tempWord.length > 0) {
                let i = tempWord.length;
                while (i > 0 && ctx.measureText(tempWord.substring(0, i)).width > maxWidth) {
                    i--;
                }
                if (i === 0) i = 1; // At least one character
                lines.push(tempWord.substring(0, i));
                tempWord = tempWord.substring(i);
            }
        } else if (testWidth > maxWidth && n > 0) {
            lines.push(line.trim());
            line = word + ' ';
        } else {
            line = testLine;
        }
    }
    if (line.trim()) {
        lines.push(line.trim());
    }
    
    // Draw all lines
    for (const textLine of lines) {
        ctx.fillText(textLine, x, currentY);
        currentY += lineHeight;
        // Stop if we're going too far down
        if (currentY > y + (lineHeight * 7)) break; // Max 7 lines
    }
    
    return currentY;
}

/**
 * Generate a Yu-Gi-Oh style card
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
        // Validate and sanitize parameters
        if (!tier || !tier.id || !tier.name) {
            tier = { id: 'ratbones', name: 'RATBONES' };
        }
        
        powerLevel = powerLevel || 1;
        description = description || 'A mysterious card from the void...';
        imageAuthorName = imageAuthorName || 'Unknown';
        textAuthorName = textAuthorName || 'The Void';
        
        // Truncate long names
        if (imageAuthorName.length > 20) {
            imageAuthorName = imageAuthorName.substring(0, 17) + '...';
        }
        if (textAuthorName.length > 20) {
            textAuthorName = textAuthorName.substring(0, 17) + '...';
        }
        
        // Limit description length
        if (description.length > 200) {
            description = description.substring(0, 197) + '...';
        }
        
        // Create canvas
        const canvas = createCanvas(CARD_WIDTH, CARD_HEIGHT);
        const ctx = canvas.getContext('2d');
        
        // Get tier colors
        const colors = TIER_COLORS[tier.id] || TIER_COLORS.ratbones;
        
        // Draw background gradient
        const gradient = ctx.createLinearGradient(0, 0, 0, CARD_HEIGHT);
        gradient.addColorStop(0, colors.background);
        gradient.addColorStop(0.5, colors.glow);
        gradient.addColorStop(1, colors.background);
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
        
        // Draw border
        ctx.strokeStyle = colors.border;
        ctx.lineWidth = 15;
        ctx.strokeRect(7.5, 7.5, CARD_WIDTH - 15, CARD_HEIGHT - 15);
        
        // Draw inner border
        ctx.strokeStyle = colors.glow;
        ctx.lineWidth = 3;
        ctx.strokeRect(20, 20, CARD_WIDTH - 40, CARD_HEIGHT - 40);
        
        // Draw tier banner at top
        const bannerGradient = ctx.createLinearGradient(0, 30, 0, 80);
        bannerGradient.addColorStop(0, colors.border);
        bannerGradient.addColorStop(1, colors.glow);
        ctx.fillStyle = bannerGradient;
        ctx.fillRect(30, 30, CARD_WIDTH - 60, 50);
        
        // Draw tier name
        ctx.fillStyle = colors.text;
        ctx.font = 'bold 28px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(tier.name, CARD_WIDTH / 2, 65);
        
        // Draw image frame
        const imageX = 40;
        const imageY = 95;
        const imageWidth = CARD_WIDTH - 80;
        const imageHeight = 250;
        
        // Image border
        ctx.fillStyle = colors.border;
        ctx.fillRect(imageX - 5, imageY - 5, imageWidth + 10, imageHeight + 10);
        
        // Load and draw the image
        try {
            const image = await loadImage(imagePath);
            
            // Calculate aspect ratio to fit
            const scale = Math.min(imageWidth / image.width, imageHeight / image.height);
            const scaledWidth = image.width * scale;
            const scaledHeight = image.height * scale;
            const offsetX = (imageWidth - scaledWidth) / 2;
            const offsetY = (imageHeight - scaledHeight) / 2;
            
            // Clip to image area
            ctx.save();
            ctx.beginPath();
            ctx.rect(imageX, imageY, imageWidth, imageHeight);
            ctx.clip();
            
            // Draw the image
            ctx.drawImage(
                image,
                imageX + offsetX,
                imageY + offsetY,
                scaledWidth,
                scaledHeight
            );
            
            ctx.restore();
        } catch (error) {
            console.error('Failed to load image:', error);
            // Draw placeholder
            ctx.fillStyle = '#333333';
            ctx.fillRect(imageX, imageY, imageWidth, imageHeight);
            ctx.fillStyle = '#FFFFFF';
            ctx.font = '20px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('IMAGE CONSUMED', CARD_WIDTH / 2, imageY + imageHeight / 2);
        }
        
        // Draw power level box
        const powerX = CARD_WIDTH - 110;
        const powerY = imageY + imageHeight - 50;
        
        // Power level background
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(powerX, powerY, 90, 40);
        
        ctx.strokeStyle = colors.glow;
        ctx.lineWidth = 2;
        ctx.strokeRect(powerX, powerY, 90, 40);
        
        // Power level text
        ctx.fillStyle = '#FFD700';
        ctx.font = 'bold 24px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(`⚔ ${powerLevel}`, powerX + 45, powerY + 28);
        
        // Draw description box
        const descY = imageY + imageHeight + 20;
        const descHeight = 140;
        
        // Description background
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.fillRect(40, descY, CARD_WIDTH - 80, descHeight);
        
        ctx.strokeStyle = colors.border;
        ctx.lineWidth = 1;
        ctx.strokeRect(40, descY, CARD_WIDTH - 80, descHeight);
        
        // Description text
        ctx.fillStyle = colors.text;
        ctx.font = '14px Arial';
        ctx.textAlign = 'left';
        
        // Add description with word wrap
        const maxDescWidth = CARD_WIDTH - 120;
        wrapText(ctx, description, 60, descY + 25, maxDescWidth, 18);
        
        // Draw stats/effects area
        const statsY = descY + descHeight + 10;
        
        // Draw a decorative line
        ctx.strokeStyle = colors.glow;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(40, statsY);
        ctx.lineTo(CARD_WIDTH - 40, statsY);
        ctx.stroke();
        
        // Add flavor text
        ctx.fillStyle = colors.text;
        ctx.font = 'italic 12px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('✦ Minted in the Void ✦', CARD_WIDTH / 2, statsY + 20);
        
        // Draw author credits at bottom
        const creditsY = CARD_HEIGHT - 45;
        
        // Credits background
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.fillRect(30, creditsY - 5, CARD_WIDTH - 60, 30);
        
        // Image author
        ctx.fillStyle = colors.text;
        ctx.font = '11px Arial';
        ctx.textAlign = 'left';
        ctx.fillText(`📷 ${imageAuthorName}`, 40, creditsY + 8);
        
        // Text author
        ctx.textAlign = 'right';
        ctx.fillText(`✍ ${textAuthorName}`, CARD_WIDTH - 40, creditsY + 8);
        
        // Add holographic effect for rare cards
        if (['mythic', 'legendary', 'hell'].includes(tier.id)) {
            // Add sparkle effects
            ctx.save();
            ctx.globalAlpha = 0.3;
            
            for (let i = 0; i < 20; i++) {
                const x = Math.random() * CARD_WIDTH;
                const y = Math.random() * CARD_HEIGHT;
                const size = Math.random() * 3 + 1;
                
                ctx.fillStyle = colors.glow;
                ctx.beginPath();
                ctx.arc(x, y, size, 0, Math.PI * 2);
                ctx.fill();
            }
            
            ctx.restore();
        }
        
        // Add card ID at very bottom
        ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.font = '8px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(`${tier.id.toUpperCase()}-${Date.now()}`, CARD_WIDTH / 2, CARD_HEIGHT - 10);
        
        // Return the buffer
        return canvas.toBuffer('image/png');
        
    } catch (error) {
        console.error('Error generating card:', error);
        throw error;
    }
}

module.exports = {
    generateCard,
    TIER_COLORS,
    CARD_WIDTH,
    CARD_HEIGHT
};