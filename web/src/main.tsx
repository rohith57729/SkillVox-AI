import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

// Redirect 127.0.0.1 to localhost so Firebase Google & Phone Auth authorized domains work automatically.
if (typeof window !== "undefined" && window.location.hostname === "127.0.0.1") {
  const port = window.location.port ? `:${window.location.port}` : "";
  window.location.replace(
    `${window.location.protocol}//localhost${port}${window.location.pathname}${window.location.search}${window.location.hash}`
  );
} else {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}
