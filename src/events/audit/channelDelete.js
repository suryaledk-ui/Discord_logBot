const { AttachmentBuilder, ChannelType } = require('discord.js');
const { auditCards } = require('../../graphics/auditCard');
const auditFetcher = require('../../services/auditFetcher');
const queries = require('../../database/queries');
const logger = require('../../utils/logger');

module.exports = {
    name: 'channelDelete',
    
    async execute(channel, client) {
        // Skip DMs and threads
        if (!channel.guild) return;
        if (channel.type === ChannelType.PublicThread || channel.type === ChannelType.PrivateThread) return;

        logger.event('channelDelete', channel.guild.name, channel.name);

        try {
            // Get executor from audit log
            const executor = await auditFetcher.getChannelExecutor(channel.guild, channel.id, 'delete');

            // Generate visual card
            const imageBuffer = await auditCards.channelDelete(channel, executor);
            const attachment = new AttachmentBuilder(imageBuffer, {
                name: 'channel-delete.png'
            });

            await client.channelManager.sendToAudit(channel.guild, {
                files: [attachment]
            });

            // Log to database
            await queries.logAuditEvent({
                guildId: channel.guild.id,
                eventType: 'channelDelete',
                targetId: channel.id,
                executorId: executor?.id,
                details: {
                    name: channel.name,
                    type: channel.type
                }
            });
        } catch (error) {
            logger.error('Error handling channelDelete:', error);
        }
    }
};
