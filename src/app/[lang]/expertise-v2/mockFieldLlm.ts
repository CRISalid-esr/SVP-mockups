import { ResearchTheme } from './types'
import { publicationById } from './mockPublications'

// Régénération simulée d'un champ suggéré : une autre formulation tirée des
// mots-clés, des lieux et des publications du thème. Un second appel rend la
// proposition d'origine, pour pouvoir comparer.

export type RegenerableField = 'label' | 'description'

export const REGENERATE_DELAY = 900

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)

function alternativeLabel(theme: ResearchTheme, original: string): string {
  const [first, second] = theme.keywords.map((k) => k.label)
  if (first && second) return `${first} et ${lowerFirst(second)}`
  return `Recherches sur ${lowerFirst(original)}`
}

function alternativeDescription(theme: ResearchTheme): string {
  const years = (theme.publicationIds ?? []).map((id) => publicationById(id)?.year).filter((y): y is number => y != null)
  const keywords = theme.keywords.slice(0, 4).map((k) => lowerFirst(k.label))
  const places = theme.places.slice(0, 3).map((p) => p.label)
  return [
    years.length
      ? `Ce thème rassemble ${years.length} publication${years.length > 1 ? 's' : ''} parue${years.length > 1 ? 's' : ''} entre ${Math.min(...years)} et ${Math.max(...years)}.`
      : `Ce thème porte sur ${lowerFirst(theme.label)}.`,
    keywords.length ? `Il traite de ${keywords.join(', ')}.` : null,
    places.length ? `Les travaux portent sur ${places.join(', ')}.` : null,
  ].filter(Boolean).join(' ')
}

/** Autre proposition pour le champ ; `original` est la première suggestion. */
export function regenerateField(field: RegenerableField, theme: ResearchTheme, original: string): string {
  const alternative = field === 'label' ? alternativeLabel(theme, original) : alternativeDescription(theme)
  return theme[field] === alternative ? original : alternative
}
