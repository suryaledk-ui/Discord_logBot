const { AuditLogEvent } = require('discord.js');
const logger = require('../utils/logger');

// Utility to fetch audit log entries
async function fetchAuditLogEntry(guild, action, targetId = null, limit = 5) {
    try {
        const auditLogs = await guild.fetchAuditLogs({
            type: action,
            limit: limit
        });

        const entry = auditLogs.entries.find(e => {
            // Check if this entry is recent (within last 5 seconds)
            const timeDiff = Date.now() - e.createdTimestamp;
            if (timeDiff > 5000) return false;

            // If we have a target ID, check it matches
            if (targetId && e.target?.id !== targetId) return false;

            return true;
        });

        return entry || null;
    } catch (error) {
        logger.debug(`Failed to fetch audit log: ${error.message}`);
        return null;
    }
}

// Get executor from audit log for specific actions
const auditFetcher = {
    async getMemberRemoveExecutor(guild, member) {
        // Try kick first
        let entry = await fetchAuditLogEntry(
            guild,
            AuditLogEvent.MemberKick,
            member.id
        );

        if (entry) {
            return {
                type: 'kick',
                executor: entry.executor,
                reason: entry.reason
            };
        }

        // Try ban
        entry = await fetchAuditLogEntry(
            guild,
            AuditLogEvent.MemberBanAdd,
            member.id
        );

        if (entry) {
            return {
                type: 'ban',
                executor: entry.executor,
                reason: entry.reason
            };
        }

        // Just left
        return {
            type: 'leave',
            executor: null,
            reason: null
        };
    },

    async getBanExecutor(guild, userId) {
        const entry = await fetchAuditLogEntry(
            guild,
            AuditLogEvent.MemberBanAdd,
            userId
        );

        return entry?.executor || null;
    },

    async getUnbanExecutor(guild, userId) {
        const entry = await fetchAuditLogEntry(
            guild,
            AuditLogEvent.MemberBanRemove,
            userId
        );

        return entry?.executor || null;
    },

    async getMessageDeleteExecutor(guild, channelId, authorId) {
        const entry = await fetchAuditLogEntry(
            guild,
            AuditLogEvent.MessageDelete
        );

        if (entry && entry.extra?.channel?.id === channelId) {
            // Check if deleted by someone else
            if (entry.executor?.id !== authorId) {
                return entry.executor;
            }
        }

        return null; // Self-delete or unknown
    },

    async getMessageBulkDeleteExecutor(guild, channelId) {
        const entry = await fetchAuditLogEntry(
            guild,
            AuditLogEvent.MessageBulkDelete
        );

        if (entry && entry.extra?.channel?.id === channelId) {
            return entry.executor;
        }

        return null;
    },

    async getRoleExecutor(guild, roleId, action) {
        const auditAction = action === 'create' 
            ? AuditLogEvent.RoleCreate
            : action === 'delete'
            ? AuditLogEvent.RoleDelete
            : AuditLogEvent.RoleUpdate;

        const entry = await fetchAuditLogEntry(
            guild,
            auditAction,
            roleId
        );

        return entry?.executor || null;
    },

    async getChannelExecutor(guild, channelId, action) {
        const auditAction = action === 'create'
            ? AuditLogEvent.ChannelCreate
            : action === 'delete'
            ? AuditLogEvent.ChannelDelete
            : AuditLogEvent.ChannelUpdate;

        const entry = await fetchAuditLogEntry(
            guild,
            auditAction,
            channelId
        );

        return entry?.executor || null;
    },

    async getEmojiExecutor(guild, emojiId, action) {
        const auditAction = action === 'create'
            ? AuditLogEvent.EmojiCreate
            : AuditLogEvent.EmojiDelete;

        const entry = await fetchAuditLogEntry(
            guild,
            auditAction,
            emojiId
        );

        return entry?.executor || null;
    },

    async getTimeoutExecutor(guild, memberId) {
        const entry = await fetchAuditLogEntry(
            guild,
            AuditLogEvent.MemberUpdate,
            memberId
        );

        if (entry && entry.changes?.some(c => c.key === 'communication_disabled_until')) {
            return entry.executor;
        }

        return null;
    },

    async getGuildUpdateExecutor(guild) {
        const entry = await fetchAuditLogEntry(
            guild,
            AuditLogEvent.GuildUpdate,
            guild.id
        );

        return entry?.executor || null;
    }
};

module.exports = auditFetcher;
