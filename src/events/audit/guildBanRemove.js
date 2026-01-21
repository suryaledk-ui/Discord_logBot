const { AttachmentBuilder } = require('discord.js');
const { auditCards } = require('../../graphics/auditCard');
const auditFetcher = require('../../services/auditFetcher');
const queries = require('../../database/queries');
const logger = require('../../utils/logger');

module.exports = {
    name: 'guildBanRemove',
    
    async execute(ban, client) {
        logger.event('guildBanRemove', ban.guild.name, ban.user.tag);

        try {
            // Get executor from audit log
            const executor = await auditFetcher.getUnbanExecutor(ban.guild, ban.user.id);

            // Generate visual card
            const imageBuffer = await auditCards.memberUnban(ban, executor);
            const attachment = new AttachmentBuilder(imageBuffer, {
                name: 'member-unban.png'
            });

            await client.channelManager.sendToAudit(ban.guild, {
                files: [attachment]
            });

            // Log to database
            await queries.logAuditEvent({
                guildId: ban.guild.id,
                eventType: 'memberUnban',
                targetId: ban.user.id,
                executorId: executor?.id,
                details: {
                    username: ban.user.username
                }
            });
        } catch (error) {
            logger.error('Error handling guildBanRemove:', error);
        }
    }
};
