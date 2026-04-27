import {
  type RefObject,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react"
import { Link, createFileRoute } from "@tanstack/react-router"
import {
  FileImage,
  FileText,
  LoaderCircle,
  RefreshCcw,
  Trash2,
  Upload,
} from "lucide-react"
import { useAuth as useWorkOSAuth } from "@workos-inc/authkit-react"
import { useMutation, useQuery } from "convex/react"
import type {
  ApplicationDetail,
  ApplicationListItem,
  CoverLetterVariant,
  MissingRequirement,
  ResumeRecord,
} from "@/lib/domain"
import {
  ApplicationDetailPane,
  ApplicationMiniList,
  BlockingList,
  ResumePicker,
  VariantGallery,
  WorkspaceSidebar,
  downloadTextFile,
} from "@/components/app/shared"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { api } from "@/lib/convex"
import {
  createApplication,
  generateVariants,
  reparseResume,
  updateResumeParsedText,
  uploadResume,
} from "@/server/functions"

const EMPTY_RESUMES: ResumeRecord[] = []
const EMPTY_APPLICATIONS: ApplicationListItem[] = []

export const Route = createFileRoute("/")({
  component: App,
})

function App() {
  const { getAccessToken } = useWorkOSAuth()
  const workspace = useQuery(api.workspace.get, {}) as
    | {
        resumes: ResumeRecord[]
        applications: ApplicationListItem[]
      }
    | undefined
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [isPending, startTransition] = useTransition()
  const [selectedResumeId, setSelectedResumeId] = useState<string | null>(null)
  const [parsedText, setParsedText] = useState("")
  const [jobDescription, setJobDescription] = useState("")
  const [blockingIssues, setBlockingIssues] = useState<MissingRequirement[]>([])
  const [currentApplicationId, setCurrentApplicationId] = useState<
    string | null
  >(null)
  const [editorText, setEditorText] = useState("")
  const [generationWarnings, setGenerationWarnings] = useState<string[]>([])
  const [feedback, setFeedback] = useState<string | null>(null)
  const [deletingApplicationId, setDeletingApplicationId] = useState<
    string | null
  >(null)
  const [deletingResumeId, setDeletingResumeId] = useState<string | null>(null)
  const [busyState, setBusyState] = useState<
    null | "upload" | "generate" | "save" | "delete"
  >(null)
  const deleteResume = useMutation(api.resumes.deleteById)
  const deleteApplication = useMutation(api.applications.deleteById)
  const selectVariant = useMutation(api.applications.selectVariant)
  const saveFinalLetter = useMutation(api.applications.saveFinalLetter)
  const currentApplication = useQuery(
    api.applications.getById,
    currentApplicationId ? { applicationId: currentApplicationId } : "skip"
  ) as ApplicationDetail | null | undefined

  const resumes = workspace?.resumes ?? EMPTY_RESUMES
  const recentApplications = workspace?.applications ?? EMPTY_APPLICATIONS
  const selectedResume =
    resumes.find((resume) => resume.id === selectedResumeId) ?? null

  async function getAccessTokenOrThrow() {
    const accessToken = await getAccessToken()

    if (!accessToken) {
      throw new Error("Authentication required.")
    }

    return accessToken
  }

  useEffect(() => {
    setSelectedResumeId((current) => {
      if (current && resumes.some((resume) => resume.id === current)) {
        return current
      }

      return resumes[0]?.id ?? null
    })
  }, [resumes])

  useEffect(() => {
    if (!selectedResume) {
      setParsedText("")
      setGenerationWarnings([])
      return
    }

    setParsedText(selectedResume.parsedText)
    setGenerationWarnings(selectedResume.parseWarnings)
  }, [selectedResume])

  useEffect(() => {
    if (!currentApplication) {
      return
    }

    const selectedVariant = currentApplication.variants.find(
      (variant) => variant.id === currentApplication.selectedVariantId
    )

    setEditorText(
      currentApplication.finalLetterMarkdown ??
        selectedVariant?.contentMarkdown ??
        ""
    )
  }, [currentApplication])

  async function handleUpload(file: File) {
    setBusyState("upload")
    setFeedback(null)

    try {
      const accessToken = await getAccessTokenOrThrow()
      const formData = new FormData()
      formData.set("resume", file)
      formData.set("accessToken", accessToken)
      const { resumeId } = await uploadResume({ data: formData })

      startTransition(() => {
        setSelectedResumeId(resumeId)
        setBlockingIssues([])
        setCurrentApplicationId(null)
        setEditorText("")
        setGenerationWarnings([])
      })
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Upload failed.")
    } finally {
      setBusyState(null)
    }
  }

  async function persistResumeTextIfNeeded() {
    if (!selectedResume) {
      throw new Error("Select a resume first.")
    }

    if (selectedResume.parsedText.trim() === parsedText.trim()) {
      return selectedResume
    }

    await updateResumeParsedText({
      data: {
        accessToken: await getAccessTokenOrThrow(),
        resumeId: selectedResume.id,
        parsedText,
      },
    })
  }

  async function handleReparse() {
    if (!selectedResume) {
      return
    }

    setBusyState("upload")
    setFeedback(null)

    try {
      await reparseResume({
        data: {
          accessToken: await getAccessTokenOrThrow(),
          resumeId: selectedResume.id,
        },
      })
      setBlockingIssues([])
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Re-parse failed.")
    } finally {
      setBusyState(null)
    }
  }

  async function handleGenerate() {
    if (!selectedResumeId) {
      setFeedback("Upload or select a resume before generating.")
      return
    }

    setBusyState("generate")
    setFeedback(null)
    setGenerationWarnings([])

    try {
      await persistResumeTextIfNeeded()
      const draft = await createApplication({
        data: {
          accessToken: await getAccessTokenOrThrow(),
          resumeId: selectedResumeId,
          jobDescription,
        },
      })

      setBlockingIssues(draft.blockingIssues)

      if (draft.blockingIssues.length > 0) {
        startTransition(() => {
          setCurrentApplicationId(draft.applicationId)
          setEditorText("")
        })
        return
      }

      const result = await generateVariants({
        data: {
          accessToken: await getAccessTokenOrThrow(),
          applicationId: draft.applicationId,
        },
      })

      startTransition(() => {
        setCurrentApplicationId(draft.applicationId)
        setGenerationWarnings(result.warnings)
      })
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Generation failed.")
    } finally {
      setBusyState(null)
    }
  }

  async function handleSelectVariant(variant: CoverLetterVariant) {
    if (!currentApplication?.id || !variant.id) {
      return
    }

    setFeedback(null)

    try {
      await selectVariant({
        applicationId: currentApplication.id,
        variantId: variant.id,
      })

      startTransition(() => {
        setEditorText(variant.contentMarkdown)
      })
    } catch (error) {
      setFeedback(
        error instanceof Error ? error.message : "Variant selection failed."
      )
    }
  }

  async function handleSaveFinalLetter() {
    if (!currentApplication?.id) {
      return
    }

    setBusyState("save")
    setFeedback(null)

    try {
      await saveFinalLetter({
        applicationId: currentApplication.id,
        finalLetterMarkdown: editorText.trim(),
      })
      setFeedback("Final letter saved to application history.")
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Save failed.")
    } finally {
      setBusyState(null)
    }
  }

  async function handleCopy() {
    await navigator.clipboard.writeText(editorText)
    setFeedback("Cover letter copied to clipboard.")
  }

  async function handleDeleteApplication(applicationId: string) {
    const target = recentApplications.find(
      (application) => application.id === applicationId
    )
    const label = [target?.companyName, target?.roleTitle]
      .filter(Boolean)
      .join(" • ")

    if (
      !window.confirm(
        `Delete this application${label ? ` for ${label}` : ""}? This removes its generated variants and final letter.`
      )
    ) {
      return
    }

    setBusyState("delete")
    setDeletingApplicationId(applicationId)
    setFeedback(null)

    try {
      await deleteApplication({ applicationId })

      startTransition(() => {
        if (currentApplication?.id === applicationId) {
          setCurrentApplicationId(null)
          setEditorText("")
          setBlockingIssues([])
          setGenerationWarnings([])
        }
      })

      setFeedback("Application deleted from your workspace.")
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Delete failed.")
    } finally {
      setDeletingApplicationId(null)
      setBusyState(null)
    }
  }

  async function handleDeleteResume(resumeId: string) {
    const target = resumes.find((resume) => resume.id === resumeId)
    const label = target?.name ?? "this resume"

    if (
      !window.confirm(
        `Delete ${label}? This removes the uploaded file and parsed resume text from Convex storage.`
      )
    ) {
      return
    }

    setBusyState("delete")
    setDeletingResumeId(resumeId)
    setFeedback(null)

    try {
      await deleteResume({ resumeId })

      startTransition(() => {
        if (selectedResumeId === resumeId) {
          setSelectedResumeId(null)
          setParsedText("")
          setBlockingIssues([])
          setCurrentApplicationId(null)
          setEditorText("")
          setGenerationWarnings([])
        }
      })

      setFeedback("Resume deleted from the Convex library.")
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Delete failed.")
    } finally {
      setDeletingResumeId(null)
      setBusyState(null)
    }
  }

  if (!workspace) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Loading workspace</CardTitle>
          <CardDescription>
            Fetching resumes and applications from Convex.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  return (
    <div className="grid gap-8 lg:gap-10">
      <section className="grid gap-6 xl:grid-cols-[minmax(0,1.12fr)_minmax(320px,0.88fr)]">
        <WorkspaceSidebar />
        <StudioRulesCard />
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(320px,420px)_minmax(0,1fr)] xl:items-start">
        <div className="grid min-w-0 gap-6 xl:sticky xl:top-6">
          <ResumeDeskSection
            fileInputRef={fileInputRef}
            busyState={busyState}
            resumes={resumes}
            selectedResume={selectedResume}
            selectedResumeId={selectedResumeId}
            onFileSelected={(file) => void handleUpload(file)}
            onResumeSelect={(resumeId) => {
              setSelectedResumeId(resumeId)
              setBlockingIssues([])
              setCurrentApplicationId(null)
              setGenerationWarnings([])
              setEditorText("")
            }}
            onReparse={
              selectedResume?.sourceKind === "builder"
                ? undefined
                : () => void handleReparse()
            }
            deletingResumeId={deletingResumeId}
            onDelete={(resumeId) => void handleDeleteResume(resumeId)}
          />

          <RecentApplicationsSection
            applications={recentApplications}
            deletingApplicationId={deletingApplicationId}
            onDelete={(applicationId) =>
              void handleDeleteApplication(applicationId)
            }
          />
        </div>

        <div className="grid min-w-0 gap-6 lg:gap-7">
          <ResumeReviewSection
            selectedResume={selectedResume}
            parsedText={parsedText}
            onParsedTextChange={setParsedText}
            onSave={() => void persistResumeTextIfNeeded()}
            isSaving={!selectedResume || isPending}
            onDelete={
              selectedResume
                ? () => void handleDeleteResume(selectedResume.id)
                : undefined
            }
            isDeleting={
              busyState === "delete" && deletingResumeId === selectedResume?.id
            }
          />

          <JobDescriptionSection
            jobDescription={jobDescription}
            onJobDescriptionChange={setJobDescription}
            onGenerate={() => void handleGenerate()}
            isGenerating={busyState === "generate"}
            canGenerate={Boolean(selectedResumeId && jobDescription.trim())}
          />

          {feedback ? (
            <Alert
              tone={
                feedback.includes("failed") || feedback.includes("error")
                  ? "destructive"
                  : "default"
              }
            >
              <AlertTitle>Workspace update</AlertTitle>
              <AlertDescription>{feedback}</AlertDescription>
            </Alert>
          ) : null}

          {blockingIssues.length > 0 ? (
            <Alert tone="destructive">
              <AlertTitle>Generation blocked</AlertTitle>
              <AlertDescription>
                The resume text is missing required signals from the job
                description. Update the parsed resume text before generating.
                <BlockingList issues={blockingIssues} />
              </AlertDescription>
            </Alert>
          ) : null}

          {generationWarnings.length > 0 ? (
            <Alert>
              <AlertTitle>Warnings</AlertTitle>
              <AlertDescription>
                <ul className="grid gap-2">
                  {generationWarnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          ) : null}

          {currentApplication?.variants.length ? (
            <GenerationResultSection
              currentApplication={currentApplication}
              editorText={editorText}
              onEditorChange={setEditorText}
              onVariantSelect={(variant) => void handleSelectVariant(variant)}
              onCopy={() => void handleCopy()}
              onDownload={(extension) =>
                downloadTextFile({
                  content: editorText,
                  companyName: currentApplication.companyName,
                  roleTitle: currentApplication.roleTitle,
                  extension,
                })
              }
              onSave={() => void handleSaveFinalLetter()}
              isSaving={busyState === "save"}
            />
          ) : null}
        </div>
      </section>
    </div>
  )
}

function StudioRulesCard() {
  return (
    <Card className="min-w-0 overflow-hidden border-primary/10 bg-[linear-gradient(180deg,rgba(249,246,239,0.95),rgba(255,255,255,0.9))]">
      <CardHeader className="border-b border-border/50">
        <p className="text-xs tracking-[0.26em] text-muted-foreground uppercase">
          Studio Rules
        </p>
        <CardTitle className="max-w-2xl">
          Generate five differentiated cover letters without inventing anything
          your resume cannot support.
        </CardTitle>
        <CardDescription>
          The workflow blocks missing must-have requirements, preserves every
          resume snapshot, and saves each application into Convex history.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 p-6 text-sm leading-7 text-muted-foreground">
        <p>
          The app keeps original resume files in Convex storage and stores
          editable parsed text, role metadata, generated variants, and final
          letters in Convex documents.
        </p>
        <div className="flex flex-wrap gap-2">
          <Badge>TXT / PDF / Image</Badge>
          <Badge>Strict evidence only</Badge>
          <Badge>Exactly 5 variants</Badge>
          <Badge>Convex history</Badge>
        </div>
      </CardContent>
    </Card>
  )
}

function ResumeDeskSection({
  fileInputRef,
  busyState,
  resumes,
  selectedResume,
  selectedResumeId,
  onFileSelected,
  onResumeSelect,
  onReparse,
  deletingResumeId,
  onDelete,
}: {
  fileInputRef: RefObject<HTMLInputElement | null>
  busyState: null | "upload" | "generate" | "save" | "delete"
  resumes: ResumeRecord[]
  selectedResume: ResumeRecord | null
  selectedResumeId: string | null
  onFileSelected: (file: File) => void
  onResumeSelect: (resumeId: string) => void
  onReparse?: () => void
  deletingResumeId: string | null
  onDelete: (resumeId: string) => void
}) {
  return (
    <Card className="min-w-0">
      <CardHeader>
        <p className="text-xs tracking-[0.22em] text-muted-foreground uppercase">
          Step 1
        </p>
        <CardTitle>Resume desk</CardTitle>
        <CardDescription>
          Upload a new resume or continue from a saved one.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <input
          ref={fileInputRef}
          type="file"
          accept=".txt,.pdf,.png,.jpg,.jpeg,.webp,text/plain,application/pdf,image/*"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) {
              onFileSelected(file)
            }
            event.target.value = ""
          }}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex min-h-36 flex-col items-center justify-center rounded-[1.75rem] border border-dashed border-primary/30 bg-primary/6 px-6 text-center transition hover:border-primary/50 hover:bg-primary/10"
        >
          <Upload className="size-6 text-primary" />
          <p className="mt-4 font-medium text-foreground">
            {busyState === "upload" ? "Working..." : "Upload resume"}
          </p>
          <p className="mt-2 max-w-xs text-sm leading-6 text-muted-foreground">
            Accepts plain text, PDFs, and resume images up to 10 MB.
          </p>
        </button>
        <ResumePicker
          resumes={resumes}
          selectedResumeId={selectedResumeId}
          onSelect={onResumeSelect}
          deletingResumeId={deletingResumeId}
          onDelete={onDelete}
        />
        {selectedResume ? (
          <div className="flex flex-wrap gap-2">
            {onReparse ? (
              <Button variant="outline" onClick={onReparse}>
                <RefreshCcw />
                Re-parse
              </Button>
            ) : null}
            <Link to="/resumes" className="inline-flex">
              <Button variant="ghost">Open Resume Library</Button>
            </Link>
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}

function RecentApplicationsSection({
  applications,
  deletingApplicationId,
  onDelete,
}: {
  applications: ApplicationListItem[]
  deletingApplicationId: string | null
  onDelete: (applicationId: string) => void
}) {
  return (
    <Card className="min-w-0">
      <CardHeader>
        <p className="text-xs tracking-[0.22em] text-muted-foreground uppercase">
          Step 4
        </p>
        <CardTitle>Recent applications</CardTitle>
        <CardDescription>
          Saved jobs, letter variants, and finalized drafts.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ApplicationMiniList
          applications={applications}
          deletingApplicationId={deletingApplicationId}
          onDelete={onDelete}
        />
      </CardContent>
    </Card>
  )
}

function ResumeReviewSection({
  selectedResume,
  parsedText,
  onParsedTextChange,
  onSave,
  isSaving,
  onDelete,
  isDeleting,
}: {
  selectedResume: ResumeRecord | null
  parsedText: string
  onParsedTextChange: (value: string) => void
  onSave: () => void
  isSaving: boolean
  onDelete?: () => void
  isDeleting: boolean
}) {
  return (
    <Card className="min-w-0">
      <CardHeader className="border-b border-border/60">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs tracking-[0.22em] text-muted-foreground uppercase">
              Step 2
            </p>
            <CardTitle>Resume text review</CardTitle>
            <CardDescription>
              Correct the parsed text before generation if OCR or PDF extraction
              needs cleanup.
            </CardDescription>
          </div>
          {selectedResume ? (
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <div className="flex min-w-0 items-center gap-2 text-xs tracking-[0.16em] text-muted-foreground uppercase">
                {selectedResume.sourceKind === "image" ? (
                  <FileImage className="size-4 shrink-0" />
                ) : (
                  <FileText className="size-4 shrink-0" />
                )}
                <span className="truncate">
                  {selectedResume.originalFileName}
                </span>
              </div>
              {onDelete ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  onClick={onDelete}
                  disabled={isDeleting}
                  aria-label={`Delete ${selectedResume.name}`}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="grid gap-4">
        <Textarea
          value={parsedText}
          onChange={(event) => onParsedTextChange(event.target.value)}
          placeholder="Your parsed resume text will appear here."
          className="min-h-[260px] bg-[linear-gradient(180deg,rgba(255,255,255,0.96),rgba(249,246,239,0.96))] md:min-h-[300px]"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            {parsedText.length.toLocaleString()} characters
          </p>
          <Button variant="outline" onClick={onSave} disabled={isSaving}>
            Save Resume Text
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

function JobDescriptionSection({
  jobDescription,
  onJobDescriptionChange,
  onGenerate,
  isGenerating,
  canGenerate,
}: {
  jobDescription: string
  onJobDescriptionChange: (value: string) => void
  onGenerate: () => void
  isGenerating: boolean
  canGenerate: boolean
}) {
  return (
    <Card className="min-w-0">
      <CardHeader className="border-b border-border/60">
        <p className="text-xs tracking-[0.22em] text-muted-foreground uppercase">
          Step 3
        </p>
        <CardTitle>Job description input</CardTitle>
        <CardDescription>
          Paste the target job description. The app will extract company, role,
          and required skill signals from it.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <Textarea
          value={jobDescription}
          onChange={(event) => onJobDescriptionChange(event.target.value)}
          placeholder="Paste the full job description here."
          className="min-h-[240px] bg-[linear-gradient(180deg,rgba(255,255,255,0.96),rgba(249,246,239,0.96))] md:min-h-[280px]"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            {jobDescription.length.toLocaleString()} characters
          </p>
          <Button
            size="lg"
            onClick={onGenerate}
            disabled={!canGenerate || isGenerating}
          >
            {isGenerating ? (
              <>
                <LoaderCircle className="animate-spin" />
                Generating 5 letters...
              </>
            ) : (
              "Generate 5 cover letters"
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

function GenerationResultSection({
  currentApplication,
  editorText,
  onEditorChange,
  onVariantSelect,
  onCopy,
  onDownload,
  onSave,
  isSaving,
}: {
  currentApplication: ApplicationDetail
  editorText: string
  onEditorChange: (value: string) => void
  onVariantSelect: (variant: CoverLetterVariant) => void
  onCopy: () => void
  onDownload: (extension: "md" | "txt") => void
  onSave: () => void
  isSaving: boolean
}) {
  return (
    <div className="grid min-w-0 gap-6 2xl:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
      <Card className="min-w-0">
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs tracking-[0.22em] text-muted-foreground uppercase">
                Step 5
              </p>
              <CardTitle>Generated variants</CardTitle>
              <CardDescription>
                Choose one direction and move it into the editor.
              </CardDescription>
            </div>
            <Link
              to="/applications/$applicationId"
              params={{ applicationId: currentApplication.id }}
              className="text-sm text-primary underline-offset-4 hover:underline"
            >
              Open application detail
            </Link>
          </div>
        </CardHeader>
        <CardContent className="min-w-0">
          <VariantGallery
            variants={currentApplication.variants}
            selectedVariantId={currentApplication.selectedVariantId}
            onSelect={onVariantSelect}
          />
        </CardContent>
      </Card>

      <ApplicationDetailPane
        editorText={editorText}
        onEditorChange={onEditorChange}
        onCopy={async () => onCopy()}
        onDownload={onDownload}
        onSave={async () => onSave()}
        isSaving={isSaving}
      />
    </div>
  )
}
