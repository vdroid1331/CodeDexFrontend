const env = import.meta.env;

export const PROBLEM_SERVICE_URL = env.VITE_PROBLEM_SERVICE_URL ?? "http://localhost:3000";
export const SUBMISSION_SERVICE_URL = env.VITE_SUBMISSION_SERVICE_URL ?? "http://localhost:3001";
export const SOCKET_SERVICE_URL = env.VITE_SOCKET_SERVICE_URL ?? "http://localhost:3003";
export const AUTH_SERVICE_URL = env.VITE_AUTH_SERVICE_URL ?? "http://localhost:3004";
export const AI_SERVICE_URL = env.VITE_AI_SERVICE_URL ?? "http://localhost:3005";
