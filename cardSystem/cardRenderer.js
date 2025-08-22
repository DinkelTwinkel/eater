const { createCanvas, loadImage, registerFont } = require('canvas');
const path = require('path');

// Card dimensions (Yu-Gi-Oh standard ratio)
const CARD_WIDTH = 421;
const CARD_HEIGHT = 614;

// Color schemes for each tier
const TIER_COLORS = {
    ratbones: {
        background: '#2C1810',
        border: '#8B4513',
        text: '#D2691E',
        glow: '#654321'
    },
    ironwood: {
        background: '#1C1C1C',
        border: '#708090',
        text: '#C0C0C0',
        glow: '#4682B4'
    },
    darksteel: {
        background: '#0A0A0A',
        border: '#2F4F4F',
        text: '#778899',
        glow: '#191970'
    },
    dragonbone: {
        background: '#1A0033',
        border: '#4B0082',
        text: '#9370DB',
        glow: '#8A2BE2'
    },
    mythic: {
        background: '#FFD700',
        border: '#FFA500',
        text: '#8B4513',
        glow: '#FF6347'
    },
    legendary: {
        background: '#000000',
        border: '#FFD700',
        text: '#FFFFFF',
        glow: '#FFA500',
        special: true // Rainbow effect
    },
    hell: {
        background: '#000000',
        border: '#8B0000',
        text: '#FF0000',
        glow: '#DC143C',
        special: true, // Animated flames effect
        flame: true
    }
};

class CardRenderer {
    constructor() {
        // Try to register custom fonts if available
        try {
            const fontsDir = path.join(__dirname, '../fonts');
            // registerFont(path.join(fontsDir, 'YuGiOh.ttf'), { family: 'YuGiOh' });
        } catch (err) {
            console.log('Custom fonts not found, using system fonts');
        }
    }

    async renderCard(cardData) {
        const {
            tier,
            powerLevel,
            imageBuffer,
            description,
            imageAuthorName,
            textAuthorName
        } = cardData;

        const canvas = createCanvas(CARD_WIDTH, CARD_HEIGHT);
        const ctx = canvas.getContext('2d');
        
        const colors = TIER_COLORS[tier] || TIER_COLORS.ratbones;

        // 1. Draw background
        this.drawBackground(ctx, colors);

        // 2. Draw border
        this.drawBorder(ctx, colors);

        // 3. Draw card frame
        this.drawFrame(ctx, colors);

        // 4. Add tier badge
        this.drawTierBadge(ctx, tier, colors);

        // 5. Draw the main image
        await this.drawMainImage(ctx, imageBuffer);

        // 6. Draw power level
        this.drawPowerLevel(ctx, powerLevel, colors);

        // 7. Draw description box
        this.drawDescriptionBox(ctx, description, colors);

        // 8. Draw author credits
        this.drawAuthors(ctx, imageAuthorName, textAuthorName, colors);

        // 9. Add special effects for legendary/hell tiers
        if (colors.special) {
            this.addSpecialEffects(ctx, tier, colors);
        }

        return canvas.toBuffer('image/png');
    }

    drawBackground(ctx, colors) {
        // Gradient background
        const gradient = ctx.createLinearGradient(0, 0, 0, CARD_HEIGHT);
        gradient.addColorStop(0, colors.background);
        gradient.addColorStop(0.5, this.lightenColor(colors.background, 20));
        gradient.addColorStop(1, colors.background);
        
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
    }

    drawBorder(ctx, colors) {
        ctx.strokeStyle = colors.border;
        ctx.lineWidth = 8;
        ctx.strokeRect(4, 4, CARD_WIDTH - 8, CARD_HEIGHT - 8);
        
        // Inner border
        ctx.strokeStyle = colors.glow;
        ctx.lineWidth = 2;
        ctx.strokeRect(12, 12, CARD_WIDTH - 24, CARD_HEIGHT - 24);
    }

    drawFrame(ctx, colors) {
        // Card name area (top)
        const nameBoxGradient = ctx.createLinearGradient(0, 20, 0, 80);
        nameBoxGradient.addColorStop(0, this.addAlpha(colors.border, 0.8));
        nameBoxGradient.addColorStop(1, this.addAlpha(colors.border, 0.4));
        
        ctx.fillStyle = nameBoxGradient;
        ctx.fillRect(20, 20, CARD_WIDTH - 40, 60);
        
        // Decorative corners
        this.drawCorners(ctx, colors);
    }

