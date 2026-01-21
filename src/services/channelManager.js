const { ChannelType, PermissionFlagsBits, OverwriteType } = require('discord.js');
const config = require('../config');
const queries = require('../database/queries');
const logger = require('../utils/logger');

class ChannelManager {
    constructor(client) {
        this.client = client;
    }

    // Setup logging channels for a guild
    async setupGuild(guild) {
        logger.info(`Setting up logging channels for guild: ${guild.name}`);

        try {
            // Find or create boss role
            const bossRole = await this.findOrCreateBossRole(guild);
            
            // Find or create category
            const category = await this.findOrCreateCategory(guild, bossRole);
            
            // Create channels
            const auditChannel = await this.findOrCreateChannel(
                guild,
                config.channels.audit,
                category,
                bossRole,
                'Server audit logs - bans, kicks, role changes, etc.'
            );

            const activityChannel = await this.findOrCreateChannel(
                guild,
                config.channels.activity,
                category,
                bossRole,
                'User activity logs - message edits/deletes, VC activity (owner only)',
                true // Owner only - not visible to boss role
            );

            const summaryChannel = await this.findOrCreateChannel(
                guild,
                config.channels.summary,
                category,
                bossRole,
                'Daily summary statistics'
            );

            // Save config to database
            await queries.upsertGuildConfig(guild.id, {
                auditChannelId: auditChannel.id,
                activityChannelId: activityChannel.id,
                summaryChannelId: summaryChannel.id,
                categoryId: category.id,
                bossRoleId: bossRole.id,
                timezone: config.timezone
            });

            logger.success(`Setup complete for guild: ${guild.name}`);
            
            return {
                auditChannel,
                activityChannel,
                summaryChannel,
                category,
                bossRole
            };
        } catch (error) {
            logger.error(`Failed to setup guild ${guild.name}:`, error);
            throw error;
        }
    }

    // Find or create the boss role
    async findOrCreateBossRole(guild) {
        // Try to find existing role (case-insensitive)
        let role = guild.roles.cache.find(
            r => r.name.toLowerCase() === config.bossRoleName.toLowerCase()
        );

        if (!role) {
            logger.info(`Creating '${config.bossRoleName}' role in ${guild.name}`);
            role = await guild.roles.create({
                name: config.bossRoleName,
                color: '#e74c3c',
                reason: 'LogBot: Boss role for viewing logs',
                permissions: []
            });
        }

        return role;
    }

    // Find or create the logging category
    async findOrCreateCategory(guild, bossRole) {
        // Try to find existing category
        let category = guild.channels.cache.find(
            c => c.type === ChannelType.GuildCategory && 
                 c.name === config.channels.category
        );

        if (!category) {
            logger.info(`Creating logging category in ${guild.name}`);
            category = await guild.channels.create({
                name: config.channels.category,
                type: ChannelType.GuildCategory,
                permissionOverwrites: this.getCategoryPermissionOverwrites(guild, bossRole),
                reason: 'LogBot: Logging category'
            });
        } else {
            // Update permissions on existing category
            await category.permissionOverwrites.set(
                this.getCategoryPermissionOverwrites(guild, bossRole),
                'LogBot: Update permissions'
            );
        }

        return category;
    }

    // Find or create a logging channel
    async findOrCreateChannel(guild, name, category, bossRole, topic, ownerOnly = false) {
        // Try to find existing channel in category
        let channel = guild.channels.cache.find(
            c => c.type === ChannelType.GuildText && 
                 c.name === name.replace(/[^a-z0-9-]/gi, '-').toLowerCase() &&
                 c.parentId === category.id
        );

        // Also check by exact name with emoji
        if (!channel) {
            channel = guild.channels.cache.find(
                c => c.type === ChannelType.GuildText && 
                     c.name === name &&
                     c.parentId === category.id
            );
        }

        // Determine which permissions to use
        const permissionOverwrites = ownerOnly 
            ? this.getOwnerOnlyPermissionOverwrites(guild)
            : this.getPermissionOverwrites(guild, bossRole);

        if (!channel) {
            logger.info(`Creating channel ${name} in ${guild.name}${ownerOnly ? ' (owner only)' : ''}`);
            channel = await guild.channels.create({
                name: name,
                type: ChannelType.GuildText,
                parent: category,
                topic: topic,
                permissionOverwrites: permissionOverwrites,
                reason: 'LogBot: Logging channel'
            });
        } else {
            // Update permissions on existing channel
            await channel.permissionOverwrites.set(
                permissionOverwrites,
                'LogBot: Update permissions'
            );
        }

        return channel;
    }

