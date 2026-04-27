const userAgent = process.env.npm_config_user_agent ?? ""
const execPath = process.env.npm_execpath ?? ""

const isBun =
  userAgent.startsWith("bun/") ||
  execPath.includes("/bun") ||
  execPath.endsWith("\\bun.exe")

if (!isBun) {
  console.error(
    "Use Bun for dependency installs in this project: bun install, bun add, bun remove, or bun update. Use pnpm run <script> for dev/build/test tasks."
  )
  process.exit(1)
}
