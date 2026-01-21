const { ActivityType } = require('discord.js');
const config = require('../config');
const ChannelManager = require('../services/channelManager');
const Scheduler = require('../services/scheduler');
const logger = require('../utils/logger');

module.exports = {
    name: 'ready',
    once: true,
    
    async execute(client) {
        logger.success(`Logged in as ${client.user.tag}`);
        logger.info(`Serving ${client.guilds.cache.size} guild(s)`);

        // Set bot activity
        client.user.setActivity('server activity', { type: ActivityType.Watching });

        // Initialize channel manager
        const channelManager = new ChannelManager(client);
        client.channelManager = channelManager;

        // Setup each guild
        for (const [guildId, guild] of client.guilds.cache) {
            try {
                await channelManager.setupGuild(guild);
            } catch (error) {
                logger.error(`Failed to setup guild ${guild.name}:`, error.message);
            }
        }

        // Initialize scheduler
        const scheduler = new Scheduler(client, channelManager);
        client.scheduler = scheduler;
        scheduler.start();

        logger.success('Bot is ready!');
        logger.info(`Timezone: ${config.timezone}`);
        logger.info(`Data retention: ${config.dataRetentionDays} days`);
        logger.info(`Boss role name: ${config.bossRoleName}`);
    }
};
