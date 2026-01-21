const { AttachmentBuilder } = require('discord.js');
const { auditCards } = require('../../graphics/auditCard');
const auditFetcher = require('../../services/auditFetcher');
const queries = require('../../database/queries');
const logger = require('../../utils/logger');

module.exports = {
    name: 'guildBanAdd',
    
    async execute(ban, client) {
        if (ban.user.bot) return;

        logger.event('guildBanAdd', ban.guild.name, ban.user.tag);

        try {
            // Get executor from audit log
            const executor = await auditFetcher.getBanExecutor(ban.guild, ban.user.id);

            // Generate visual card
            const imageBuffer = await auditCards.memberBan(ban, executor);
            const attachment = new AttachmentBuilder(imageBuffer, {
                name: 'member-ban.png'
            });

            await client.channelManager.sendToAudit(ban.guild, {
                files: [attachment]
            });

            // Log to database
            await queries.logAuditEvent({
                guildId: ban.guild.id,
                eventType: 'memberBan',
                targetId: ban.user.id,
                executorId: executor?.id,
                details: {
                    username: ban.user.username,
                    reason: ban.reason
                }
            });
        } catch (error) {
            logger.error('Error handling guildBanAdd:', error);
        }
    }
};
