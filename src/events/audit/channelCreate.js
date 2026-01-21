const { AttachmentBuilder, ChannelType } = require('discord.js');
const { auditCards } = require('../../graphics/auditCard');
const auditFetcher = require('../../services/auditFetcher');
const queries = require('../../database/queries');
const logger = require('../../utils/logger');
const config = require('../../config');

module.exports = {
    name: 'channelCreate',
    
    async execute(channel, client) {
        // Skip DMs and threads
        if (!channel.guild) return;
        if (channel.type === ChannelType.PublicThread || channel.type === ChannelType.PrivateThread) return;

        // Skip our own log channels
        const channelNames = Object.values(config.channels);
        if (channelNames.includes(channel.name)) return;

        logger.event('channelCreate', channel.guild.name, channel.name);

        try {
            // Get executor from audit log
            const executor = await auditFetcher.getChannelExecutor(channel.guild, channel.id, 'create');

            // Generate visual card
            const imageBuffer = await auditCards.channelCreate(channel, executor);
            const attachment = new AttachmentBuilder(imageBuffer, {
                name: 'channel-create.png'
            });

            await client.channelManager.sendToAudit(channel.guild, {
                files: [attachment]
            });

            // Log to database
            await queries.logAuditEvent({
                guildId: channel.guild.id,
                eventType: 'channelCreate',
                targetId: channel.id,
                executorId: executor?.id,
                details: {
                    name: channel.name,
                    type: channel.type,
                    category: channel.parent?.name
                }
            });
        } catch (error) {
            logger.error('Error handling channelCreate:', error);
        }
    }
};
