import { useMemo, useState, useTransition } from "react"
import { createFileRoute } from "@tanstack/react-router"
import {
  Download,
  FileJson,
  FileText,
  GripVertical,
  Plus,
  Save,
  Trash2,
} from "lucide-react"
import { Group, Panel, Separator } from "react-resizable-panels"
import { useMutation, useQuery } from "convex/react"
import { ResumePreview, downloadResumeExport } from "@/lib/resume-export"
import {
  createEmptyResumeBuilderDocument,
  createResumeBuilderId,
  deriveBuilderResumeProfile,
  deriveResumeTitle,
  normalizeResumeBuilderDocument,
  resumeBuilderToText,
  type ResumeBuilderDocument,
} from "@/lib/resume-builder"
import type { ResumeRecord } from "@/lib/domain"
import { api } from "@/lib/convex"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

export const Route = createFileRoute("/resume-builder")({
  component: ResumeBuilderPage,
})

type ArraySection = "experience" | "education" | "projects"

function ResumeBuilderPage() {
  const resumes = useQuery(api.resumes.list, {}) as ResumeRecord[] | undefined
  const createBuilder = useMutation(api.resumes.createBuilder)
  const updateBuilder = useMutation(api.resumes.updateBuilder)
  const [isPending, startTransition] = useTransition()
  const [activeResumeId, setActiveResumeId] = useState<string | null>(null)
  const [document, setDocument] = useState<ResumeBuilderDocument>(() =>
    createEmptyResumeBuilderDocument()
  )
  const [mobileTab, setMobileTab] = useState<"edit" | "preview">("edit")
  const [feedback, setFeedback] = useState<string | null>(null)

  const builderResumes = useMemo(
    () => (resumes ?? []).filter((resume) => resume.sourceKind === "builder"),
    [resumes]
  )
  const activeResume = builderResumes.find(
    (resume) => resume.id === activeResumeId
  )
  const normalizedDocument = normalizeResumeBuilderDocument(document)
  const canSave = resumeBuilderToText(normalizedDocument).length > 0

  function loadResume(resume: ResumeRecord) {
    if (!resume.builderDocument) {
      return
    }

    startTransition(() => {
      setActiveResumeId(resume.id)
      setDocument(resume.builderDocument as ResumeBuilderDocument)
      setFeedback(null)
    })
  }

  function startNewResume() {
    startTransition(() => {
      setActiveResumeId(null)
      setDocument(createEmptyResumeBuilderDocument())
      setFeedback(null)
    })
  }

  async function saveResume() {
    const nextDocument = normalizeResumeBuilderDocument(document)
    const parsedText = resumeBuilderToText(nextDocument)

    if (!parsedText) {
      setFeedback("Add at least one resume detail before saving.")
      return
    }

    const payload = {
      document: nextDocument,
      parsedText,
      name: deriveResumeTitle(nextDocument),
      profile: deriveBuilderResumeProfile(nextDocument),
    }

    try {
      setFeedback(null)
      if (activeResumeId) {
        await updateBuilder({
          resumeId: activeResumeId,
          ...payload,
        })
        setFeedback("Builder resume saved.")
      } else {
        const resumeId = await createBuilder(payload)
        setActiveResumeId(resumeId)
        setFeedback("Builder resume saved to your resume library.")
      }
      setDocument(nextDocument)
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Save failed.")
    }
  }

  async function exportResume(
    format: Parameters<typeof downloadResumeExport>[1]
  ) {
    try {
      await downloadResumeExport(normalizedDocument, format)
      setFeedback(`Resume exported as .${format}.`)
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Export failed.")
    }
  }

  const editor = (
    <BuilderEditor
      document={document}
      activeResume={activeResume ?? null}
      builderResumes={builderResumes}
      onDocumentChange={setDocument}
      onLoadResume={loadResume}
      onNewResume={startNewResume}
      onSave={() => void saveResume()}
      canSave={canSave && !isPending}
      feedback={feedback}
      onExport={(format) => void exportResume(format)}
    />
  )
  const preview = <BuilderPreview document={normalizedDocument} />

  return (
    <div className="grid min-h-[calc(100svh-160px)] gap-5">
      <Card className="overflow-hidden border-primary/10 bg-[linear-gradient(180deg,rgba(255,253,249,0.96),rgba(249,246,239,0.9))]">
        <CardHeader className="border-b border-border/60">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <p className="text-xs tracking-[0.24em] text-muted-foreground uppercase">
                Resume Builder
              </p>
              <CardTitle>Build, preview, export, and reuse a resume</CardTitle>
              <CardDescription>
                Structured editing on the left, live resume review on the right.
                Saved builder resumes work with cover-letter generation.
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={startNewResume}>
                <Plus />
                New
              </Button>
              <Button onClick={() => void saveResume()} disabled={!canSave}>
                <Save />
                Save Resume
              </Button>
            </div>
          </div>
        </CardHeader>
      </Card>

      <div className="flex gap-2 md:hidden">
        <Button
          type="button"
          variant={mobileTab === "edit" ? "default" : "outline"}
          className="flex-1"
          onClick={() => setMobileTab("edit")}
        >
          Edit
        </Button>
        <Button
          type="button"
          variant={mobileTab === "preview" ? "default" : "outline"}
          className="flex-1"
          onClick={() => setMobileTab("preview")}
        >
          Preview
        </Button>
      </div>

      <div className="md:hidden">{mobileTab === "edit" ? editor : preview}</div>

      <div className="hidden min-h-[760px] overflow-hidden rounded-[1.75rem] border border-border/60 bg-white/45 shadow-[0_24px_90px_-55px_rgba(42,25,12,0.45)] md:block">
        <Group orientation="horizontal">
          <Panel minSize="34%" defaultSize="48%">
            <div className="h-full overflow-auto p-4 lg:p-5">{editor}</div>
          </Panel>
          <Separator className="group flex w-4 items-center justify-center border-x border-border/60 bg-background/70 transition hover:bg-primary/8">
            <GripVertical className="size-4 text-muted-foreground group-hover:text-primary" />
          </Separator>
          <Panel minSize="34%" defaultSize="52%">
            <div className="h-full overflow-auto bg-[#e8dfd1] p-5 lg:p-8">
              {preview}
            </div>
          </Panel>
        </Group>
      </div>
    </div>
  )
}

