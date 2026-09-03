import { getMeta, setMeta } from '../data/db'
import type { Snapshot } from '../domain/types'
import { sheetsValues } from './xlsx'

const SCOPES = 'https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive.file'

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (cfg: {
            client_id: string
            scope: string
            callback: (resp: { access_token?: string; error?: string }) => void
          }) => { requestAccessToken: () => void }
        }
      }
    }
  }
}

function loadGis(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-gis]')
    if (existing) {
      existing.addEventListener('load', () => resolve())
      return
    }
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.dataset.gis = 'true'
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('gis'))
    document.head.appendChild(script)
  })
}

function getToken(clientId: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const client = window.google!.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPES,
      callback: (resp) => {
        if (resp.access_token) resolve(resp.access_token)
        else reject(new Error(resp.error ?? 'token'))
      },
    })
    client.requestAccessToken()
  })
}

async function gfetch(token: string, url: string, init?: RequestInit) {
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  })
  if (!response.ok) throw new Error(await response.text())
  return response.json()
}

export async function exportToGoogleSheets(snapshot: Snapshot): Promise<string> {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID
  if (!clientId) throw new Error('missing_client')
  await loadGis()
  const token = await getToken(clientId)
  let spreadsheetId = await getMeta('googleSpreadsheetId')
  if (!spreadsheetId) {
    const created = await gfetch(token, 'https://sheets.googleapis.com/v4/spreadsheets', {
      method: 'POST',
      body: JSON.stringify({
        properties: { title: `Bolsillo+ · ${snapshot.household?.name ?? ''}` },
        sheets: [{ properties: { title: 'Resumen' } }, { properties: { title: 'Movimientos' } }],
      }),
    })
    spreadsheetId = created.spreadsheetId as string
    await setMeta('googleSpreadsheetId', spreadsheetId)
  }
  const { summary, movements } = sheetsValues(snapshot)
  await gfetch(
    token,
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'RAW',
        data: [
          { range: 'Resumen!A1', values: summary },
          { range: 'Movimientos!A1', values: movements },
        ],
      }),
    },
  )
  return `https://docs.google.com/spreadsheets/d/${spreadsheetId}`
}
