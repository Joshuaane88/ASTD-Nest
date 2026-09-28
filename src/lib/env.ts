import "server-only";

/**
 * Server-side environment access with validation.
 *
 * Import this ONLY from server code (route handlers, server libs). The
 * `server-only` guard turns any accidental client import into a build error,
 * preventing the Google server key and OpenAI key from leaking to the browser.
 */

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Missing required environment variable: ${name}. ` +
        `Add it to .env.local (see .env.example).`,
    );
  }
  return value;
}

export const serverEnv = {
  get googleMapsServerKey(): string {
    return required("GOOGLE_MAPS_SERVER_KEY");
  },
  get openaiApiKey(): string {
    return required("OPENAI_API_KEY");
  },
};

/**
 * The browser Maps key is intentionally read directly from the
 * `NEXT_PUBLIC_`-prefixed variable in client code. It is not secret (it ships
 * in the bundle) and must be restricted by HTTP referrer in Google Cloud.
 */
export const PUBLIC_MAPS_KEY_ENV = "NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY";
