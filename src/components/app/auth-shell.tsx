import { useEffect, useState } from "react"
import {
  AuthKitProvider,
  useAuth as useWorkOSAuth,
} from "@workos-inc/authkit-react"
import { ConvexProviderWithAuthKit } from "@convex-dev/workos"
import { useConvexAuth, useMutation, ConvexReactClient } from "convex/react"
import { Link, useLocation } from "@tanstack/react-router"
import { LogIn, LogOut, UserRound } from "lucide-react"
import { api } from "@/lib/convex"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

type PublicEnv = {
  convexUrl: string
  workosClientId: string
  workosRedirectUri: string
  workosApiHostname?: string
}

function getPublicEnv(): PublicEnv {
  const convexUrl = import.meta.env.VITE_CONVEX_URL
  const workosClientId = import.meta.env.VITE_WORKOS_CLIENT_ID
  const workosRedirectUri =
    import.meta.env.VITE_WORKOS_REDIRECT_URI ||
    (typeof window === "undefined" ? "" : window.location.origin)

  if (!convexUrl || !workosClientId || !workosRedirectUri) {
    throw new Error(
      "Missing VITE_CONVEX_URL, VITE_WORKOS_CLIENT_ID, or VITE_WORKOS_REDIRECT_URI."
    )
  }

  return {
    convexUrl,
    workosClientId,
    workosRedirectUri,
    workosApiHostname: import.meta.env.VITE_WORKOS_API_HOSTNAME || undefined,
  }
}

function StudioFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="studio-shell">
      <main className="mx-auto w-full max-w-[1400px] px-6 py-10 lg:px-10">
        {children}
      </main>
    </div>
  )
}

function LoadingScreen({ label }: { label: string }) {
  return (
    <StudioFrame>
      <Card className="mx-auto max-w-xl">
        <CardHeader>
          <p className="text-xs tracking-[0.22em] text-muted-foreground uppercase">
            Cover Letter Studio
          </p>
          <CardTitle>{label}</CardTitle>
          <CardDescription>
            Preparing the authenticated workspace.
          </CardDescription>
        </CardHeader>
      </Card>
    </StudioFrame>
  )
}

function MissingConfigScreen({ message }: { message: string }) {
  return (
    <StudioFrame>
      <Card className="mx-auto max-w-xl border-destructive/30">
        <CardHeader>
          <p className="text-xs tracking-[0.22em] text-muted-foreground uppercase">
            Configuration
          </p>
          <CardTitle>Auth or Convex setup is incomplete</CardTitle>
          <CardDescription>{message}</CardDescription>
        </CardHeader>
      </Card>
    </StudioFrame>
  )
}

function SignedOutScreen() {
  const location = useLocation()
  const { signIn, signUp } = useWorkOSAuth()

  const returnTo = location.href

  return (
    <StudioFrame>
      <Card className="mx-auto max-w-2xl overflow-hidden">
        <CardHeader className="border-b border-border/60 bg-[linear-gradient(160deg,rgba(248,243,235,0.95),rgba(255,252,248,0.95))]">
          <p className="text-xs tracking-[0.24em] text-muted-foreground uppercase">
            Editorial Workflow
          </p>
          <CardTitle className="font-serif text-4xl">
            Cover Letter Studio
          </CardTitle>
          <CardDescription className="max-w-xl text-base leading-7">
            Sign in with WorkOS AuthKit to keep resumes, application drafts, and
            generated cover letters scoped to your Convex account.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5 p-6">
          <div className="grid gap-3 rounded-[1.5rem] border border-border/60 bg-background/60 p-5 text-sm leading-7 text-muted-foreground">
            <p>Resume uploads are stored in Convex file storage.</p>
            <p>Application history and final letters are stored in Convex.</p>
            <p>Authentication is handled with WorkOS AuthKit.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              onClick={() => void signIn({ state: { returnTo } })}
            >
              <LogIn />
              Sign in
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => void signUp({ state: { returnTo } })}
            >
              Create account
            </Button>
          </div>
        </CardContent>
      </Card>
    </StudioFrame>
  )
}

