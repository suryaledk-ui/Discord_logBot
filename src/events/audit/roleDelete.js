const { AttachmentBuilder } = require('discord.js');
const { auditCards } = require('../../graphics/auditCard');
const auditFetcher = require('../../services/auditFetcher');
const queries = require('../../database/queries');
const logger = require('../../utils/logger');

module.exports = {
    name: 'roleDelete',
    
    async execute(role, client) {
        // Skip managed roles
        if (role.managed) return;

        logger.event('roleDelete', role.guild.name, role.name);

        try {
            // Get executor from audit log
            const executor = await auditFetcher.getRoleExecutor(role.guild, role.id, 'delete');

            // Generate visual card
            const imageBuffer = await auditCards.roleDelete(role, executor);
            const attachment = new AttachmentBuilder(imageBuffer, {
                name: 'role-delete.png'
            });

            await client.channelManager.sendToAudit(role.guild, {
                files: [attachment]
            });

            // Log to database
            await queries.logAuditEvent({
                guildId: role.guild.id,
                eventType: 'roleDelete',
                targetId: role.id,
                executorId: executor?.id,
                details: {
                    name: role.name
                }
            });
        } catch (error) {
            logger.error('Error handling roleDelete:', error);
        }
    }
};
