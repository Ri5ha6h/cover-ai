import { createServerFn } from "@tanstack/react-start"
import { z } from "zod"

const idSchema = z.object({
  resumeId: z.string().min(1),
  accessToken: z.string().min(1),
})

const applicationIdSchema = z.object({
  applicationId: z.string().min(1),
  accessToken: z.string().min(1),
})

export const uploadResume = createServerFn({ method: "POST" })
  .inputValidator((input: FormData) => input)
  .handler(async ({ data }) => {
    const file = data.get("resume")
    const accessToken = data.get("accessToken")

    if (!(file instanceof File)) {
      throw new Error("Attach a resume file before uploading.")
    }
    if (typeof accessToken !== "string" || !accessToken) {
      throw new Error("Authentication required.")
    }

    const { uploadResumeFileWithAuth } = await import("@/server/workflows")
    return uploadResumeFileWithAuth(file, accessToken)
  })

export const reparseResume = createServerFn({ method: "POST" })
  .inputValidator(idSchema)
  .handler(async ({ data }) => {
    const { reparseResumeById } = await import("@/server/workflows")
    return reparseResumeById(data.resumeId, data.accessToken)
  })

export const updateResumeParsedText = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      resumeId: z.string().min(1),
      parsedText: z.string().min(1),
      accessToken: z.string().min(1),
    })
  )
  .handler(async ({ data }) => {
    const { updateResumeTextById } = await import("@/server/workflows")
    await updateResumeTextById(data.resumeId, data.parsedText, data.accessToken)
  })

export const createApplication = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      accessToken: z.string().min(1),
      resumeId: z.string().min(1),
      jobDescription: z.string().min(1),
    })
  )
  .handler(async ({ data }) => {
    const { createApplicationDraft } = await import("@/server/workflows")
    return createApplicationDraft(
      {
        resumeId: data.resumeId,
        jobDescription: data.jobDescription,
      },
      data.accessToken
    )
  })

export const generateVariants = createServerFn({ method: "POST" })
  .inputValidator(applicationIdSchema)
  .handler(async ({ data }) => {
    const { generateApplicationVariants } = await import("@/server/workflows")
    return generateApplicationVariants(data.applicationId, data.accessToken)
  })
