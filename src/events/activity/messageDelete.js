const { AttachmentBuilder } = require('discord.js');
const { activityCards } = require('../../graphics/activityCard');
const auditFetcher = require('../../services/auditFetcher');
const queries = require('../../database/queries');
const logger = require('../../utils/logger');

module.exports = {
    name: 'messageDelete',
    
    async execute(message, client) {
        // Skip DMs and partials without content
        if (!message.guild) return;
        
        // Skip bot messages
        if (message.author?.bot) return;

        // Get stored message data if partial
        let content = message.content;
        let attachments = [];
        let author = message.author;

        if (message.partial || !content) {
            // Try to get from database
            const stored = await queries.getMessage(message.id);
            if (stored) {
                content = stored.content;
                attachments = JSON.parse(stored.attachments || '[]');
                if (!author) {
                    author = { id: stored.user_id };
                }
            }
        } else {
            attachments = message.attachments.map(a => ({
                name: a.name,
                url: a.url
            }));
        }

        // Skip if no content to log
        if (!content && attachments.length === 0) return;

        logger.event('messageDelete', message.guild.name, `by ${author?.username || 'unknown'}`);

        try {
            // Check who deleted the message
            const deletedBy = await auditFetcher.getMessageDeleteExecutor(
                message.guild,
                message.channel.id,
                author?.id
            );

            // Fetch full user object if we only have ID
            let user = author;
            if (author && !author.username) {
                try {
                    user = await client.users.fetch(author.id);
                } catch {
                    user = { id: author.id, username: 'Unknown User', discriminator: '0' };
                }
            }

            // Generate visual card
            const imageBuffer = await activityCards.messageDelete({
                user: user,
                channel: message.channel,
                content: content,
                attachments: attachments
            });

            const attachment = new AttachmentBuilder(imageBuffer, {
                name: 'message-delete.png'
            });

            await client.channelManager.sendToActivity(message.guild, {
                files: [attachment]
            });

            // Log to database
            await queries.logDeletedMessage({
                messageId: message.id,
                guildId: message.guild.id,
                channelId: message.channel.id,
                userId: author?.id,
                content: content,
                attachments: attachments,
                deletedBy: deletedBy?.id
            });

            // Update stats
            if (author?.id) {
                await queries.incrementActivity(message.guild.id, author.id, 'messages_deleted');
            }

            // Remove from messages table
            await queries.deleteMessage(message.id);
        } catch (error) {
            logger.error('Error handling messageDelete:', error);
        }
    }
};
