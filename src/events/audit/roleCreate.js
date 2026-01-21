const { AttachmentBuilder } = require('discord.js');
const { auditCards } = require('../../graphics/auditCard');
const auditFetcher = require('../../services/auditFetcher');
const queries = require('../../database/queries');
const logger = require('../../utils/logger');

module.exports = {
    name: 'roleCreate',
    
    async execute(role, client) {
        // Skip managed roles (bot roles, integration roles)
        if (role.managed) return;

        logger.event('roleCreate', role.guild.name, role.name);

        try {
            // Get executor from audit log
            const executor = await auditFetcher.getRoleExecutor(role.guild, role.id, 'create');

            // Generate visual card
            const imageBuffer = await auditCards.roleCreate(role, executor);
            const attachment = new AttachmentBuilder(imageBuffer, {
                name: 'role-create.png'
            });

            await client.channelManager.sendToAudit(role.guild, {
                files: [attachment]
            });

            // Log to database
            await queries.logAuditEvent({
                guildId: role.guild.id,
                eventType: 'roleCreate',
                targetId: role.id,
                executorId: executor?.id,
                details: {
                    name: role.name,
                    color: role.hexColor
                }
            });
        } catch (error) {
            logger.error('Error handling roleCreate:', error);
        }
    }
};
