/** Port of the fake backend; `API_URL` of the tested web has to point to it. */
export const backendPort = (): number => {
  const port = Number(process.env.E2E_BACKEND_PORT);
  if (!port) {
    throw new Error("Environment variable E2E_BACKEND_PORT is not set");
  }
  return port;
};