    drawCorners(ctx, colors) {
        ctx.strokeStyle = colors.glow;
        ctx.lineWidth = 3;
        
        // Top left
        ctx.beginPath();
        ctx.moveTo(20, 40);
        ctx.lineTo(20, 20);
        ctx.lineTo(40, 20);
        ctx.stroke();
        
        // Top right
        ctx.beginPath();
        ctx.moveTo(CARD_WIDTH - 40, 20);
        ctx.lineTo(CARD_WIDTH - 20, 20);
        ctx.lineTo(CARD_WIDTH - 20, 40);
        ctx.stroke();
        
        // Bottom left
        ctx.beginPath();
        ctx.moveTo(20, CARD_HEIGHT - 40);
        ctx.lineTo(20, CARD_HEIGHT - 20);
        ctx.lineTo(40, CARD_HEIGHT - 20);
        ctx.stroke();
        
        // Bottom right
        ctx.beginPath();
        ctx.moveTo(CARD_WIDTH - 40, CARD_HEIGHT - 20);
        ctx.lineTo(CARD_WIDTH - 20, CARD_HEIGHT - 20);
        ctx.lineTo(CARD_WIDTH - 20, CARD_HEIGHT - 40);
        ctx.stroke();
    }

    drawTierBadge(ctx, tier, colors) {
        const tierName = tier.toUpperCase();
        
        // Badge background
        ctx.save();
        ctx.shadowColor = colors.glow;
        ctx.shadowBlur = 10;
        
        const badgeGradient = ctx.createRadialGradient(
            CARD_WIDTH / 2, 50, 0,
            CARD_WIDTH / 2, 50, 100
        );
        badgeGradient.addColorStop(0, colors.glow);
        badgeGradient.addColorStop(1, this.addAlpha(colors.glow, 0.3));
        
        ctx.fillStyle = badgeGradient;
        ctx.fillRect(CARD_WIDTH / 2 - 80, 30, 160, 40);
        
        // Tier text
        ctx.fillStyle = colors.text;
        ctx.font = 'bold 24px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(tierName, CARD_WIDTH / 2, 55);
        
        ctx.restore();
    }

    async drawMainImage(ctx, imageBuffer) {
        const imageY = 90;
        const imageHeight = 280;
        const imageX = 30;
        const imageWidth = CARD_WIDTH - 60;
        
        // Image frame
        ctx.fillStyle = '#000000';
        ctx.fillRect(imageX - 2, imageY - 2, imageWidth + 4, imageHeight + 4);
        
        try {
            if (imageBuffer) {
                const image = await loadImage(imageBuffer);
                
                // Calculate aspect ratio and crop
                const scale = Math.max(imageWidth / image.width, imageHeight / image.height);
                const scaledWidth = image.width * scale;
                const scaledHeight = image.height * scale;
                
                const offsetX = (scaledWidth - imageWidth) / 2;
                const offsetY = (scaledHeight - imageHeight) / 2;
                
                ctx.save();
                ctx.beginPath();
                ctx.rect(imageX, imageY, imageWidth, imageHeight);
                ctx.clip();
                
                ctx.drawImage(
                    image,
                    imageX - offsetX,
                    imageY - offsetY,
                    scaledWidth,
                    scaledHeight
                );
                
                ctx.restore();
            } else {
                // Placeholder if no image
                ctx.fillStyle = '#333333';
                ctx.fillRect(imageX, imageY, imageWidth, imageHeight);
                ctx.fillStyle = '#666666';
                ctx.font = '20px Arial';
                ctx.textAlign = 'center';
                ctx.fillText('[ VOID ]', CARD_WIDTH / 2, imageY + imageHeight / 2);
            }
        } catch (err) {
            console.error('Failed to draw image:', err);
            ctx.fillStyle = '#333333';
            ctx.fillRect(imageX, imageY, imageWidth, imageHeight);
        }
    }

    drawPowerLevel(ctx, powerLevel, colors) {
        const powerY = 380;
        const powerSize = 60;
        const powerX = CARD_WIDTH - 100;
        
        // Power background circle
        ctx.save();
        ctx.shadowColor = colors.glow;
        ctx.shadowBlur = 15;
        
        const powerGradient = ctx.createRadialGradient(
            powerX + powerSize/2, powerY + powerSize/2, 0,
            powerX + powerSize/2, powerY + powerSize/2, powerSize/2
        );
        powerGradient.addColorStop(0, colors.border);
        powerGradient.addColorStop(1, colors.background);
        
        ctx.fillStyle = powerGradient;
        ctx.beginPath();
        ctx.arc(powerX + powerSize/2, powerY + powerSize/2, powerSize/2, 0, Math.PI * 2);
        ctx.fill();
        
        // Power text
        ctx.fillStyle = colors.text;
        ctx.font = 'bold 28px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(powerLevel.toString(), powerX + powerSize/2, powerY + powerSize/2);
        
        // Power label
        ctx.font = '12px Arial';
        ctx.fillText('POWER', powerX + powerSize/2, powerY + powerSize + 15);
        
        ctx.restore();
    }

