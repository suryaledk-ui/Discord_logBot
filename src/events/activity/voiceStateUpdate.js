const { AttachmentBuilder, AuditLogEvent } = require('discord.js');
const { activityCards } = require('../../graphics/activityCard');
const { auditCards } = require('../../graphics/auditCard');
const queries = require('../../database/queries');
const logger = require('../../utils/logger');

// Debounce map to prevent duplicate events
const recentEvents = new Map();
const DEBOUNCE_MS = 2000; // 2 second cooldown

// Track used audit log entry IDs to prevent false positives
const usedAuditEntries = new Set();

function isDuplicateEvent(eventKey) {
    const now = Date.now();
    const lastTime = recentEvents.get(eventKey);
    
    if (lastTime && (now - lastTime) < DEBOUNCE_MS) {
        return true;
    }
    
    recentEvents.set(eventKey, now);
    
    // Clean up old entries
    if (recentEvents.size > 100) {
        for (const [key, time] of recentEvents) {
            if (now - time > DEBOUNCE_MS * 2) {
                recentEvents.delete(key);
            }
        }
    }
    
    return false;
}

// Mark an audit entry as used so we don't match it again
function markAuditEntryUsed(entryId) {
    usedAuditEntries.add(entryId);
    // Clean up old entries (keep last 50)
    if (usedAuditEntries.size > 50) {
        const arr = Array.from(usedAuditEntries);
        usedAuditEntries.clear();
        arr.slice(-25).forEach(id => usedAuditEntries.add(id));
    }
}

module.exports = {
    name: 'voiceStateUpdate',
    
    async execute(oldState, newState, client) {
        const member = newState.member || oldState.member;
        if (!member || member.user.bot) return;

        const guild = newState.guild;
        const user = member.user;

        // Determine what changed
        const oldChannel = oldState.channel;
        const newChannel = newState.channel;
        
        // Create debounce key based on the action type
        let eventKey;
        if (!oldChannel && newChannel) {
            eventKey = `join-${user.id}-${newChannel.id}`;
        } else if (oldChannel && !newChannel) {
            eventKey = `leave-${user.id}-${oldChannel.id}`;
        } else if (oldChannel && newChannel && oldChannel.id !== newChannel.id) {
            eventKey = `move-${user.id}-${oldChannel.id}-${newChannel.id}`;
        }
        
        // Check debounce FIRST before any processing
        if (eventKey && isDuplicateEvent(eventKey)) {
            logger.info(`Duplicate voice event ignored: ${eventKey}`);
            return;
        }

        try {
            // User joined a voice channel
            if (!oldChannel && newChannel) {
                await handleVoiceJoin(guild, user, newChannel, client);
            }
            // User left a voice channel (or was disconnected)
            else if (oldChannel && !newChannel) {
                await handleVoiceLeave(guild, user, oldChannel, client, newState);
            }
            // User moved between channels (self or forced)
            else if (oldChannel && newChannel && oldChannel.id !== newChannel.id) {
                await handleVoiceMove(guild, user, oldChannel, newChannel, client, newState);
            }
            // Other state changes (mute, deafen, streaming)
            else if (oldChannel && newChannel) {
                await handleVoiceStateChange(oldState, newState, client);
            }
        } catch (error) {
            logger.error('Error handling voiceStateUpdate:', error);
        }
    }
};

// Track used audit log entries to prevent re-matching stale entries
const usedMoveAuditEntries = new Map(); // entryId -> { count: number, lastUsedAt: timestamp }

