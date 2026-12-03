const fs = require("fs-extra");
const path = require("path");

/**
 * Deletes files older than a specified number of days in the given folder.
 * @param {string} folderPath - The absolute path to the folder to clean up.
 * @param {number} daysOld - The number of days after which files should be deleted.
 */
async function cleanupOldFiles(folderPath, daysOld) {
    try {
        const files = await fs.readdir(folderPath);
        const now = Date.now();
        const cutoffTime = now - daysOld * 24 * 60 * 60 * 1000; // days to milliseconds - default 24 hours

        await Promise.all(
            files.map(async (file) => {
                const filePath = path.join(folderPath, file);
                const stats = await fs.stat(filePath);

                if (stats.isFile() && stats.mtimeMs < cutoffTime) {
                    await fs.remove(filePath);
                }
            })
        );
    } catch (error) {
        console.error(`Failed to clean up folder: ${folderPath}`, error);
    }
}

module.exports = { cleanupOldFiles };