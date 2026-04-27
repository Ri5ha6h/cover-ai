type CoverLetterFilenameInput = {
  companyName?: string | null
  roleTitle?: string | null
  extension: "md" | "txt"
}

type ResumeFilenameInput = {
  title?: string | null
  candidateName?: string | null
  extension: "pdf" | "docx" | "txt" | "md" | "json"
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
}

export function buildCoverLetterFilename({
  companyName,
  roleTitle,
  extension,
}: CoverLetterFilenameInput) {
  const company = slugify(companyName || "company")
  const role = slugify(roleTitle || "cover-letter")

  return `${company}-${role}.${extension}`
}

export function buildResumeFilename({
  title,
  candidateName,
  extension,
}: ResumeFilenameInput) {
  const label = slugify(title || candidateName || "resume")

  return `${label || "resume"}.${extension}`
}
