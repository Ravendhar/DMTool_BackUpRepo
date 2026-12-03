import React, { Suspense, lazy } from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Spinner from "../components/Spinner.jsx";

const Layout = lazy(() => import("./Layout.jsx"));
const ReconcileTool = lazy(() => import("./ReconcileToolPage.jsx"));
const ReportGenerator = lazy(() => import("./ErrorReportToolPage.jsx"));
const ComparisonTool = lazy(() => import("./GapFinderToolPage.jsx"));
const DataUploadTool = lazy(() => import("./DataUploadTool.jsx"));

const NotFound = lazy(() => import("./NotFoundPage.jsx"));

const Home = () => (
    <Router basename="/dm-recon-tool">
        <Suspense fallback={<Spinner />}>
            <Routes>
                <Route element={<Layout />}>
                    <Route index element={<ReconcileTool />} />
                    <Route path="errorReporterTool" element={<ReportGenerator />} />
                    <Route path="comparisonTool" element={<ComparisonTool />} />
                    <Route path="dataUploadTool" element={<DataUploadTool />} />
                </Route>
                <Route path="*" element={<NotFound />} />
            </Routes>
        </Suspense>
    </Router>
);

export default Home;
