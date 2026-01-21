const logger = require('../utils/logger');

module.exports = {
    name: 'guildCreate',
    once: false,
    
    async execute(guild, client) {
        logger.info(`Joined new guild: ${guild.name} (${guild.id})`);

        try {
            // Setup logging channels for the new guild
            await client.channelManager.setupGuild(guild);
            logger.success(`Setup complete for new guild: ${guild.name}`);
        } catch (error) {
            logger.error(`Failed to setup new guild ${guild.name}:`, error.message);
        }
    }
};
