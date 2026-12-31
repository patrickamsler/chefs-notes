import "@fontsource-variable/inter";
import "material-symbols/rounded.css";
// Before the app, whose components override some of these styles.
import "./styles/main.scss";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { App } from "./app.tsx";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {/* Without transitions a navigation is done before the next keystroke, which the search field needs. */}
    <BrowserRouter useTransitions={false}>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
