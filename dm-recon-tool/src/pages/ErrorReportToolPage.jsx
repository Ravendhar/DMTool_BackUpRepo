import React, { useState, useRef } from "react";

import dragAreaUploadImg from "../assets/images/upload.svg";
import fileImg from "../assets/images/file.svg";

function ErrorReportToolPage() {
    const [uploadedFile, setUploadedFile] = useState(null);
    const [resultMessage, setResultMessage] = useState("");
    const [downloadUrl, setDownloadUrl] = useState("");
    const [isDownloadAvailable, setIsDownloadAvailable] = useState(false);
    const [isLoading, setIsLoading] = useState(false);

    const fileInputRef = useRef(null);

    const [tooltipMessage, setTooltipMessage] = useState("");
    const [showTooltip, setShowTooltip] = useState(false);
    const [cursorPosition, setCursorPosition] = useState({ x: 0, y: 0 });
    const [isDraggingOver, setIsDraggingOver] = useState(false);

    const handleFileDrop = (event) => {
        event.preventDefault();
        setIsDraggingOver(false);
        setShowTooltip(false);

        if (uploadedFile) return;

        const droppedFiles = Array.from(event.dataTransfer.files);
        const txtFile = droppedFiles.find(file => file.name.toLowerCase().endsWith(".txt"));

        if (txtFile) {

            if (txtFile.size > 50 * 1024 * 1024) {
                alert("File size exceeds 50MB. Please upload a smaller file.");
                return;
            }

            setUploadedFile(txtFile);

            if (fileInputRef.current) {
                const dataTransfer = new DataTransfer();
                dataTransfer.items.add(txtFile);
                fileInputRef.current.files = dataTransfer.files;
            }
        }
    };

    const handleFormSubmit = async (event) => {
        event.preventDefault();

        if (!uploadedFile) {
            alert("Please upload a .txt file first.");
            return;
        }

        const formData = new FormData();
        formData.append("errorFile", uploadedFile);

        setIsLoading(true);
        try {
            const response = await fetch("http://172.28.113.16:3000/getErrorReport", {
                method: "POST",
                body: formData,
            });

            const result = await response.json();
            setResultMessage(result.message);
            setIsDownloadAvailable(result.downloadAvailable);
            setDownloadUrl(result.zipPath);

            setUploadedFile(null);
            if (fileInputRef.current) fileInputRef.current.value = "";
        } catch (error) {
            console.error(error);
            setResultMessage("An error occurred while generating the report.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <>
            <div className="form-wrapper row error-report">
                <form
                    className="form col-md error-report-form"
                    onSubmit={handleFormSubmit}
                    onDrop={handleFileDrop}
                    onDragOver={(event) => {
                        event.preventDefault();
                        setCursorPosition({ x: event.clientX, y: event.clientY });

                        if (uploadedFile) {
                            setTooltipMessage("Error file already uploaded.");
                            setShowTooltip(true);
                        }
                    }}
                    onDragEnter={(event) => {
                        event.preventDefault();
                        setIsDraggingOver(true);
                    }}
                    onDragLeave={(event) => {
                        event.preventDefault();
                        setIsDraggingOver(false);
                        setShowTooltip(false);
                    }}
                >
                    <div
                        className={`drag-and-drop ${isDraggingOver ? "dragging" : ""}`}
                        style={{
                            opacity: uploadedFile ? 0.9 : 1,
                            pointerEvents: "auto",
                        }}
                    >
                        <img
                            src={uploadedFile ? fileImg : dragAreaUploadImg}
                            alt=""
                            className="img-fluid drag-area-img"
                        />
                        <p>{uploadedFile ? uploadedFile.name : "Drag your DM error (.txt) file here to upload"}</p>
                        <span>{!uploadedFile ? "max size upto 50 MB" : <></>}</span>
                    </div>

                    <div className="input-wrapper-flex">
                        <label>Select an Data Migration Error (.txt) File</label>
                        <div className="file-input-wrapper">
                            <label className="file-label">
                                <input
                                    type="file"
                                    accept=".txt"
                                    ref={fileInputRef}
                                    onChange={(event) => {
                                        const selectedFile = event.target.files[0];
                                        if (selectedFile) {
                                            if (selectedFile.size > 50 * 1024 * 1024) {
                                                alert("File size exceeds 50MB. Please upload a smaller file.");
                                                event.target.value = ""; // clear the file input
                                                return;
                                            }
                                            setUploadedFile(selectedFile);
                                        }
                                    }}
                                />
                                <span className="button">Choose File</span>
                            </label>
                            <div className="file-name">
                                {uploadedFile ? uploadedFile.name : "No file chosen"}
                            </div>
                        </div>
                    </div>

                    <button type="submit" className="submit-button" disabled={isLoading}>
                        {isLoading ? "Processing..." : "Submit"}
                    </button>
                </form>

                <div className="result-box col-md">
                    {isLoading ? (
                        <div className="spinner"></div>
                    ) : (
                        <>
                            <p>{resultMessage || "Awaiting file upload..."}</p>
                            {isDownloadAvailable && (
                                <>
                                    <img
                                        src={fileImg || undefined}
                                        alt=""
                                        className="img-fluid drag-area-img"
                                    />
                                    <span>Error_Report.zip</span>
                                    <a
                                        href={`http://172.28.113.16:3000${downloadUrl}`}
                                        download="Error_Report.zip"
                                        className="download-btn"
                                    >
                                        Download Report (ZIP)
                                    </a>
                                </>
                            )}
                        </>
                    )}
                </div>

                {showTooltip && (
                    <div
                        className="tooltip"
                        style={{
                            top: cursorPosition.y - 40,
                            left: cursorPosition.x,
                        }}
                    >
                        {tooltipMessage}
                    </div>
                )}
            </div>

            <div className="note-box">
                <div className="note-box-content">
                    <h3>Notes:</h3>
                    {/* <h4>Error Report Tool</h4> */}
                    <ul>
                        <li>
                            The Error Report Tool is analyze the DM Migration error file and create a user understandable excel report
                        </li>
                        <li>
                            The result of this tool will be a downloadable file
                        </li>
                    </ul>
                </div>
            </div>
        </>
    );
}

export default ErrorReportToolPage;
