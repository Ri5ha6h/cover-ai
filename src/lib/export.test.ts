import { describe, expect, it } from "vitest"
import { buildCoverLetterFilename } from "@/lib/export"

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