    drawDescriptionBox(ctx, description, colors) {
        const descY = 440;
        const descHeight = 120;
        const descX = 30;
        const descWidth = CARD_WIDTH - 60;
        
        // Description box background
        const descGradient = ctx.createLinearGradient(0, descY, 0, descY + descHeight);
        descGradient.addColorStop(0, this.addAlpha(colors.background, 0.8));
        descGradient.addColorStop(1, this.addAlpha(colors.background, 0.6));
        
        ctx.fillStyle = descGradient;
        ctx.fillRect(descX, descY, descWidth, descHeight);
        
        // Description border
        ctx.strokeStyle = colors.border;
        ctx.lineWidth = 2;
        ctx.strokeRect(descX, descY, descWidth, descHeight);
        
        // Description text
        ctx.fillStyle = colors.text;
        ctx.font = '14px Arial';
        ctx.textAlign = 'left';
        
        // Word wrap the description
        const words = description.split(' ');
        const maxWidth = descWidth - 20;
        let line = '';
        let y = descY + 20;
        
        for (let word of words) {
            const testLine = line + word + ' ';
            const metrics = ctx.measureText(testLine);
            
            if (metrics.width > maxWidth && line !== '') {
                ctx.fillText(line, descX + 10, y);
                line = word + ' ';
                y += 18;
                
                if (y > descY + descHeight - 10) break;
            } else {
                line = testLine;
            }
        }
        
        if (line !== '' && y <= descY + descHeight - 10) {
            ctx.fillText(line, descX + 10, y);
        }
    }

    drawAuthors(ctx, imageAuthor, textAuthor, colors) {
        const authorY = CARD_HEIGHT - 40;
        
        ctx.fillStyle = colors.text;
        ctx.font = 'italic 11px Arial';
        ctx.textAlign = 'center';
        
        const authors = textAuthor 
            ? `Image: ${imageAuthor} | Text: ${textAuthor}`
            : `Created by: ${imageAuthor}`;
        
        ctx.fillText(authors, CARD_WIDTH / 2, authorY);
        
        // Bottom decoration line
        ctx.strokeStyle = colors.border;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(40, authorY + 10);
        ctx.lineTo(CARD_WIDTH - 40, authorY + 10);
        ctx.stroke();
    }

    addSpecialEffects(ctx, tier, colors) {
        if (tier === 'legendary') {
            // Rainbow shimmer effect
            const shimmerGradient = ctx.createLinearGradient(0, 0, CARD_WIDTH, CARD_HEIGHT);
            shimmerGradient.addColorStop(0, this.addAlpha('#FF0000', 0.1));
            shimmerGradient.addColorStop(0.16, this.addAlpha('#FF7F00', 0.1));
            shimmerGradient.addColorStop(0.33, this.addAlpha('#FFFF00', 0.1));
            shimmerGradient.addColorStop(0.5, this.addAlpha('#00FF00', 0.1));
            shimmerGradient.addColorStop(0.66, this.addAlpha('#0000FF', 0.1));
            shimmerGradient.addColorStop(0.83, this.addAlpha('#4B0082', 0.1));
            shimmerGradient.addColorStop(1, this.addAlpha('#9400D3', 0.1));
            
            ctx.fillStyle = shimmerGradient;
            ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
        } else if (tier === 'hell') {
            // Flame effect overlay
            ctx.save();
            ctx.globalCompositeOperation = 'screen';
            
            const flameGradient = ctx.createLinearGradient(0, CARD_HEIGHT - 100, 0, CARD_HEIGHT);
            flameGradient.addColorStop(0, this.addAlpha('#000000', 0));
            flameGradient.addColorStop(0.5, this.addAlpha('#FF4500', 0.2));
            flameGradient.addColorStop(1, this.addAlpha('#FF0000', 0.3));
            
            ctx.fillStyle = flameGradient;
            ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
            
            ctx.restore();
        }
    }

    // Utility functions
    lightenColor(color, percent) {
        const num = parseInt(color.replace('#', ''), 16);
        const amt = Math.round(2.55 * percent);
        const R = (num >> 16) + amt;
        const G = (num >> 8 & 0x00FF) + amt;
        const B = (num & 0x0000FF) + amt;
        
        return '#' + (0x1000000 + (R < 255 ? R < 1 ? 0 : R : 255) * 0x10000 +
            (G < 255 ? G < 1 ? 0 : G : 255) * 0x100 +
            (B < 255 ? B < 1 ? 0 : B : 255))
            .toString(16).slice(1);
    }

    addAlpha(color, alpha) {
        if (color.startsWith('rgba')) return color;
        
        const hex = color.replace('#', '');
        const r = parseInt(hex.substring(0, 2), 16);
        const g = parseInt(hex.substring(2, 4), 16);
        const b = parseInt(hex.substring(4, 6), 16);
        
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
}

module.exports = CardRenderer;