function Header({ children }: { children: React.ReactNode }) {
  const { user, signOut } = useWorkOSAuth()

  function handleSignOut() {
    void signOut({
      returnTo: window.location.origin,
    })
  }

  return (
    <div className="studio-shell">
      <header className="mx-auto flex w-full max-w-[1400px] flex-col gap-4 px-6 py-6 lg:flex-row lg:items-center lg:justify-between lg:px-10">
        <div>
          <p className="text-xs tracking-[0.26em] text-muted-foreground uppercase">
            Editorial Workflow
          </p>
          <h1 className="font-serif text-3xl text-foreground">
            Cover Letter Studio
          </h1>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <nav className="flex flex-wrap gap-2 rounded-full border border-border/60 bg-white/70 p-1.5 shadow-sm backdrop-blur">
            <Link
              to="/"
              activeOptions={{ exact: true }}
              className="rounded-full px-4 py-2 text-sm text-muted-foreground transition hover:text-foreground"
              activeProps={{
                className: "rounded-full bg-primary text-primary-foreground",
              }}
            >
              Workspace
            </Link>
            <Link
              to="/applications"
              className="rounded-full px-4 py-2 text-sm text-muted-foreground transition hover:text-foreground"
              activeProps={{
                className: "rounded-full bg-primary text-primary-foreground",
              }}
            >
              Applications
            </Link>
            <Link
              to="/resumes"
              className="rounded-full px-4 py-2 text-sm text-muted-foreground transition hover:text-foreground"
              activeProps={{
                className: "rounded-full bg-primary text-primary-foreground",
              }}
            >
              Resumes
            </Link>
            <Link
              to="/resume-builder"
              className="rounded-full px-4 py-2 text-sm text-muted-foreground transition hover:text-foreground"
              activeProps={{
                className: "rounded-full bg-primary text-primary-foreground",
              }}
            >
              Builder
            </Link>
          </nav>
          <div className="flex items-center gap-2 rounded-full border border-border/60 bg-white/70 px-4 py-2 text-sm shadow-sm backdrop-blur">
            <UserRound className="size-4 text-muted-foreground" />
            <span className="max-w-[220px] truncate">
              {user?.email ?? user?.firstName ?? "Signed in"}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="rounded-full"
              onClick={handleSignOut}
            >
              <LogOut />
              Sign out
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1400px] px-6 pb-16 lg:px-10">
        {children}
      </main>
    </div>
  )
}

function AuthenticatedViewport({ children }: { children: React.ReactNode }) {
  const { isLoading, user } = useWorkOSAuth()
  const convexAuth = useConvexAuth()
  const syncCurrentUser = useMutation(api.users.syncCurrent)
  const userId = user?.id ?? null
  const userEmail = user?.email ?? null
  const userFirstName = user?.firstName ?? null
  const userLastName = user?.lastName ?? null
  const userPictureUrl = user?.profilePictureUrl ?? null
  const userEmailVerified = user?.emailVerified ?? false
  const [syncState, setSyncState] = useState<
    "idle" | "pending" | "ready" | "error"
  >("idle")
  const [syncError, setSyncError] = useState<string | null>(null)

  useEffect(() => {
    if (!convexAuth.isAuthenticated || !userId) {
      setSyncState("idle")
      setSyncError(null)
      return
    }

    let cancelled = false
    setSyncState("pending")
    setSyncError(null)

    void syncCurrentUser({
      email: userEmail,
      name:
        [userFirstName, userLastName].filter(Boolean).join(" ").trim() || null,
      givenName: userFirstName,
      familyName: userLastName,
      pictureUrl: userPictureUrl,
      emailVerified: userEmailVerified,
    })
      .then(() => {
        if (!cancelled) {
          setSyncState("ready")
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setSyncState("error")
          setSyncError(
            error instanceof Error
              ? error.message
              : "Could not sync your user profile."
          )
        }
      })

    return () => {
      cancelled = true
    }
  }, [
    convexAuth.isAuthenticated,
    syncCurrentUser,
    userEmail,
    userEmailVerified,
    userFirstName,
    userId,
    userLastName,
    userPictureUrl,
  ])

  if (isLoading || convexAuth.isLoading) {
    return <LoadingScreen label="Connecting your session" />
  }

  if (!user) {
    return <SignedOutScreen />
  }

  if (!convexAuth.isAuthenticated) {
    return (
      <MissingConfigScreen message="WorkOS signed the user in, but Convex did not validate the AuthKit token. Check convex/auth.config.ts, make sure WORKOS_CLIENT_ID matches your WorkOS app, and restart `convex dev` so the updated auth config is deployed." />
    )
  }

  if (syncState === "pending" || syncState === "idle") {
    return <LoadingScreen label="Loading your workspace" />
  }

  if (syncState === "error") {
    return (
      <MissingConfigScreen
        message={syncError ?? "Could not load your profile."}
      />
    )
  }

  return <Header>{children}</Header>
}

function AppProviders({
  children,
  env,
}: {
  children: React.ReactNode
  env: PublicEnv
}) {
  const [convexClient] = useState(() => new ConvexReactClient(env.convexUrl))

  return (
    <AuthKitProvider
      clientId={env.workosClientId}
      redirectUri={env.workosRedirectUri}
      apiHostname={env.workosApiHostname}
      onRedirectCallback={({ state }) => {
        const returnTo =
          typeof state?.returnTo === "string"
            ? state.returnTo
            : window.location.pathname
        window.history.replaceState({}, "", returnTo)
      }}
    >
      <ConvexProviderWithAuthKit client={convexClient} useAuth={useWorkOSAuth}>
        <AuthenticatedViewport>{children}</AuthenticatedViewport>
      </ConvexProviderWithAuthKit>
    </AuthKitProvider>
  )
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) {
    return <LoadingScreen label="Starting application shell" />
  }

  try {
    return <AppProviders env={getPublicEnv()}>{children}</AppProviders>
  } catch (error) {
    return (
      <MissingConfigScreen
        message={
          error instanceof Error
            ? error.message
            : "Missing public environment variables."
        }
      />
    )
  }
}
