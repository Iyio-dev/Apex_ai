import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./index.css";
import "./workspace.css";
import './study.css';
import { ThemeProvider } from "./context/ThemeContext";
import { registerPwaServiceWorker } from "./pwa";

registerPwaServiceWorker();

createRoot(document.getElementById("root")).render(<ThemeProvider><App /></ThemeProvider>);
