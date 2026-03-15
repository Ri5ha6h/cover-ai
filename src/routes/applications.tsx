import { useState } from "react"
import { Link, createFileRoute } from "@tanstack/react-router"
import { useMutation, useQuery } from "convex/react"
import { Search, Trash2 } from "lucide-react"
import { StatusBadge, formatDate } from "@/components/app/shared"
import { api } from "@/lib/convex"
import type { ApplicationListItem } from "@/lib/domain"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"

export const Route = createFileRoute("/applications")({
  component: ApplicationsPage,
})

function ApplicationsPage() {
  const applications = useQuery(api.applications.list, {}) as
    | ApplicationListItem[]
    | undefined
  const deleteApplication = useMutation(api.applications.deleteById)
  const [query, setQuery] = useState("")
  const [deletingApplicationId, setDeletingApplicationId] = useState<
    string | null
  >(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  if (!applications) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Loading applications</CardTitle>
          <CardDescription>
            Fetching saved jobs and generated letters.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  const allApplications = applications
  const filteredApplications = allApplications.filter((application) => {
    const haystack = [
      application.companyName || "",
      application.roleTitle || "",
      application.resumeName,
    ]
      .join(" ")
      .toLowerCase()

    return haystack.includes(query.toLowerCase())
  })

  async function handleDelete(applicationId: string) {
    const target = allApplications.find(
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

    setDeletingApplicationId(applicationId)
    setFeedback(null)

    try {
      await deleteApplication({ applicationId })
      setFeedback("Application deleted from Convex.")
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Delete failed.")
    } finally {
      setDeletingApplicationId(null)
    }
  }

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <p className="text-xs tracking-[0.22em] text-muted-foreground uppercase">
            Archive
          </p>
          <CardTitle>Applications workspace</CardTitle>
          <CardDescription>
            Search saved cover-letter projects by company, role, or resume
            source.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="relative max-w-xl">
            <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by company, role, or resume"
              className="pl-11"
            />
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4">
        {feedback ? (
          <Card className="border-primary/10 bg-primary/5">
            <CardContent className="p-4 text-sm">{feedback}</CardContent>
          </Card>
        ) : null}

        {filteredApplications.length === 0 ? (
          <Card className="border-dashed bg-transparent">
            <CardContent className="p-6 text-sm text-muted-foreground">
              No saved applications match this view yet.
            </CardContent>
          </Card>
        ) : null}

        {filteredApplications.map((application) => (
          <div
            key={application.id}
            className="min-w-0 rounded-[2rem] border border-border/60 bg-card/85 px-5 py-5 shadow-[0_24px_80px_-38px_rgba(42,25,12,0.45)] transition hover:border-primary/20 hover:bg-card md:px-6"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <Link
                to="/applications/$applicationId"
                params={{ applicationId: application.id }}
                className="min-w-0 flex-1"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="truncate font-serif text-2xl leading-none md:text-3xl">
                      {application.companyName || "Unknown company"}
                    </p>
                    <p className="mt-2 text-base text-muted-foreground">
                      {application.roleTitle || "Untitled role"}
                    </p>
                  </div>
                  <StatusBadge status={application.generationStatus} />
                </div>
                <div className="mt-5 grid gap-1 text-sm text-muted-foreground md:grid-cols-3">
                  <p>Resume: {application.resumeName}</p>
                  <p>Created: {formatDate(application.createdAt)}</p>
                  <p>Updated: {formatDate(application.updatedAt)}</p>
                </div>
              </Link>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="self-start rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                onClick={() => void handleDelete(application.id)}
                disabled={deletingApplicationId === application.id}
                aria-label={`Delete ${application.companyName || "application"}`}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
