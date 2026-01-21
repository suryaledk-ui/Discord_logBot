const { AttachmentBuilder } = require('discord.js');
const { auditCards } = require('../../graphics/auditCard');
const queries = require('../../database/queries');
const logger = require('../../utils/logger');

module.exports = {
    name: 'guildMemberAdd',
    
    async execute(member, client) {
        if (member.user.bot) return;

        logger.event('guildMemberAdd', member.guild.name, member.user.tag);

        try {
            // Generate visual card
            const imageBuffer = await auditCards.memberJoin(member);
            const attachment = new AttachmentBuilder(imageBuffer, {
                name: 'member-join.png'
            });

            // Send to audit channel
            await client.channelManager.sendToAudit(member.guild, {
                files: [attachment]
            });

            // Log to database
            await queries.logAuditEvent({
                guildId: member.guild.id,
                eventType: 'memberJoin',
                targetId: member.id,
                details: {
                    username: member.user.username,
                    memberCount: member.guild.memberCount
                }
            });
        } catch (error) {
            logger.error('Error handling guildMemberAdd:', error);
        }
    }
};
