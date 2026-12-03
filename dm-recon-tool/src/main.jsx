import React from "react";
import ReactDOM from "react-dom/client";

import Home from "./pages/Home.jsx";
import "./assets/css/style.css";
import "./assets/css/fonts.css";

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
    <React.StrictMode>
        <Home />
    </React.StrictMode>
);
