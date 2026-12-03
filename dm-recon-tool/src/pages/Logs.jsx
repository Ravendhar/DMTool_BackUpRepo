import React, { useEffect, useState } from "react";

// Helper: Extract and format date/time from string
function extractPrettyDate(rawString) {
    const datePattern = /(\d{2}:\d{2}:\d{2})\s(\d{2})\s(\w{3})\s(\d{4})/g;
    const matches = rawString && rawString.match(datePattern);
    if (!matches || matches.length === 0) return "-";
    const dateStr = matches[matches.length - 1];
    const [time, day, month, year] = dateStr.split(" ");
    const months = { JAN: 0, FEB: 1, MAR: 2, APR: 3, MAY: 4, JUN: 5, JUL: 6, AUG: 7, SEP: 8, OCT: 9, NOV: 10, DEC: 11 };
    const jsDate = new Date(Number(year), months[month], Number(day), ...time.split(":").map(Number));
    return jsDate.toLocaleString("en-GB", {
        day: "2-digit", month: "short", year: "numeric",
        hour: "2-digit", minute: "2-digit", second: "2-digit"
    });
}

export default function ITestLogs({ service, logs: propLogs }) {
    const [logs, setLogs] = useState(propLogs || []);
    const [loading, setLoading] = useState(!propLogs);
    useEffect(() => {
        if (propLogs) {
            setLogs(propLogs);
            setLoading(false);
            return;
        }
        if (!service) {
            setLogs([]);
            setLoading(false);
            return;
        }
        async function fetchLogs() {
            try {
                const res = await fetch(`http://172.24.122.110/PaymentAccelerator/api/v1.0.0/party/getschedulerdetails/${encodeURIComponent(service)}`);
                const data = await res.json();

                setLogs(data.body || []);
            } catch {
                setLogs([]);
            } finally {
                setLoading(false);
            }
        }
        console.log("logs[0].startTime.split(' ').slice(0, 3).join(' ')" + logs[0].startTime.split(' ').slice(0, 3).join(' '));
        fetchLogs();
    }, [service, propLogs]);

    if (loading) return <div>Loading {service} logs...</div>;
    if (!logs.length) return <span>No logs available.</span>;

    return (
        <div>
            <h3>Scheduler Logs for {service}</h3>
            <table style={{ borderCollapse: "collapse", width: "100%" }}>
                <thead>
                    <tr>
                        <th>Log Details</th>
                        <th>Status</th>
                        <th>Start Time</th>
                        <th>Stop Time</th>
                        <th>No. Errors</th>
                        <th>Error File</th>
                        <th>Last Date Found</th>
                    </tr>
                </thead>
                <tbody>
                    {logs.length > 0 ? (
                        <tr style={{ borderBottom: "1px solid #ccc" }}>
                            <td>{logs[0].logDetails || "-"}</td>
                            <td>{logs[0].status || "-"}</td>
                            {/* <td>{logs[0].startTime ? extractPrettyDate(logs[0].startTime) : "-"}</td> */}
                            <td>
                                {logs[0].logDetails
                                    ? logs[0].logDetails.match(/At (.*)/)?.[1] || "-"
                                    : "-"}
                            </td>

                            <td>{logs[0].stopTime ? extractPrettyDate(logs[0].stopTime) : "-"}</td>
                            <td>{logs[0].noOfErrors || "-"}</td>
                            <td>{logs[0].errorFileName || "-"}</td>
                            <td>{logs[0].lastDateFound ? extractPrettyDate(logs[0].lastDateFound) : "-"}</td>
                        </tr>
                    ) : (
                        <tr>
                            <td colSpan={7} style={{ textAlign: "center" }}>No logs available.</td>
                        </tr>
                    )}
                </tbody>

            </table>
        </div>
    );
}
