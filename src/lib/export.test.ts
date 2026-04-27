import { describe, expect, it } from "vitest"
import { buildCoverLetterFilename, buildResumeFilename } from "@/lib/export"

describe("cover letter export filenames", () => {
  it("creates a stable slugged filename", () => {
    expect(
      buildCoverLetterFilename({
        companyName: "Northstar Labs",
        roleTitle: "Senior Frontend Engineer",
        extension: "md",
      })
    ).toBe("northstar-labs-senior-frontend-engineer.md")
  })
})

describe("resume export filenames", () => {
  it("builds slugged resume filenames for supported formats", () => {
    expect(
      buildResumeFilename({
        title: "Senior Frontend Resume",
        extension: "pdf",
      })
    ).toBe("senior-frontend-resume.pdf")
    expect(
      buildResumeFilename({
        candidateName: "Ada Lovelace",
        extension: "docx",
      })
    ).toBe("ada-lovelace.docx")
    expect(
      buildResumeFilename({
        extension: "json",
      })
    ).toBe("resume.json")
  })
})
