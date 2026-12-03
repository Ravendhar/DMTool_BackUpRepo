const fs = require("fs-extra");
const path = require("path");
const ExcelJS = require("exceljs");
const archiver = require("archiver");
const { cleanupOldFiles } = require("./cleanup");

/**
 * Parses a pipe-separated file into an array of records.
 * @param {string} filePath - Absolute path to the file.
 * @returns {Array<Object>} Parsed records.
 */
function parsePipeSeparatedFile(filePath) {
    const fileContent = fs.readFileSync(filePath, "utf-8");
    const lines = fileContent.split(/\r?\n/).filter(Boolean);
    const headers = lines[0].split("|").map(header => header.trim());

    return lines.slice(1).map(line => {
        const values = line.split("|").map(value => value.trim());
        return Object.fromEntries(
            headers.map((header, index) => [header, values[index] || ""])
        );
    });
}

/**
 * Converts field names by replacing underscores with dots.
 * @param {string} fieldName - Field name from source file.
 * @returns {string} Normalized field name.
 */
function normalizeFieldName(fieldName) {
    return fieldName.replace(/_/g, ".");
}

/**
 * Compares records from source and target files using a primary key.
 * Identifies mismatches and missing records.
 * @param {Array<Object>} sourceRecords
 * @param {Array<Object>} targetRecords
 * @param {string} primaryKey
 * @returns {{ mismatches: Array<Object>, missing: Array<Object> }}
 */
function compareRecordsByPrimaryKey(sourceRecords, targetRecords, primaryKey) {
    const sourceMap = Object.fromEntries(sourceRecords.map(record => [record[primaryKey], record]));
    const targetMap = Object.fromEntries(targetRecords.map(record => [record[primaryKey], record]));

    const mismatches = [];
    const missingRecords = [];

    for (const key in sourceMap) {
        const source = sourceMap[key];
        const target = targetMap[key];

        if (!target) {
            missingRecords.push({
                primaryKeyValue: key,
                fullRecord: source
            });
            continue;
        }

        const differences = [];

        for (const field in source) {
            const normalized = normalizeFieldName(field);
            const sourceValue = source[field];
            const targetValue = target[field] ?? target[normalized] ?? "";

            if (sourceValue !== targetValue) {
                differences.push({
                    columnName: field,
                    sourceValue,
                    targetValue
                });
            }
        }

        if (differences.length > 0) {
            mismatches.push({
                primaryKeyValue: key,
                mismatchedFields: differences
            });
        }
    }

    return { mismatches, missing: missingRecords };
}

/**
 * Creates an Excel report of mismatches and missing records, then zips the result.
 * Cleans up the Excel file afterward to save space.
 * @param {Object} comparisonResult - { mismatches, missing }
 * @param {string} primaryKey - Primary key used in comparison.
 * @returns {Promise<string>} - Path to the generated ZIP file.
 */
async function generateExcelReportAndZip(comparisonResult, primaryKey) {
    const timestamp = Date.now();
    const reportsDir = path.join(__dirname, "reports");
    fs.ensureDirSync(reportsDir);

    const baseFileName = `reconciliation_${timestamp}`;
    const excelPath = path.join(reportsDir, `${baseFileName}.xlsx`);
    const zipPath = path.join(reportsDir, `${baseFileName}.zip`);

    // Create Excel file
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Reconciliation");

    sheet.columns = [
        { header: "Error type", key: "errorType", width: 20 },
        { header: "Record ID", key: "recordId", width: 25 },
        { header: "Fields", key: "fields", width: 30 },
        { header: "Source File Values", key: "sourceValues", width: 40 },
        { header: "Extract File Values", key: "targetValues", width: 40 },
        { header: "Missing Record ID", key: "missingRecordId", width: 30 },
    ];

    // Apply wrapText to all columns
    sheet.columns.forEach(col => {
        col.alignment = { wrapText: true, vertical: "top" };
    });

    // Add missing records
    for (const missing of comparisonResult.missing) {
        const id = missing.primaryKeyValue;
        sheet.addRow({
            errorType: "Missing Record",
            recordId: id,
            fields: "",
            sourceValues: "''",
            targetValues: "Missing record in extract file",
            missingRecordId: id
        });
    }

    // Add mismatched records
    for (const mismatch of comparisonResult.mismatches) {
        const id = mismatch.primaryKeyValue;
        const fieldNames = mismatch.mismatchedFields.map(f => f.columnName).join("\n");
        const sourceVals = mismatch.mismatchedFields
            .map(f => f.sourceValue === "" ? "''" : f.sourceValue)
            .join("\n");
        const targetVals = mismatch.mismatchedFields
            .map(f => f.targetValue === "" ? "''" : f.targetValue)
            .join("\n");

        sheet.addRow({
            errorType: "Mismatch",
            recordId: id,
            fields: fieldNames,
            sourceValues: sourceVals,
            targetValues: targetVals,
            missingRecordId: ""
        });
    }

    await workbook.xlsx.writeFile(excelPath);

    // Create zip with the Excel file
    await new Promise((resolve, reject) => {
        const output = fs.createWriteStream(zipPath);
        const archive = archiver("zip", { zlib: { level: 9 } });

        output.on("close", resolve);
        archive.on("error", reject);

        archive.pipe(output);
        archive.file(excelPath, { name: `${baseFileName}.xlsx` });
        archive.finalize();
    });

    // Delete Excel file after zipping to save space
    fs.removeSync(excelPath);

    // Cleanup old files (older than 1 day)
    await cleanupOldFiles(path.join(__dirname, "reports"), 1);
    await cleanupOldFiles(path.join(__dirname, "uploads"), 1);

    return `/reports/${path.basename(zipPath)}`;
}

module.exports = {
    parsePipeSeparatedFile,
    compareRecordsByPrimaryKey,
    generateExcelReportAndZip
};
