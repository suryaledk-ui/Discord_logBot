const { AttachmentBuilder } = require('discord.js');
const { activityCards } = require('../../graphics/activityCard');
const queries = require('../../database/queries');
const logger = require('../../utils/logger');

module.exports = {
    name: 'messageReactionAdd',
    
    async execute(reaction, user, client) {
        // Handle partials
        if (reaction.partial) {
            try {
                await reaction.fetch();
            } catch {
                return;
            }
        }

        // Skip bots and DMs
        if (user.bot) return;
        if (!reaction.message.guild) return;

        const guild = reaction.message.guild;
        const emoji = reaction.emoji.toString();

        logger.event('reactionAdd', guild.name, `${user.username} added ${emoji}`);

        try {
            // Log emoji usage
            await queries.logEmojiUsage({
                guildId: guild.id,
                userId: user.id,
                emoji: emoji,
                messageId: reaction.message.id
            });

            // Increment reaction count
            await queries.incrementActivity(guild.id, user.id, 'reactions_added');

            // Generate visual card (optional - can be noisy)
            // Uncomment if you want to log every reaction
            /*
            const imageBuffer = await activityCards.reactionAdd({
                user: user,
                channel: reaction.message.channel,
                emoji: emoji
            });

            const attachment = new AttachmentBuilder(imageBuffer, {
                name: 'reaction-add.png'
            });

            await client.channelManager.sendToActivity(guild, {
                files: [attachment]
            });
            */
        } catch (error) {
            logger.error('Error handling messageReactionAdd:', error);
        }
    }
};
