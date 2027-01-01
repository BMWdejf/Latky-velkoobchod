import { backendPort } from "./env";
import { startFakeBackend } from "./fake-backend";

/** Runs the fake backend for as long as the tests run. */
export default async function globalSetup(): Promise<() => Promise<void>> {
  const server = await startFakeBackend(backendPort());
  return () =>
    new Promise((resolve) => {
      server.close(() => resolve());
      server.closeAllConnections();
    });
}