function BuilderEditor({
  document,
  activeResume,
  builderResumes,
  onDocumentChange,
  onLoadResume,
  onNewResume,
  onSave,
  canSave,
  feedback,
  onExport,
}: {
  document: ResumeBuilderDocument
  activeResume: ResumeRecord | null
  builderResumes: ResumeRecord[]
  onDocumentChange: (document: ResumeBuilderDocument) => void
  onLoadResume: (resume: ResumeRecord) => void
  onNewResume: () => void
  onSave: () => void
  canSave: boolean
  feedback: string | null
  onExport: (format: "pdf" | "docx" | "txt" | "md" | "json") => void
}) {
  function updateDocument(
    updater: (document: ResumeBuilderDocument) => ResumeBuilderDocument
  ) {
    onDocumentChange(updater(document))
  }

  return (
    <div className="grid gap-5">
      <Card className="min-w-0">
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="text-2xl">Editor</CardTitle>
              <CardDescription>
                {activeResume
                  ? `Editing ${activeResume.name}`
                  : "Create a new builder resume."}
              </CardDescription>
            </div>
            <Badge>{activeResume ? "Saved source" : "Unsaved draft"}</Badge>
          </div>
        </CardHeader>
        <CardContent className="grid gap-4">
          {builderResumes.length ? (
            <div className="grid gap-2">
              <p className="text-xs font-semibold tracking-[0.18em] text-muted-foreground uppercase">
                Builder resumes
              </p>
              <div className="flex flex-wrap gap-2">
                {builderResumes.map((resume) => (
                  <Button
                    key={resume.id}
                    type="button"
                    variant={
                      resume.id === activeResume?.id ? "default" : "outline"
                    }
                    size="sm"
                    onClick={() => onLoadResume(resume)}
                  >
                    {resume.name}
                  </Button>
                ))}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onNewResume}
                >
                  <Plus />
                  New draft
                </Button>
              </div>
            </div>
          ) : null}

          <ExportButtons onExport={onExport} />

          {feedback ? (
            <div className="rounded-xl border border-primary/15 bg-primary/6 px-4 py-3 text-sm">
              {feedback}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle className="text-xl">Basics</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <FieldGrid>
            <TextField
              label="Resume title"
              value={document.metadata.title}
              onChange={(value) =>
                updateDocument((current) => ({
                  ...current,
                  metadata: { ...current.metadata, title: value },
                }))
              }
            />
            <TextField
              label="Full name"
              value={document.basics.fullName}
              onChange={(value) =>
                updateDocument((current) => ({
                  ...current,
                  basics: { ...current.basics, fullName: value },
                }))
              }
            />
          </FieldGrid>
          <TextField
            label="Headline"
            value={document.basics.headline}
            onChange={(value) =>
              updateDocument((current) => ({
                ...current,
                basics: { ...current.basics, headline: value },
              }))
            }
          />
          <FieldGrid>
            <TextField
              label="Email"
              value={document.basics.email}
              onChange={(value) =>
                updateDocument((current) => ({
                  ...current,
                  basics: { ...current.basics, email: value },
                }))
              }
            />
            <TextField
              label="Phone"
              value={document.basics.phone}
              onChange={(value) =>
                updateDocument((current) => ({
                  ...current,
                  basics: { ...current.basics, phone: value },
                }))
              }
            />
            <TextField
              label="Location"
              value={document.basics.location}
              onChange={(value) =>
                updateDocument((current) => ({
                  ...current,
                  basics: { ...current.basics, location: value },
                }))
              }
            />
          </FieldGrid>
          <RepeaterHeader
            title="Links"
            onAdd={() =>
              updateDocument((current) => ({
                ...current,
                basics: {
                  ...current.basics,
                  links: [
                    ...current.basics.links,
                    { id: createResumeBuilderId(), label: "", url: "" },
                  ],
                },
              }))
            }
          />
          {document.basics.links.map((link, index) => (
            <div key={link.id} className="grid gap-3 rounded-xl border p-3">
              <FieldGrid>
                <TextField
                  label="Label"
                  value={link.label}
                  onChange={(value) =>
                    updateDocument((current) => ({
                      ...current,
                      basics: {
                        ...current.basics,
                        links: current.basics.links.map((item) =>
                          item.id === link.id ? { ...item, label: value } : item
                        ),
                      },
                    }))
                  }
                />
                <TextField
                  label="URL"
                  value={link.url}
                  onChange={(value) =>
                    updateDocument((current) => ({
                      ...current,
                      basics: {
                        ...current.basics,
                        links: current.basics.links.map((item) =>
                          item.id === link.id ? { ...item, url: value } : item
                        ),
                      },
                    }))
                  }
                />
              </FieldGrid>
              <RemoveButton
                label={`Remove link ${index + 1}`}
                onClick={() =>
                  updateDocument((current) => ({
                    ...current,
                    basics: {
                      ...current.basics,
                      links: current.basics.links.filter(
                        (item) => item.id !== link.id
                      ),
                    },
                  }))
                }
              />
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle className="text-xl">Summary and skills</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <TextAreaField
            label="Summary"
            value={document.summary}
            onChange={(value) =>
              updateDocument((current) => ({ ...current, summary: value }))
            }
          />
          <TextAreaField
            label="Skills"
            value={document.skills.join("\n")}
            onChange={(value) =>
              updateDocument((current) => ({
                ...current,
                skills: value.split("\n"),
              }))
            }
          />
        </CardContent>
      </Card>

      <RoleSectionEditor
        title="Experience"
        section="experience"
        document={document}
        onDocumentChange={onDocumentChange}
      />
      <ProjectSectionEditor
        document={document}
        onDocumentChange={onDocumentChange}
      />
      <EducationSectionEditor
        document={document}
        onDocumentChange={onDocumentChange}
      />

      <div className="sticky bottom-4 z-10 flex flex-wrap justify-end gap-2 rounded-2xl border border-border/60 bg-card/95 p-3 shadow-xl backdrop-blur">
        <Button variant="outline" onClick={onNewResume}>
          <Plus />
          New
        </Button>
        <Button onClick={onSave} disabled={!canSave}>
          <Save />
          Save Resume
        </Button>
      </div>
    </div>
  )
}

function ExportButtons({
  onExport,
}: {
  onExport: (format: "pdf" | "docx" | "txt" | "md" | "json") => void
}) {
  return (
    <div className="grid gap-2">
      <p className="text-xs font-semibold tracking-[0.18em] text-muted-foreground uppercase">
        Export
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onExport("pdf")}
        >
          <Download />
          PDF
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onExport("docx")}
        >
          <FileText />
          DOCX
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onExport("txt")}
        >
          TXT
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onExport("md")}
        >
          MD
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onExport("json")}
        >
          <FileJson />
          JSON
        </Button>
      </div>
    </div>
  )
}