// Fetch the executor from audit logs for member move
// Note: MemberMove audit logs do NOT include the target user!
// They only contain: executor, extra.channel (destination), extra.count
// Discord UPDATES the count on existing entries rather than creating new ones!
async function fetchMoveExecutor(guild, targetId, destinationChannelId, withinMs = 30000) {
    try {
        const auditLogs = await guild.fetchAuditLogs({
            type: AuditLogEvent.MemberMove,
            limit: 10
        });

        const now = Date.now();
        
        logger.info(`Fetched ${auditLogs.entries.size} MemberMove audit entries, looking for destChannel=${destinationChannelId}`);
        
        // MemberMove audit entries are created when a MOD moves someone
        // Discord UPDATES the count on existing entries instead of creating new ones!
        // So we track how many times we've "used" each entry
        for (const [id, entry] of auditLogs.entries) {
            const auditDestChannel = entry.extra?.channel?.id;
            const moveCount = entry.extra?.count || 1;
            
            // Get our tracking info for this entry
            const usedInfo = usedMoveAuditEntries.get(id) || { count: 0, lastUsedAt: 0 };
            
            logger.info(`Audit entry: id=${id}, executor=${entry.executor?.username}, destChannel=${auditDestChannel}, count=${moveCount}, usedCount=${usedInfo.count}, matches=${auditDestChannel === destinationChannelId}`);
            
            // If the destination channel matches
            if (auditDestChannel === destinationChannelId) {
                // Check if this entry has "uses" remaining (count > our used count)
                // AND the executor is not the user being moved
                if (moveCount > usedInfo.count && entry.executor && entry.executor.id !== targetId) {
                    // Mark this entry as used one more time
                    usedMoveAuditEntries.set(id, { count: usedInfo.count + 1, lastUsedAt: now });
                    
                    logger.info(`MATCH FOUND! executor=${entry.executor.username}, count=${moveCount}, newUsedCount=${usedInfo.count + 1}`);
                    
                    // Clean up old tracking entries (older than 1 hour)
                    for (const [oldId, oldInfo] of usedMoveAuditEntries) {
                        if (now - oldInfo.lastUsedAt > 3600000) {
                            usedMoveAuditEntries.delete(oldId);
                        }
                    }
                    
                    return entry.executor;
                }
            }
        }
        
        logger.info(`No matching audit entry found for destChannel=${destinationChannelId}`);
        return null;
    } catch (error) {
        logger.warn(`Could not fetch audit log for MemberMove:`, error.message);
        return null;
    }
}

// Fetch executor for disconnect
// Note: MemberDisconnect audit log doesn't include target ID!
// It only shows: executor, extra.count (number of people disconnected)
// We need to track if the disconnect entry is VERY recent (within 1.5 sec) to avoid false positives
async function fetchDisconnectExecutor(guild, targetId, withinMs = 1500) {
    try {
        const auditLogs = await guild.fetchAuditLogs({
            type: AuditLogEvent.MemberDisconnect,
            limit: 3
        });

        const now = Date.now();
        
        for (const [id, entry] of auditLogs.entries) {
            // Skip entries we've already used
            if (usedAuditEntries.has(entry.id)) {
                continue;
            }
            
            const timeDiff = now - entry.createdTimestamp;
            
            // Only consider VERY recent entries to avoid false positives
            // Since we can't verify the target, we rely on timing
            if (timeDiff >= 0 && timeDiff < withinMs) {
                // Make sure executor is not the same as target (self-disconnect doesn't create audit entry)
                if (entry.executor && entry.executor.id !== targetId) {
                    logger.info(`Disconnect audit found: ${entry.executor.username} disconnected someone ${timeDiff}ms ago`);
                    markAuditEntryUsed(entry.id);
                    return entry.executor;
                }
            }
        }
        
        return null;
    } catch (error) {
        logger.warn(`Could not fetch audit log for MemberDisconnect:`, error.message);
        return null;
    }
}

// Fetch executor for server mute/deafen
async function fetchMemberUpdateExecutor(guild, targetId, withinMs = 5000) {
    try {
        const auditLogs = await guild.fetchAuditLogs({
            type: AuditLogEvent.MemberUpdate,
            limit: 10
        });

        const now = Date.now();
        
        for (const [id, entry] of auditLogs.entries) {
            const timeDiff = now - entry.createdTimestamp;
            if (timeDiff < withinMs && entry.targetId === targetId) {
                // Check if this is a mute/deafen change
                const changes = entry.changes;
                const hasMuteChange = changes?.some(c => c.key === 'mute');
                const hasDeafChange = changes?.some(c => c.key === 'deaf');
                
                if ((hasMuteChange || hasDeafChange) && entry.executor) {
                    return entry.executor;
                }
            }
        }
        
        return null;
    } catch (error) {
        logger.warn(`Could not fetch audit log for MemberUpdate:`, error.message);
        return null;
    }
}

