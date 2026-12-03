import React, { useState, useRef, useEffect } from "react";
import Swal from "sweetalert2";
import "../assets/css/DataUploadTool.css";
import { FaRegPauseCircle } from "react-icons/fa";
import { RxResume } from "react-icons/rx";
import { AiOutlinePlus, AiOutlineMinus } from "react-icons/ai";
import ITestLogs from "./Logs.jsx";

const NODE_API_BASE = "http://172.28.113.16:3000";

export default function DataUploadTool() {
    const [runningStatus, setRunningStatus] = useState(false);
    const [errors, setErrors] = useState({});
    const [rowStatus, setRowStatus] = useState([true, true, true]);
    const [currentRunningIndex, setCurrentRunningIndex] = useState(null);
    const [allLogs, setAllLogs] = useState([]);
    const [serviceStatusMap, setServiceStatusMap] = useState({});
    const [paused, setPaused] = useState(false);
    const pauseResolveRef = useRef(null);
    const stateOfServiceRef = useRef("STOP"); // Added this missing declaration

    // eslint-disable-next-line no-unused-vars
    const [stateOfService, setStateOfService] = useState("STOP");

    // Pagination state
    const [currentPage, setCurrentPage] = useState(1);
    const rowsPerPage = 5;

    const [tableData, setTableData] = useState([
        { schedulerRequired: "Yes", sequenceNo: "1", controller: "I.TEST1", agents: "1" },
        { schedulerRequired: "Yes", sequenceNo: "2", controller: "I.TEST2", agents: "2" },
        { schedulerRequired: "Yes", sequenceNo: "3", controller: "I.TEST3", agents: "10" },
    ]);

    // eslint-disable-next-line no-unused-vars
    const [stateCounter, setStateCounter] = useState(0);

    // Calculate pagination indices
    const indexOfLastRow = currentPage * rowsPerPage;
    const indexOfFirstRow = indexOfLastRow - rowsPerPage;
    const currentRows = tableData.slice(indexOfFirstRow, indexOfLastRow);
    const totalPages = Math.ceil(tableData.length / rowsPerPage);

    useEffect(() => {
        const interval = setInterval(() => {
            tableData.forEach(({ controller }) => {
                updateServiceStatus(controller);
            });
        }, 5000);

        tableData.forEach(({ controller }) => updateServiceStatus(controller));
        return () => clearInterval(interval);
    }, [tableData]);

    const updateServiceStatus = async (controller) => {
        try {
            const url = `${NODE_API_BASE}/getschedulerdetails/${encodeURIComponent(controller)}`;
            const res = await fetch(url);
            if (!res.ok) return;
            const data = await res.json();
            const status = data.body && data.body.length > 0 ? data.body[0].status : null;
            setServiceStatusMap((prev) => ({ ...prev, [controller]: status }));
        } catch (e) {
            console.error("Failed to update status for", controller, e);
        }
    };

    const handleInputChange = (index, field, value) => {
        if (field === "sequenceNo") {
            if (value === "" || /^[0-9\b]+$/.test(value)) {
                const isDuplicate = tableData.some((row, i) => i !== index && row.sequenceNo === value);
                if (isDuplicate) {
                    const newData = [...tableData];
                    newData[index][field] = "";
                    setTableData(newData);
                    setErrors((prev) => ({ ...prev, [`sequenceNo-${index}`]: "Sequence No must be unique" }));
                } else {
                    const newData = [...tableData];
                    newData[index][field] = value;
                    setTableData(newData);
                    setErrors((prev) => {
                        const copy = { ...prev };
                        delete copy[`sequenceNo-${index}`];
                        return copy;
                    });
                }
            } else {
                const newData = [...tableData];
                newData[index][field] = "";
                setTableData(newData);
                setErrors((prev) => ({ ...prev, [`sequenceNo-${index}`]: "Only numbers allowed" }));
            }
        } else {
            const newData = [...tableData];
            newData[index][field] = value;
            setTableData(newData);
        }
    };

    const handleAddRow = () => {
        const newSeq =
            tableData.length > 0 ? Math.max(...tableData.map((r) => Number(r.sequenceNo))) + 1 : 1;
        setTableData((prev) => [
            ...prev,
            { schedulerRequired: "Yes", sequenceNo: String(newSeq), controller: "", agents: "1" },
        ]);
        setRowStatus((prev) => [...prev, true]);
        if (tableData.length + 1 > rowsPerPage * totalPages) {
            setCurrentPage(totalPages + 1);
        }
    };

    const handleRemoveRow = () => {
        if (tableData.length <= 1) {
            Swal.fire({
                icon: "warning",
                title: "Cannot remove",
                text: "At least one row is required.",
            });
            return;
        }
        setTableData((prev) => prev.slice(0, -1));
        setRowStatus((prev) => prev.slice(0, -1));
        if (currentPage > 1 && tableData.length - 1 <= rowsPerPage * (currentPage - 1)) {
            setCurrentPage(currentPage - 1);
        }
    };

    const waitUntilResumed = () =>
        new Promise((resolve) => {
            pauseResolveRef.current = resolve;
        });

    const handlePauseResumeClick = async (index, operation) => {
        const controllerValue = tableData[index].controller;
        const apiUrl = `${NODE_API_BASE}/startScheduler/${encodeURIComponent(controllerValue)}`;

        const requestBody = {
            body: {
                userId: "INPUTTER",
                jobOperation: operation, // "START" or "STOP"
            },
        };

        try {
            const response = await fetch(apiUrl, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(requestBody),
            });

            if (!response.ok) {
                Swal.fire({
                    icon: "error",
                    title: `API call failed`,
                    text: `Failed to ${operation} job for ${controllerValue} with status: ${response.status}`,
                });
                return;
            }

            await response.json();

            setRowStatus((prevStatus) => {
                const newStatus = [...prevStatus];
                newStatus[index] = operation === "START";
                return newStatus;
            });

            if (operation === "STOP") {
                setPaused(true);
            } else if (operation === "START") {
                setPaused(false);
                if (pauseResolveRef.current) {
                    pauseResolveRef.current();
                    pauseResolveRef.current = null;
                }
            }
        } catch (error) {
            Swal.fire({
                icon: "error",
                title: "API call error",
                text: error.message || "Error calling API",
            });
            console.error(error);
        }
    };

    const handlePauseResumeClickWrapper = (index, operation) => {
        if (index !== currentRunningIndex) {
            Swal.fire({
                icon: "warning",
                title: "Action not allowed",
                text: "You can only pause/resume the currently running service.",
            });
            return;
        }
        handlePauseResumeClick(index, operation);
    };

    const pollSchedulerUntilStop = (
        controller,
        stateOfServiceRef,
        setStateCounter,
        setStateOfService
    ) => {
        return new Promise((resolve, reject) => {
            let localStateCounter = 0;

            const interval = setInterval(async () => {
                try {
                    const url = `${NODE_API_BASE}/getschedulerdetails/${encodeURIComponent(controller)}`;
                    const response = await fetch(url);
                    if (!response.ok) {
                        clearInterval(interval);
                        reject(new Error(`Failed to get scheduler details for ${controller}`));
                        return;
                    }
                    const data = await response.json();
                    const currentStatus = data.body && data.body.length > 0 ? data.body[0].status : null;

                    if (stateOfServiceRef.current !== currentStatus) {
                        localStateCounter++;
                        setStateCounter((prev) => (prev || 0) + 1);
                        setStateOfService(currentStatus);
                        stateOfServiceRef.current = currentStatus;

                        if (localStateCounter === 2) {
                            localStateCounter = 0;
                            setStateCounter(0);
                            clearInterval(interval);
                            resolve();
                            return;
                        }
                    }
                } catch (err) {
                    clearInterval(interval);
                    reject(err);
                }
            }, 2000);
        });
    };

    const fetchLogsForService = async (service) => {
        try {
            const res = await fetch(
                `${NODE_API_BASE}/getschedulerdetails/${encodeURIComponent(service)}`
            );
            const data = await res.json();
            return data.body || [];
        } catch (error) {
            console.error(`Failed to fetch logs for ${service}:`, error);
            return [];
        }
    };

    const processServicesSequentially = async () => {
        const dataSnapshot = [...tableData];

        for (let i = 0; i < dataSnapshot.length; i++) {
            const { controller, agents } = dataSnapshot[i];
            if (!controller) {
                Swal.fire({
                    icon: "error",
                    title: "Validation Error",
                    text: `Controller is required in row ${i + 1}`,
                });
                continue;
            }

            setCurrentRunningIndex(i);

            while (paused) {
                await waitUntilResumed();
            }

            try {
                const verifyUrl = `${NODE_API_BASE}/dmservicecontrol/verify/${encodeURIComponent(controller)}`;
                const verifyBody = {
                    body: {
                        noOfSessions: agents || "0"
                    }
                };

                const verifyResponse = await fetch(verifyUrl, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(verifyBody),
                });

                if (!verifyResponse.ok) {
                    Swal.fire({
                        icon: "error",
                        title: "API Error",
                        text: `Verify API failed for ${controller} with status ${verifyResponse.status}`,
                    });
                    continue;
                }

                await pollSchedulerUntilStop(controller, stateOfServiceRef, setStateCounter, setStateOfService);

                console.log(`${controller} has reached STOP status.`);

                const logsForService = await fetchLogsForService(controller);
                setAllLogs((prevLogs) => {
                    const filtered = prevLogs.filter((log) => log.service !== controller);
                    return [...filtered, { service: controller, logs: logsForService }];
                });
            } catch (error) {
                Swal.fire({
                    icon: "error",
                    title: "API call error",
                    text: error.message || `Error processing ${controller}`,
                });
                console.error(error);
            }

            while (paused) {
                await waitUntilResumed();
            }
        }
        setCurrentRunningIndex(null);
        Swal.fire({
            icon: "success",
            title: "All services processed",
            timer: 2000,
        });
    };

    const handleStartPauseClick = async () => {
        if (runningStatus) {
            return; // Prevent multiple calls if already running
        }
        for (let i = 0; i < tableData.length; i++) {
            const row = tableData[i];
            for (const [key, value] of Object.entries(row)) {
                if (value === "" || value == null) {
                    Swal.fire({
                        icon: "error",
                        title: "Validation Error",
                        text: `Empty in row ${i + 1} for ${key}`,
                    });
                    return;
                }
            }
        }
        setRunningStatus(true);
        await processServicesSequentially();
        setRunningStatus(false);
    };

    // eslint-disable-next-line no-unused-vars
    const currentRunningService =
        currentRunningIndex !== null && tableData[currentRunningIndex]
            ? tableData[currentRunningIndex].controller
            : null;

    return (
        <div className="upload-main-container">
            <button
                type="button"
                className="submit-button upload-btn"
                onClick={handleStartPauseClick}
                disabled={runningStatus}
            >
                {runningStatus ? "Processing..." : "Start"}
            </button>

            <table>
                <thead>
                    <tr>
                        <th>Sequence No</th>
                        <th>Controller/Service Name</th>
                        <th>Agents</th>
                        <th>Pause / Resume</th>
                        <th>Service Status</th>
                    </tr>
                </thead>
                <tbody>
                    {currentRows.map((row, idx) => {
                        const index = indexOfFirstRow + idx;
                        return (
                            <tr key={index}>
                                <td>
                                    <input
                                        type="text"
                                        value={row.sequenceNo}
                                        onChange={(e) => handleInputChange(index, "sequenceNo", e.target.value)}
                                        placeholder={errors[`sequenceNo-${index}`] || ""}
                                        style={{
                                            borderColor: errors[`sequenceNo-${index}`] ? "red" : undefined,
                                            color: errors[`sequenceNo-${index}`] ? "red" : undefined,
                                        }}
                                        disabled={runningStatus}
                                    />
                                </td>
                                <td>
                                    <input
                                        type="text"
                                        value={row.controller}
                                        onChange={(e) => handleInputChange(index, "controller", e.target.value)}
                                        disabled={runningStatus}
                                    />
                                </td>
                                <td>
                                    <input
                                        type="number"
                                        value={row.agents}
                                        onChange={(e) => handleInputChange(index, "agents", e.target.value)}
                                        disabled={runningStatus}
                                    />
                                </td>
                                <td>
                                    {rowStatus[index] ? (
                                        <FaRegPauseCircle
                                            className="pause"
                                            style={{
                                                cursor:
                                                    index === currentRunningIndex && serviceStatusMap[row.controller] === "START"
                                                        ? "pointer"
                                                        : "not-allowed",
                                                marginRight: "5px",
                                                opacity:
                                                    index === currentRunningIndex && serviceStatusMap[row.controller] === "START"
                                                        ? 1
                                                        : 0.5,
                                            }}
                                            title="Pause"
                                            onClick={() => {
                                                if (
                                                    index === currentRunningIndex &&
                                                    serviceStatusMap[row.controller] === "START"
                                                ) {
                                                    handlePauseResumeClickWrapper(index, "STOP");
                                                }
                                            }}
                                        />
                                    ) : (
                                        <RxResume
                                            style={{
                                                cursor: index === currentRunningIndex ? "pointer" : "not-allowed",
                                                opacity: index === currentRunningIndex ? 1 : 0.5,
                                            }}
                                            title="Resume"
                                            onClick={() => handlePauseResumeClickWrapper(index, "START")}
                                            disabled={runningStatus}
                                        />
                                    )}
                                </td>
                                <td>
                                    {serviceStatusMap[row.controller] ? (
                                        serviceStatusMap[row.controller] === "START" ? (
                                            <span style={{ color: "green", fontWeight: "bold" }}>Start</span>
                                        ) : (
                                            <span style={{ color: "red", fontWeight: "bold" }}>Stop</span>
                                        )
                                    ) : (
                                        <span>Loading...</span>
                                    )}
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
                <tfoot>
                    <tr>
                        <td colSpan={5} style={{ textAlign: "center", padding: "10px" }}>
                            <button
                                onClick={handleAddRow}
                                disabled={runningStatus}
                                style={{
                                    marginRight: "10px",
                                    borderRadius: "4px",
                                    border: "1.5px solid #3f51b5",
                                    backgroundColor: "#f4f6fa",
                                    color: "#3f51b5",
                                    padding: "6px 12px",
                                    fontWeight: 600,
                                    cursor: runningStatus ? "not-allowed" : "pointer",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px",
                                }}
                            >
                                <AiOutlinePlus size={18} /> Add Row
                            </button>
                            <button
                                onClick={handleRemoveRow}
                                disabled={runningStatus}
                                style={{
                                    borderRadius: "4px",
                                    border: "1.5px solid #d32f2f",
                                    backgroundColor: "#f7edeb",
                                    color: "#d32f2f",
                                    padding: "6px 12px",
                                    fontWeight: 600,
                                    cursor: runningStatus ? "not-allowed" : "pointer",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px",
                                }}
                            >
                                <AiOutlineMinus size={18} /> Remove Row
                            </button>
                        </td>
                    </tr>
                    <tr>
                        <td colSpan={5} style={{ textAlign: "center", padding: "8px" }}>
                            <button
                                onClick={() => setCurrentPage(Math.max(currentPage - 1, 1))}
                                disabled={currentPage === 1}
                                style={{
                                    marginRight: 10,
                                    padding: "6px 10px",
                                    cursor: currentPage === 1 ? "not-allowed" : "pointer",
                                }}
                            >
                                Previous
                            </button>
                            <span>
                                Page {currentPage} of {totalPages}
                            </span>
                            <button
                                onClick={() => setCurrentPage(Math.min(currentPage + 1, totalPages))}
                                disabled={currentPage === totalPages}
                                style={{
                                    marginLeft: 10,
                                    padding: "6px 10px",
                                    cursor: currentPage === totalPages ? "not-allowed" : "pointer",
                                }}
                            >
                                Next
                            </button>
                        </td>
                    </tr>
                </tfoot>
            </table>

            <h3>Logs</h3>
            {allLogs.map(({ service, logs }) => (
                <div key={service} style={{ marginBottom: "2rem" }}>
                    <ITestLogs service={service} logs={logs} />
                </div>
            ))}
        </div>
    );
}
