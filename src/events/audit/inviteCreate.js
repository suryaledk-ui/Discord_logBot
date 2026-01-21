const { AttachmentBuilder } = require('discord.js');
const { auditCards } = require('../../graphics/auditCard');
const queries = require('../../database/queries');
const logger = require('../../utils/logger');

module.exports = {
    name: 'inviteCreate',
    
    async execute(invite, client) {
        if (!invite.guild) return;

        logger.event('inviteCreate', invite.guild.name, invite.code);

        try {
            // Generate visual card
            const imageBuffer = await auditCards.inviteCreate(invite);
            const attachment = new AttachmentBuilder(imageBuffer, {
                name: 'invite-create.png'
            });

            await client.channelManager.sendToAudit(invite.guild, {
                files: [attachment]
            });

            // Log to database
            await queries.logAuditEvent({
                guildId: invite.guild.id,
                eventType: 'inviteCreate',
                targetId: invite.code,
                executorId: invite.inviter?.id,
                details: {
                    code: invite.code,
                    channel: invite.channel?.name,
                    maxUses: invite.maxUses,
                    expiresAt: invite.expiresAt?.toISOString()
                }
            });
        } catch (error) {
            logger.error('Error handling inviteCreate:', error);
        }
    }
};