async function handleVoiceJoin(guild, user, channel, client) {
    logger.event('voiceJoin', guild.name, `${user.username} joined ${channel.name}`);

    // Start VC session in database
    await queries.startVoiceSession({
        guildId: guild.id,
        userId: user.id,
        channelId: channel.id
    });

    // Generate visual card
    const imageBuffer = await activityCards.vcJoin({
        user: user,
        channel: channel
    });

    const attachment = new AttachmentBuilder(imageBuffer, {
        name: 'vc-join.png'
    });

    await client.channelManager.sendToActivity(guild, {
        files: [attachment]
    });
}

async function handleVoiceLeave(guild, user, channel, client, newState) {
    // Check if user was disconnected by a moderator
    const executor = await fetchDisconnectExecutor(guild, user.id);
    
    const wasDisconnected = executor && executor.id !== user.id;
    
    if (wasDisconnected) {
        logger.event('voiceDisconnect', guild.name, `${user.username} was disconnected by ${executor.username}`);
        
        // End VC session in database
        const session = await queries.endVoiceSession(user.id, guild.id);
        const duration = session?.duration_seconds || 0;
        
        if (duration > 0) {
            await queries.addVCTime(guild.id, user.id, duration);
        }

        // Send to AUDIT log (moderator action)
        const imageBuffer = await auditCards.memberDisconnect({
            target: user,
            executor: executor,
            channel: channel,
            duration: duration
        });

        const attachment = new AttachmentBuilder(imageBuffer, {
            name: 'vc-disconnect.png'
        });

        await client.channelManager.sendToAudit(guild, {
            files: [attachment]
        });
    } else {
        logger.event('voiceLeave', guild.name, `${user.username} left ${channel.name}`);

        // End VC session in database
        const session = await queries.endVoiceSession(user.id, guild.id);
        const duration = session?.duration_seconds || 0;

        if (duration > 0) {
            await queries.addVCTime(guild.id, user.id, duration);
        }

        // Send to ACTIVITY log (self action)
        const imageBuffer = await activityCards.vcLeave({
            user: user,
            channel: channel,
            duration: duration
        });

        const attachment = new AttachmentBuilder(imageBuffer, {
            name: 'vc-leave.png'
        });

        await client.channelManager.sendToActivity(guild, {
            files: [attachment]
        });
    }
}

async function handleVoiceMove(guild, user, fromChannel, toChannel, client, newState) {
    // Check if user was moved by a moderator - need meaningful delay for audit log to be created/populated
    // Wait for Discord to update the audit log entry count
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    logger.info(`Checking audit log for move: user=${user.username}, from=${fromChannel.name}(${fromChannel.id}), to=${toChannel.name}(${toChannel.id})`);
    
    // Pass the destination channel ID so we can correlate properly
    const executor = await fetchMoveExecutor(guild, user.id, toChannel.id, 5000);
    
    const wasMovedByMod = executor && executor.id !== user.id;
    
    logger.info(`Move check: user=${user.username}, executor=${executor?.username || 'none'}, wasMovedByMod=${wasMovedByMod}`);
    
    if (wasMovedByMod) {
        logger.event('voiceMoveByMod', guild.name, `${executor.username} moved ${user.username}: ${fromChannel.name} -> ${toChannel.name}`);
        
        // Update session in database
        await queries.updateVoiceChannel(user.id, guild.id, toChannel.id);

        // Send to AUDIT log (moderator action)
        const imageBuffer = await auditCards.memberMove({
            target: user,
            executor: executor,
            fromChannel: fromChannel,
            toChannel: toChannel
        });

        const attachment = new AttachmentBuilder(imageBuffer, {
            name: 'vc-move-mod.png'
        });

        await client.channelManager.sendToAudit(guild, {
            files: [attachment]
        });
    } else {
        logger.event('voiceMove', guild.name, `${user.username}: ${fromChannel.name} -> ${toChannel.name}`);

        // Update session in database
        await queries.updateVoiceChannel(user.id, guild.id, toChannel.id);

        // Send to ACTIVITY log (self action)
        const imageBuffer = await activityCards.vcMove({
            user: user,
            fromChannel: fromChannel,
            toChannel: toChannel
        });

        const attachment = new AttachmentBuilder(imageBuffer, {
            name: 'vc-move.png'
        });

        await client.channelManager.sendToActivity(guild, {
            files: [attachment]
        });
    }
}

