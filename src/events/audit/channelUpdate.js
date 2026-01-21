const { AttachmentBuilder, ChannelType } = require('discord.js');
const { auditCards } = require('../../graphics/auditCard');
const auditFetcher = require('../../services/auditFetcher');
const queries = require('../../database/queries');
const logger = require('../../utils/logger');

module.exports = {
    name: 'channelUpdate',
    
    async execute(oldChannel, newChannel, client) {
        // Skip DMs and threads
        if (!newChannel.guild) return;
        if (newChannel.type === ChannelType.PublicThread || newChannel.type === ChannelType.PrivateThread) return;

        // Skip if nothing visible changed
        if (oldChannel.name === newChannel.name && 
            oldChannel.topic === newChannel.topic &&
            oldChannel.nsfw === newChannel.nsfw &&
            oldChannel.parentId === newChannel.parentId) {
            return;
        }

        logger.event('channelUpdate', newChannel.guild.name, newChannel.name);

        try {
            // Get executor from audit log
            const executor = await auditFetcher.getChannelExecutor(newChannel.guild, newChannel.id, 'update');

            // Generate visual card
            const imageBuffer = await auditCards.channelUpdate(oldChannel, newChannel, executor);
            const attachment = new AttachmentBuilder(imageBuffer, {
                name: 'channel-update.png'
            });

            await client.channelManager.sendToAudit(newChannel.guild, {
                files: [attachment]
            });

            // Log to database
            await queries.logAuditEvent({
                guildId: newChannel.guild.id,
                eventType: 'channelUpdate',
                targetId: newChannel.id,
                executorId: executor?.id,
                details: {
                    oldName: oldChannel.name,
                    newName: newChannel.name,
                    oldTopic: oldChannel.topic,
                    newTopic: newChannel.topic
                }
            });
        } catch (error) {
            logger.error('Error handling channelUpdate:', error);
        }
    }
};
