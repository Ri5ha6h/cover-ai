import { afterEach, describe, expect, it, vi } from "vitest"

const getApplicationRecordMock = vi.fn()
const deleteApplicationRecordMock = vi.fn()
const getResumeByIdMock = vi.fn()
const countApplicationsForResumeMock = vi.fn()
const deleteStoredResumeMock = vi.fn()
const deleteResumeRecordMock = vi.fn()

vi.mock("@/server/repositories", async () => {
  const actual =
    await vi.importActual<typeof import("@/server/repositories")>(
      "@/server/repositories"
    )

  return {
    ...actual,
    countApplicationsForResume: countApplicationsForResumeMock,
    deleteResumeRecord: deleteResumeRecordMock,
    getApplicationRecord: getApplicationRecordMock,
    getResumeById: getResumeByIdMock,
    deleteApplicationRecord: deleteApplicationRecordMock,
  }
})

vi.mock("@/server/storage", async () => {
  const actual =
    await vi.importActual<typeof import("@/server/storage")>(
      "@/server/storage"
    )

  return {
    ...actual,
    deleteStoredResume: deleteStoredResumeMock,
  }
})

describe("deleteApplicationById", () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  it("deletes an existing application record", async () => {
    getApplicationRecordMock.mockResolvedValue({
      id: "application-1",
    })

    const { deleteApplicationById } = await import("@/server/workflows")

    await deleteApplicationById("application-1")

    expect(getApplicationRecordMock).toHaveBeenCalledWith("application-1")
    expect(deleteApplicationRecordMock).toHaveBeenCalledWith("application-1")
  })

  it("throws when the application does not exist", async () => {
    getApplicationRecordMock.mockResolvedValue(null)

    const { deleteApplicationById } = await import("@/server/workflows")

    await expect(deleteApplicationById("missing-app")).rejects.toThrow(
      "Application not found."
    )
    expect(deleteApplicationRecordMock).not.toHaveBeenCalled()
  })
})

describe("deleteResumeById", () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  it("deletes an unused resume record and file", async () => {
    getResumeByIdMock.mockResolvedValue({
      id: "resume-1",
      filePath: "data/uploads/resumes/resume-1/resume.pdf",
    })
    countApplicationsForResumeMock.mockResolvedValue(0)

    const { deleteResumeById } = await import("@/server/workflows")

    await deleteResumeById("resume-1")

    expect(deleteStoredResumeMock).toHaveBeenCalledWith(
      "data/uploads/resumes/resume-1/resume.pdf"
    )
    expect(deleteResumeRecordMock).toHaveBeenCalledWith("resume-1")
  })

  it("blocks deleting a resume that is still used by applications", async () => {
    getResumeByIdMock.mockResolvedValue({
      id: "resume-1",
      filePath: "data/uploads/resumes/resume-1/resume.pdf",
    })
    countApplicationsForResumeMock.mockResolvedValue(2)

    const { deleteResumeById } = await import("@/server/workflows")

    await expect(deleteResumeById("resume-1")).rejects.toThrow(
      "This resume is used by saved applications and cannot be deleted until those applications are removed."
    )

    expect(deleteStoredResumeMock).not.toHaveBeenCalled()
    expect(deleteResumeRecordMock).not.toHaveBeenCalled()
  })
})
