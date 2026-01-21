const { createCanvas } = require('@napi-rs/canvas');
const { theme, getFont, getEventColor } = require('./theme');
const components = require('./components');
const formatters = require('../utils/formatters');
const avatarCache = require('../utils/avatarCache');
const config = require('../config');

async function createActivityCard(eventType, data) {
    const {
        title,
        subtitle,
        user,
        target,
        executor,
        channel,
        fromChannel,
        toChannel,
        content,
        oldContent,
        newContent,
        duration,
        timestamp = new Date(),
        icon,
        attachments = [],
        badge
    } = data;

    // Calculate dimensions
    const width = theme.card.width;
    const padding = theme.card.padding;
    
    // Calculate content needs
    const hasContent = content || oldContent || newContent;
    const hasComparison = oldContent && newContent;
    const hasChannelMove = fromChannel && toChannel;
    const hasExecutor = executor && executor.id !== (target?.id || user?.id);
    const showTarget = target && user && target.id !== user.id;
    
    // Calculate height
    let height = 70; // Base height for header
    if (user || target) height += 46; // User row
    if (hasChannelMove) height += 50; // Channel move display (taller for glass effect)
    if (hasContent && !hasComparison) height += 60; // Content box
    if (hasComparison) height += 90; // Before/after
    if (attachments.length > 0) height += 22;
    if (duration !== undefined) height += 22;
    if (hasExecutor) height += 20;

    const { canvas, ctx } = components.createBaseCanvas(width, height);

    // Event color
    const accentColor = getEventColor(eventType);

    // Draw card background with modern styling
    components.drawCardBackground(ctx, 0, 0, width, height, accentColor);

    let currentY = padding;

    // ═══════════════════════════════════════════
    // HEADER: Icon + Title + Badge + Time
    // ═══════════════════════════════════════════
    
    // Event icon with subtle accent glow
    const eventIcon = icon || config.icons[eventType] || '📝';
    
    // Icon Glow
    ctx.save();
    ctx.shadowColor = accentColor;
    ctx.shadowBlur = 15;
    ctx.font = `${theme.card.iconSize}px Arial`;
    ctx.fillText(eventIcon, padding + 6, currentY + 2);
    ctx.restore();

    // Title
    ctx.font = getFont(theme.fontSizes.subtitle, 'bold');
    ctx.fillStyle = accentColor;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(title.toUpperCase(), padding + 36, currentY + 1);

    // Badge (optional - like "SELF" or "SERVER")
    if (badge) {
        // Draw tiny glass badge
        const titleWidth = ctx.measureText(title.toUpperCase()).width;
        const badgeX = padding + 36 + titleWidth + 10;
        const textWidth = ctx.measureText(badge.text).width + 12;
        
        components.drawGlassRect(ctx, badgeX, currentY, textWidth, 18, 4, badge.color || theme.colors.textMuted);
        
        ctx.font = getFont(theme.fontSizes.tiny, 'bold');
        ctx.fillStyle = badge.color || theme.colors.textMuted;
        ctx.textAlign = 'center';
        ctx.fillText(badge.text, badgeX + textWidth/2, currentY + 4);
        ctx.textAlign = 'left'; // Reset
    }

    // Timestamp on right
    ctx.font = getFont(theme.fontSizes.small);
    ctx.fillStyle = theme.colors.textMuted;
    ctx.textAlign = 'right';
    ctx.fillText(formatters.formatTime(timestamp), width - padding, currentY + 2);

    currentY += 28;

    // Subtitle (optional description)
    if (subtitle) {
        ctx.font = getFont(theme.fontSizes.small);
        ctx.fillStyle = theme.colors.textSecondary;
        ctx.textAlign = 'left';
        ctx.fillText(subtitle, padding + 36, currentY);
        currentY += 18;
    }

    // ═══════════════════════════════════════════
    // USER INFO ROW
    // ═══════════════════════════════════════════
    
    const displayUser = user || target;
    if (displayUser) {
        // Glass backing for user block
        // components.drawGlassRect(ctx, padding, currentY - 5, width - padding*2, 42, theme.borderRadius.md);

        const avatarSize = theme.card.avatarSizeSmall;
        const avatarBuffer = await avatarCache.fetchAvatar(displayUser, avatarSize);
        await components.drawAvatar(ctx, avatarBuffer, padding, currentY, avatarSize);

        let textX = padding + avatarSize + 12;

        // Username with @ prefix
        ctx.font = getFont(theme.fontSizes.body, 'bold');
        ctx.fillStyle = theme.colors.textPrimary;
        ctx.textAlign = 'left';
        const username = `@${displayUser.username}`;
        ctx.fillText(username, textX, currentY + 4);
        textX += ctx.measureText(username).width;

        // Show target if different from user (e.g., "moved @user")
        if (showTarget) {
            ctx.font = getFont(theme.fontSizes.body);
            ctx.fillStyle = theme.colors.textMuted;
            ctx.fillText(' → ', textX, currentY + 4);
            textX += ctx.measureText(' → ').width;

            const targetAvatarSize = 20;
            const targetAvatarBuffer = await avatarCache.fetchAvatar(target, targetAvatarSize);
            await components.drawAvatar(ctx, targetAvatarBuffer, textX, currentY + 6, targetAvatarSize);
            textX += targetAvatarSize + 6;

            ctx.font = getFont(theme.fontSizes.body, 'bold');
            ctx.fillStyle = theme.colors.textPrimary;
            ctx.fillText(`@${target.username}`, textX, currentY + 4);
        }

        // Channel info (single channel)
        if (channel && !hasChannelMove) {
            const channelText = `#${channel.name}`;
            ctx.font = getFont(theme.fontSizes.small);
            ctx.fillStyle = theme.colors.textMuted;
            ctx.textAlign = 'left';
            ctx.fillText(channelText, padding + avatarSize + 12, currentY + 22);
        }

        currentY += avatarSize + 12;
    }

    // ═══════════════════════════════════════════
    // CHANNEL MOVE DISPLAY (From → To)
    // ═══════════════════════════════════════════
    
    if (hasChannelMove) {
        const boxY = currentY;
        const boxHeight = 40;
        const boxWidth = width - padding * 2;
        
        // Draw move container
        components.drawGlassRect(ctx, padding, boxY, boxWidth, boxHeight, theme.borderRadius.md);
        
        // From channel
        ctx.font = getFont(theme.fontSizes.body);
        ctx.textAlign = 'left';
        
        const fromText = `${fromChannel.name}`;
        const toText = `${toChannel.name}`;
        // Centering logic
        const arrow = '➜';
        ctx.font = getFont(theme.fontSizes.body, 'bold');
        const arrowWidth = ctx.measureText(arrow).width + 30; // + padding
        const fromWidth = ctx.measureText(fromText).width + 20; // + icon
        const toWidth = ctx.measureText(toText).width + 20; // + icon
        const totalContentWidth = fromWidth + arrowWidth + toWidth;
        const startX = padding + (boxWidth - totalContentWidth) / 2;

        // Draw From
        ctx.fillStyle = theme.colors.textMuted;
        ctx.fillText('🔊', startX, boxY + 12);
        ctx.font = getFont(theme.fontSizes.body);
        ctx.fillText(fromText, startX + 22, boxY + 12);

        // Arrow
        const arrowX = startX + fromWidth + 10;
        ctx.fillStyle = accentColor; // Accent color arrow
        ctx.font = getFont(16, 'bold');
        ctx.fillText(arrow, arrowX, boxY + 11);

        // Draw To
        const toX = arrowX + arrowWidth - 10;
        ctx.font = getFont(theme.fontSizes.body); // Reset font
        ctx.fillStyle = theme.colors.textPrimary; // Highlight new channel
        ctx.fillText('🔊', toX, boxY + 12);
        ctx.font = getFont(theme.fontSizes.body, 'bold');
        ctx.fillText(toText, toX + 22, boxY + 12);
        
        currentY += boxHeight + 12;
    }

    // ═══════════════════════════════════════════
    // CONTENT BOX (for messages)
    // ═══════════════════════════════════════════
    
    if (hasContent && !hasComparison) {
        const boxPadding = 12;
        const boxWidth = width - padding * 2;
        const boxHeight = 44;
        
        components.drawGlassRect(ctx, padding, currentY, boxWidth, boxHeight, theme.borderRadius.md);

        ctx.font = getFont(theme.fontSizes.small);
        ctx.fillStyle = theme.colors.textSecondary;
        ctx.textAlign = 'left';
        const truncatedContent = formatters.truncate(content, config.limits.maxMessageLength);
        
        // Quote icon
        ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.font = '30px Arial';
        ctx.fillText('"', padding + 6, currentY + 10);

        ctx.fillStyle = theme.colors.textSecondary;
        ctx.font = getFont(theme.fontSizes.small);
        components.drawTextWithEllipsis(ctx, truncatedContent, padding + 24, currentY + 14, boxWidth - 30, getFont(theme.fontSizes.small), theme.colors.textSecondary);

        currentY += boxHeight + 12;
    }

    // ═══════════════════════════════════════════
    // BEFORE/AFTER COMPARISON (for edits)
    // ═══════════════════════════════════════════
    
    if (hasComparison) {
        const boxPadding = 10;
        const boxWidth = width - padding * 2;
        const halfWidth = (boxWidth - 10) / 2;
        const boxHeight = 60;

        // Labels
        ctx.font = getFont(theme.fontSizes.tiny, 'bold');
        
        // Before label with dot
        ctx.fillStyle = theme.colors.accentRed;
        ctx.fillText('BEFORE', padding + 10, currentY);
        
        // After label with dot
        ctx.fillStyle = theme.colors.accentGreen;
        ctx.fillText('AFTER', padding + halfWidth + 20, currentY);
        
        currentY += 16;

        // Before box (Glass red)
        components.drawGlassRect(ctx, padding, currentY, halfWidth, boxHeight, theme.borderRadius.sm, theme.colors.accentRed);
        
        // After box (Glass green)
        components.drawGlassRect(ctx, padding + halfWidth + 10, currentY, halfWidth, boxHeight, theme.borderRadius.sm, theme.colors.accentGreen);

        // Before text
        ctx.font = getFont(theme.fontSizes.tiny);
        ctx.fillStyle = theme.colors.textSecondary;
        components.drawMultilineText(
            ctx, formatters.truncate(oldContent, 120),
            padding + boxPadding, currentY + boxPadding,
            halfWidth - boxPadding * 2, 16,
            getFont(theme.fontSizes.tiny), theme.colors.textSecondary, 3
        );

        // After text (Bright white)
        components.drawMultilineText(
            ctx, formatters.truncate(newContent, 120),
            padding + halfWidth + 10 + boxPadding, currentY + boxPadding,
            halfWidth - boxPadding * 2, 16,
            getFont(theme.fontSizes.tiny), theme.colors.textPrimary, 3
        );

        currentY += boxHeight + 12;
    }

    // ═══════════════════════════════════════════
    // FOOTER INFO (attachments, duration, executor)
    // ═══════════════════════════════════════════
    
    // Attachments
    if (attachments.length > 0) {
        ctx.font = getFont(theme.fontSizes.small);
        ctx.fillStyle = theme.colors.textMuted;
        ctx.textAlign = 'left';
        ctx.fillText(`📎 ${attachments.length} attachment${attachments.length > 1 ? 's' : ''}`, padding, currentY);
        currentY += 18;
    }

    // Duration
    if (duration !== undefined) {
        ctx.font = getFont(theme.fontSizes.small);
        ctx.fillStyle = theme.colors.textMuted;
        ctx.textAlign = 'left';
        // Add clock icon color
        ctx.fillStyle = theme.colors.accent; // Blue-ish
        ctx.fillText('⏱️', padding, currentY);
        ctx.fillStyle = theme.colors.textMuted;
        ctx.fillText(formatters.formatDurationLong(duration), padding + 20, currentY);
        
        currentY += 18;
    }

    // Executor (who performed the action)
    if (hasExecutor) {
        ctx.font = getFont(theme.fontSizes.tiny);
        ctx.fillStyle = theme.colors.textMuted;
        ctx.textAlign = 'left';
        ctx.fillText(`by @${executor.username}`, padding, height - padding - 2);
    }

    return canvas.toBuffer('image/png');
}

