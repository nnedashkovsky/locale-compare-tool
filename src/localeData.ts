import availableLocales from 'cldr-core/availableLocales.json'
import coverageLevels from 'cldr-core/coverageLevels.json'
import cldrCorePackage from 'cldr-core/package.json'

export const CLDR_VERSION = cldrCorePackage.version
// Release date of the CLDR version above (not in the package data): update together with cldr-core
export const CLDR_RELEASE_DATE = '22.10.2026'
import scriptMetadata from 'cldr-core/scriptMetadata.json'
import plurals from 'cldr-core/supplemental/plurals.json'
import weekData from 'cldr-core/supplemental/weekData.json'
import timeData from 'cldr-core/supplemental/timeData.json'

type WeekSection = Record<string, string>

type LocaleFeature = {
  id: string
  languageTag: string
  localeName: string
  languageCode: string
  languageName: string
  scriptCode: string
  scriptName: string
  regionCode: string
  regionName: string
  direction: 'ltr' | 'rtl'
  numberingSystem: string
  calendar: string
  hourCycle: string
  firstDay: string
  weekend: string
  pluralCategories: string[]
  pluralRuleSample: string[]
  alphabetSymbols: string[]
  numberSample: string
  dateSample: string
}

type ComparisonResult = {
  common: string[]
  different: string[]
}

// Since CLDR 46 availableLocales.modern is empty: take locales whose effective coverage is "modern"
const effectiveCoverage = (coverageLevels as { effectiveCoverageLevels: Record<string, string> }).effectiveCoverageLevels
const modernLocales = (availableLocales as { availableLocales: { full: string[] } }).availableLocales.full.filter(
  (locale) => effectiveCoverage[locale] === 'modern',
)
const scriptMeta = (scriptMetadata as { scriptMetadata: Record<string, { rtl?: string }> }).scriptMetadata
const pluralRules = (plurals as { supplemental: { 'plurals-type-cardinal': Record<string, Record<string, string>> } }).supplemental['plurals-type-cardinal']
const weekMeta = (weekData as { supplemental: { weekData: { firstDay: WeekSection; weekendStart: WeekSection; weekendEnd: WeekSection } } }).supplemental.weekData
const timeMeta = (timeData as { supplemental: { timeData: Record<string, { _preferred?: string }> } }).supplemental.timeData
const characterFiles = import.meta.glob('../node_modules/cldr-misc-full/main/*/characters.json', {
  eager: true,
}) as Record<string, { main: Record<string, { characters?: { exemplarCharacters?: string } }> }>

const dayMap: Record<string, string> = {
  mon: 'понедельник',
  tue: 'вторник',
  wed: 'среда',
  thu: 'четверг',
  fri: 'пятница',
  sat: 'суббота',
  sun: 'воскресенье',
}

function getDisplayName(type: Intl.DisplayNamesType, code: string, fallback: string): string {
  try {
    const display = new Intl.DisplayNames(['ru', 'en'], { type })
    return display.of(code) ?? fallback
  } catch {
    return fallback
  }
}

function normalizeLocale(input: string): string {
  return input.replace(/_/g, '-')
}

function getWeekInfo(regionCode: string): { firstDay: string; weekend: string } {
  const first = weekMeta.firstDay[regionCode] ?? weekMeta.firstDay['001'] ?? 'mon'
  const weekendStart = weekMeta.weekendStart[regionCode] ?? weekMeta.weekendStart['001'] ?? 'sat'
  const weekendEnd = weekMeta.weekendEnd[regionCode] ?? weekMeta.weekendEnd['001'] ?? 'sun'

  return {
    firstDay: dayMap[first] ?? first,
    weekend: `${dayMap[weekendStart] ?? weekendStart} - ${dayMap[weekendEnd] ?? weekendEnd}`,
  }
}

function getPluralRuleSample(languageCode: string): string[] {
  const rules = pluralRules[languageCode]
  if (!rules) {
    return []
  }

  return Object.entries(rules)
    .slice(0, 4)
    .map(([category, expression]) => `${category.replace('pluralRule-count-', '')}: ${expression}`)
}

function parseExemplarCharacters(raw: string): string[] {
  const content = raw.trim().replace(/^\[/, '').replace(/\]$/, '')
  const tokens = content.match(/\{[^}]+\}|\\.|[^\s]+/g) ?? []
  const symbols = new Set<string>()

  for (const token of tokens) {
    if (token.includes('-') && token.length === 3) {
      const [start, , end] = token
      const startCode = start.codePointAt(0)
      const endCode = end.codePointAt(0)
      if (startCode && endCode && endCode >= startCode && endCode - startCode <= 80) {
        for (let code = startCode; code <= endCode; code += 1) {
          symbols.add(String.fromCodePoint(code))
        }
        continue
      }
    }

    if (token.startsWith('{') && token.endsWith('}')) {
      symbols.add(token.slice(1, -1))
      continue
    }

    if (token.startsWith('\\') && token.length > 1) {
      symbols.add(token.slice(1))
      continue
    }

    if (token.length > 1) {
      for (const char of Array.from(token)) {
        symbols.add(char)
      }
      continue
    }

    symbols.add(token)
  }

  return Array.from(symbols).sort((a, b) => a.localeCompare(b, 'und'))
}