function RoleSectionEditor({
  title,
  section,
  document,
  onDocumentChange,
}: {
  title: string
  section: "experience"
  document: ResumeBuilderDocument
  onDocumentChange: (document: ResumeBuilderDocument) => void
}) {
  return (
    <Card className="min-w-0">
      <CardHeader>
        <RepeaterHeader
          title={title}
          onAdd={() =>
            onDocumentChange({
              ...document,
              [section]: [
                ...document[section],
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
            })
          }
        />
      </CardHeader>
      <CardContent className="grid gap-4">
        {document[section].map((item) => (
          <div key={item.id} className="grid gap-4 rounded-xl border p-4">
            <FieldGrid>
              <TextField
                label="Role"
                value={item.role}
                onChange={(value) =>
                  updateSectionItem(
                    document,
                    onDocumentChange,
                    section,
                    item.id,
                    {
                      role: value,
                    }
                  )
                }
              />
              <TextField
                label="Company"
                value={item.company}
                onChange={(value) =>
                  updateSectionItem(
                    document,
                    onDocumentChange,
                    section,
                    item.id,
                    {
                      company: value,
                    }
                  )
                }
              />
              <TextField
                label="Location"
                value={item.location}
                onChange={(value) =>
                  updateSectionItem(
                    document,
                    onDocumentChange,
                    section,
                    item.id,
                    {
                      location: value,
                    }
                  )
                }
              />
              <TextField
                label="Start"
                value={item.startDate}
                onChange={(value) =>
                  updateSectionItem(
                    document,
                    onDocumentChange,
                    section,
                    item.id,
                    {
                      startDate: value,
                    }
                  )
                }
              />
              <TextField
                label="End"
                value={item.endDate}
                onChange={(value) =>
                  updateSectionItem(
                    document,
                    onDocumentChange,
                    section,
                    item.id,
                    {
                      endDate: value,
                    }
                  )
                }
              />
            </FieldGrid>
            <TextAreaField
              label="Highlights"
              value={item.highlights.join("\n")}
              onChange={(value) =>
                updateSectionItem(
                  document,
                  onDocumentChange,
                  section,
                  item.id,
                  {
                    highlights: value.split("\n"),
                  }
                )
              }
            />
            <RemoveButton
              label="Remove experience"
              onClick={() =>
                onDocumentChange({
                  ...document,
                  [section]: document[section].filter(
                    (entry) => entry.id !== item.id
                  ),
                })
              }
            />
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

function ProjectSectionEditor({
  document,
  onDocumentChange,
}: {
  document: ResumeBuilderDocument
  onDocumentChange: (document: ResumeBuilderDocument) => void
}) {
  return (
    <Card className="min-w-0">
      <CardHeader>
        <RepeaterHeader
          title="Projects"
          onAdd={() =>
            onDocumentChange({
              ...document,
              projects: [
                ...document.projects,
                {
                  id: createResumeBuilderId(),
                  name: "",
                  role: "",
                  url: "",
                  highlights: [""],
                },
              ],
            })
          }
        />
      </CardHeader>
      <CardContent className="grid gap-4">
        {document.projects.map((item) => (
          <div key={item.id} className="grid gap-4 rounded-xl border p-4">
            <FieldGrid>
              <TextField
                label="Project"
                value={item.name}
                onChange={(value) =>
                  onDocumentChange({
                    ...document,
                    projects: document.projects.map((entry) =>
                      entry.id === item.id ? { ...entry, name: value } : entry
                    ),
                  })
                }
              />
              <TextField
                label="Role"
                value={item.role}
                onChange={(value) =>
                  onDocumentChange({
                    ...document,
                    projects: document.projects.map((entry) =>
                      entry.id === item.id ? { ...entry, role: value } : entry
                    ),
                  })
                }
              />
              <TextField
                label="URL"
                value={item.url}
                onChange={(value) =>
                  onDocumentChange({
                    ...document,
                    projects: document.projects.map((entry) =>
                      entry.id === item.id ? { ...entry, url: value } : entry
                    ),
                  })
                }
              />
            </FieldGrid>
            <TextAreaField
              label="Highlights"
              value={item.highlights.join("\n")}
              onChange={(value) =>
                onDocumentChange({
                  ...document,
                  projects: document.projects.map((entry) =>
                    entry.id === item.id
                      ? { ...entry, highlights: value.split("\n") }
                      : entry
                  ),
                })
              }
            />
            <RemoveButton
              label="Remove project"
              onClick={() =>
                onDocumentChange({
                  ...document,
                  projects: document.projects.filter(
                    (entry) => entry.id !== item.id
                  ),
                })
              }
            />
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

function EducationSectionEditor({
  document,
  onDocumentChange,
}: {
  document: ResumeBuilderDocument
  onDocumentChange: (document: ResumeBuilderDocument) => void
}) {
  return (
    <Card className="min-w-0">
      <CardHeader>
        <RepeaterHeader
          title="Education"
          onAdd={() =>
            onDocumentChange({
              ...document,
              education: [
                ...document.education,
                {
                  id: createResumeBuilderId(),
                  school: "",
                  degree: "",
                  location: "",
                  startDate: "",
                  endDate: "",
                  details: [""],
                },
              ],
            })
          }
        />
      </CardHeader>
      <CardContent className="grid gap-4">
        {document.education.map((item) => (
          <div key={item.id} className="grid gap-4 rounded-xl border p-4">
            <FieldGrid>
              <TextField
                label="Degree"
                value={item.degree}
                onChange={(value) =>
                  onDocumentChange({
                    ...document,
                    education: document.education.map((entry) =>
                      entry.id === item.id ? { ...entry, degree: value } : entry
                    ),
                  })
                }
              />
              <TextField
                label="School"
                value={item.school}
                onChange={(value) =>
                  onDocumentChange({
                    ...document,
                    education: document.education.map((entry) =>
                      entry.id === item.id ? { ...entry, school: value } : entry
                    ),
                  })
                }
              />
              <TextField
                label="Location"
                value={item.location}
                onChange={(value) =>
                  onDocumentChange({
                    ...document,
                    education: document.education.map((entry) =>
                      entry.id === item.id
                        ? { ...entry, location: value }
                        : entry
                    ),
                  })
                }
              />
              <TextField
                label="Start"
                value={item.startDate}
                onChange={(value) =>
                  onDocumentChange({
                    ...document,
                    education: document.education.map((entry) =>
                      entry.id === item.id
                        ? { ...entry, startDate: value }
                        : entry
                    ),
                  })
                }
              />
              <TextField
                label="End"
                value={item.endDate}
                onChange={(value) =>
                  onDocumentChange({
                    ...document,
                    education: document.education.map((entry) =>
                      entry.id === item.id
                        ? { ...entry, endDate: value }
                        : entry
                    ),
                  })
                }
              />
            </FieldGrid>
            <TextAreaField
              label="Details"
              value={item.details.join("\n")}
              onChange={(value) =>
                onDocumentChange({
                  ...document,
                  education: document.education.map((entry) =>
                    entry.id === item.id
                      ? { ...entry, details: value.split("\n") }
                      : entry
                  ),
                })
              }
            />
            <RemoveButton
              label="Remove education"
              onClick={() =>
                onDocumentChange({
                  ...document,
                  education: document.education.filter(
                    (entry) => entry.id !== item.id
                  ),
                })
              }
            />
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

function updateSectionItem(
  document: ResumeBuilderDocument,
  onDocumentChange: (document: ResumeBuilderDocument) => void,
  section: ArraySection,
  itemId: string,
  patch: Partial<ResumeBuilderDocument[ArraySection][number]>
) {
  onDocumentChange({
    ...document,
    [section]: document[section].map((item) =>
      item.id === itemId ? { ...item, ...patch } : item
    ) as never,
  })
}

function BuilderPreview({ document }: { document: ResumeBuilderDocument }) {
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs tracking-[0.22em] text-muted-foreground uppercase">
            Live Preview
          </p>
          <h2 className="font-serif text-2xl">{deriveResumeTitle(document)}</h2>
        </div>
        <Badge>
          {resumeBuilderToText(document).length.toLocaleString()} chars
        </Badge>
      </div>
      <ResumePreview document={document} />
    </div>
  )
}

function FieldGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-3 md:grid-cols-2">{children}</div>
}

function TextField({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <label className="grid gap-2 text-sm font-medium">
      <span>{label}</span>
      <Input value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  )
}

function TextAreaField({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <label className="grid gap-2 text-sm font-medium">
      <span>{label}</span>
      <Textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-28 bg-white/70"
      />
    </label>
  )
}

function RepeaterHeader({
  title,
  onAdd,
}: {
  title: string
  onAdd: () => void
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <CardTitle className="text-xl">{title}</CardTitle>
      <Button type="button" variant="outline" size="sm" onClick={onAdd}>
        <Plus />
        Add
      </Button>
    </div>
  )
}

function RemoveButton({
  label,
  onClick,
}: {
  label: string
  onClick: () => void
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className={cn(
        "justify-self-start text-muted-foreground",
        "hover:bg-destructive/10 hover:text-destructive"
      )}
      onClick={onClick}
    >
      <Trash2 />
      {label}
    </Button>
  )
}
