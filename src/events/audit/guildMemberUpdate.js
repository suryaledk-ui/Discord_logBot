const { AttachmentBuilder } = require('discord.js');
const { auditCards } = require('../../graphics/auditCard');
const auditFetcher = require('../../services/auditFetcher');
const queries = require('../../database/queries');
const logger = require('../../utils/logger');

module.exports = {
    name: 'guildMemberUpdate',
    
    async execute(oldMember, newMember, client) {
        // Check for timeout changes
        const oldTimeout = oldMember.communicationDisabledUntil;
        const newTimeout = newMember.communicationDisabledUntil;

        if (oldTimeout?.getTime() !== newTimeout?.getTime()) {
            await handleTimeout(oldMember, newMember, client);
        }

        // Check for boost
        if (!oldMember.premiumSince && newMember.premiumSince) {
            await handleBoost(newMember, client);
        }
    }
};

async function handleTimeout(oldMember, newMember, client) {
    const guild = newMember.guild;
    const hasTimeout = newMember.communicationDisabledUntil && 
                       newMember.communicationDisabledUntil > new Date();

    logger.event('memberTimeout', guild.name, `${newMember.user.tag} - ${hasTimeout ? 'timed out' : 'timeout removed'}`);

    try {
        // Get executor from audit log
        const executor = await auditFetcher.getTimeoutExecutor(guild, newMember.id);

        // Calculate duration if timeout is set
        let duration = null;
        if (hasTimeout) {
            duration = newMember.communicationDisabledUntil.getTime() - Date.now();
        }

        // Generate visual card
        const imageBuffer = await auditCards.timeout(newMember, duration, executor);
        const attachment = new AttachmentBuilder(imageBuffer, {
            name: 'member-timeout.png'
        });

        await client.channelManager.sendToAudit(guild, {
            files: [attachment]
        });

        // Log to database
        await queries.logAuditEvent({
            guildId: guild.id,
            eventType: hasTimeout ? 'memberTimeout' : 'memberTimeoutRemove',
            targetId: newMember.id,
            executorId: executor?.id,
            details: {
                username: newMember.user.username,
                duration: duration,
                until: newMember.communicationDisabledUntil?.toISOString()
            }
        });
    } catch (error) {
        logger.error('Error handling timeout:', error);
    }
}

async function handleBoost(member, client) {
    logger.event('serverBoost', member.guild.name, member.user.tag);

    try {
        // Generate visual card
        const imageBuffer = await auditCards.boost(member);
        const attachment = new AttachmentBuilder(imageBuffer, {
            name: 'server-boost.png'
        });

        await client.channelManager.sendToAudit(member.guild, {
            files: [attachment]
        });

        // Log to database
        await queries.logAuditEvent({
            guildId: member.guild.id,
            eventType: 'serverBoost',
            targetId: member.id,
            details: {
                username: member.user.username,
                boostCount: member.guild.premiumSubscriptionCount
            }
        });
    } catch (error) {
        logger.error('Error handling boost:', error);
    }
}