async function handleVoiceStateChange(oldState, newState, client) {
    const guild = newState.guild;
    const user = newState.member.user;
    const channel = newState.channel;

    // Check for mute changes - prioritize server mute over self mute
    const serverMuteChanged = oldState.serverMute !== newState.serverMute;
    const selfMuteChanged = oldState.selfMute !== newState.selfMute;
    
    if (serverMuteChanged) {
        const eventKey = `serverMute-${user.id}-${newState.serverMute}`;
        if (isDuplicateEvent(eventKey)) return;
        
        // Server mute - moderator action, goes to AUDIT
        const executor = await fetchMemberUpdateExecutor(guild, user.id);
        
        logger.event('serverMute', guild.name, `${user.username} was ${newState.serverMute ? 'server muted' : 'server unmuted'}${executor ? ` by ${executor.username}` : ''}`);

        const imageBuffer = await auditCards.memberServerMute({
            target: user,
            executor: executor,
            channel: channel,
            muted: newState.serverMute
        });

        const attachment = new AttachmentBuilder(imageBuffer, {
            name: 'server-mute.png'
        });

        await client.channelManager.sendToAudit(guild, {
            files: [attachment]
        });
    } else if (selfMuteChanged) {
        const eventKey = `selfMute-${user.id}-${newState.selfMute}`;
        if (isDuplicateEvent(eventKey)) return;
        
        // Self mute - goes to ACTIVITY
        logger.event('voiceMute', guild.name, `${user.username} ${newState.selfMute ? 'muted' : 'unmuted'}`);

        const imageBuffer = await activityCards.vcMute({
            user: user,
            channel: channel,
            muted: newState.selfMute,
            serverMute: false
        });

        const attachment = new AttachmentBuilder(imageBuffer, {
            name: 'vc-mute.png'
        });

        await client.channelManager.sendToActivity(guild, {
            files: [attachment]
        });
    }

    // Check for deafen changes - prioritize server deafen over self deafen
    const serverDeafChanged = oldState.serverDeaf !== newState.serverDeaf;
    const selfDeafChanged = oldState.selfDeaf !== newState.selfDeaf;

    if (serverDeafChanged) {
        const eventKey = `serverDeaf-${user.id}-${newState.serverDeaf}`;
        if (isDuplicateEvent(eventKey)) return;
        
        // Server deafen - moderator action, goes to AUDIT
        const executor = await fetchMemberUpdateExecutor(guild, user.id);
        
        logger.event('serverDeafen', guild.name, `${user.username} was ${newState.serverDeaf ? 'server deafened' : 'server undeafened'}${executor ? ` by ${executor.username}` : ''}`);

        const imageBuffer = await auditCards.memberServerDeafen({
            target: user,
            executor: executor,
            channel: channel,
            deafened: newState.serverDeaf
        });

        const attachment = new AttachmentBuilder(imageBuffer, {
            name: 'server-deafen.png'
        });

        await client.channelManager.sendToAudit(guild, {
            files: [attachment]
        });
    } else if (selfDeafChanged) {
        const eventKey = `selfDeaf-${user.id}-${newState.selfDeaf}`;
        if (isDuplicateEvent(eventKey)) return;
        
        // Self deafen - goes to ACTIVITY
        logger.event('voiceDeafen', guild.name, `${user.username} ${newState.selfDeaf ? 'deafened' : 'undeafened'}`);

        const imageBuffer = await activityCards.vcDeafen({
            user: user,
            channel: channel,
            deafened: newState.selfDeaf,
            serverDeafen: false
        });

        const attachment = new AttachmentBuilder(imageBuffer, {
            name: 'vc-deafen.png'
        });

        await client.channelManager.sendToActivity(guild, {
            files: [attachment]
        });
    }

    // Check for streaming changes (always self-action)
    if (oldState.streaming !== newState.streaming) {
        const eventKey = `stream-${user.id}-${newState.streaming}`;
        if (isDuplicateEvent(eventKey)) return;
        
        logger.event('voiceStream', guild.name, `${user.username} ${newState.streaming ? 'started' : 'stopped'} streaming`);

        const imageBuffer = await activityCards.screenShare({
            user: user,
            channel: channel,
            streaming: newState.streaming
        });

        const attachment = new AttachmentBuilder(imageBuffer, {
            name: 'vc-stream.png'
        });

        await client.channelManager.sendToActivity(guild, {
            files: [attachment]
        });
    }
}
