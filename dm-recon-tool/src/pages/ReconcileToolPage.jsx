import React, { useState, useRef } from "react";

import dragAreaUploadImg from "../assets/images/upload.svg";
import fileImg from "../assets/images/file.svg";

function ReconcileToolPage() {
    const [sourceFile, setSourceFile] = useState(null);
    const [destinationFile, setDestinationFile] = useState(null);
    const [primaryKeyColumn, setPrimaryKeyColumn] = useState("");
    const [downloadUrl, setDownloadUrl] = useState("");
    const [isDownloadAvailable, setIsDownloadAvailable] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const sourceFileInputRef = useRef(null);
    const destinationFileInputRef = useRef(null);

    const [tooltipMessage, setTooltipMessage] = useState("");
    const [isTooltipVisible, setIsTooltipVisible] = useState(false);
    const [tooltipPosition, setTooltipPosition] = useState({ x: 0, y: 0 });

    const [isDraggingSource, setIsDraggingSource] = useState(false);
    const [isDraggingDestination, setIsDraggingDestination] = useState(false);

    const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB

    const handleFileDrop = (event, fileType) => {
        event.preventDefault();
        const files = Array.from(event.dataTransfer.files);
        if (files.length === 0) return;

        if (fileType === "source" && !sourceFile) {
            const txtFile = files.find(file => file.name.toLowerCase().endsWith(".txt") && file.size <= MAX_FILE_SIZE);
            if (txtFile) {
                setSourceFile(txtFile);
                const dataTransfer = new DataTransfer();
                dataTransfer.items.add(txtFile);
                sourceFileInputRef.current.files = dataTransfer.files;
            } else {
                alert("Please upload a .txt file under 50MB.");
            }
        }

        if (fileType === "destination" && !destinationFile) {
            const csvFile = files.find(file => file.name.toLowerCase().endsWith(".csv") && file.size <= MAX_FILE_SIZE);
            if (csvFile) {
                setDestinationFile(csvFile);
                const dataTransfer = new DataTransfer();
                dataTransfer.items.add(csvFile);
                destinationFileInputRef.current.files = dataTransfer.files;
            } else {
                alert("Please upload a .csv file under 50MB.");
            }
        }

        setIsDraggingSource(false);
        setIsDraggingDestination(false);
        setIsTooltipVisible(false);
    };

    const handleFileDragOver = (event, fileAlreadyUploaded, message) => {
        event.preventDefault();
        setTooltipPosition({ x: event.clientX, y: event.clientY });

        if (fileAlreadyUploaded) {
            setTooltipMessage(message);
            setIsTooltipVisible(true);
        }
    };

    const handleSubmitForm = async (event) => {
        event.preventDefault();

        if (!sourceFile || !destinationFile || !primaryKeyColumn) {
            alert("Please upload both files and enter the primary key column name.");
            return;
        }

        const formData = new FormData();
        formData.append("source", sourceFile);
        formData.append("destination", destinationFile);
        formData.append("primaryKey", primaryKeyColumn);

        setIsSubmitting(true);
        try {
            const response = await fetch("http://172.28.113.16:3000/reconcile", {
                method: "POST",
                body: formData,
            });
            const result = await response.json();

            // setResultMessage(result.message);
            setIsDownloadAvailable(result.downloadAvailable);
            setDownloadUrl(result.zipPath);

            // Reset form state
            setSourceFile(null);
            setDestinationFile(null);
            setPrimaryKeyColumn("");
            if (sourceFileInputRef.current) sourceFileInputRef.current.value = "";
            if (destinationFileInputRef.current) destinationFileInputRef.current.value = "";
        } catch (error) {
            console.error("Error during reconciliation:", error);
            // setResultMessage("An error occurred during reconciliation.");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="form-wrapper row flex-column"> {/*recon-form */}
            <form className="form" onSubmit={handleSubmitForm}>
                <div className="form-content row">
                    {/* Source File Upload */}
                    <div className="input-area col-md">
                        <div
                            onDragOver={(event) =>
                                handleFileDragOver(event, sourceFile, "Source file is already uploaded.")
                            }
                            onDragEnter={(event) => {
                                event.preventDefault();
                                setIsDraggingSource(true);
                            }}
                            onDragLeave={(event) => {
                                event.preventDefault();
                                setIsDraggingSource(false);
                                setIsTooltipVisible(false);
                            }}
                            onDrop={(event) => handleFileDrop(event, "source")}
                            className={`drag-and-drop ${isDraggingSource ? "dragging" : ""}`}
                            style={{
                                opacity: sourceFile ? 0.9 : 1,
                                pointerEvents: "auto",
                            }}
                        >
                            <img src={sourceFile ? fileImg : dragAreaUploadImg} alt="" className="img-fluid drag-area-img" />
                            <p>{sourceFile ? sourceFile.name : "Drag your DM Source file (.txt) to upload"}</p>
                            <span>{!sourceFile ? "max size upto 50 MB" : <></>}</span>
                        </div>

                        <div className="input-wrapper-flex">
                            <label>Select a Data Migration Source (.txt) file</label>
                            <div className="file-input-wrapper">
                                <label className="file-label">
                                    <input
                                        type="file"
                                        accept=".txt"
                                        ref={sourceFileInputRef}
                                        onChange={(event) => {
                                            const file = event.target.files[0];
                                            if (file && file.size <= MAX_FILE_SIZE) {
                                                setSourceFile(file);
                                            } else {
                                                alert("File size exceeds 50MB or is invalid. Please choose another.");
                                                event.target.value = "";
                                            }
                                        }}
                                    />
                                    <span className="button">Choose File</span>
                                </label>
                                <div className="file-name">
                                    {sourceFile ? sourceFile.name : "No file chosen"}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Destination File Upload */}
                    <div className="input-area col-md">
                        <div
                            onDragOver={(event) =>
                                handleFileDragOver(event, destinationFile, "Destination file is already uploaded.")
                            }
                            onDragEnter={(event) => {
                                event.preventDefault();
                                setIsDraggingDestination(true);
                            }}
                            onDragLeave={(event) => {
                                event.preventDefault();
                                setIsDraggingDestination(false);
                                setIsTooltipVisible(false);
                            }}
                            onDrop={(event) => handleFileDrop(event, "destination")}
                            className={`drag-and-drop ${isDraggingDestination ? "dragging" : ""}`}
                            style={{
                                opacity: destinationFile ? 0.9 : 1,
                                pointerEvents: "auto",
                            }}
                        >
                            <img src={destinationFile ? fileImg : dragAreaUploadImg} alt="" className="img-fluid drag-area-img" />
                            <p>{destinationFile ? destinationFile.name : "Drag your DM Extract file (.csv) to upload"}</p>
                            <span>{!destinationFile ? "max size upto 50 MB" : <></>}</span>
                        </div>

                        <div className="input-wrapper-flex">
                            <label>Select a Data Migration Extract (.csv) file</label>
                            <div className="file-input-wrapper">
                                <label className="file-label">
                                    <input
                                        type="file"
                                        accept=".csv"
                                        ref={destinationFileInputRef}
                                        onChange={(event) => {
                                            const file = event.target.files[0];
                                            if (file && file.size <= MAX_FILE_SIZE) {
                                                setDestinationFile(file);
                                            } else {
                                                alert("File size exceeds 50MB or is invalid. Please choose another.");
                                                event.target.value = "";
                                            }
                                        }}
                                    />
                                    <span className="button">Choose File</span>
                                </label>
                                <div className="file-name">
                                    {destinationFile ? destinationFile.name : "No file chosen"}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Primary Key Input */}
                    <div className="input-wrapper-flex text-input col-md">
                        <label>Enter Primary Key Column Name</label>
                        <span>*will be used for the file reconcilation</span>
                        <input
                            type="text"
                            placeholder="e.g. ID"
                            value={primaryKeyColumn}
                            onChange={(event) => setPrimaryKeyColumn(event.target.value)}
                            required
                        />
                    </div>

                    <div className="btn-box col-md">
                        <button
                            type="submit"
                            className="submit-button"
                            disabled={isSubmitting}
                        >
                            {isSubmitting ? "Processing..." : "Submit"}
                        </button>
                        {isSubmitting ? (
                            <div className="spinner"></div>
                        ) : (
                            <>
                                {isDownloadAvailable && (
                                    <a
                                        href={`http://172.28.113.16:3000${downloadUrl}`}
                                        download="Reconciliation_Report.zip"
                                        className="download-btn"
                                    >
                                        Download Report (ZIP)
                                    </a>
                                )}
                            </>
                        )}
                    </div>
                </div>
            </form>

            <div className="note-box">
                <div className="note-box-content">
                    <h3>Notes:</h3>
                    {/* <h4>Reconcile Tool</h4> */}
                    <ul>
                        <li>
                            Reconcile Tool is compare and find the variations in the DM migration file (Source.txt) and the Extract file from Transact (Destination.csv).
                        </li>
                        <li>
                            The result of this tool will be a downloadable file
                        </li>
                    </ul>
                </div>
            </div>

            {isTooltipVisible && (
                <div
                    className="tooltip"
                    style={{
                        top: tooltipPosition.y - 40,
                        left: tooltipPosition.x,
                    }}
                >
                    {tooltipMessage}
                </div>
            )}
        </div>
    );
}

export default ReconcileToolPage;
