const { AttachmentBuilder } = require('discord.js');
const { auditCards } = require('../../graphics/auditCard');
const auditFetcher = require('../../services/auditFetcher');
const queries = require('../../database/queries');
const logger = require('../../utils/logger');

module.exports = {
    name: 'roleUpdate',
    
    async execute(oldRole, newRole, client) {
        // Skip managed roles
        if (newRole.managed) return;

        // Skip if nothing visible changed
        if (oldRole.name === newRole.name && 
            oldRole.hexColor === newRole.hexColor &&
            oldRole.permissions.bitfield === newRole.permissions.bitfield) {
            return;
        }

        logger.event('roleUpdate', newRole.guild.name, newRole.name);

        try {
            // Get executor from audit log
            const executor = await auditFetcher.getRoleExecutor(newRole.guild, newRole.id, 'update');

            // Generate visual card
            const imageBuffer = await auditCards.roleUpdate(oldRole, newRole, executor);
            const attachment = new AttachmentBuilder(imageBuffer, {
                name: 'role-update.png'
            });

            await client.channelManager.sendToAudit(newRole.guild, {
                files: [attachment]
            });

            // Log to database
            await queries.logAuditEvent({
                guildId: newRole.guild.id,
                eventType: 'roleUpdate',
                targetId: newRole.id,
                executorId: executor?.id,
                details: {
                    oldName: oldRole.name,
                    newName: newRole.name,
                    oldColor: oldRole.hexColor,
                    newColor: newRole.hexColor
                }
            });
        } catch (error) {
            logger.error('Error handling roleUpdate:', error);
        }
    }
};