function getAlphabetSymbols(languageTag: string): string[] {
  const candidateTags = [languageTag, languageTag.split('-')[0]].filter(Boolean)

  for (const tag of candidateTags) {
    const key = `../node_modules/cldr-misc-full/main/${tag}/characters.json`
    const file = characterFiles[key]
    if (!file) {
      continue
    }

    const localeKey = Object.keys(file.main)[0]
    const exemplar = file.main[localeKey]?.characters?.exemplarCharacters
    if (exemplar) {
      return parseExemplarCharacters(exemplar)
    }
  }

  return []
}

export function getLocaleOptions(): Array<{ value: string; label: string }> {
  return modernLocales
    .map((locale) => {
      const languageTag = normalizeLocale(locale)
      const localeName = getDisplayName('language', languageTag, languageTag)
      return {
        value: languageTag,
        label: `${languageTag} - ${localeName}`,
      }
    })
    .sort((a, b) => a.label.localeCompare(b.label, 'ru'))
}

export function getLocaleFeature(localeInput: string): LocaleFeature {
  const languageTag = normalizeLocale(localeInput)
  const locale = new Intl.Locale(languageTag).maximize()
  const languageCode = locale.language
  const scriptCode = locale.script ?? 'Latn'
  const regionCode = locale.region ?? '001'
  const regionTimeData = timeMeta[regionCode] ?? timeMeta['001'] ?? {}

  const direction = scriptMeta[scriptCode]?.rtl === 'YES' ? 'rtl' : 'ltr'
  const weekInfo = getWeekInfo(regionCode)

  const numberFormatter = new Intl.NumberFormat(languageTag)
  const dateFormatter = new Intl.DateTimeFormat(languageTag, { dateStyle: 'full' })
  const dateOptions = dateFormatter.resolvedOptions()

  return {
    id: languageTag,
    languageTag,
    localeName: getDisplayName('language', languageTag, languageTag),
    languageCode,
    languageName: getDisplayName('language', languageCode, languageCode),
    scriptCode,
    scriptName: getDisplayName('script', scriptCode, scriptCode),
    regionCode,
    regionName: getDisplayName('region', regionCode, regionCode),
    direction,
    numberingSystem: numberFormatter.resolvedOptions().numberingSystem,
    calendar: dateOptions.calendar,
    hourCycle: regionTimeData._preferred ?? dateOptions.hourCycle ?? 'n/a',
    firstDay: weekInfo.firstDay,
    weekend: weekInfo.weekend,
    pluralCategories: new Intl.PluralRules(languageTag).resolvedOptions().pluralCategories,
    pluralRuleSample: getPluralRuleSample(languageCode),
    alphabetSymbols: getAlphabetSymbols(languageTag),
    numberSample: numberFormatter.format(1234567.89),
    dateSample: dateFormatter.format(new Date('2026-04-27')),
  }
}

export function compareLocales(a: LocaleFeature, b: LocaleFeature): ComparisonResult {
  const pairs: Array<{ title: string; left: string; right: string }> = [
    { title: 'Направление письма', left: a.direction, right: b.direction },
    { title: 'Система письма', left: a.scriptCode, right: b.scriptCode },
    { title: 'Выходные', left: a.weekend, right: b.weekend },
  ]

  const common: string[] = []
  const different: string[] = []

  for (const pair of pairs) {
    if (pair.left === pair.right) {
      common.push(`${pair.title}: ${pair.left}`)
    } else {
      different.push(`${pair.title}: ${a.languageTag} = ${pair.left} | ${b.languageTag} = ${pair.right}`)
    }
  }

  return { common, different }
}

export function compareAlphabets(a: LocaleFeature, b: LocaleFeature): {
  common: string[]
  onlyA: string[]
  onlyB: string[]
} {
  const setA = new Set(a.alphabetSymbols)
  const setB = new Set(b.alphabetSymbols)

  const common = a.alphabetSymbols.filter((symbol) => setB.has(symbol))
  const onlyA = a.alphabetSymbols.filter((symbol) => !setB.has(symbol))
  const onlyB = b.alphabetSymbols.filter((symbol) => !setA.has(symbol))

  return { common, onlyA, onlyB }
}

export type { LocaleFeature }
