import { spawn } from "node:child_process"
import { EnvError } from "./config.mjs"

export function run(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: "inherit", ...options })
    child.on("error", (error) =>
      reject(error.code === "ENOENT" ? new EnvError(`"${command}" not found: install it and try again.`) : error),
    )
    child.on("close", (code) =>
      code === 0 ? resolve() : reject(new Error(`${command} ${args.join(" ")} exited with code ${code}`)),
    )
  })
}
