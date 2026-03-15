import { ConvexHttpClient } from "convex/browser"
import { anyApi } from "convex/server"

function getConvexUrl() {
  const value = process.env.CONVEX_URL ?? process.env.VITE_CONVEX_URL

  if (!value) {
    throw new Error("Missing CONVEX_URL or VITE_CONVEX_URL.")
  }

  return value
}

export function createConvexClient(accessToken: string) {
  if (!accessToken) {
    throw new Error("Authentication required.")
  }

  const client = new ConvexHttpClient(getConvexUrl())
  client.setAuth(accessToken)
  return client
}

export async function ensureCurrentUser(client: ConvexHttpClient) {
  await client.mutation(anyApi.users.syncCurrent, {})
}
