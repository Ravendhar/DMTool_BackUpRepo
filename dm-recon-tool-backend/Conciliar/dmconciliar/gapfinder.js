const fs = require("fs-extra");
const path = require("path");
const ExcelJS = require("exceljs");

const { cleanupOldFiles } = require("./cleanup");

function parseCSVFile(filePath) {
    const content = fs.readFileSync(filePath, "utf-8");
    const lines = content.trim().split('\n');
    const headers = lines[0].split('|');
    return lines.slice(1).map(line => {
        const values = line.split('|');
        const row = {};
        headers.forEach((h, i) => row[h.trim()] = values[i].trim());
        return row;
    });
}

async function gapFindOnCSVFiles(sourceRecord, destinationRecord, sourceFilenName, destinationFileName) {

    const data1 = sourceRecord;
    const data2 = destinationRecord;

    const map1 = new Map();
    const map2 = new Map();

    data1.forEach(row => map1.set(row.FieldName, row));
    data2.forEach(row => map2.set(row.FieldName, row));

    const uniqueToFile1 = [];
    const uniqueToFile2 = [];
    const differentTypes = [];

    for (let [name, row1] of map1.entries()) {
        if (!map2.has(name)) {
            uniqueToFile1.push(row1);
        } else {
            const row2 = map2.get(name);
            if (row1.Type !== row2.Type || row1.TYPE2 !== row2.TYPE2) {
                differentTypes.push(
                    {
                        fieldName: row1.FieldName,
                        fieldNoInSource: row1.FieldNo,
                        fieldNoInDest: row2.FieldNo,
                        fieldsPropertyInSource: row1.TYPE2,
                        fieldsPropertyInDest: row2.TYPE2,
                        fieldDataTypeSource: row1.Type,
                        fieldDataTypeDest: row2.Type,
                    }
                );
            }
        }
    }

    for (let [name, row2] of map2.entries()) {
        if (!map1.has(name)) {
            uniqueToFile2.push(row2);
        }
    }

    const timestamp = Date.now();
    const reportsDir = path.join(__dirname, "reports");
    fs.ensureDirSync(reportsDir);

    const baseFileName = `gapfinder_${timestamp}`;
    const excelPath = path.join(reportsDir, `${baseFileName}.xlsx`);

    // Create Excel file
    const workbook = new ExcelJS.Workbook();

    const summarySheet = workbook.addWorksheet("Summary");
    summarySheet.columns = [
        { header: "Description", key: "description", width: 50 },
        { header: "Value", key: "value", width: 40 },
    ];

    summarySheet.columns.forEach(col => {
        col.alignment = { wrapText: true, vertical: "top", horizontal: "left" };
    });

    const summaryData = [
        { columnOne: "Lower release", columnTwo: sourceFilenName },
        { columnOne: "Higher release", columnTwo: destinationFileName },
        { columnOne: "", columnTwo: "" },
        { columnOne: "Total Fields in lower release", columnTwo: data1.length - 1 },
        { columnOne: "Total Fields in higher release", columnTwo: data2.length - 1 },
        { columnOne: "No. of fields Unique in lower release", columnTwo: uniqueToFile1.length },
        { columnOne: "No. of fields Unique in higher release", columnTwo: uniqueToFile2.length },
        { columnOne: "No. of fields with differences", columnTwo: differentTypes.length },
    ];

    summaryData.forEach((data) =>
        summarySheet.addRow({
            description: data.columnOne,
            value: data.columnTwo
        })
    );

    const uniqueInSourceSheet = workbook.addWorksheet("Unique in lower release");
    uniqueInSourceSheet.columns = [
        { header: "Field Position", key: "fieldPosition", width: 30 },
        { header: "Field Name", key: "fieldName", width: 40 },
        { header: "Field Type", key: "fieldDataType", width: 40 },
        { header: "Field Property", key: "fieldProperty", width: 40 },
    ];

    uniqueInSourceSheet.columns.forEach(col => {
        col.alignment = { wrapText: true, vertical: "top", horizontal: "left" };
    });

    uniqueToFile1.forEach((data) =>
        uniqueInSourceSheet.addRow({
            fieldPosition: data.FieldNo,
            fieldName: data.FieldName,
            fieldDataType: data.Type,
            fieldProperty: data.TYPE2
        })
    );

    const uniqueInDestSheet = workbook.addWorksheet("Unique in higher release");
    uniqueInDestSheet.columns = [
        { header: "Field Position", key: "fieldPosition", width: 30 },
        { header: "Field Name", key: "fieldName", width: 40 },
        { header: "Field Type", key: "fieldDataType", width: 40 },
        { header: "Field Property", key: "fieldProperty", width: 40 },
    ];

    uniqueInDestSheet.columns.forEach(col => {
        col.alignment = { wrapText: true, vertical: "top", horizontal: "left" };
    });

    uniqueToFile2.forEach((data) =>
        uniqueInDestSheet.addRow({
            fieldPosition: data.FieldNo,
            fieldName: data.FieldName,
            fieldDataType: data.Type,
            fieldProperty: data.TYPE2
        })
    );

    const differenceSheet = workbook.addWorksheet("Differences");
    differenceSheet.columns = [
        { header: "S.No", key: "serialNo", width: 5 },
        { header: "Field Position in lower release", key: "fieldPositionInSrc", width: 20 },
        { header: "Field Position in higher release", key: "fieldPositionInDest", width: 20 },
        { header: "Field Name", key: "fieldName", width: 30 },
        { header: "Field Type in lower release", key: "fieldTypeSource", width: 30 },
        { header: "Field Type in higher release", key: "fieldTypeDest", width: 30 },
        { header: "Field Property in lower release", key: "fieldPropertySource", width: 30 },
        { header: "Field Property in higher release", key: "fieldPropertyDest", width: 30 },
    ];

    differenceSheet.columns.forEach(col => {
        col.alignment = { wrapText: true, vertical: "top", horizontal: "left" };
    });


    differentTypes.forEach((data, index) => {
        differenceSheet.addRow({
            serialNo: index + 1,
            fieldPositionInSrc: data.fieldNoInSource,
            fieldPositionInDest: data.fieldNoInDest,
            fieldName: data.fieldName,
            fieldTypeSource: data.fieldDataTypeSource,
            fieldTypeDest: data.fieldDataTypeDest,
            fieldPropertySource: data.fieldsPropertyInSource,
            fieldPropertyDest: data.fieldsPropertyInDest
        });
    });

    await workbook.xlsx.writeFile(excelPath);

    await cleanupOldFiles(path.join(__dirname, "reports"), 1);
    await cleanupOldFiles(path.join(__dirname, "uploads"), 1);

    return `/reports/${path.basename(excelPath)}`;
}

module.exports = {
    gapFindOnCSVFiles,
    parseCSVFile
};