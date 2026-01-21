const { AttachmentBuilder } = require('discord.js');
const { activityCards } = require('../../graphics/activityCard');
const auditFetcher = require('../../services/auditFetcher');
const queries = require('../../database/queries');
const logger = require('../../utils/logger');

module.exports = {
    name: 'messageDeleteBulk',
    
    async execute(messages, channel, client) {
        if (!channel.guild) return;

        const messageArray = [...messages.values()];
        const count = messageArray.length;

        logger.event('messageDeleteBulk', channel.guild.name, `${count} messages in #${channel.name}`);

        try {
            // Get executor
            const executor = await auditFetcher.getMessageBulkDeleteExecutor(channel.guild, channel.id);

            // Get sample of deleted messages
            const samples = messageArray
                .filter(m => m.content)
                .slice(0, 5)
                .map(m => m.content);

            // Generate visual card
            const imageBuffer = await activityCards.messageBulkDelete({
                count: count,
                channel: channel,
                sample: samples[0],
                executor: executor
            });

            const attachment = new AttachmentBuilder(imageBuffer, {
                name: 'bulk-delete.png'
            });

            await client.channelManager.sendToActivity(channel.guild, {
                files: [attachment]
            });

            // Log each message to database
            for (const msg of messageArray) {
                if (msg.author?.bot) continue;

                await queries.logDeletedMessage({
                    messageId: msg.id,
                    guildId: channel.guild.id,
                    channelId: channel.id,
                    userId: msg.author?.id,
                    content: msg.content,
                    attachments: msg.attachments?.map(a => ({ name: a.name, url: a.url })) || [],
                    deletedBy: executor?.id
                });

                // Remove from messages table
                await queries.deleteMessage(msg.id);
            }

            // Log audit event
            await queries.logAuditEvent({
                guildId: channel.guild.id,
                eventType: 'messageBulkDelete',
                targetId: channel.id,
                executorId: executor?.id,
                details: {
                    count: count,
                    channelName: channel.name
                }
            });
        } catch (error) {
            logger.error('Error handling messageDeleteBulk:', error);
        }
    }
};
