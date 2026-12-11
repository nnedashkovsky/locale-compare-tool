import { useMemo, useState } from 'react'
import './App.css'
import {
  CLDR_RELEASE_DATE,
  CLDR_VERSION,
  compareAlphabets,
  getLocaleFeature,
  getLocaleOptions,
} from './localeData'

function App() {
  const localeOptions = useMemo(() => getLocaleOptions(), [])
  const [primaryLocale, setPrimaryLocale] = useState('ru')
  const [compareLocale, setCompareLocale] = useState('en')
  const [primaryQuery, setPrimaryQuery] = useState('')
  const [compareQuery, setCompareQuery] = useState('')

  const primaryFeature = useMemo(() => getLocaleFeature(primaryLocale), [primaryLocale])
  const compareFeature = useMemo(() => getLocaleFeature(compareLocale), [compareLocale])
  const alphabetComparison = useMemo(
    () => compareAlphabets(primaryFeature, compareFeature),
    [primaryFeature, compareFeature],
  )

  const featureRows: Array<{ title: string; value: string }> = [
    { title: 'Тег локали', value: primaryFeature.languageTag },
    { title: 'Язык', value: `${primaryFeature.languageName} (${primaryFeature.languageCode})` },
    { title: 'Письменность', value: `${primaryFeature.scriptName} (${primaryFeature.scriptCode})` },
  ]

  const safeLocaleValue = (nextValue: string): string => {
    return localeOptions.some((option) => option.value === nextValue) ? nextValue : 'en'
  }

  const selectedPrimaryOption = localeOptions.find((option) => option.value === primaryLocale)
  const selectedCompareOption = localeOptions.find((option) => option.value === compareLocale)

  const selectLocaleFromInput = (
    inputValue: string,
    setter: (locale: string) => void,
    resetQuery: () => void,
  ) => {
    const normalized = inputValue.trim().toLowerCase()
    if (!normalized) {
      return
    }

    const exact = localeOptions.find(
      (option) => option.label.toLowerCase() === normalized || option.value.toLowerCase() === normalized,
    )
    if (exact) {
      setter(safeLocaleValue(exact.value))
      resetQuery()
      return
    }

    const firstMatch = localeOptions.find(
      (option) =>
        option.label.toLowerCase().includes(normalized) || option.value.toLowerCase().includes(normalized),
    )

    if (firstMatch) {
      setter(safeLocaleValue(firstMatch.value))
      resetQuery()
    }
  }

  return (
    <main className="app">
      <header className="page-header">
        <h1>
          Locale Compare Tool (CLDR {CLDR_VERSION}, {CLDR_RELEASE_DATE})
        </h1>
        <p>
          Инструмент по данным Unicode TR35/CLDR: смотрите особенности любого языка и сравнивайте
          два языка, чтобы увидеть общее и различия.
        </p>
      </header>

      <section className="card">
        <h2>Профиль языка</h2>
        <div className="controls">
          <label>
            Локаль:
            <input
              type="text"
              value={primaryQuery}
              list="locale-options-primary"
              placeholder={selectedPrimaryOption?.label ?? 'Начни вводить язык'}
              onChange={(event) => setPrimaryQuery(event.target.value)}
              onBlur={(event) =>
                selectLocaleFromInput(event.target.value, setPrimaryLocale, () => setPrimaryQuery(''))
              }
            />
          </label>
          <datalist id="locale-options-primary">
            {localeOptions.map((option) => (
              <option key={option.value} value={option.label} />
            ))}
          </datalist>
        </div>
        <div className="grid">
          {featureRows.map((row) => (
            <article key={row.title} className="feature-row">
              <h3>{row.title}</h3>
              <p>{row.value}</p>
            </article>
          ))}
        </div>

        <section className="subsection">
          <h3>Алфавит / набор символов (CLDR exemplarCharacters)</h3>
          {primaryFeature.alphabetSymbols.length > 0 ? (
            <>
              <p>Символов: {primaryFeature.alphabetSymbols.length}</p>
              <div className="alphabet-box">{primaryFeature.alphabetSymbols.join(' ')}</div>
            </>
          ) : (
            <p>Для этой локали не найден `exemplarCharacters` в CLDR.</p>
          )}
        </section>
      </section>

      <section className="card">
        <h2>Сравнение языков</h2>
        <div className="controls compare-controls">
          <label>
            Язык A:
            <input
              type="text"
              value={primaryQuery}
              list="locale-options-a"
              placeholder={selectedPrimaryOption?.label ?? 'Начни вводить язык'}
              onChange={(event) => setPrimaryQuery(event.target.value)}
              onBlur={(event) =>
                selectLocaleFromInput(event.target.value, setPrimaryLocale, () => setPrimaryQuery(''))
              }
            />
            <datalist id="locale-options-a">
              {localeOptions.map((option) => (
                <option key={`a-${option.value}`} value={option.label} />
              ))}
            </datalist>
          </label>
          <label>
            Язык B:
            <input
              type="text"
              value={compareQuery}
              list="locale-options-b"
              placeholder={selectedCompareOption?.label ?? 'Начни вводить язык'}
              onChange={(event) => setCompareQuery(event.target.value)}
              onBlur={(event) =>
                selectLocaleFromInput(event.target.value, setCompareLocale, () => setCompareQuery(''))
              }
            />
            <datalist id="locale-options-b">
              {localeOptions.map((option) => (
                <option key={`b-${option.value}`} value={option.label} />
              ))}
            </datalist>
          </label>
        </div>

        <div className="compare-summary">
          <p>
            <strong>Язык 1:</strong> {primaryFeature.localeName} ({primaryFeature.languageTag})
          </p>
          <p>
            <strong>Язык 2:</strong> {compareFeature.localeName} ({compareFeature.languageTag})
          </p>
        </div>

        <section className="subsection">
          <h3>Сравнение алфавитов</h3>
          <div className="comparison-columns">
            <article className="feature-row">
              <h3>Общие символы ({alphabetComparison.common.length})</h3>
              <p className="alphabet-box">
                {alphabetComparison.common.length > 0
                  ? alphabetComparison.common.join(' ')
                  : 'Совпадений нет'}
              </p>
            </article>
            <article className="feature-row">
              <h3>
                Только в языке «{primaryFeature.localeName}» ({alphabetComparison.onlyA.length})
              </h3>
              <p className="alphabet-box">
                {alphabetComparison.onlyA.length > 0
                  ? alphabetComparison.onlyA.join(' ')
                  : 'Уникальных символов нет'}
              </p>
            </article>
            <article className="feature-row">
              <h3>
                Только в языке «{compareFeature.localeName}» ({alphabetComparison.onlyB.length})
              </h3>
              <p className="alphabet-box">
                {alphabetComparison.onlyB.length > 0
                  ? alphabetComparison.onlyB.join(' ')
                  : 'Уникальных символов нет'}
              </p>
            </article>
          </div>
        </section>
      </section>
    </main>
  )
}

export default App
