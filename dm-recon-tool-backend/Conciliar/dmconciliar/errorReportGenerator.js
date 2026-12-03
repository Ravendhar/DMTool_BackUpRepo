const fs = require("fs-extra");
const path = require("path");
const Excel = require("exceljs");
const archiver = require("archiver");

const { cleanupOldFiles } = require("./cleanup");

/**
 * Parses raw lines of data to create a map of error fields, grouped by their unique keys.
 * @param {string[]} lines - Array of lines from the input file, already split by line breaks.
 * @returns {Object} - A map of record keys to their corresponding error fields.
 */
function mapErrorsByKey(lines) {
    const errorMap = {};

    lines.forEach((line) => {
        const [recordID, ...fields] = line.split(",");
        const key = recordID.split("/")[1];
        errorMap[key] = fields;
    });

    return errorMap;
}

/**
 * Counts the occurrences of each error field across all records.
 * @param {Object} errorMap - A map of record keys to error field arrays.
 * @returns {Object} - A map of error fields to their respective counts.
 */
function countErrorFields(errorMap) {
    const errorCounts = {};

    Object.values(errorMap).forEach((fields) => {
        fields.forEach((field) => {
            errorCounts[field] = (errorCounts[field] || 0) + 1;
        });
    });

    return errorCounts;
}

/**
 * Retrieves a sample record ID for each error field based on the input lines.
 * @param {string[]} lines - Raw input lines from the file.
 * @param {string[]} errorKeys - A list of unique error fields.
 * @returns {Object} - A map of error fields to a sample record ID.
 */
function getSampleRecordIDs(lines, errorKeys) {
    const samples = {};

    errorKeys.forEach((error) => {
        const match = lines.find((line) => line.includes(error));
        if (match) {
            samples[error] = match.split("/")[0];
        }
    });

    return samples;
}

/**
 * Generates an error report in Excel format and compresses it into a ZIP file.
 * @param {string} inputFilePath - Path to the input error file.
 * @returns {Promise<string>} - The path to the generated ZIP file containing the report.
 */
async function generateErrorReport(inputFilePath) {
    try {
        const fileContent = fs.readFileSync(inputFilePath, "utf-8");
        const lines = fileContent
            .split("\n")
            .filter(Boolean)
            .map((line) => line.split("*!*")[0]);

        const errorMap = mapErrorsByKey(lines);
        const errorCounts = countErrorFields(errorMap);
        const sampleRecords = getSampleRecordIDs(
            lines,
            Object.keys(errorCounts)
        );

        const errorData = Object.entries(errorCounts).map(([error, count]) => ({
            Error: error,
            Count: count,
            Changed: false,
            FieldName: error.split(":")[0],
            SampleRecord: parseInt(sampleRecords[error], 10),
        }));

        errorData.forEach((currentError, i) => {
            for (let j = i + 1; j < errorData.length; j++) {
                const nextError = errorData[j];
                if (
                    nextError.Error.includes(currentError.Error) &&
                    currentError.Error.length < nextError.Error.length
                ) {
                    currentError.Count += nextError.Count;
                    nextError.Changed = true;
                }
            }
        });

        const finalReportData = errorData
            .filter((entry) => !entry.Changed)
            .sort((a, b) => b.Count - a.Count)
            .map((entry, index) => ({
                "Si No": index + 1,
                Date: new Date().toISOString().split("T")[0],
                Error: entry.Error,
                "Field Name": entry.FieldName,
                "No of records": entry.Count,
                "Sample Record": entry.SampleRecord,
            }));

        const reportsDirectory = path.join(__dirname, "reports");
        fs.ensureDirSync(reportsDirectory);

        const timestamp = Date.now();
        const baseFileName = `error_report_${timestamp}`;
        const excelFilePath = path.join(
            reportsDirectory,
            `${baseFileName}.xlsx`
        );
        const zipFilePath = path.join(reportsDirectory, `${baseFileName}.zip`);

        const workbook = new Excel.Workbook();
        const worksheet = workbook.addWorksheet("Errors");

        worksheet.columns = [
            { header: "Si No", key: "Si No", width: 10 },
            { header: "Date", key: "Date", width: 15 },
            { header: "Error", key: "Error", width: 60 },
            { header: "Field Name", key: "Field Name", width: 20 },
            { header: "No of records", key: "No of records", width: 20 },
            { header: "Sample Record", key: "Sample Record", width: 20 },
        ];

        worksheet.getRow(1).font = { bold: true };

        finalReportData.forEach((row, index) => {
            const newRow = worksheet.addRow(row);
            newRow.alignment = { horizontal: "left" };

            if (index % 2 === 1) {
                newRow.eachCell((cell) => {
                    cell.fill = {
                        type: "pattern",
                        pattern: "solid",
                        fgColor: { argb: "FFD9D9D9" },
                    };
                });
            }
        });

        await workbook.xlsx.writeFile(excelFilePath);

        await new Promise((resolve, reject) => {
            const archive = archiver("zip", { zlib: { level: 9 } });
            const output = fs.createWriteStream(zipFilePath);

            output.on("close", resolve);
            archive.on("error", reject);

            archive.pipe(output);
            archive.file(excelFilePath, { name: `${baseFileName}.xlsx` });
            archive.finalize();
        });

        // Cleanup old reports and uploads (keeping last 1 day)
        await cleanupOldFiles(path.join(__dirname, "reports"), 1);
        await cleanupOldFiles(path.join(__dirname, "uploads"), 1);

        return `/reports/${baseFileName}.zip`;
    } catch (error) {
        console.error("Error generating report:", error);
        throw new Error("Failed to generate error report");
    }
}

module.exports = { generateErrorReport };
