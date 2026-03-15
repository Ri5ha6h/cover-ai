import { createConvexClient, ensureCurrentUser } from "@/server/convex"
import { anyApi } from "convex/server"

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024

export function assertValidUpload(file: File) {
  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error("Resume exceeds the 10 MB upload limit.")
  }
}

export async function uploadResumeToStorage(input: {
  accessToken: string
  file: File
}) {
  const client = createConvexClient(input.accessToken)
  await ensureCurrentUser(client)

  const uploadUrl = await client.mutation(anyApi.resumes.generateUploadUrl, {})
  const response = await fetch(uploadUrl, {
    method: "POST",
    headers: input.file.type ? { "Content-Type": input.file.type } : undefined,
    body: Buffer.from(await input.file.arrayBuffer()),
  })

  if (!response.ok) {
    throw new Error("Could not store the uploaded resume in Convex storage.")
  }

  const body = (await response.json()) as { storageId?: string }

  if (!body.storageId) {
    throw new Error("Convex storage did not return a file id.")
  }

  return body.storageId
}

export async function readStoredResume(input: {
  accessToken: string
  resumeId: string
}) {
  const client = createConvexClient(input.accessToken)
  await ensureCurrentUser(client)

  const source = await client.query(anyApi.resumes.getSource, {
    resumeId: input.resumeId as never,
  })
  const response = await fetch(source.downloadUrl)

  if (!response.ok) {
    throw new Error("Could not download the stored resume from Convex.")
  }

  return {
    buffer: Buffer.from(await response.arrayBuffer()),
    originalFileName: source.originalFileName,
    mimeType: source.mimeType,
  }
}
