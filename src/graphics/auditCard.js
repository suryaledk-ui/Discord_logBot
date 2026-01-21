const { createCanvas } = require('@napi-rs/canvas');
const { theme, getFont, getEventColor } = require('./theme');
const components = require('./components');
const formatters = require('../utils/formatters');
const avatarCache = require('../utils/avatarCache');
const config = require('../config');

async function createAuditCard(eventType, data) {
    const {
        title,
        description,
        user,
        target,
        executor,
        fields = [],
        timestamp = new Date(),
        icon
    } = data;

    // Calculate height based on content
    const hasExecutor = executor && executor.id !== (target?.id || user?.id);
    const baseHeight = 90;
    
    // Calculate fields height (we'll group them in a box)
    const fieldsGrouping = fields.length > 0;
    const fieldsHeight = fieldsGrouping ? (fields.length * 24 + 16) : 0;
    
    // Increased char limit for 800px width (approx 90 chars per line comfortably)
    const charLimit = 90;
    const descriptionLines = description ? Math.ceil(description.length / charLimit) : 0;
    const descriptionHeight = descriptionLines > 0 ? (descriptionLines * 18 + 10) : 0;
    const executorHeight = hasExecutor ? 24 : 0;
    
    const height = baseHeight + fieldsHeight + descriptionHeight + executorHeight;
    const width = theme.card.width;
    const padding = theme.card.padding;
    const { canvas, ctx } = components.createBaseCanvas(width, height);

    // Event color
    const accentColor = getEventColor(eventType);

    // Draw card background with accent
    components.drawCardBackground(ctx, 0, 0, width, height, accentColor);

    let currentY = padding;

    // ═══════════════════════════════════════════
    // HEADER: Icon + Title + Time
    // ═══════════════════════════════════════════
    
    const eventIcon = icon || config.icons[eventType] || '📋';
    
    // Icon Glow
    ctx.save();
    ctx.shadowColor = accentColor;
    ctx.shadowBlur = 15;
    ctx.font = `${theme.card.iconSize}px Arial`;
    ctx.fillText(eventIcon, padding + 6, currentY + 2);
    ctx.restore();

    // Title with accent color
    ctx.font = getFont(theme.fontSizes.subtitle, 'bold');
    ctx.fillStyle = accentColor;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(title.toUpperCase(), padding + 36, currentY + 1);

    // Timestamp on right
    ctx.font = getFont(theme.fontSizes.small);
    ctx.fillStyle = theme.colors.textMuted;
    ctx.textAlign = 'right';
    ctx.fillText(formatters.formatTime(timestamp), width - padding, currentY + 2);

    currentY += 30;

    // ═══════════════════════════════════════════
    // USER INFO ROW
    // ═══════════════════════════════════════════
    
    const displayUser = user || target;
    if (displayUser) {
        const avatarSize = theme.card.avatarSizeSmall;
        const avatarBuffer = await avatarCache.fetchAvatar(displayUser, avatarSize);
        await components.drawAvatar(ctx, avatarBuffer, padding, currentY, avatarSize);

        const textX = padding + avatarSize + 12;
        
        // Username with @
        ctx.font = getFont(theme.fontSizes.body, 'bold');
        ctx.fillStyle = theme.colors.textPrimary;
        ctx.textAlign = 'left';
        ctx.fillText(`@${displayUser.username}`, textX, currentY + 4);

        // Description below username
        if (description) {
            ctx.font = getFont(theme.fontSizes.small);
            ctx.fillStyle = theme.colors.textSecondary;
            components.drawTextWithEllipsis(
                ctx,
                description,
                textX,
                currentY + 22,
                width - textX - padding,
                getFont(theme.fontSizes.small),
                theme.colors.textSecondary
            );
        }

        currentY += avatarSize + 12;
    } else if (description) {
        // Description without user (center aligned sort of)
        components.drawMultilineText(
            ctx,
            description,
            padding,
            currentY,
            width - padding * 2,
            18,
            getFont(theme.fontSizes.body),
            theme.colors.textSecondary,
            3
        );
        currentY += descriptionHeight; // Use calculated height
    }

    // ═══════════════════════════════════════════
    // FIELDS (key-value pairs) - In a Glass Box
    // ═══════════════════════════════════════════
    
    if (fields.length > 0) {
        // Draw container
        const boxWidth = width - padding * 2;
        components.drawGlassRect(ctx, padding, currentY, boxWidth, fieldsHeight - 8, theme.borderRadius.md);
        
        let fieldY = currentY + 10;
        
        for (const field of fields) {
            // Label
            ctx.font = getFont(theme.fontSizes.small, 'bold');
            ctx.fillStyle = theme.colors.textMuted;
            ctx.textAlign = 'left';
            ctx.fillText(field.name.toUpperCase(), padding + 12, fieldY);

            // Value
            ctx.fillStyle = theme.colors.textPrimary;
            ctx.font = getFont(theme.fontSizes.small);
            const valueX = padding + 100;
            
            components.drawTextWithEllipsis(
                ctx,
                field.value,
                valueX,
                fieldY,
                width - valueX - padding - 12,
                getFont(theme.fontSizes.small),
                theme.colors.textPrimary
            );
            
            // Dotted separator line
            if (fields.indexOf(field) < fields.length - 1) {
                // components.drawSeparator(ctx, padding + 12, fieldY + 18, boxWidth - 24, 'rgba(255,255,255,0.05)');
            }
            
            fieldY += 24;
        }
        currentY += fieldsHeight;
    }

    // ═══════════════════════════════════════════
    // EXECUTOR (who performed the action)
    // ═══════════════════════════════════════════
    
    if (hasExecutor) {
        ctx.font = getFont(theme.fontSizes.tiny);
        ctx.fillStyle = theme.colors.textMuted;
        ctx.textAlign = 'left';
        
        // Use a small shield icon
        ctx.fillText('🛡️', padding, height - padding - 2);
        ctx.fillText(`Action by @${executor.username}`, padding + 20, height - padding - 2);
    }

    return canvas.toBuffer('image/png');
}

