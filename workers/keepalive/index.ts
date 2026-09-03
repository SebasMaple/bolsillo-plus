export interface Env {
  SUPABASE_URL: string
  SUPABASE_ANON_KEY: string
}

export default {
  async scheduled(_event: ScheduledEvent, env: Env): Promise<void> {
    await fetch(`${env.SUPABASE_URL}/rest/v1/households?select=id&limit=1`, {
      headers: {
        apikey: env.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${env.SUPABASE_ANON_KEY}`,
      },
    })
  },
}
