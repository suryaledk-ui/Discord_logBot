const cron = require('node-cron');
const dayjs = require('dayjs');
const utc = require('dayjs/plugin/utc');
const timezone = require('dayjs/plugin/timezone');
const config = require('../config');
const queries = require('../database/queries');
const logger = require('../utils/logger');
const { createSummaryDashboard } = require('../graphics/summaryDashboard');
const { AttachmentBuilder } = require('discord.js');

dayjs.extend(utc);
dayjs.extend(timezone);

class Scheduler {
    constructor(client, channelManager) {
        this.client = client;
        this.channelManager = channelManager;
        this.jobs = [];
    }

    start() {
        // Daily summary at midnight IST
        this.scheduleDailySummary();
        
        // Daily cleanup at 3 AM IST
        this.scheduleCleanup();
        
        logger.success('Scheduler started');
    }

    stop() {
        this.jobs.forEach(job => job.stop());
        this.jobs = [];
        logger.info('Scheduler stopped');
    }

    scheduleDailySummary() {
        // Run at midnight in configured timezone
        // Convert to UTC for cron
        const hour = config.summaryHour;
        
        // Schedule for every day at the configured hour
        // Using timezone-aware scheduling
        const job = cron.schedule(`0 ${hour} * * *`, async () => {
            logger.info('Running daily summary job...');
            await this.generateAllSummaries();
        }, {
            timezone: config.timezone
        });

        this.jobs.push(job);
        logger.info(`Daily summary scheduled for ${hour}:00 ${config.timezone}`);
    }

    scheduleCleanup() {
        // Run at 3 AM in configured timezone
        const job = cron.schedule('0 3 * * *', async () => {
            logger.info('Running data cleanup job...');
            await this.runCleanup();
        }, {
            timezone: config.timezone
        });

        this.jobs.push(job);
        logger.info(`Data cleanup scheduled for 3:00 ${config.timezone}`);
    }

    async generateAllSummaries() {
        const guilds = await queries.getAllGuilds();
        
        for (const { guild_id } of guilds) {
            try {
                const guild = this.client.guilds.cache.get(guild_id);
                if (!guild) continue;

                await this.generateSummary(guild);
            } catch (error) {
                logger.error(`Failed to generate summary for guild ${guild_id}:`, error);
            }
        }
    }

    async generateSummary(guild) {
        // Get yesterday's date in configured timezone
        const yesterday = dayjs().tz(config.timezone).subtract(1, 'day').format('YYYY-MM-DD');
        
        logger.info(`Generating summary for ${guild.name} - ${yesterday}`);

        try {
            // Get stats from database
            const stats = await queries.getStatsForDate(guild.id, yesterday);

            // Enhance stats with usernames
            const enhancedStats = await this.enhanceStatsWithUsernames(guild, stats);

            // Generate summary image
            const imageBuffer = await createSummaryDashboard(
                guild.name,
                yesterday,
                enhancedStats
            );

            // Create attachment
            const attachment = new AttachmentBuilder(imageBuffer, {
                name: `summary-${yesterday}.png`,
                description: `Daily summary for ${yesterday}`
            });

            // Send to summary channel
            await this.channelManager.sendToSummary(guild, {
                files: [attachment]
            });

            // Save stats to database for historical reference
            await queries.saveDailyStats(guild.id, yesterday, stats);

            logger.success(`Summary generated for ${guild.name}`);
        } catch (error) {
            logger.error(`Failed to generate summary for ${guild.name}:`, error);
        }
    }

    async enhanceStatsWithUsernames(guild, stats) {
        // Enhance message stats with usernames
        const enhancedMessageStats = await Promise.all(
            stats.messageStats.map(async (stat) => {
                try {
                    const member = await guild.members.fetch(stat.user_id).catch(() => null);
                    return {
                        ...stat,
                        username: member?.user?.username || `User ${stat.user_id.slice(-4)}`
                    };
                } catch {
                    return {
                        ...stat,
                        username: `User ${stat.user_id.slice(-4)}`
                    };
                }
            })
        );

        // Enhance VC stats with usernames
        const enhancedVCStats = await Promise.all(
            stats.vcStats.map(async (stat) => {
                try {
                    const member = await guild.members.fetch(stat.user_id).catch(() => null);
                    return {
                        ...stat,
                        username: member?.user?.username || `User ${stat.user_id.slice(-4)}`
                    };
                } catch {
                    return {
                        ...stat,
                        username: `User ${stat.user_id.slice(-4)}`
                    };
                }
            })
        );

        return {
            ...stats,
            messageStats: enhancedMessageStats,
            vcStats: enhancedVCStats
        };
    }

    async runCleanup() {
        try {
            const results = await queries.cleanupOldData(config.dataRetentionDays);
            logger.success(`Cleanup complete. Removed:`, results);
        } catch (error) {
            logger.error('Cleanup failed:', error);
        }
    }

    // Manual trigger for summary (useful for testing)
    async forceSummary(guild, date = null) {
        const targetDate = date || dayjs().tz(config.timezone).subtract(1, 'day').format('YYYY-MM-DD');
        
        logger.info(`Force generating summary for ${guild.name} - ${targetDate}`);

        const stats = await queries.getStatsForDate(guild.id, targetDate);
        const enhancedStats = await this.enhanceStatsWithUsernames(guild, stats);

        const imageBuffer = await createSummaryDashboard(
            guild.name,
            targetDate,
            enhancedStats
        );

        const attachment = new AttachmentBuilder(imageBuffer, {
            name: `summary-${targetDate}.png`,
            description: `Daily summary for ${targetDate}`
        });

        return this.channelManager.sendToSummary(guild, {
            files: [attachment]
        });
    }
}

module.exports = Scheduler;
