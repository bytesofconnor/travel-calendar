import {
  calendarToken,
  hashCalendarToken,
  isCalendarToken,
} from "../calendar/token.ts"

export function isShareToken(value: string): boolean {
  return isCalendarToken(value)
}

export function shareToken(): string {
  return calendarToken()
}

export async function hashShareToken(token: string): Promise<string> {
  return await hashCalendarToken(token)
}

export function sharePath(token: string): string {
  return `/s/${token}`
}

export function shareUrl(token: string, origin: string): string {
  return `${origin.replace(/\/$/, "")}${sharePath(token)}`
}
