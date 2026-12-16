import { createElement } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import { BrowserRouter } from "react-router-dom";
import { ClerkProvider } from "@clerk/clerk-react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppProvider } from "./context/AppContext";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30 * 1000 },
  },
});


// Clerk publishable key from environment
// eslint-disable-next-line react-refresh/only-export-components
const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

if (!PUBLISHABLE_KEY) {
  throw new Error("Add your Clerk Publishable Key to the .env file");
}

// Render root app with Clerk auth, BrowserRouter, and global AppProvider
createRoot(document.getElementById("root")).render(
  createElement(
    ClerkProvider,
    { publishableKey: PUBLISHABLE_KEY },
    createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(
        BrowserRouter,
        null,
        createElement(AppProvider, null, createElement(App))
      )
    )
  )
);
