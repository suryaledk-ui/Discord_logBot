const { AttachmentBuilder } = require('discord.js');
const { auditCards } = require('../../graphics/auditCard');
const auditFetcher = require('../../services/auditFetcher');
const queries = require('../../database/queries');
const logger = require('../../utils/logger');

module.exports = {
    name: 'emojiCreate',
    
    async execute(emoji, client) {
        logger.event('emojiCreate', emoji.guild.name, emoji.name);

        try {
            // Get executor from audit log
            const executor = await auditFetcher.getEmojiExecutor(emoji.guild, emoji.id, 'create');

            // Generate visual card
            const imageBuffer = await auditCards.emojiCreate(emoji, executor);
            const attachment = new AttachmentBuilder(imageBuffer, {
                name: 'emoji-create.png'
            });

            await client.channelManager.sendToAudit(emoji.guild, {
                files: [attachment]
            });

            // Log to database
            await queries.logAuditEvent({
                guildId: emoji.guild.id,
                eventType: 'emojiCreate',
                targetId: emoji.id,
                executorId: executor?.id,
                details: {
                    name: emoji.name,
                    animated: emoji.animated
                }
            });
        } catch (error) {
            logger.error('Error handling emojiCreate:', error);
        }
    }
};
