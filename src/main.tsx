import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";

// Apply saved theme before render to avoid flash
const savedTheme = localStorage.getItem("theme");
if (savedTheme && savedTheme !== "system") {
  document.documentElement.setAttribute("data-theme", savedTheme);
}

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