// Predefined audit card creators for specific events
const auditCards = {
    async memberJoin(member) {
        const accountAge = formatters.formatAccountAge(member.user.createdAt);
        const memberCount = member.guild.memberCount;

        return createAuditCard('memberJoin', {
            title: 'Member Joined',
            user: member.user,
            description: accountAge,
            icon: config.icons.memberJoin,
            fields: [
                { name: 'Member #', value: memberCount.toLocaleString() }
            ],
            timestamp: new Date()
        });
    },

    async memberLeave(member) {
        const roles = member.roles.cache
            .filter(r => r.id !== member.guild.id)
            .map(r => r.name)
            .slice(0, 5)
            .join(', ') || 'None';

        const joinedAt = member.joinedAt 
            ? formatters.formatDate(member.joinedAt)
            : 'Unknown';

        return createAuditCard('memberLeave', {
            title: 'Member Left',
            user: member.user,
            icon: config.icons.memberLeave,
            fields: [
                { name: 'Joined', value: joinedAt },
                { name: 'Roles', value: roles }
            ],
            timestamp: new Date()
        });
    },

    async memberBan(ban, executor = null) {
        return createAuditCard('memberBan', {
            title: 'Member Banned',
            target: ban.user,
            executor,
            description: ban.reason || 'No reason provided',
            icon: config.icons.memberBan,
            timestamp: new Date()
        });
    },

    async memberUnban(ban, executor = null) {
        return createAuditCard('memberUnban', {
            title: 'Member Unbanned',
            target: ban.user,
            executor,
            icon: config.icons.memberUnban,
            timestamp: new Date()
        });
    },

    async memberKick(member, reason = null, executor = null) {
        return createAuditCard('memberKick', {
            title: 'Member Kicked',
            target: member.user,
            executor,
            description: reason || 'No reason provided',
            icon: config.icons.memberKick,
            timestamp: new Date()
        });
    },

    async roleCreate(role, executor = null) {
        return createAuditCard('roleCreate', {
            title: 'Role Created',
            description: `@${role.name}`,
            executor,
            icon: config.icons.roleCreate,
            fields: [
                { name: 'Color', value: role.hexColor },
                { name: 'Position', value: role.position.toString() }
            ],
            timestamp: new Date()
        });
    },

    async roleDelete(role, executor = null) {
        return createAuditCard('roleDelete', {
            title: 'Role Deleted',
            description: `@${role.name}`,
            executor,
            icon: config.icons.roleDelete,
            timestamp: new Date()
        });
    },

    async roleUpdate(oldRole, newRole, executor = null) {
        const changes = [];
        if (oldRole.name !== newRole.name) {
            changes.push({ name: 'Name', value: `${oldRole.name} → ${newRole.name}` });
        }
        if (oldRole.hexColor !== newRole.hexColor) {
            changes.push({ name: 'Color', value: `${oldRole.hexColor} → ${newRole.hexColor}` });
        }
        if (oldRole.permissions.bitfield !== newRole.permissions.bitfield) {
            changes.push({ name: 'Permissions', value: 'Modified' });
        }

        return createAuditCard('roleUpdate', {
            title: 'Role Updated',
            description: `@${newRole.name}`,
            executor,
            icon: config.icons.roleUpdate,
            fields: changes,
            timestamp: new Date()
        });
    },

    async channelCreate(channel, executor = null) {
        const channelType = channel.type === 0 ? 'Text' : channel.type === 2 ? 'Voice' : 'Other';
        return createAuditCard('channelCreate', {
            title: 'Channel Created',
            description: `#${channel.name}`,
            executor,
            icon: config.icons.channelCreate,
            fields: [
                { name: 'Type', value: channelType },
                { name: 'Category', value: channel.parent?.name || 'None' }
            ],
            timestamp: new Date()
        });
    },

    async channelDelete(channel, executor = null) {
        return createAuditCard('channelDelete', {
            title: 'Channel Deleted',
            description: `#${channel.name}`,
            executor,
            icon: config.icons.channelDelete,
            timestamp: new Date()
        });
    },

    async channelUpdate(oldChannel, newChannel, executor = null) {
        const changes = [];
        if (oldChannel.name !== newChannel.name) {
            changes.push({ name: 'Name', value: `#${oldChannel.name} → #${newChannel.name}` });
        }
        if (oldChannel.topic !== newChannel.topic) {
            changes.push({ name: 'Topic', value: 'Modified' });
        }
        if (oldChannel.nsfw !== newChannel.nsfw) {
            changes.push({ name: 'NSFW', value: newChannel.nsfw ? 'Enabled' : 'Disabled' });
        }

        if (changes.length === 0) {
            changes.push({ name: 'Change', value: 'Permissions or settings modified' });
        }

        return createAuditCard('channelUpdate', {
            title: 'Channel Updated',
            description: `#${newChannel.name}`,
            executor,
            icon: config.icons.channelUpdate,
            fields: changes,
            timestamp: new Date()
        });
    },

    async serverUpdate(oldGuild, newGuild, executor = null) {
        const changes = [];
        if (oldGuild.name !== newGuild.name) {
            changes.push({ name: 'Name', value: `${oldGuild.name} → ${newGuild.name}` });
        }
        if (oldGuild.icon !== newGuild.icon) {
            changes.push({ name: 'Icon', value: 'Changed' });
        }
        if (oldGuild.banner !== newGuild.banner) {
            changes.push({ name: 'Banner', value: 'Changed' });
        }

        return createAuditCard('serverUpdate', {
            title: 'Server Updated',
            description: newGuild.name,
            executor,
            icon: config.icons.serverUpdate,
            fields: changes,
            timestamp: new Date()
        });
    },

    async emojiCreate(emoji, executor = null) {
        return createAuditCard('emojiCreate', {
            title: 'Emoji Added',
            description: `:${emoji.name}:`,
            executor,
            icon: emoji.animated ? '🎭' : config.icons.emojiCreate,
            fields: [
                { name: 'Animated', value: emoji.animated ? 'Yes' : 'No' }
            ],
            timestamp: new Date()
        });
    },

    async emojiDelete(emoji, executor = null) {
        return createAuditCard('emojiDelete', {
            title: 'Emoji Removed',
            description: `:${emoji.name}:`,
            executor,
            icon: config.icons.emojiDelete,
            timestamp: new Date()
        });
    },

    async inviteCreate(invite) {
        const expiresAt = invite.expiresAt 
            ? formatters.formatDateTime(invite.expiresAt)
            : 'Never';

        return createAuditCard('inviteCreate', {
            title: 'Invite Created',
            user: invite.inviter,
            description: `discord.gg/${invite.code}`,
            icon: config.icons.inviteCreate,
            fields: [
                { name: 'Channel', value: `#${invite.channel?.name || 'Unknown'}` },
                { name: 'Expires', value: expiresAt },
                { name: 'Max Uses', value: invite.maxUses === 0 ? 'Unlimited' : invite.maxUses.toString() }
            ],
            timestamp: new Date()
        });
    },

    async threadCreate(thread, executor = null) {
        return createAuditCard('threadCreate', {
            title: 'Thread Created',
            description: thread.name,
            executor,
            icon: config.icons.threadCreate,
            fields: [
                { name: 'Parent', value: `#${thread.parent?.name || 'Unknown'}` }
            ],
            timestamp: new Date()
        });
    },

    async timeout(member, duration, executor = null) {
        const durationText = duration 
            ? formatters.formatDurationLong(duration / 1000)
            : 'Removed';

        return createAuditCard('timeout', {
            title: duration ? 'Member Timed Out' : 'Timeout Removed',
            target: member.user,
            executor,
            icon: config.icons.timeout,
            fields: [
                { name: 'Duration', value: durationText }
            ],
            timestamp: new Date()
        });
    },

    async boost(member) {
        return createAuditCard('boost', {
            title: 'Server Boosted',
            user: member.user,
            description: `${member.guild.name} now has ${member.guild.premiumSubscriptionCount} boosts!`,
            icon: config.icons.boost,
            timestamp: new Date()
        });
    },

    // ═══════════════════════════════════════════════════════════════════
    // VOICE MODERATION ACTIONS (Server-forced)
    // ═══════════════════════════════════════════════════════════════════

    async memberMove(data) {
        return createAuditCard('serverMove', {
            title: 'Member Moved',
            target: data.target,
            executor: data.executor,
            description: `${data.fromChannel?.name || 'Unknown'} → ${data.toChannel?.name || 'Unknown'}`,
            icon: '🔀',
            fields: [
                { name: 'From', value: `🔊 ${data.fromChannel?.name || 'Unknown'}` },
                { name: 'To', value: `🔊 ${data.toChannel?.name || 'Unknown'}` }
            ],
            timestamp: new Date()
        });
    },

    async memberDisconnect(data) {
        const durationText = data.duration > 0 
            ? formatters.formatDurationLong(data.duration) 
            : 'Just joined';

        return createAuditCard('serverDisconnect', {
            title: 'Member Disconnected',
            target: data.target,
            executor: data.executor,
            description: `Disconnected from 🔊 ${data.channel?.name || 'voice channel'}`,
            icon: '📤',
            fields: [
                { name: 'Session', value: durationText }
            ],
            timestamp: new Date()
        });
    },

    async memberServerMute(data) {
        const action = data.muted ? 'Server Muted' : 'Server Unmuted';
        return createAuditCard('serverMute', {
            title: action,
            target: data.target,
            executor: data.executor,
            description: `In 🔊 ${data.channel?.name || 'voice channel'}`,
            icon: data.muted ? '🔇' : '🔊',
            timestamp: new Date()
        });
    },

    async memberServerDeafen(data) {
        const action = data.deafened ? 'Server Deafened' : 'Server Undeafened';
        return createAuditCard('serverDeafen', {
            title: action,
            target: data.target,
            executor: data.executor,
            description: `In 🔊 ${data.channel?.name || 'voice channel'}`,
            icon: data.deafened ? '🔕' : '🔔',
            timestamp: new Date()
        });
    },

    // ═══════════════════════════════════════════════════════════════════
    // NICKNAME CHANGE (by moderator)
    // ═══════════════════════════════════════════════════════════════════

    async nicknameChange(data) {
        const { target, executor, oldNickname, newNickname } = data;
        const oldName = oldNickname || target.username;
        const newName = newNickname || target.username;
        
        return createAuditCard('nicknameChange', {
            title: 'Nickname Changed',
            target: target,
            executor: executor,
            description: `${oldName} → ${newName}`,
            icon: '✏️',
            fields: [
                { name: 'Old', value: oldName },
                { name: 'New', value: newName }
            ],
            timestamp: new Date()
        });
    }
};

module.exports = { createAuditCard, auditCards };
