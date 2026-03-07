import { mkdir, readFile, rm, writeFile } from "node:fs/promises"
import path from "node:path"
import { appPaths } from "@/server/db"

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024

function sanitizeFilename(name: string) {
  const cleaned = name.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/-+/g, "-")
  return cleaned || "resume"
}

export function assertValidUpload(file: File) {
  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error("Resume exceeds the 10 MB upload limit.")
  }
}

export async function writeUploadedResumeFile(resumeId: string, file: File) {
  await mkdir(appPaths.uploadsDir, { recursive: true })

  const safeName = sanitizeFilename(file.name)
  const resumeDir = path.join(appPaths.uploadsDir, resumeId)
  const relativePath = path.join(
    "data",
    "uploads",
    "resumes",
    resumeId,
    safeName
  )
  const absolutePath = path.join(process.cwd(), relativePath)

  await mkdir(resumeDir, { recursive: true })
  await writeFile(absolutePath, Buffer.from(await file.arrayBuffer()))

  return {
    filePath: relativePath,
    fileSizeBytes: file.size,
  }
}

export async function readStoredResume(filePath: string) {
  return readFile(path.join(process.cwd(), filePath))
}

export async function deleteStoredResume(filePath: string) {
  const absolutePath = path.join(process.cwd(), filePath)
  const resumeDir = path.dirname(absolutePath)

  await rm(absolutePath, { force: true })
  await rm(resumeDir, { recursive: true, force: true })
}