// Helper to draw small inline badge
function drawSmallBadge(ctx, text, x, y, color) {
    ctx.font = getFont(theme.fontSizes.tiny, 'bold');
    const textWidth = ctx.measureText(text).width;
    const badgeWidth = textWidth + 8;
    const badgeHeight = 14;
    
    components.fillRoundedRect(ctx, x, y, badgeWidth, badgeHeight, 3, color + '30');
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(text, x + badgeWidth / 2, y + 2);
    ctx.textAlign = 'left';
}

// ═══════════════════════════════════════════════════════════════════
// PREDEFINED ACTIVITY CARDS
// ═══════════════════════════════════════════════════════════════════

const activityCards = {
    // ─────────────────────────────────────────────
    // MESSAGE EVENTS
    // ─────────────────────────────────────────────
    
    async messageDelete(data) {
        return createActivityCard('messageDelete', {
            title: 'Message Deleted',
            user: data.user,
            channel: data.channel,
            content: data.content,
            attachments: data.attachments || [],
            icon: '🗑️',
            timestamp: new Date()
        });
    },

    async messageEdit(data) {
        return createActivityCard('messageEdit', {
            title: 'Message Edited',
            user: data.user,
            channel: data.channel,
            oldContent: data.oldContent,
            newContent: data.newContent,
            icon: '✏️',
            timestamp: new Date()
        });
    },

    async messageBulkDelete(data) {
        return createActivityCard('messageBulkDelete', {
            title: `${data.count} Messages Purged`,
            channel: data.channel,
            content: data.sample ? `Sample: "${formatters.truncate(data.sample, 80)}"` : null,
            executor: data.executor,
            icon: '🗑️',
            timestamp: new Date()
        });
    },

    // ─────────────────────────────────────────────
    // VOICE CHANNEL EVENTS (Self-actions)
    // ─────────────────────────────────────────────
    
    async vcJoin(data) {
        return createActivityCard('vcJoin', {
            title: 'Joined Voice',
            user: data.user,
            channel: data.channel,
            icon: '🎤',
            timestamp: new Date()
        });
    },

    async vcLeave(data) {
        return createActivityCard('vcLeave', {
            title: 'Left Voice',
            user: data.user,
            channel: data.channel,
            duration: data.duration,
            icon: '👋',
            timestamp: new Date()
        });
    },

    async vcMove(data) {
        return createActivityCard('vcMove', {
            title: 'Switched Channels',
            subtitle: data.executor ? 'Moved by moderator' : null,
            user: data.user,
            executor: data.executor,
            fromChannel: data.fromChannel,
            toChannel: data.toChannel,
            icon: '🔀',
            timestamp: new Date()
        });
    },

    async vcMute(data) {
        const action = data.muted ? 'Muted' : 'Unmuted';
        return createActivityCard('vcMute', {
            title: `Self ${action}`,
            user: data.user,
            channel: data.channel,
            icon: data.muted ? '🔇' : '🔊',
            badge: { text: 'SELF', color: theme.colors.textMuted },
            timestamp: new Date()
        });
    },

    async vcDeafen(data) {
        const action = data.deafened ? 'Deafened' : 'Undeafened';
        return createActivityCard('vcDeafen', {
            title: `Self ${action}`,
            user: data.user,
            channel: data.channel,
            icon: data.deafened ? '🔕' : '🔔',
            badge: { text: 'SELF', color: theme.colors.textMuted },
            timestamp: new Date()
        });
    },

    async screenShare(data) {
        const action = data.streaming ? 'Started' : 'Stopped';
        return createActivityCard('screenShare', {
            title: `${action} Streaming`,
            user: data.user,
            channel: data.channel,
            icon: '🖥️',
            timestamp: new Date()
        });
    },

    // ─────────────────────────────────────────────
    // REACTION EVENTS
    // ─────────────────────────────────────────────
    
    async reactionAdd(data) {
        return createActivityCard('reactionAdd', {
            title: 'Reaction Added',
            user: data.user,
            channel: data.channel,
            content: data.emoji,
            icon: '👍',
            timestamp: new Date()
        });
    },

    async reactionRemove(data) {
        return createActivityCard('reactionRemove', {
            title: 'Reaction Removed',
            user: data.user,
            channel: data.channel,
            content: data.emoji,
            icon: '👎',
            timestamp: new Date()
        });
    },

    // ─────────────────────────────────────────────
    // OTHER ACTIVITY EVENTS
    // ─────────────────────────────────────────────
    
    async nicknameChange(data) {
        const oldName = data.oldNickname || data.user.username;
        const newName = data.newNickname || data.user.username;
        return createActivityCard('nicknameChange', {
            title: 'Nickname Changed',
            user: data.user,
            content: `${oldName} → ${newName}`,
            executor: data.executor,
            icon: '📝',
            timestamp: new Date()
        });
    }
};

module.exports = { createActivityCard, activityCards };
