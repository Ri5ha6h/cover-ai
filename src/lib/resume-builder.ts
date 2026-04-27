export type ResumeLink = {
  id: string
  label: string
  url: string
}

export type ResumeExperience = {
  id: string
  company: string
  role: string
  location: string
  startDate: string
  endDate: string
  highlights: string[]
}

export type ResumeEducation = {
  id: string
  school: string
  degree: string
  location: string
  startDate: string
  endDate: string
  details: string[]
}

export type ResumeProject = {
  id: string
  name: string
  role: string
  url: string
  highlights: string[]
}

export type ResumeBuilderDocument = {
  basics: {
    fullName: string
    headline: string
    email: string
    phone: string
    location: string
    links: ResumeLink[]
  }
  summary: string
  skills: string[]
  experience: ResumeExperience[]
  education: ResumeEducation[]
  projects: ResumeProject[]
  metadata: {
    title: string
    template: "editorial"
  }
}

export function createResumeBuilderId() {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `resume-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
  )
}

export function createEmptyResumeBuilderDocument(): ResumeBuilderDocument {
  return {
    basics: {
      fullName: "",
      headline: "",
      email: "",
      phone: "",
      location: "",
      links: [],
    },
    summary: "",
    skills: [],
    experience: [
      {
        id: createResumeBuilderId(),
        company: "",
        role: "",
        location: "",
        startDate: "",
        endDate: "",
        highlights: [""],
      },
    ],
    education: [],
    projects: [],
    metadata: {
      title: "Untitled Resume",
      template: "editorial",
    },
  }
}

function clean(value: string) {
  return value.trim()
}

function compact(items: string[]) {
  return items.map(clean).filter(Boolean)
}

function section(title: string, lines: string[]) {
  const body = lines.filter(Boolean)

  if (body.length === 0) {
    return ""
  }

  return [`## ${title}`, ...body].join("\n")
}

function itemHeading(parts: string[]) {
  return compact(parts).join(" | ")
}

export function deriveResumeTitle(document: ResumeBuilderDocument) {
  return (
    clean(document.metadata.title) ||
    clean(document.basics.fullName) ||
    "Builder Resume"
  )
}

export function resumeBuilderToMarkdown(document: ResumeBuilderDocument) {
  const basics = document.basics
  const contact = compact([
    basics.email,
    basics.phone,
    basics.location,
    ...basics.links.map((link) => `${link.label}: ${link.url}`),
  ])
  const header = compact([
    `# ${clean(basics.fullName) || deriveResumeTitle(document)}`,
    clean(basics.headline),
    contact.join(" | "),
  ])
  const sections = [
    clean(document.summary)
      ? section("Summary", [clean(document.summary)])
      : "",
    compact(document.skills).length
      ? section("Skills", [`${compact(document.skills).join(", ")}`])
      : "",
    section(
      "Experience",
      document.experience.flatMap((experience) => {
        const heading = itemHeading([
          experience.role,
          experience.company,
          experience.location,
          [experience.startDate, experience.endDate]
            .filter(Boolean)
            .join(" - "),
        ])
        const highlights = compact(experience.highlights).map(
          (highlight) => `- ${highlight}`
        )

        return heading ? [`### ${heading}`, ...highlights] : highlights
      })
    ),
    section(
      "Projects",
      document.projects.flatMap((project) => {
        const heading = itemHeading([project.name, project.role, project.url])
        const highlights = compact(project.highlights).map(
          (highlight) => `- ${highlight}`
        )

        return heading ? [`### ${heading}`, ...highlights] : highlights
      })
    ),
    section(
      "Education",
      document.education.flatMap((education) => {
        const heading = itemHeading([
          education.degree,
          education.school,
          education.location,
          [education.startDate, education.endDate].filter(Boolean).join(" - "),
        ])
        const details = compact(education.details).map(
          (detail) => `- ${detail}`
        )

        return heading ? [`### ${heading}`, ...details] : details
      })
    ),
  ].filter(Boolean)

  return [...header, "", ...sections].join("\n\n").trim()
}

export function resumeBuilderToText(document: ResumeBuilderDocument) {
  return resumeBuilderToMarkdown(document)
    .replace(/^#{1,3}\s+/gm, "")
    .replace(/^- /gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

export function deriveBuilderResumeProfile(document: ResumeBuilderDocument) {
  return {
    candidateName: clean(document.basics.fullName) || null,
    topSkills: compact(document.skills).slice(0, 8),
    recentCompanies: document.experience
      .map((experience) => clean(experience.company))
      .filter(Boolean)
      .slice(0, 5),
  }
}

export function normalizeResumeBuilderDocument(
  document: ResumeBuilderDocument
): ResumeBuilderDocument {
  return {
    basics: {
      fullName: clean(document.basics.fullName),
      headline: clean(document.basics.headline),
      email: clean(document.basics.email),
      phone: clean(document.basics.phone),
      location: clean(document.basics.location),
      links: document.basics.links
        .map((link) => ({
          ...link,
          label: clean(link.label),
          url: clean(link.url),
        }))
        .filter((link) => link.label || link.url),
    },
    summary: clean(document.summary),
    skills: compact(document.skills),
    experience: document.experience
      .map((experience) => ({
        ...experience,
        company: clean(experience.company),
        role: clean(experience.role),
        location: clean(experience.location),
        startDate: clean(experience.startDate),
        endDate: clean(experience.endDate),
        highlights: compact(experience.highlights),
      }))
      .filter(
        (experience) =>
          experience.company ||
          experience.role ||
          experience.location ||
          experience.highlights.length
      ),
    education: document.education
      .map((education) => ({
        ...education,
        school: clean(education.school),
        degree: clean(education.degree),
        location: clean(education.location),
        startDate: clean(education.startDate),
        endDate: clean(education.endDate),
        details: compact(education.details),
      }))
      .filter(
        (education) =>
          education.school || education.degree || education.details.length
      ),
    projects: document.projects
      .map((project) => ({
        ...project,
        name: clean(project.name),
        role: clean(project.role),
        url: clean(project.url),
        highlights: compact(project.highlights),
      }))
      .filter(
        (project) => project.name || project.role || project.highlights.length
      ),
    metadata: {
      title: deriveResumeTitle(document),
      template: "editorial",
    },
  }
}
