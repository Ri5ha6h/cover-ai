import { HeadContent, Link, Scripts, createRootRoute } from "@tanstack/react-router"

import appCss from "../styles.css?url"

export const Route = createRootRoute({
  head: () => ({
    meta: [
      {
        charSet: "utf-8",
      },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1",
      },
      {
        title: "Cover Letter Studio",
      },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
    ],
  }),
  shellComponent: RootDocument,
})

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <div className="studio-shell">
          <header className="mx-auto flex w-full max-w-[1400px] items-center justify-between px-6 py-6 lg:px-10">
            <div>
              <p className="text-xs tracking-[0.26em] text-muted-foreground uppercase">
                Editorial Workflow
              </p>
              <h1 className="font-serif text-3xl text-foreground">
                Cover Letter Studio
              </h1>
            </div>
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
            </nav>
          </header>
          <main className="mx-auto w-full max-w-[1400px] px-6 pb-16 lg:px-10">
            {children}
          </main>
        </div>
        {/*<TanStackDevtools
          config={{
            position: "bottom-right",
          }}
          plugins={[
            {
              name: "Tanstack Router",
              render: <TanStackRouterDevtoolsPanel />,
            },
          ]}
        />*/}
        <Scripts />
      </body>
    </html>
  )
}
