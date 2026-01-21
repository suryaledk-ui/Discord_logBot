const { AttachmentBuilder } = require('discord.js');
const { activityCards } = require('../../graphics/activityCard');
const queries = require('../../database/queries');
const logger = require('../../utils/logger');

module.exports = {
    name: 'messageUpdate',
    
    async execute(oldMessage, newMessage, client) {
        // Skip DMs and bots
        if (!newMessage.guild) return;
        if (newMessage.author?.bot) return;

        // Skip if content didn't change (embed updates, etc.)
        let oldContent = oldMessage.content;
        const newContent = newMessage.content;

        // Handle partials
        if (oldMessage.partial) {
            const stored = await queries.getMessage(oldMessage.id);
            if (stored) {
                oldContent = stored.content;
            }
        }

        // Skip if no actual content change
        if (oldContent === newContent) return;
        if (!oldContent && !newContent) return;

        logger.event('messageUpdate', newMessage.guild.name, `by ${newMessage.author?.username || 'unknown'}`);

        try {
            // Generate visual card
            const imageBuffer = await activityCards.messageEdit({
                user: newMessage.author,
                channel: newMessage.channel,
                oldContent: oldContent || '[Content not cached]',
                newContent: newContent || '[Empty message]'
            });

            const attachment = new AttachmentBuilder(imageBuffer, {
                name: 'message-edit.png'
            });

            await client.channelManager.sendToActivity(newMessage.guild, {
                files: [attachment]
            });

            // Log to database
            await queries.logEditedMessage({
                messageId: newMessage.id,
                guildId: newMessage.guild.id,
                channelId: newMessage.channel.id,
                userId: newMessage.author?.id,
                oldContent: oldContent,
                newContent: newContent
            });

            // Update stored message
            await queries.saveMessage({
                id: newMessage.id,
                guildId: newMessage.guild.id,
                channelId: newMessage.channel.id,
                userId: newMessage.author?.id,
                content: newContent,
                attachments: newMessage.attachments.map(a => ({
                    name: a.name,
                    url: a.url
                }))
            });

            // Update stats
            if (newMessage.author?.id) {
                await queries.incrementActivity(newMessage.guild.id, newMessage.author.id, 'messages_edited');
            }
        } catch (error) {
            logger.error('Error handling messageUpdate:', error);
        }
    }
};
