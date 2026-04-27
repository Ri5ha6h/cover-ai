import { describe, expect, it } from "vitest"
import {
  deriveBuilderResumeProfile,
  normalizeResumeBuilderDocument,
  resumeBuilderToMarkdown,
  resumeBuilderToText,
  type ResumeBuilderDocument,
} from "@/lib/resume-builder"

const sampleDocument: ResumeBuilderDocument = {
  basics: {
    fullName: "Ada Lovelace",
    headline: "Frontend Platform Engineer",
    email: "ada@example.com",
    phone: "",
    location: "London",
    links: [{ id: "link-1", label: "Portfolio", url: "https://ada.dev" }],
  },
  summary: "Builds reliable interface systems for product teams.",
  skills: ["React", "TypeScript", "Node"],
  experience: [
    {
      id: "exp-1",
      company: "Northstar Labs",
      role: "Senior Engineer",
      location: "Remote",
      startDate: "2022",
      endDate: "Present",
      highlights: ["Led design system delivery", "Improved release quality"],
    },
  ],
  education: [],
  projects: [
    {
      id: "project-1",
      name: "Workflow Studio",
      role: "Creator",
      url: "",
      highlights: ["Built editor and preview surfaces"],
    },
  ],
  metadata: {
    title: "Ada Resume",
    template: "editorial",
  },
}

describe("resume builder conversions", () => {
  it("converts structured resumes to markdown", () => {
    const markdown = resumeBuilderToMarkdown(sampleDocument)

    expect(markdown).toContain("# Ada Lovelace")
    expect(markdown).toContain("## Experience")
    expect(markdown).toContain("- Led design system delivery")
  })

  it("converts structured resumes to plain text", () => {
    const text = resumeBuilderToText(sampleDocument)

    expect(text).toContain("Ada Lovelace")
    expect(text).toContain("Senior Engineer | Northstar Labs")
    expect(text).not.toContain("##")
  })

  it("derives a lightweight profile for builder resumes", () => {
    expect(deriveBuilderResumeProfile(sampleDocument)).toEqual({
      candidateName: "Ada Lovelace",
      topSkills: ["React", "TypeScript", "Node"],
      recentCompanies: ["Northstar Labs"],
    })
  })

  it("normalizes empty repeated entries before saving", () => {
    const normalized = normalizeResumeBuilderDocument({
      ...sampleDocument,
      skills: ["React", "  ", "TypeScript"],
      experience: [
        ...sampleDocument.experience,
        {
          id: "empty",
          company: "",
          role: "",
          location: "",
          startDate: "",
          endDate: "",
          highlights: [""],
        },
      ],
    })

    expect(normalized.skills).toEqual(["React", "TypeScript"])
    expect(normalized.experience).toHaveLength(1)
  })
})
