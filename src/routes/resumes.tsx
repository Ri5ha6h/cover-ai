import { useState } from "react"
import { createFileRoute } from "@tanstack/react-router"
import { useMutation, useQuery } from "convex/react"
import { Trash2 } from "lucide-react"
import { formatBytes, formatDate } from "@/components/app/shared"
import { api } from "@/lib/convex"
import type { ResumeRecord } from "@/lib/domain"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

export const Route = createFileRoute("/resumes")({
  component: ResumesPage,
})

function ResumesPage() {
  const resumes = useQuery(api.resumes.list, {}) as ResumeRecord[] | undefined
  const deleteResume = useMutation(api.resumes.deleteById)
  const [deletingResumeId, setDeletingResumeId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  async function handleDelete(resumeId: string, resumeName: string) {
    if (
      !window.confirm(
        `Delete ${resumeName}? This removes the uploaded file and parsed resume text from Convex storage.`
      )
    ) {
      return
    }

    setDeletingResumeId(resumeId)
    setFeedback(null)

    try {
      await deleteResume({ resumeId })
      setFeedback("Resume deleted from Convex.")
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Delete failed.")
    } finally {
      setDeletingResumeId(null)
    }
  }

  if (!resumes) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Loading resumes</CardTitle>
          <CardDescription>
            Fetching your stored resume library.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <p className="text-xs tracking-[0.22em] text-muted-foreground uppercase">
            Resume Library
          </p>
          <CardTitle>Saved resume sources</CardTitle>
          <CardDescription>
            Original files, parsed text, and extracted profile signals stay
            available for future applications.
          </CardDescription>
        </CardHeader>
      </Card>

      {feedback ? (
        <Card className="border-primary/10 bg-primary/5">
          <CardContent className="p-4 text-sm">{feedback}</CardContent>
        </Card>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        {resumes.length === 0 ? (
          <Card className="border-dashed bg-transparent lg:col-span-2">
            <CardContent className="p-6 text-sm text-muted-foreground">
              No resumes are stored yet.
            </CardContent>
          </Card>
        ) : null}

        {resumes.map((resume) => (
          <Card key={resume.id} className="overflow-hidden">
            <CardHeader className="border-b border-border/60">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <CardTitle className="truncate">{resume.name}</CardTitle>
                  <CardDescription className="truncate">
                    {resume.originalFileName}
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Badge>{resume.parseStatus}</Badge>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => void handleDelete(resume.id, resume.name)}
                    disabled={deletingResumeId === resume.id}
                    aria-label={`Delete ${resume.name}`}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="grid gap-4">
              <div className="grid gap-1 text-sm text-muted-foreground md:grid-cols-2">
                <p>Type: {resume.sourceKind}</p>
                <p>Size: {formatBytes(resume.fileSizeBytes)}</p>
                <p>Created: {formatDate(resume.createdAt)}</p>
                <p>Last used: {formatDate(resume.lastUsedAt)}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {resume.profile.topSkills.map((skill) => (
                  <Badge key={skill}>{skill}</Badge>
                ))}
              </div>
              <pre className="max-h-[280px] overflow-auto rounded-[1.5rem] bg-background/75 p-5 text-sm leading-7 whitespace-pre-wrap text-foreground/85">
                {resume.parsedText}
              </pre>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
