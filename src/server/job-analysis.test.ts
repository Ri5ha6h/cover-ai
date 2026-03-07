import { describe, expect, it } from "vitest"
import {
  detectMissingRequirements,
  extractApplicationMetadata,
} from "@/server/job-analysis"

describe("job analysis", () => {
  it("extracts company, role, and requirement signals", () => {
    const jobDescription = `
Senior Frontend Engineer
Company: Northstar Labs

Requirements:
- Must have React and TypeScript experience
- Experience with Node.js and SQL
`

    const metadata = extractApplicationMetadata(jobDescription)

    expect(metadata.companyName).toBe("Northstar Labs")
    expect(metadata.roleTitle).toContain("Senior Frontend Engineer")
    expect(metadata.requiredSkills).toEqual(
      expect.arrayContaining(["react", "typescript", "node", "sql"])
    )
  })

  it("flags missing must-have requirements from the resume", () => {
    const resumeText =
      "Jane Doe\nFrontend Engineer\nBuilt interfaces with JavaScript and CSS."
    const jobDescription = `
Staff Frontend Engineer
Requirements:
- Must have React and TypeScript experience
- Experience with SQL
`

    const blockers = detectMissingRequirements(resumeText, jobDescription)

    expect(blockers.map((blocker) => blocker.label)).toEqual(
      expect.arrayContaining(["react", "typescript", "sql"])
    )
  })
})
