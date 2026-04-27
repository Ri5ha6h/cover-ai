import { buildResumeFilename } from "@/lib/export"
import type { ResumeBuilderDocument } from "@/lib/resume-builder"
import {
  deriveResumeTitle,
  resumeBuilderToMarkdown,
  resumeBuilderToText,
} from "@/lib/resume-builder"

export type ResumeExportFormat = "pdf" | "docx" | "txt" | "md" | "json"

function cleanList(items: string[]) {
  return items.map((item) => item.trim()).filter(Boolean)
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = window.document.createElement("a")
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

export function ResumePreview({
  document,
}: {
  document: ResumeBuilderDocument
}) {
  const basics = document.basics
  const contact = cleanList([
    basics.email,
    basics.phone,
    basics.location,
    ...basics.links.map((link) =>
      [link.label, link.url].filter(Boolean).join(": ")
    ),
  ])

  return (
    <article className="mx-auto min-h-[860px] w-full max-w-[820px] bg-white px-10 py-11 text-[#211b16] shadow-[0_24px_90px_-50px_rgba(42,25,12,0.55)] md:px-14">
      <header className="border-b border-[#d8cdbc] pb-6">
        <h2 className="font-serif text-4xl leading-tight">
          {basics.fullName || deriveResumeTitle(document)}
        </h2>
        {basics.headline ? (
          <p className="mt-2 text-sm font-semibold tracking-[0.18em] text-[#8a5f34] uppercase">
            {basics.headline}
          </p>
        ) : null}
        {contact.length ? (
          <p className="mt-4 text-xs leading-6 text-[#66584a]">
            {contact.join("  /  ")}
          </p>
        ) : null}
      </header>

      <div className="mt-8 grid gap-7">
        <PreviewSection title="Summary" visible={Boolean(document.summary)}>
          <p className="text-sm leading-7 text-[#3b332b]">{document.summary}</p>
        </PreviewSection>

        <PreviewSection
          title="Skills"
          visible={cleanList(document.skills).length > 0}
        >
          <div className="flex flex-wrap gap-2">
            {cleanList(document.skills).map((skill) => (
              <span
                key={skill}
                className="border border-[#d8cdbc] px-2.5 py-1 text-xs text-[#3b332b]"
              >
                {skill}
              </span>
            ))}
          </div>
        </PreviewSection>

        <PreviewSection
          title="Experience"
          visible={document.experience.length > 0}
        >
          <div className="grid gap-5">
            {document.experience.map((experience) => (
              <PreviewRole
                key={experience.id}
                title={experience.role}
                organization={experience.company}
                meta={[
                  experience.location,
                  [experience.startDate, experience.endDate]
                    .filter(Boolean)
                    .join(" - "),
                ]}
                highlights={experience.highlights}
              />
            ))}
          </div>
        </PreviewSection>

        <PreviewSection title="Projects" visible={document.projects.length > 0}>
          <div className="grid gap-5">
            {document.projects.map((project) => (
              <PreviewRole
                key={project.id}
                title={project.name}
                organization={project.role}
                meta={[project.url]}
                highlights={project.highlights}
              />
            ))}
          </div>
        </PreviewSection>

        <PreviewSection
          title="Education"
          visible={document.education.length > 0}
        >
          <div className="grid gap-5">
            {document.education.map((education) => (
              <PreviewRole
                key={education.id}
                title={education.degree}
                organization={education.school}
                meta={[
                  education.location,
                  [education.startDate, education.endDate]
                    .filter(Boolean)
                    .join(" - "),
                ]}
                highlights={education.details}
              />
            ))}
          </div>
        </PreviewSection>
      </div>
    </article>
  )
}

function PreviewSection({
  title,
  visible,
  children,
}: {
  title: string
  visible: boolean
  children: React.ReactNode
}) {
  if (!visible) {
    return null
  }

  return (
    <section className="grid gap-3">
      <h3 className="border-b border-[#eadfce] pb-2 text-xs font-bold tracking-[0.2em] text-[#8a5f34] uppercase">
        {title}
      </h3>
      {children}
    </section>
  )
}

function PreviewRole({
  title,
  organization,
  meta,
  highlights,
}: {
  title: string
  organization: string
  meta: string[]
  highlights: string[]
}) {
  const cleanMeta = cleanList(meta)
  const cleanHighlights = cleanList(highlights)

  return (
    <div className="grid gap-2">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
        <div>
          <p className="font-semibold">{title || organization || "Untitled"}</p>
          {organization ? (
            <p className="text-sm text-[#66584a]">{organization}</p>
          ) : null}
        </div>
        {cleanMeta.length ? (
          <p className="text-xs text-[#786b5d]">{cleanMeta.join(" / ")}</p>
        ) : null}
      </div>
      {cleanHighlights.length ? (
        <ul className="grid gap-1 pl-4 text-sm leading-6 text-[#3b332b]">
          {cleanHighlights.map((highlight) => (
            <li key={highlight} className="list-disc">
              {highlight}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

export async function downloadResumeExport(
  document: ResumeBuilderDocument,
  format: ResumeExportFormat
) {
  const title = deriveResumeTitle(document)
  const candidateName = document.basics.fullName
  const filename = buildResumeFilename({
    title,
    candidateName,
    extension: format,
  })

  if (format === "json") {
    downloadBlob(
      new Blob([JSON.stringify(document, null, 2)], {
        type: "application/json",
      }),
      filename
    )
    return
  }

  if (format === "md" || format === "txt") {
    const content =
      format === "md"
        ? resumeBuilderToMarkdown(document)
        : resumeBuilderToText(document)
    downloadBlob(
      new Blob([content], {
        type: format === "md" ? "text/markdown" : "text/plain",
      }),
      filename
    )
    return
  }

  if (format === "pdf") {
    const { buildResumePdfBlob } = await import("@/lib/resume-pdf-export")
    downloadBlob(await buildResumePdfBlob(document), filename)
    return
  }

  const { buildResumeDocxBlob } = await import("@/lib/resume-docx-export")
  downloadBlob(await buildResumeDocxBlob(document), filename)
}
