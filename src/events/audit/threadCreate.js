const { AttachmentBuilder } = require('discord.js');
const { auditCards } = require('../../graphics/auditCard');
const queries = require('../../database/queries');
const logger = require('../../utils/logger');

module.exports = {
    name: 'threadCreate',
    
    async execute(thread, newlyCreated, client) {
        if (!newlyCreated) return;
        if (!thread.guild) return;

        logger.event('threadCreate', thread.guild.name, thread.name);

        try {
            // Generate visual card
            const imageBuffer = await auditCards.threadCreate(thread, thread.ownerId ? { id: thread.ownerId } : null);
            const attachment = new AttachmentBuilder(imageBuffer, {
                name: 'thread-create.png'
            });

            await client.channelManager.sendToAudit(thread.guild, {
                files: [attachment]
            });

            // Log to database
            await queries.logAuditEvent({
                guildId: thread.guild.id,
                eventType: 'threadCreate',
                targetId: thread.id,
                executorId: thread.ownerId,
                details: {
                    name: thread.name,
                    parent: thread.parent?.name
                }
            });
        } catch (error) {
            logger.error('Error handling threadCreate:', error);
        }
    }
};
