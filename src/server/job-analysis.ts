import type { MissingRequirement } from "@/lib/domain"

const REQUIREMENT_KEYWORDS = [
  "react",
  "typescript",
  "javascript",
  "node",
  "node.js",
  "bun",
  "tanstack",
  "next.js",
  "sql",
  "postgresql",
  "sqlite",
  "aws",
  "docker",
  "kubernetes",
  "graphql",
  "python",
  "java",
  "go",
  "product",
  "leadership",
  "management",
  "figma",
  "design systems",
  "tailwind",
  "css",
  "html",
]

function normalizeForMatch(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9+.#/\s-]+/g, " ")
}

function unique<T>(items: T[]) {
  return Array.from(new Set(items))
}

function extractRoleTitle(jobDescription: string) {
  const lines = jobDescription
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)

  const explicitRole = lines.find((line) =>
    /(engineer|developer|designer|manager|lead|director|specialist|analyst)/i.test(
      line
    )
  )

  if (explicitRole) {
    return explicitRole.slice(0, 100)
  }

  const roleMatch = jobDescription.match(
    /(role|position|title)\s*:\s*([^\n]{3,100})/i
  )

  return roleMatch?.[2]?.trim() || null
}

function extractCompanyName(jobDescription: string) {
  const directMatch = jobDescription.match(
    /(company|organization)\s*:\s*([^\n]{2,100})/i
  )

  if (directMatch?.[2]) {
    return directMatch[2].trim()
  }

  const indirectMatch = jobDescription.match(
    /\b(?:join|at|for)\s+([A-Z][A-Za-z0-9&.\- ]{1,60})/m
  )

  return indirectMatch?.[1]?.trim() || null
}

function extractRequirementLines(jobDescription: string) {
  return jobDescription
    .split("\n")
    .map((line) => line.trim())
    .filter(
      (line) =>
        /(must|required|requirements|qualifications|experience with|experience in)/i.test(
          line
        ) && line.length < 180
    )
}

function extractRequiredSkills(jobDescription: string) {
  const haystack = normalizeForMatch(jobDescription)
  const requirementLines = extractRequirementLines(jobDescription).join(" \n ")
  const scopedHaystack = `${haystack}\n${normalizeForMatch(requirementLines)}`

  return unique(
    REQUIREMENT_KEYWORDS.filter((keyword) => scopedHaystack.includes(keyword))
  )
}

export function extractApplicationMetadata(jobDescription: string) {
  return {
    roleTitle: extractRoleTitle(jobDescription),
    companyName: extractCompanyName(jobDescription),
    requiredSkills: extractRequiredSkills(jobDescription),
  }
}

function hasRequirement(resumeText: string, keyword: string) {
  const haystack = normalizeForMatch(resumeText)

  if (haystack.includes(keyword)) {
    return true
  }

  if (keyword === "node.js") {
    return haystack.includes("node js") || haystack.includes("node")
  }

  return false
}

export function detectMissingRequirements(
  resumeText: string,
  jobDescription: string
): MissingRequirement[] {
  const metadata = extractApplicationMetadata(jobDescription)

  return metadata.requiredSkills
    .filter((keyword) => !hasRequirement(resumeText, keyword))
    .slice(0, 8)
    .map((keyword) => ({
      label: keyword,
      reason: `The job description explicitly asks for ${keyword}, but it does not appear in the resume text yet.`,
    }))
}
