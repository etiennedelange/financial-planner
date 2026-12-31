import { z } from "zod"

// Zod speeds up object schemas with `new Function`. Our CSP blocks that, and although Zod
// catches the error, the browser still reports a violation on every page. This must run
// before any schema is created, so import `z` from here, never from "zod".
z.config({ jitless: true })

export { z }
