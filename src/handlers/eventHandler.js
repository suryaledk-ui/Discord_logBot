const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');

function loadEvents(client) {
    const eventsPath = path.join(__dirname, '../events');
    let loadedCount = 0;

    // Load events from root events folder
    const rootFiles = fs.readdirSync(eventsPath).filter(file => file.endsWith('.js'));
    for (const file of rootFiles) {
        const filePath = path.join(eventsPath, file);
        const event = require(filePath);
        
        if (event.name) {
            if (event.once) {
                client.once(event.name, (...args) => event.execute(...args, client));
            } else {
                client.on(event.name, (...args) => event.execute(...args, client));
            }
            loadedCount++;
            logger.debug(`Loaded event: ${event.name}`);
        }
    }

    // Load audit events
    const auditPath = path.join(eventsPath, 'audit');
    if (fs.existsSync(auditPath)) {
        const auditFiles = fs.readdirSync(auditPath).filter(file => file.endsWith('.js'));
        for (const file of auditFiles) {
            const filePath = path.join(auditPath, file);
            const event = require(filePath);
            
            if (event.name) {
                if (event.once) {
                    client.once(event.name, (...args) => event.execute(...args, client));
                } else {
                    client.on(event.name, (...args) => event.execute(...args, client));
                }
                loadedCount++;
                logger.debug(`Loaded audit event: ${event.name}`);
            }
        }
    }

    // Load activity events
    const activityPath = path.join(eventsPath, 'activity');
    if (fs.existsSync(activityPath)) {
        const activityFiles = fs.readdirSync(activityPath).filter(file => file.endsWith('.js'));
        for (const file of activityFiles) {
            const filePath = path.join(activityPath, file);
            const event = require(filePath);
            
            if (event.name) {
                if (event.once) {
                    client.once(event.name, (...args) => event.execute(...args, client));
                } else {
                    client.on(event.name, (...args) => event.execute(...args, client));
                }
                loadedCount++;
                logger.debug(`Loaded activity event: ${event.name}`);
            }
        }
    }

    logger.success(`Loaded ${loadedCount} event handlers`);
}

module.exports = { loadEvents };