    // Get permission overwrites for the logging category (visible to boss role AND owner)
    getCategoryPermissionOverwrites(guild, bossRole) {
        return [
            {
                id: guild.roles.everyone.id,
                deny: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.AddReactions,
                ],
            },
            {
                id: bossRole.id,
                allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.ReadMessageHistory,
                ],
                deny: [
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.AddReactions,
                    PermissionFlagsBits.CreatePublicThreads,
                    PermissionFlagsBits.CreatePrivateThreads,
                ],
            },
            {
                id: guild.ownerId,
                allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.ReadMessageHistory,
                ],
                deny: [
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.AddReactions,
                    PermissionFlagsBits.CreatePublicThreads,
                    PermissionFlagsBits.CreatePrivateThreads,
                ],
            },
            {
                id: this.client.user.id,
                allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.AttachFiles,
                    PermissionFlagsBits.EmbedLinks,
                    PermissionFlagsBits.ReadMessageHistory,
                ],
            },
        ];
    }

    // Get permission overwrites for logging channels
    getPermissionOverwrites(guild, bossRole) {
        return [
            {
                id: guild.roles.everyone.id,
                deny: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.AddReactions,
                ],
            },
            {
                id: bossRole.id,
                allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.ReadMessageHistory,
                ],
                deny: [
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.AddReactions,
                    PermissionFlagsBits.CreatePublicThreads,
                    PermissionFlagsBits.CreatePrivateThreads,
                ],
            },
            {
                id: this.client.user.id,
                allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.AttachFiles,
                    PermissionFlagsBits.EmbedLinks,
                    PermissionFlagsBits.ReadMessageHistory,
                ],
            },
        ];
    }

    // Get permission overwrites for owner-only channels (like activity-logs)
    getOwnerOnlyPermissionOverwrites(guild) {
        return [
            {
                id: guild.roles.everyone.id,
                deny: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.AddReactions,
                ],
            },
            {
                id: guild.ownerId,
                allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.ReadMessageHistory,
                ],
                deny: [
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.AddReactions,
                    PermissionFlagsBits.CreatePublicThreads,
                    PermissionFlagsBits.CreatePrivateThreads,
                ],
            },
            {
                id: this.client.user.id,
                allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.AttachFiles,
                    PermissionFlagsBits.EmbedLinks,
                    PermissionFlagsBits.ReadMessageHistory,
                ],
            },
        ];
    }

    // Get logging channels for a guild
    async getChannels(guild) {
        const guildConfig = await queries.getGuildConfig(guild.id);
        
        if (!guildConfig) {
            return null;
        }

        return {
            audit: guild.channels.cache.get(guildConfig.audit_channel_id),
            activity: guild.channels.cache.get(guildConfig.activity_channel_id),
            summary: guild.channels.cache.get(guildConfig.summary_channel_id),
            bossRoleId: guildConfig.boss_role_id
        };
    }

    // Send message to audit channel
    async sendToAudit(guild, content) {
        const channels = await this.getChannels(guild);
        if (!channels?.audit) {
            logger.warn(`No audit channel found for guild: ${guild.name}`);
            return null;
        }

        try {
            return await channels.audit.send(content);
        } catch (error) {
            logger.error(`Failed to send to audit channel in ${guild.name}:`, error.message);
            return null;
        }
    }

    // Send message to activity channel
    async sendToActivity(guild, content) {
        const channels = await this.getChannels(guild);
        if (!channels?.activity) {
            logger.warn(`No activity channel found for guild: ${guild.name}`);
            return null;
        }

        try {
            return await channels.activity.send(content);
        } catch (error) {
            logger.error(`Failed to send to activity channel in ${guild.name}:`, error.message);
            return null;
        }
    }

    // Send message to summary channel
    async sendToSummary(guild, content) {
        const channels = await this.getChannels(guild);
        if (!channels?.summary) {
            logger.warn(`No summary channel found for guild: ${guild.name}`);
            return null;
        }

        try {
            return await channels.summary.send(content);
        } catch (error) {
            logger.error(`Failed to send to summary channel in ${guild.name}:`, error.message);
            return null;
        }
    }

    // Check if guild is set up
    async isGuildSetup(guildId) {
        const config = await queries.getGuildConfig(guildId);
        return config && config.audit_channel_id && config.activity_channel_id;
    }

    // Verify and repair channels if needed
    async verifyChannels(guild) {
        const guildConfig = await queries.getGuildConfig(guild.id);
        
        if (!guildConfig) {
            return this.setupGuild(guild);
        }

        // Check if all channels still exist
        const auditExists = guild.channels.cache.has(guildConfig.audit_channel_id);
        const activityExists = guild.channels.cache.has(guildConfig.activity_channel_id);
        const summaryExists = guild.channels.cache.has(guildConfig.summary_channel_id);

        if (!auditExists || !activityExists || !summaryExists) {
            logger.warn(`Some channels missing in ${guild.name}, re-creating...`);
            return this.setupGuild(guild);
        }

        return this.getChannels(guild);
    }
}

module.exports = ChannelManager;
