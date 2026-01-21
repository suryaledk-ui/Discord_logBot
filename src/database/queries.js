const { runQuery, getAll, getOne } = require('./db');

const queries = {
    async getGuildConfig(guildId) {
        return await getOne('SELECT * FROM guild_config WHERE guild_id = ?', [guildId]);
    },

    async upsertGuildConfig(guildId, config) {
        const existing = await getOne('SELECT guild_id FROM guild_config WHERE guild_id = ?', [guildId]);
        
        if (existing) {
            return await runQuery(`
                UPDATE guild_config SET
                    audit_channel_id = ?, activity_channel_id = ?, summary_channel_id = ?,
                    category_id = ?, boss_role_id = ?, timezone = ?, updated_at = CURRENT_TIMESTAMP
                WHERE guild_id = ?
            `, [
                config.auditChannelId, config.activityChannelId, config.summaryChannelId,
                config.categoryId, config.bossRoleId, config.timezone || 'Asia/Kolkata', guildId
            ]);
        } else {
            return await runQuery(`
                INSERT INTO guild_config (guild_id, audit_channel_id, activity_channel_id, summary_channel_id, category_id, boss_role_id, timezone)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            `, [
                guildId, config.auditChannelId, config.activityChannelId, config.summaryChannelId,
                config.categoryId, config.bossRoleId, config.timezone || 'Asia/Kolkata'
            ]);
        }
    },

    async saveMessage(message) {
        return await runQuery(`
            INSERT OR REPLACE INTO messages (id, guild_id, channel_id, user_id, content, attachments, created_at)
            VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        `, [message.id, message.guildId, message.channelId, message.userId, message.content, JSON.stringify(message.attachments || [])]);
    },

    async getMessage(messageId) {
        return await getOne('SELECT * FROM messages WHERE id = ?', [messageId]);
    },

    async deleteMessage(messageId) {
        return await runQuery('DELETE FROM messages WHERE id = ?', [messageId]);
    },

    async logDeletedMessage(data) {
        return await runQuery(`
            INSERT INTO deleted_messages (message_id, guild_id, channel_id, user_id, content, attachments, deleted_by, deleted_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        `, [data.messageId, data.guildId, data.channelId, data.userId, data.content, JSON.stringify(data.attachments || []), data.deletedBy]);
    },

    async getDeletedMessages(guildId, limit = 50) {
        return await getAll(`
            SELECT * FROM deleted_messages 
            WHERE guild_id = ? 
            ORDER BY deleted_at DESC 
            LIMIT ?
        `, [guildId, limit]);
    },

    async logEditedMessage(data) {
        return await runQuery(`
            INSERT INTO edited_messages (message_id, guild_id, channel_id, user_id, old_content, new_content, edited_at)
            VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        `, [data.messageId, data.guildId, data.channelId, data.userId, data.oldContent, data.newContent]);
    },

    async startVoiceSession(data) {
        return await runQuery(`
            INSERT INTO vc_sessions (guild_id, user_id, channel_id, joined_at)
            VALUES (?, ?, ?, CURRENT_TIMESTAMP)
        `, [data.guildId, data.userId, data.channelId]);
    },

    async endVoiceSession(userId, guildId) {
        const session = await getOne(`
            SELECT id, joined_at FROM vc_sessions 
            WHERE user_id = ? AND guild_id = ? AND left_at IS NULL
            ORDER BY joined_at DESC LIMIT 1
        `, [userId, guildId]);

        if (session) {
            await runQuery(`
                UPDATE vc_sessions 
                SET left_at = CURRENT_TIMESTAMP,
                    duration_seconds = CAST((julianday(CURRENT_TIMESTAMP) - julianday(joined_at)) * 86400 AS INTEGER)
                WHERE id = ?
            `, [session.id]);
            
            return await getOne('SELECT * FROM vc_sessions WHERE id = ?', [session.id]);
        }
        return null;
    },

    async getActiveVoiceSession(userId, guildId) {
        return await getOne(`
            SELECT * FROM vc_sessions 
            WHERE user_id = ? AND guild_id = ? AND left_at IS NULL
            ORDER BY joined_at DESC LIMIT 1
        `, [userId, guildId]);
    },

    async updateVoiceChannel(userId, guildId, newChannelId) {
        const session = await this.endVoiceSession(userId, guildId);
        if (newChannelId) {
            await this.startVoiceSession({ guildId, userId, channelId: newChannelId });
        }
        return session;
    },

    async logEmojiUsage(data) {
        return await runQuery(`
            INSERT INTO emoji_usage (guild_id, user_id, emoji, message_id, used_at)
            VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
        `, [data.guildId, data.userId, data.emoji, data.messageId]);
    },

    async incrementActivity(guildId, userId, field, amount = 1) {
        const today = new Date().toISOString().split('T')[0];
        return await runQuery(`
            INSERT INTO member_activity (guild_id, user_id, date, ${field})
            VALUES (?, ?, ?, ?)
            ON CONFLICT(guild_id, user_id, date) DO UPDATE SET
                ${field} = ${field} + excluded.${field}
        `, [guildId, userId, today, amount]);
    },

    async addVCTime(guildId, userId, seconds) {
        const today = new Date().toISOString().split('T')[0];
        return await runQuery(`
            INSERT INTO member_activity (guild_id, user_id, date, vc_seconds)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(guild_id, user_id, date) DO UPDATE SET
                vc_seconds = vc_seconds + excluded.vc_seconds
        `, [guildId, userId, today, seconds]);
    },

    async logAuditEvent(data) {
        return await runQuery(`
            INSERT INTO audit_events (guild_id, event_type, target_id, executor_id, details, created_at)
            VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        `, [data.guildId, data.eventType, data.targetId, data.executorId, JSON.stringify(data.details || {})]);
    },

    async getDailyStats(guildId, date) {
        return await getOne(`
            SELECT * FROM daily_stats WHERE guild_id = ? AND date = ?
        `, [guildId, date]);
    },

    async saveDailyStats(guildId, date, stats) {
        return await runQuery(`
            INSERT OR REPLACE INTO daily_stats (guild_id, date, stats_json, created_at)
            VALUES (?, ?, ?, CURRENT_TIMESTAMP)
        `, [guildId, date, JSON.stringify(stats)]);
    },

    async getStatsForDate(guildId, date) {
        const messageStats = await getAll(`
            SELECT user_id, 
                   SUM(messages_sent) as messages_sent,
                   SUM(messages_deleted) as messages_deleted,
                   SUM(messages_edited) as messages_edited,
                   SUM(reactions_added) as reactions_added
            FROM member_activity 
            WHERE guild_id = ? AND date = ?
            GROUP BY user_id
            ORDER BY messages_sent DESC
        `, [guildId, date]);

        const vcStats = await getAll(`
            SELECT user_id, SUM(duration_seconds) as total_seconds
            FROM vc_sessions 
            WHERE guild_id = ? AND DATE(joined_at) = ?
            GROUP BY user_id
            ORDER BY total_seconds DESC
        `, [guildId, date]);

        const emojiStats = await getAll(`
            SELECT emoji, COUNT(*) as count
            FROM emoji_usage 
            WHERE guild_id = ? AND DATE(used_at) = ?
            GROUP BY emoji
            ORDER BY count DESC
            LIMIT 10
        `, [guildId, date]);

        const totals = await getOne(`
            SELECT 
                SUM(messages_sent) as total_messages,
                SUM(messages_deleted) as total_deleted,
                SUM(messages_edited) as total_edited,
                SUM(reactions_added) as total_reactions,
                SUM(vc_seconds) as total_vc_seconds
            FROM member_activity 
            WHERE guild_id = ? AND date = ?
        `, [guildId, date]);

        const auditCounts = await getAll(`
            SELECT event_type, COUNT(*) as count
            FROM audit_events 
            WHERE guild_id = ? AND DATE(created_at) = ?
            GROUP BY event_type
        `, [guildId, date]);

        return {
            messageStats,
            vcStats,
            emojiStats,
            totals: totals || {},
            auditCounts
        };
    },

    async cleanupOldData(days) {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - days);
        const cutoff = cutoffDate.toISOString();
        const cutoffDateOnly = cutoffDate.toISOString().split('T')[0];

        const results = {
            messages: (await runQuery('DELETE FROM messages WHERE created_at < ?', [cutoff])).changes,
            deletedMessages: (await runQuery('DELETE FROM deleted_messages WHERE deleted_at < ?', [cutoff])).changes,
            editedMessages: (await runQuery('DELETE FROM edited_messages WHERE edited_at < ?', [cutoff])).changes,
            vcSessions: (await runQuery('DELETE FROM vc_sessions WHERE joined_at < ?', [cutoff])).changes,
            emojiUsage: (await runQuery('DELETE FROM emoji_usage WHERE used_at < ?', [cutoff])).changes,
            auditEvents: (await runQuery('DELETE FROM audit_events WHERE created_at < ?', [cutoff])).changes,
            memberActivity: (await runQuery('DELETE FROM member_activity WHERE date < ?', [cutoffDateOnly])).changes,
        };

        console.log(`[Cleanup] Removed old data:`, results);
        return results;
    },

    async getAllGuilds() {
        return await getAll('SELECT DISTINCT guild_id FROM guild_config');
    }
};

module.exports = queries;
