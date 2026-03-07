type CoverLetterFilenameInput = {
  companyName?: string | null
  roleTitle?: string | null
  extension: "md" | "txt"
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
