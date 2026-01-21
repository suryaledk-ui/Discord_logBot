const { AttachmentBuilder } = require('discord.js');
const { auditCards } = require('../../graphics/auditCard');
const auditFetcher = require('../../services/auditFetcher');
const queries = require('../../database/queries');
const logger = require('../../utils/logger');

module.exports = {
    name: 'emojiDelete',
    
    async execute(emoji, client) {
        logger.event('emojiDelete', emoji.guild.name, emoji.name);

        try {
            // Get executor from audit log
            const executor = await auditFetcher.getEmojiExecutor(emoji.guild, emoji.id, 'delete');

            // Generate visual card
            const imageBuffer = await auditCards.emojiDelete(emoji, executor);
            const attachment = new AttachmentBuilder(imageBuffer, {
                name: 'emoji-delete.png'
            });

            await client.channelManager.sendToAudit(emoji.guild, {
                files: [attachment]
            });

            // Log to database
            await queries.logAuditEvent({
                guildId: emoji.guild.id,
                eventType: 'emojiDelete',
                targetId: emoji.id,
                executorId: executor?.id,
                details: {
                    name: emoji.name
                }
            });
        } catch (error) {
            logger.error('Error handling emojiDelete:', error);
        }
    }
};
