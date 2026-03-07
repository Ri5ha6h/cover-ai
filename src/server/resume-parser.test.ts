import { describe, expect, it } from "vitest"
import {
  detectResumeSourceKind,
  deriveResumeProfile,
  normalizeParsedText,
} from "@/server/resume-parser"

describe("resume parser helpers", () => {
  it("detects supported resume source kinds by file type", () => {
    expect(detectResumeSourceKind("resume.txt", "text/plain")).toBe("text")
    expect(detectResumeSourceKind("resume.pdf", "application/pdf")).toBe("pdf")
    expect(detectResumeSourceKind("resume.png", "image/png")).toBe("image")
  })

  it("normalizes whitespace while preserving readable structure", () => {
    const parsed = normalizeParsedText(
      "Jane Doe\r\n\r\n  Senior Engineer   \n\nBuilt   React systems \n"
    )

    expect(parsed).toBe("Jane Doe\n\nSenior Engineer\n\nBuilt React systems")
  })

  it("derives a lightweight resume profile", () => {
    const profile = deriveResumeProfile(
      "Jane Doe\nSenior Engineer\nBuilt React and TypeScript systems at Acme"
    )

    expect(profile.candidateName).toBe("Jane Doe")
    expect(profile.topSkills).toContain("react")
    expect(profile.recentCompanies).toContain("Acme")
  })
})
