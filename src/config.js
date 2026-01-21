require('dotenv').config();

module.exports = {
    // Discord Configuration
    token: process.env.DISCORD_TOKEN,
    clientId: process.env.CLIENT_ID,
    
    // Role Configuration
    bossRoleName: process.env.BOSS_ROLE_NAME || 'boss',
    
    // Timezone Configuration
    timezone: process.env.TIMEZONE || 'Asia/Kolkata',
    summaryHour: parseInt(process.env.SUMMARY_HOUR) || 0, // Midnight
    
    // Data Retention
    dataRetentionDays: parseInt(process.env.DATA_RETENTION_DAYS) || 90,
    
    // Channel Names
    channels: {
        category: '📋 Server Logs',
        audit: '🔒-audit-logs',
        activity: '📝-activity-logs',
        summary: '📊-daily-summary'
    },
    
    // Color Palette (Dark Theme)
    colors: {
        background: '#1a1a2e',
        cardBg: '#16213e',
        cardBorder: '#0f3460',
        textPrimary: '#ffffff',
        textSecondary: '#a0a0a0',
        textMuted: '#6c757d',
        
        // Event Colors
        success: '#00d26a',      // Join, Create, Add
        danger: '#ff6b6b',       // Leave, Delete, Ban, Remove
        warning: '#ffd93d',      // Edit, Update, Timeout
        info: '#4da8da',         // Info, VC, Move
        special: '#9b59b6',      // Boost, Special events
        neutral: '#95a5a6',      // General events
    },
    
    // Graphics Configuration
    graphics: {
        // Card dimensions
        cardWidth: 500,
        cardPadding: 20,
        avatarSize: 48,
        iconSize: 24,
        
        // Fonts
        fontFamily: 'Arial, sans-serif',
        fontSizeTitle: 16,
        fontSizeBody: 14,
        fontSizeSmall: 12,
        
        // Summary dashboard
        summaryWidth: 800,
        summaryMinHeight: 600,
    },
    
    // Message limits
    limits: {
        maxMessageLength: 500,      // Truncate messages longer than this
        maxAttachmentDisplay: 5,    // Max attachments to show
        maxBulkDeleteSample: 10,    // Sample messages in bulk delete
    },
    
    // Event icons (emoji)
    icons: {
        // Audit events
        memberJoin: '👋',
        memberLeave: '🚪',
        memberBan: '🔨',
        memberUnban: '🔓',
        memberKick: '👢',
        roleCreate: '🏷️',
        roleDelete: '🗑️',
        roleUpdate: '✏️',
        channelCreate: '📁',
        channelDelete: '🗑️',
        channelUpdate: '✏️',
        serverUpdate: '⚙️',
        emojiCreate: '😀',
        emojiDelete: '🗑️',
        inviteCreate: '🔗',
        inviteDelete: '🔗',
        webhookUpdate: '🪝',
        threadCreate: '🧵',
        
        // Activity events
        messageDelete: '🗑️',
        messageEdit: '✏️',
        messageBulkDelete: '🗑️',
        vcJoin: '🎤',
        vcLeave: '🔇',
        vcMove: '➡️',
        vcMute: '🔇',
        vcDeafen: '🔕',
        screenShare: '🖥️',
        reactionAdd: '👍',
        reactionRemove: '👎',
        nicknameChange: '📝',
        timeout: '⏰',
        boost: '🚀',
        
        // Summary
        trophy: '🏆',
        chart: '📊',
        clock: '🕐',
        message: '💬',
        voice: '🎤',
        emoji: '😀',
        members: '👥',
        moderation: '🛡️',
    }
};
