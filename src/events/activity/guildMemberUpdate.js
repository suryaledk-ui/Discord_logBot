const { AttachmentBuilder, AuditLogEvent } = require('discord.js');
const { activityCards } = require('../../graphics/activityCard');
const { auditCards } = require('../../graphics/auditCard');
const logger = require('../../utils/logger');

module.exports = {
    name: 'guildMemberUpdate',
    
    async execute(oldMember, newMember, client) {
        // Skip bots
        if (newMember.user.bot) return;

        // Check for nickname change
        if (oldMember.nickname !== newMember.nickname) {
            await handleNicknameChange(oldMember, newMember, client);
        }
    }
};

async function handleNicknameChange(oldMember, newMember, client) {
    const guild = newMember.guild;
    const user = newMember.user;

    try {
        // Wait a moment for audit log to populate
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        // Check audit log to see WHO changed the nickname
        const auditLogs = await guild.fetchAuditLogs({
            type: AuditLogEvent.MemberUpdate,
            limit: 5
        });
        
        const auditEntry = auditLogs.entries.find(entry => 
            entry.target?.id === newMember.id &&
            entry.changes?.some(c => c.key === 'nick') &&
            Date.now() - entry.createdTimestamp < 5000
        );
        
        const executor = auditEntry?.executor;
        const isSelfChange = !executor || executor.id === user.id;
        
        if (isSelfChange) {
            // User changed their OWN nickname -> Activity Log
            logger.event('nicknameChange', guild.name, 
                `${user.username} changed own nickname: ${oldMember.nickname || user.username} -> ${newMember.nickname || user.username}`);

            const imageBuffer = await activityCards.nicknameChange({
                user: user,
                oldNickname: oldMember.nickname,
                newNickname: newMember.nickname
            });

            const attachment = new AttachmentBuilder(imageBuffer, {
                name: 'nickname-change.png'
            });

            await client.channelManager.sendToActivity(guild, {
                files: [attachment]
            });
        } else {
            // Someone ELSE changed the nickname -> Audit Log
            logger.event('nicknameChange', guild.name, 
                `${executor.username} changed ${user.username}'s nickname: ${oldMember.nickname || user.username} -> ${newMember.nickname || user.username}`);

            const imageBuffer = await auditCards.nicknameChange({
                target: user,
                executor: executor,
                oldNickname: oldMember.nickname,
                newNickname: newMember.nickname
            });

            const attachment = new AttachmentBuilder(imageBuffer, {
                name: 'nickname-change.png'
            });

            await client.channelManager.sendToAudit(guild, {
                files: [attachment]
            });
        }
    } catch (error) {
        logger.error('Error handling nicknameChange:', error);
    }
}
