import type { AbstractIntlMessages } from "next-intl"

function isMessageGroup(value: AbstractIntlMessages[string] | undefined): value is AbstractIntlMessages {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}

export function mergeMessages(base: AbstractIntlMessages, additions: AbstractIntlMessages): AbstractIntlMessages {
  const merged = { ...base }
  for (const [key, value] of Object.entries(additions)) {
    const existing = base[key]
    merged[key] = isMessageGroup(existing) && isMessageGroup(value)
      ? mergeMessages(existing, value)
      : value
  }
  return merged
}
