const dayjs = require('dayjs');
const utc = require('dayjs/plugin/utc');
const timezone = require('dayjs/plugin/timezone');
const relativeTime = require('dayjs/plugin/relativeTime');
const duration = require('dayjs/plugin/duration');
const config = require('../config');

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.extend(relativeTime);
dayjs.extend(duration);

const formatters = {
    // Format timestamp for display
    formatTime(date, tz = config.timezone) {
        return dayjs(date).tz(tz).format('h:mm A');
    },

    formatDate(date, tz = config.timezone) {
        return dayjs(date).tz(tz).format('MMM D, YYYY');
    },

    formatDateTime(date, tz = config.timezone) {
        return dayjs(date).tz(tz).format('MMM D, YYYY h:mm A');
    },

    formatDateShort(date, tz = config.timezone) {
        return dayjs(date).tz(tz).format('MM/DD/YY');
    },

    // Relative time (e.g., "2 hours ago")
    timeAgo(date) {
        return dayjs(date).fromNow();
    },

    // Format duration in seconds to human readable
    formatDuration(seconds) {
        if (!seconds || seconds < 0) return '0s';
        
        const d = dayjs.duration(seconds, 'seconds');
        const hours = Math.floor(d.asHours());
        const minutes = d.minutes();
        const secs = d.seconds();

        if (hours > 0) {
            return `${hours}h ${minutes}m`;
        } else if (minutes > 0) {
            return `${minutes}m ${secs}s`;
        } else {
            return `${secs}s`;
        }
    },

    // Format duration with full words
    formatDurationLong(seconds) {
        if (!seconds || seconds < 0) return '0 seconds';
        
        const d = dayjs.duration(seconds, 'seconds');
        const hours = Math.floor(d.asHours());
        const minutes = d.minutes();
        const secs = d.seconds();

        const parts = [];
        if (hours > 0) parts.push(`${hours} hour${hours !== 1 ? 's' : ''}`);
        if (minutes > 0) parts.push(`${minutes} minute${minutes !== 1 ? 's' : ''}`);
        if (secs > 0 && hours === 0) parts.push(`${secs} second${secs !== 1 ? 's' : ''}`);

        return parts.join(' ') || '0 seconds';
    },

    // Format account age
    formatAccountAge(createdAt) {
        const now = dayjs();
        const created = dayjs(createdAt);
        const days = now.diff(created, 'day');
        
        if (days < 1) return 'Created today';
        if (days < 7) return `${days} day${days !== 1 ? 's' : ''} old`;
        if (days < 30) return `${Math.floor(days / 7)} week${Math.floor(days / 7) !== 1 ? 's' : ''} old`;
        if (days < 365) return `${Math.floor(days / 30)} month${Math.floor(days / 30) !== 1 ? 's' : ''} old`;
        return `${Math.floor(days / 365)} year${Math.floor(days / 365) !== 1 ? 's' : ''} old`;
    },

    // Truncate text with ellipsis
    truncate(text, maxLength = 100) {
        if (!text) return '';
        if (text.length <= maxLength) return text;
        return text.substring(0, maxLength - 3) + '...';
    },

    // Format number with commas
    formatNumber(num) {
        if (num === null || num === undefined) return '0';
        return num.toLocaleString();
    },

    // Format large numbers (1K, 1M, etc.)
    formatCompactNumber(num) {
        if (num === null || num === undefined) return '0';
        if (num < 1000) return num.toString();
        if (num < 1000000) return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
        return (num / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
    },

    // Format user tag
    formatUser(user) {
        if (!user) return 'Unknown User';
        return user.discriminator === '0' ? `@${user.username}` : `${user.username}#${user.discriminator}`;
    },

    // Format channel mention for logging (not actual mention)
    formatChannel(channel) {
        if (!channel) return 'Unknown Channel';
        return `#${channel.name}`;
    },

    // Format role for logging
    formatRole(role) {
        if (!role) return 'Unknown Role';
        return `@${role.name}`;
    },

    // Get ordinal suffix (1st, 2nd, 3rd, etc.)
    ordinal(n) {
        const s = ['th', 'st', 'nd', 'rd'];
        const v = n % 100;
        return n + (s[(v - 20) % 10] || s[v] || s[0]);
    },

    // Parse emoji from string (custom or unicode)
    parseEmoji(emoji) {
        // Custom emoji format: <:name:id> or <a:name:id>
        const customMatch = emoji.match(/<a?:(\w+):(\d+)>/);
        if (customMatch) {
            return {
                type: 'custom',
                name: customMatch[1],
                id: customMatch[2],
                animated: emoji.startsWith('<a:'),
                display: `:${customMatch[1]}:`
            };
        }
        // Unicode emoji
        return {
            type: 'unicode',
            emoji: emoji,
            display: emoji
        };
    },

    // Get today's date in configured timezone
    getTodayDate(tz = config.timezone) {
        return dayjs().tz(tz).format('YYYY-MM-DD');
    },

    // Get yesterday's date in configured timezone
    getYesterdayDate(tz = config.timezone) {
        return dayjs().tz(tz).subtract(1, 'day').format('YYYY-MM-DD');
    },

    // Check if time is within a window (for rate limiting, etc.)
    isWithinMinutes(date, minutes) {
        return dayjs().diff(dayjs(date), 'minute') < minutes;
    }
};

module.exports = formatters;
