const { AttachmentBuilder } = require('discord.js');
const { auditCards } = require('../../graphics/auditCard');
const auditFetcher = require('../../services/auditFetcher');
const queries = require('../../database/queries');
const logger = require('../../utils/logger');

module.exports = {
    name: 'guildMemberRemove',
    
    async execute(member, client) {
        if (member.user.bot) return;

        logger.event('guildMemberRemove', member.guild.name, member.user.tag);

        try {
            // Check if this was a kick (ban is handled separately)
            const removeInfo = await auditFetcher.getMemberRemoveExecutor(member.guild, member);

            let imageBuffer;
            let eventType;

            if (removeInfo.type === 'kick') {
                imageBuffer = await auditCards.memberKick(member, removeInfo.reason, removeInfo.executor);
                eventType = 'memberKick';
            } else if (removeInfo.type === 'leave') {
                imageBuffer = await auditCards.memberLeave(member);
                eventType = 'memberLeave';
            } else {
                // Ban case - skip as it's handled by guildBanAdd
                return;
            }

            const attachment = new AttachmentBuilder(imageBuffer, {
                name: `member-${eventType}.png`
            });

            await client.channelManager.sendToAudit(member.guild, {
                files: [attachment]
            });

            // Log to database
            await queries.logAuditEvent({
                guildId: member.guild.id,
                eventType: eventType,
                targetId: member.id,
                executorId: removeInfo.executor?.id,
                details: {
                    username: member.user.username,
                    reason: removeInfo.reason,
                    roles: member.roles.cache.map(r => r.name).filter(n => n !== '@everyone')
                }
            });
        } catch (error) {
            logger.error('Error handling guildMemberRemove:', error);
        }
    }
};
