import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { isWalletEmptyAccountError } from "./utils/cardanoWallet";
import "./index.css";

if (typeof window !== "undefined") {
  window.addEventListener("unhandledrejection", (event) => {
    if (isWalletEmptyAccountError(event.reason)) {
      event.preventDefault();
    }
  });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
