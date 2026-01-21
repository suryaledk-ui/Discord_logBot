const queries = require('../../database/queries');
const logger = require('../../utils/logger');

module.exports = {
    name: 'messageCreate',
    
    async execute(message, client) {
        // Skip DMs, bots, and system messages
        if (!message.guild) return;
        if (message.author.bot) return;
        if (message.system) return;

        try {
            // Save message to database for tracking
            await queries.saveMessage({
                id: message.id,
                guildId: message.guild.id,
                channelId: message.channel.id,
                userId: message.author.id,
                content: message.content,
                attachments: message.attachments.map(a => ({
                    name: a.name,
                    url: a.url,
                    contentType: a.contentType
                }))
            });

            // Increment message count for daily stats
            await queries.incrementActivity(message.guild.id, message.author.id, 'messages_sent');

            // Track emoji usage in message
            const emojiRegex = /<a?:(\w+):(\d+)>|(\p{Emoji_Presentation}|\p{Emoji}\uFE0F)/gu;
            const emojis = message.content.match(emojiRegex);
            
            if (emojis) {
                for (const emoji of emojis) {
                    await queries.logEmojiUsage({
                        guildId: message.guild.id,
                        userId: message.author.id,
                        emoji: emoji,
                        messageId: message.id
                    });
                }
            }
        } catch (error) {
            logger.error('Error handling messageCreate:', error);
        }
    }
};
