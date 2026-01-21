const { createCanvas } = require('@napi-rs/canvas');
const { theme, getFont } = require('./theme');
const components = require('./components');
const charts = require('./charts');
const formatters = require('../utils/formatters');
const config = require('../config');

async function createSummaryDashboard(guildName, date, stats) {
    const {
        messageStats = [],
        vcStats = [],
        emojiStats = [],
        totals = {},
        auditCounts = []
    } = stats;

    const width = theme.summary.width;
    const padding = theme.summary.padding;
    const sectionPadding = theme.summary.sectionPadding;

    // Calculate height based on content
    let estimatedHeight = 150; // Header
    estimatedHeight += 200; // Stats boxes
    estimatedHeight += Math.min(vcStats.length, 5) * 35 + 80; // VC section
    estimatedHeight += Math.min(messageStats.length, 5) * 35 + 80; // Messages section
    estimatedHeight += 120; // Emoji section
    estimatedHeight += 100; // Footer
    
    const height = Math.max(600, estimatedHeight);

    const { canvas, ctx } = components.createBaseCanvas(width, height);

    let currentY = padding;

    // ========== HEADER ==========
    // Title
    ctx.font = getFont(28, 'bold');
    ctx.fillStyle = theme.colors.textPrimary;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(`${config.icons.chart} DAILY SUMMARY`, width / 2, currentY);

    currentY += 40;

    // Date and server
    ctx.font = getFont(theme.fontSizes.subtitle);
    ctx.fillStyle = theme.colors.textSecondary;
    ctx.fillText(formatters.formatDate(date), width / 2, currentY);

    currentY += 24;

    ctx.font = getFont(theme.fontSizes.body);
    ctx.fillStyle = theme.colors.textMuted;
    ctx.fillText(guildName, width / 2, currentY);

    currentY += 40;

    // Separator
    components.drawSeparator(ctx, padding, currentY, width - padding * 2, theme.colors.cardBorder);
    currentY += 20;

    // ========== OVERVIEW STATS BOXES ==========
    const boxWidth = (width - padding * 2 - 30) / 4;
    const boxHeight = 70;
    const boxGap = 10;
    let boxX = padding;

    // Total Messages
    components.drawStatBox(
        ctx, boxX, currentY, boxWidth, boxHeight,
        formatters.formatCompactNumber(totals.total_messages || 0),
        'Messages',
        theme.colors.accent
    );
    boxX += boxWidth + boxGap;

    // Total VC Time
    const totalVCHours = Math.floor((totals.total_vc_seconds || 0) / 3600);
    components.drawStatBox(
        ctx, boxX, currentY, boxWidth, boxHeight,
        `${totalVCHours}h`,
        'Voice Time',
        theme.colors.accentGreen
    );
    boxX += boxWidth + boxGap;

    // Messages Deleted
    components.drawStatBox(
        ctx, boxX, currentY, boxWidth, boxHeight,
        formatters.formatCompactNumber(totals.total_deleted || 0),
        'Deleted',
        theme.colors.accentRed
    );
    boxX += boxWidth + boxGap;

    // Messages Edited
    components.drawStatBox(
        ctx, boxX, currentY, boxWidth, boxHeight,
        formatters.formatCompactNumber(totals.total_edited || 0),
        'Edited',
        theme.colors.accentYellow
    );

    currentY += boxHeight + 30;

    // ========== TWO COLUMN LAYOUT ==========
    const columnWidth = (width - padding * 2 - 20) / 2;
    const leftColumnX = padding;
    const rightColumnX = padding + columnWidth + 20;

    // ========== LEFT COLUMN: VOICE ACTIVITY ==========
    let leftY = currentY;

    // Section header
    components.drawSectionHeader(ctx, 'Voice Activity', config.icons.voice, leftColumnX, leftY, columnWidth);
    leftY += 40;

    if (vcStats.length > 0) {
        // Voice leaderboard
        const maxVCSeconds = vcStats.length > 0 ? vcStats[0].total_seconds : 1;
        const vcData = vcStats.slice(0, 5).map((stat, i) => ({
            label: `User ${stat.user_id.slice(-4)}`, // Truncate ID for display
            value: stat.total_seconds,
            color: theme.colors.chartColors[i % theme.colors.chartColors.length]
        }));

        charts.drawBarChart(ctx, vcData, leftColumnX, leftY, columnWidth, 150, {
            barHeight: 24,
            barGap: 6,
            valueFormatter: (v) => formatters.formatDuration(v)
        });

        leftY += vcData.length * 30 + 20;
    } else {
        ctx.font = getFont(theme.fontSizes.body);
        ctx.fillStyle = theme.colors.textMuted;
        ctx.textAlign = 'left';
        ctx.fillText('No voice activity today', leftColumnX, leftY);
        leftY += 30;
    }

    // ========== RIGHT COLUMN: MESSAGE ACTIVITY ==========
    let rightY = currentY;

    // Section header
    components.drawSectionHeader(ctx, 'Message Activity', config.icons.message, rightColumnX, rightY, columnWidth);
    rightY += 40;

    if (messageStats.length > 0) {
        // Message leaderboard
        const msgData = messageStats.slice(0, 5).map((stat, i) => ({
            label: `User ${stat.user_id.slice(-4)}`,
            value: stat.messages_sent,
            color: theme.colors.chartColors[i % theme.colors.chartColors.length]
        }));

        charts.drawBarChart(ctx, msgData, rightColumnX, rightY, columnWidth, 150, {
            barHeight: 24,
            barGap: 6,
            valueFormatter: (v) => formatters.formatNumber(v)
        });

        rightY += msgData.length * 30 + 20;
    } else {
        ctx.font = getFont(theme.fontSizes.body);
        ctx.fillStyle = theme.colors.textMuted;
        ctx.textAlign = 'left';
        ctx.fillText('No message activity today', rightColumnX, rightY);
        rightY += 30;
    }

    currentY = Math.max(leftY, rightY) + 20;

    // ========== EMOJI SECTION ==========
    components.drawSeparator(ctx, padding, currentY, width - padding * 2, theme.colors.cardBorder);
    currentY += 20;

    components.drawSectionHeader(ctx, 'Top Emojis', config.icons.emoji, padding, currentY, width - padding * 2);
    currentY += 40;

    if (emojiStats.length > 0) {
        // Draw emoji pills
        let emojiX = padding;
        const emojiY = currentY;
        const pillHeight = 32;
        const pillGap = 8;

        emojiStats.slice(0, 8).forEach((stat, i) => {
            ctx.font = getFont(theme.fontSizes.body);
            const countText = ` ${stat.count}`;
            const countWidth = ctx.measureText(countText).width;
            const pillWidth = 30 + countWidth + 16;

            // Check if we need to wrap
            if (emojiX + pillWidth > width - padding) {
                emojiX = padding;
                currentY += pillHeight + pillGap;
            }

            // Pill background
            components.fillRoundedRect(
                ctx,
                emojiX,
                currentY,
                pillWidth,
                pillHeight,
                pillHeight / 2,
                theme.colors.cardBgLight
            );

            // Emoji
            ctx.font = '20px Arial';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(stat.emoji, emojiX + 8, currentY + pillHeight / 2);

            // Count
            ctx.font = getFont(theme.fontSizes.small, 'bold');
            ctx.fillStyle = theme.colors.textSecondary;
            ctx.fillText(countText, emojiX + 32, currentY + pillHeight / 2);

            emojiX += pillWidth + pillGap;
        });

        currentY += pillHeight + 20;
    } else {
        ctx.font = getFont(theme.fontSizes.body);
        ctx.fillStyle = theme.colors.textMuted;
        ctx.textAlign = 'left';
        ctx.fillText('No emoji usage today', padding, currentY);
        currentY += 30;
    }

    // ========== MODERATION SUMMARY ==========
    if (auditCounts.length > 0) {
        currentY += 10;
        components.drawSeparator(ctx, padding, currentY, width - padding * 2, theme.colors.cardBorder);
        currentY += 20;

        components.drawSectionHeader(ctx, 'Moderation', config.icons.moderation, padding, currentY, width - padding * 2);
        currentY += 40;

        // Draw moderation stats as small badges
        let modX = padding;
        auditCounts.forEach((item) => {
            const label = `${item.event_type}: ${item.count}`;
            ctx.font = getFont(theme.fontSizes.small);
            const labelWidth = ctx.measureText(label).width + 16;

            if (modX + labelWidth > width - padding) {
                modX = padding;
                currentY += 28;
            }

            components.fillRoundedRect(ctx, modX, currentY, labelWidth, 24, 4, theme.colors.cardBgLight);
            ctx.fillStyle = theme.colors.textSecondary;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, modX + labelWidth / 2, currentY + 12);

            modX += labelWidth + 8;
        });

        currentY += 40;
    }

    // ========== FOOTER ==========
    currentY = Math.max(currentY, height - 40);
    ctx.font = getFont(theme.fontSizes.tiny);
    ctx.fillStyle = theme.colors.textMuted;
    ctx.textAlign = 'center';
    ctx.fillText(`Generated at ${formatters.formatDateTime(new Date())} IST`, width / 2, currentY);

    return canvas.toBuffer('image/png');
}

module.exports = { createSummaryDashboard };
