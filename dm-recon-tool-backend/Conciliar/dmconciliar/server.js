const express = require("express");
const multer = require("multer");
const cors = require("cors");
const path = require("path");
const axios = require("axios");

const {
    parsePipeSeparatedFile,
    compareRecordsByPrimaryKey,
    generateExcelReportAndZip,
} = require("./reconciliation");

const {
    gapFindOnCSVFiles,
    parseCSVFile
} = require("./gapfinder");

const { generateErrorReport } = require("./errorReportGenerator");

const BASE_URL = "http://172.24.122.110/PaymentAccelerator/api/v1.0.0/party";

const app = express();
const PORT = 3000;

// Middleware setup
app.use(cors());
app.use("/reports", express.static(path.join(__dirname, "reports")));

const upload = multer({ dest: "uploads/" });

// Health Check
app.get("/health", (req, res) => {
    res.json({
        status: "UP",
        message: "Node Express server is running"
    });
});

/**
 * POST /reconcile
 * Handles file uploads and performs file reconciliation based on primary key.
 */
app.post(
    "/reconcile",
    upload.fields([{ name: "source" }, { name: "destination" }]),
    async (req, res) => {
        const primaryKey = req.body.primaryKey;

        if (!req.files?.source || !req.files?.destination || !primaryKey) {
            return res.status(400).json({
                message: "Missing files or primary key.",
                downloadAvailable: false,
            });
        }

        const sourceRecords = parsePipeSeparatedFile(req.files.source[0].path);
        const targetRecords = parsePipeSeparatedFile(
            req.files.destination[0].path
        );

        const comparisonResult = compareRecordsByPrimaryKey(
            sourceRecords,
            targetRecords,
            primaryKey
        );

        if (
            comparisonResult.mismatches.length === 0 &&
            comparisonResult.missing.length === 0
        ) {
            return res.json({
                message: "No differences found between the files.",
                downloadAvailable: false,
            });
        }

        try {
            const zipRelativePath = await generateExcelReportAndZip(
                comparisonResult,
                primaryKey
            );

            return res.json({
                message: "Differences found. Download the report.",
                downloadAvailable: true,
                zipPath: zipRelativePath,
            });
        } catch (error) {
            console.error(error);
            return res.status(500).json({
                message: "Error generating report.",
                downloadAvailable: false,
            });
        }
    }
);

app.post("/getErrorReport", upload.single("errorFile"), async (req, res) => {
    if (!req.file) {
        return res.status(400).json({
            message: "Missing uploaded base file.",
            downloadAvailable: false,
        });
    }

    try {
        const zipRelativePath = await generateErrorReport(req.file.path);

        return res.json({
            message: "Error report generated. Download available.",
            downloadAvailable: true,
            zipPath: zipRelativePath,
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Error generating error report.",
            downloadAvailable: false,
        });
    }
});

app.post(
    "/gapfinder",
    upload.fields([{ name: "source" }, { name: "destination" }]),
    async (req, res) => {

        if (!req.files?.source || !req.files?.destination) {
            return res.status(400).json({
                message: "Missing files",
                downloadAvailable: false,
            });
        }

        const sourceRecords = parseCSVFile(req.files.source[0].path);
        const targetRecords = parseCSVFile(req.files.destination[0].path);

        try {
            const excelPath = await gapFindOnCSVFiles(
                sourceRecords,
                targetRecords,
                req.files.source[0].originalname,
                req.files.destination[0].originalname,
            );

            return res.json({
                message: "Differences found. Download the report.",
                downloadAvailable: true,
                zipPath: excelPath,
            });
        } catch (error) {
            console.error(error);
            return res.status(500).json({
                message: "Error generating report.",
                downloadAvailable: false,
            });
        }
    }
);

// GET scheduler details
app.get("/getschedulerdetails/:partyId", async (req, res) => {
    try {
        const { partyId } = req.params;
        const url = `${BASE_URL}/getschedulerdetails/${partyId}`;
        const response = await axios.get(url);
        res.status(response.status).json(response.data);
    } catch (error) {
        console.error(error.message);
        if (error.response) {
            return res.status(error.response.status).json(error.response.data);
        }
        res.status(500).json({
            message: "Failed to call backend API",
            error: error.message
        });
    }
});

// PUT start/stop a service (used by Pause/Resume)
app.put("/startScheduler/:partyId", async (req, res) => {
    try {
        const { partyId } = req.params;
        const url = `${BASE_URL}/startScheduler/${partyId}`;
        const response = await axios.put(url, req.body);
        res.status(response.status).json(response.data);
    } catch (error) {
        console.error(error.message);
        if (error.response) {
            return res.status(error.response.status).json(error.response.data);
        }
        res.status(500).json({
            message: "Failed to call backend API",
            error: error.message
        });
    }
});

// POST verify service (used to kick off a controller run)
app.post("/dmservicecontrol/verify/:partyId", async (req, res) => {
    try {
        const { partyId } = req.params;
        const url = `${BASE_URL}/dmservicecontrol/verify/${partyId}`;
        const response = await axios.put(url, req.body);
        res.status(response.status).json(response.data);
    } catch (error) {
        console.error(error.message);
        if (error.response) {
            return res.status(error.response.status).json(error.response.data);
        }
        res.status(500).json({
            message: "Failed to call backend API",
            error: error.message
        });
    }
});

// Start the Express server
app.listen(PORT, () => {
    console.log(`✅ Server running at http://localhost:${PORT}`);
});
