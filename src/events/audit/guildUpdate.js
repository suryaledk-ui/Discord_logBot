const { AttachmentBuilder } = require('discord.js');
const { auditCards } = require('../../graphics/auditCard');
const auditFetcher = require('../../services/auditFetcher');
const queries = require('../../database/queries');
const logger = require('../../utils/logger');

module.exports = {
    name: 'guildUpdate',
    
    async execute(oldGuild, newGuild, client) {
        // Skip if nothing visible changed
        if (oldGuild.name === newGuild.name && 
            oldGuild.icon === newGuild.icon &&
            oldGuild.banner === newGuild.banner &&
            oldGuild.description === newGuild.description) {
            return;
        }

        logger.event('guildUpdate', newGuild.name);

        try {
            // Get executor from audit log
            const executor = await auditFetcher.getGuildUpdateExecutor(newGuild);

            // Generate visual card
            const imageBuffer = await auditCards.serverUpdate(oldGuild, newGuild, executor);
            const attachment = new AttachmentBuilder(imageBuffer, {
                name: 'server-update.png'
            });

            await client.channelManager.sendToAudit(newGuild, {
                files: [attachment]
            });

            // Log to database
            await queries.logAuditEvent({
                guildId: newGuild.id,
                eventType: 'guildUpdate',
                targetId: newGuild.id,
                executorId: executor?.id,
                details: {
                    oldName: oldGuild.name,
                    newName: newGuild.name,
                    iconChanged: oldGuild.icon !== newGuild.icon,
                    bannerChanged: oldGuild.banner !== newGuild.banner
                }
            });
        } catch (error) {
            logger.error('Error handling guildUpdate:', error);
        }
    }
};
