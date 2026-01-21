const { createCanvas, loadImage } = require('@napi-rs/canvas');
const { theme, getFont } = require('./theme');

const components = {
    // Draw rounded rectangle
    roundedRect(ctx, x, y, width, height, radius) {
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.lineTo(x + width - radius, y);
        ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
        ctx.lineTo(x + width, y + height - radius);
        ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
        ctx.lineTo(x + radius, y + height);
        ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
        ctx.lineTo(x, y + radius);
        ctx.quadraticCurveTo(x, y, x + radius, y);
        ctx.closePath();
    },

    // Draw filled rounded rectangle
    fillRoundedRect(ctx, x, y, width, height, radius, color) {
        this.roundedRect(ctx, x, y, width, height, radius);
        ctx.fillStyle = color;
        ctx.fill();
    },

    // Draw stroked rounded rectangle
    strokeRoundedRect(ctx, x, y, width, height, radius, color, lineWidth = 1) {
        this.roundedRect(ctx, x, y, width, height, radius);
        ctx.strokeStyle = color;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
    },

    // Draw circular avatar
    async drawAvatar(ctx, imageBuffer, x, y, size) {
        try {
            if (!imageBuffer) {
                // Draw placeholder avatar
                this.drawAvatarPlaceholder(ctx, x, y, size);
                return;
            }

            const image = await loadImage(imageBuffer);
            
            ctx.save();
            ctx.beginPath();
            ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
            ctx.closePath();
            ctx.clip();
            ctx.drawImage(image, x, y, size, size);
            ctx.restore();
            
            // Draw border
            ctx.beginPath();
            ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
            ctx.strokeStyle = theme.colors.cardBorder;
            ctx.lineWidth = 2;
            ctx.stroke();
        } catch (error) {
            this.drawAvatarPlaceholder(ctx, x, y, size);
        }
    },

    // Draw placeholder avatar
    drawAvatarPlaceholder(ctx, x, y, size) {
        ctx.beginPath();
        ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
        ctx.fillStyle = theme.colors.cardBgLight;
        ctx.fill();
        ctx.strokeStyle = theme.colors.cardBorder;
        ctx.lineWidth = 2;
        ctx.stroke();

        // Draw user icon
        ctx.fillStyle = theme.colors.textMuted;
        ctx.font = getFont(size * 0.4, 'bold');
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', x + size / 2, y + size / 2);
    },

    // Draw text with ellipsis if too long
    drawTextWithEllipsis(ctx, text, x, y, maxWidth, font, color) {
        ctx.font = font;
        ctx.fillStyle = color;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';

        let displayText = text || '';
        let textWidth = ctx.measureText(displayText).width;

        if (textWidth > maxWidth) {
            while (textWidth > maxWidth - 20 && displayText.length > 0) {
                displayText = displayText.slice(0, -1);
                textWidth = ctx.measureText(displayText + '...').width;
            }
            displayText += '...';
        }

        ctx.fillText(displayText, x, y);
        return ctx.measureText(displayText).width;
    },

    // Draw multiline text
    drawMultilineText(ctx, text, x, y, maxWidth, lineHeight, font, color, maxLines = 5) {
        ctx.font = font;
        ctx.fillStyle = color;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';

        const words = (text || '').split(' ');
        let line = '';
        let lines = [];

        for (const word of words) {
            const testLine = line + (line ? ' ' : '') + word;
            const testWidth = ctx.measureText(testLine).width;

            if (testWidth > maxWidth && line) {
                lines.push(line);
                line = word;
            } else {
                line = testLine;
            }
        }
        lines.push(line);

        // Limit lines
        if (lines.length > maxLines) {
            lines = lines.slice(0, maxLines);
            lines[maxLines - 1] = lines[maxLines - 1].slice(0, -3) + '...';
        }

        let currentY = y;
        for (const l of lines) {
            ctx.fillText(l, x, currentY);
            currentY += lineHeight;
        }

        return currentY - y; // Return total height used
    },

    // Draw badge/tag
    drawBadge(ctx, text, x, y, bgColor, textColor, padding = 6) {
        ctx.font = getFont(theme.fontSizes.tiny, 'bold');
        const textWidth = ctx.measureText(text).width;
        const badgeWidth = textWidth + padding * 2;
        const badgeHeight = 18;

        this.fillRoundedRect(ctx, x, y, badgeWidth, badgeHeight, 4, bgColor);
        
        ctx.fillStyle = textColor;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text.toUpperCase(), x + badgeWidth / 2, y + badgeHeight / 2);

        return badgeWidth;
    },

    // Draw icon emoji
    drawIcon(ctx, emoji, x, y, size = 20) {
        ctx.font = `${size}px Arial`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(emoji, x, y);
    },

    // Draw progress bar
    drawProgressBar(ctx, x, y, width, height, progress, bgColor, fillColor) {
        // Background
        this.fillRoundedRect(ctx, x, y, width, height, height / 2, bgColor);
        
        // Fill
        if (progress > 0) {
            const fillWidth = Math.max(height, width * Math.min(1, progress));
            this.fillRoundedRect(ctx, x, y, fillWidth, height, height / 2, fillColor);
        }
    },

    // Draw separator line
    drawSeparator(ctx, x, y, width, color = theme.colors.cardBorder) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + width, y);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        ctx.stroke();
    },

    // Draw glass effect rectangle (frosted glass look)
    drawGlassRect(ctx, x, y, width, height, radius, accentColor = null) {
        // Background - very subtle
        ctx.fillStyle = theme.colors.surface;
        this.fillRoundedRect(ctx, x, y, width, height, radius, theme.colors.surface);
        
        // Horizontal Shine Gradient
        const gradient = ctx.createLinearGradient(x, y, x + width, y + height);
        gradient.addColorStop(0, 'rgba(255, 255, 255, 0.03)');
        gradient.addColorStop(0.5, 'transparent');
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0.2)');
        this.fillRoundedRect(ctx, x, y, width, height, radius, gradient);
        
        // Border - thin and crisp
        this.strokeRoundedRect(ctx, x, y, width, height, radius, theme.colors.surfaceBorder, 1);
        
        // Inner Glow (Top) - "Bezel"
        ctx.save();
        ctx.clip(); // Clip to the rect shape we just drew
        
        const topGlow = ctx.createLinearGradient(x, y, x, y + 2);
        topGlow.addColorStop(0, 'rgba(255, 255, 255, 0.15)');
        topGlow.addColorStop(1, 'transparent');
        ctx.fillStyle = topGlow;
        ctx.fillRect(x, y, width, 2);
        
        ctx.restore();

        // Optional accent left border
        if (accentColor) {
            ctx.save();
            ctx.beginPath();
            this.roundedRect(ctx, x, y, width, height, radius);
            ctx.clip();
            
            ctx.fillStyle = accentColor;
            ctx.globalAlpha = 0.8;
            ctx.fillRect(x, y, 3, height);
            
            // Allow glow to bleed in
            const accentGlow = ctx.createLinearGradient(x, y, x + 40, y);
            accentGlow.addColorStop(0, accentColor);
            accentGlow.addColorStop(1, 'transparent');
            ctx.fillStyle = accentGlow;
            ctx.globalAlpha = 0.1;
            ctx.fillRect(x, y, 40, height);
            
            ctx.restore();
        }
    },

    // Draw card background with modern styling
    drawCardBackground(ctx, x, y, width, height, accentColor = null) {
        // 1. Base Dark Background
        ctx.fillStyle = theme.colors.background; // Pure black base
        this.fillRoundedRect(ctx, x, y, width, height, theme.borderRadius.lg, theme.colors.background);
        
        // 2. Mesh Gradient / Glow Spots
        ctx.save();
        ctx.beginPath();
        this.roundedRect(ctx, x, y, width, height, theme.borderRadius.lg);
        ctx.clip();

        // Top-Right Glow (Secondary Color - usually purple)
        const trGlow = ctx.createRadialGradient(x + width, y, 0, x + width, y, 400);
        trGlow.addColorStop(0, theme.colors.accentPurple + '15'); // 15 = hex opacity (~8%)
        trGlow.addColorStop(1, 'transparent');
        ctx.fillStyle = trGlow;
        ctx.fillRect(x, y, width, height);
        
        // Bottom-Left Glow (Primary Accent)
        if (accentColor) {
            const blGlow = ctx.createRadialGradient(x, y + height, 0, x, y + height, 300);
            blGlow.addColorStop(0, accentColor + '10');
            blGlow.addColorStop(1, 'transparent');
            ctx.fillStyle = blGlow;
            ctx.fillRect(x, y, width, height);
        }
        
        ctx.restore();

        // 3. Card Surface (The "card" itself, slightly lighter than bg)
        const surfaceGradient = ctx.createLinearGradient(x, y, x, y + height);
        surfaceGradient.addColorStop(0, theme.colors.cardBg);
        surfaceGradient.addColorStop(1, theme.colors.cardBgLight);
        
        this.fillRoundedRect(ctx, x, y, width, height, theme.borderRadius.lg, surfaceGradient);

        // 4. Subtle Noise Texture Overlay (Dot Pattern)
        // We'll simulate this with a few random tiny dots to avoid heavy loop
        ctx.save();
        ctx.clip(); // Clip to cards
        ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
        for(let i=0; i<40; i++) {
             const cx = x + Math.random() * width;
             const cy = y + Math.random() * height;
             const r = Math.random() * 1.5;
             ctx.beginPath();
             ctx.arc(cx, cy, r, 0, Math.PI * 2);
             ctx.fill();
        }
        ctx.restore();

        // 5. Border
        this.strokeRoundedRect(ctx, x + 0.5, y + 0.5, width - 1, height - 1, theme.borderRadius.lg, theme.colors.cardBorder, 1);
        
        // 6. Accent Glow Strip (Left Side)
        if (accentColor) {
            ctx.save();
            ctx.beginPath();
            this.roundedRect(ctx, x, y, width, height, theme.borderRadius.lg);
            ctx.clip();
            
            // Soft large glow
            const glow = ctx.createRadialGradient(x, y + height/2, 0, x, y + height/2, 100);
            glow.addColorStop(0, accentColor + '40'); 
            glow.addColorStop(1, 'transparent');
            
            ctx.globalCompositeOperation = 'screen';
            ctx.fillStyle = glow;
            ctx.fillRect(x - 50, y, 100, height);
            
            // Solid accent bar
            ctx.fillStyle = accentColor;
            ctx.fillRect(x, y, 4, height);
            
            ctx.restore();
        }
    },

    // Draw section header
    drawSectionHeader(ctx, text, icon, x, y, width) {
        // Icon
        if (icon) {
            this.drawIcon(ctx, icon, x, y, 18);
        }
        
        // Text
        ctx.font = getFont(theme.fontSizes.subtitle, 'bold');
        ctx.fillStyle = theme.colors.textPrimary;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(text, x + (icon ? 26 : 0), y);
        
        // Underline
        const textWidth = ctx.measureText(text).width;
        this.drawSeparator(ctx, x + (icon ? 26 : 0), y + 22, textWidth + 10, theme.colors.accent);
        
        return 30; // Return height used
    },

    // Draw stat box
    drawStatBox(ctx, x, y, width, height, value, label, color = theme.colors.accent) {
        // Background
        this.fillRoundedRect(ctx, x, y, width, height, theme.borderRadius.md, theme.colors.cardBgLight);
        
        // Value
        ctx.font = getFont(24, 'bold');
        ctx.fillStyle = color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(value, x + width / 2, y + 12);
        
        // Label
        ctx.font = getFont(theme.fontSizes.small);
        ctx.fillStyle = theme.colors.textSecondary;
        ctx.fillText(label, x + width / 2, y + 42);
    },

    // Draw leaderboard entry
    drawLeaderboardEntry(ctx, x, y, width, rank, name, value, avatarBuffer = null, maxValue = 100) {
        const height = 40;
        const avatarSize = 32;
        
        // Rank
        ctx.font = getFont(theme.fontSizes.body, 'bold');
        ctx.fillStyle = rank <= 3 ? theme.colors.accentYellow : theme.colors.textSecondary;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(`#${rank}`, x, y + height / 2);
        
        // Avatar placeholder
        const avatarX = x + 35;
        if (avatarBuffer) {
            // Will be drawn by caller
        } else {
            this.drawAvatarPlaceholder(ctx, avatarX, y + 4, avatarSize);
        }
        
        // Name
        const nameX = avatarX + avatarSize + 10;
        ctx.font = getFont(theme.fontSizes.body);
        ctx.fillStyle = theme.colors.textPrimary;
        this.drawTextWithEllipsis(ctx, name, nameX, y + 8, 180, getFont(theme.fontSizes.body), theme.colors.textPrimary);
        
        // Value and bar
        const barX = width - 150;
        const barWidth = 100;
        const barHeight = 8;
        
        // Progress bar
        const progress = maxValue > 0 ? value / maxValue : 0;
        this.drawProgressBar(ctx, barX, y + height / 2 - barHeight / 2, barWidth, barHeight, progress, theme.colors.cardBorder, theme.colors.accent);
        
        // Value text
        ctx.font = getFont(theme.fontSizes.small, 'bold');
        ctx.fillStyle = theme.colors.textPrimary;
        ctx.textAlign = 'right';
        ctx.fillText(value, barX - 10, y + height / 2 + 4);
        
        return height;
    },

    // Create canvas with background
    createBaseCanvas(width, height) {
        const canvas = createCanvas(width, height);
        const ctx = canvas.getContext('2d');
        
        // Fill background
        ctx.fillStyle = theme.colors.background;
        ctx.fillRect(0, 0, width, height);
        
        return { canvas, ctx };
    }
};

module.exports = components;
