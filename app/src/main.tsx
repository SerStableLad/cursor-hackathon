import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ClerkProvider, useAuth } from "@clerk/clerk-react";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { ConvexReactClient } from "convex/react";
import "./index.css";
import App from "./App.tsx";
import { ErrorBoundary } from "./ErrorBoundary.tsx";

function isValidUrl(s: unknown): boolean {
  if (!s || typeof s !== "string") return false;
  try {
    new URL(s);
    return true;
  } catch {
    return false;
  }
}

const rootEl = document.getElementById("root")!;
const noAuth =
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).get("noauth") === "1";

const PK = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined;
const CONVEX_URL = import.meta.env.VITE_CONVEX_URL as string | undefined;
const pkMissing = !PK || !/^pk_/.test(PK);
const convexInvalid = !isValidUrl(CONVEX_URL);
const hasConfigError = pkMissing || convexInvalid;

if (noAuth) {
  createRoot(rootEl).render(
    <StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </StrictMode>,
  );
} else if (hasConfigError) {
  createRoot(rootEl).render(
    <StrictMode>
      <div className="bg-red-500/20 border border-red-500/50 p-8 flex flex-col gap-4 container mx-auto">
        <h1 className="text-xl font-bold">Missing or invalid env configuration</h1>
        {pkMissing ? (
          <p>
            Add <code>VITE_CLERK_PUBLISHABLE_KEY</code> to <code>.env.local</code>
            . It should start with <code>pk_</code>.
          </p>
        ) : null}
        {convexInvalid ? (
          <p>
            Add a valid <code>VITE_CONVEX_URL</code> (e.g. https://...convex.cloud)
            to <code>.env.local</code>.
          </p>
        ) : null}
        <p className="text-sm text-sage-ink/70">
          Once set, restart the dev server so Vite picks up changes.
        </p>
      </div>
    </StrictMode>,
  );
} else {
  const convex = new ConvexReactClient(CONVEX_URL as string);
  createRoot(rootEl).render(
    <StrictMode>
      <ErrorBoundary>
        <ClerkProvider publishableKey={PK}>
          <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
            <App />
          </ConvexProviderWithClerk>
        </ClerkProvider>
      </ErrorBoundary>
    </StrictMode>,
  );
}
