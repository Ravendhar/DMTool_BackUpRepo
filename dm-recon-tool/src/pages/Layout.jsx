import React from "react";
import { Outlet, NavLink } from "react-router-dom";

import AspireLogo from "../assets/images/Aspire_logo.svg";
import DataReconLogo from "../assets/images/DataRecon.png";

const Layout = () => {

    const navItems = [
        { to: "/", label: "Reconcile Tool" },
        { to: "/errorReporterTool", label: "Error Report Tool" },
        { to: "/comparisonTool", label: "Gap Finder Tool" },
        { to: "/dataUploadTool", label: "Data Upload Tool" },
    ];

    return (
        <section className="site-wrapper">
            <header className="header-wrapper">
                <div className="header-content">
                    <div className="tool-logo">
                        <img
                            src={DataReconLogo}
                            alt="AIO - Data Recon Tool logo"
                            className="img-fluid"
                        />
                        <span></span>
                    </div>
                    <div className="heading">
                        <h3>DM Reconcilation and Reporting Tool</h3>
                    </div>
                    <div className="company-logo">
                        <NavLink to="http://172.24.122.110/aio/">
                            <img
                                src={AspireLogo}
                                alt="Aspire Systems company logo"
                                className="img-fluid"
                            />
                        </NavLink>
                    </div>
                </div>
            </header>

            <div className="container">
                <nav className="nav-bar">
                    {navItems.map(({ to, label }, index) => (
                        <React.Fragment key={to}>
                            <NavLink
                                to={to}
                                className={({ isActive }) =>
                                    `nav-item${isActive ? " active" : ""}`
                                }
                            >
                                {label}
                            </NavLink>
                            {index < navItems.length - 1 && (
                                <span className="separator"> | </span>
                            )}
                        </React.Fragment>
                    ))}
                </nav>
            </div>

            <main className="site-body container">
                <div className="overcast">
                    <Outlet />
                </div>
            </main>
        </section>
    );
};

export default Layout;
