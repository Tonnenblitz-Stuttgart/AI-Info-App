# KI-Info: tägliches KI- und Chip-Briefing als iPhone-App

Web-App (PWA) für GitHub Pages. Auf dem iPhone in Safari öffnen → Teilen → „Zum Home-Bildschirm“.

- **Heute**: Schlagzeile, Kurse, Chart, Änderungen, Markt, Abstand zum Hoch, Quellen
- **Aktien**: Detailseite je Aktie mit Kursverlauf, News und begründeter Tendenz
- **Entdecken**: Branchen mit frischem positivem Auslöser
- **Watchlist**: weitere Ticker vorschlagen (öffnet ein GitHub-Issue `Watchlist: +TICKER` bzw. `Watchlist: -TICKER`)
- **Archiv**: alle früheren Morgenausgaben

Keine Anlageberatung.

## Daten (wird täglich vom Briefing-Lauf aktualisiert)

| Datei | Inhalt |
|---|---|
| `data/briefing.json` | aktuelle Ausgabe |
| `data/archiv/JJJJ-MM-TT.json` | Kopie jeder Ausgabe |
| `data/archiv/index.json` | `{"archiv": ["2026-12-15", …]}` |
| `watchlist.json` | `{"aktien": [{"tk":"ASML","name":"…","added":"2026-12-16"}]}` |

### Schema `briefing.json`

```json
{
 "datum": "2026-12-15", "datumText": "Dienstag, 15. Dezember 2026",
 "stand": "Stand: … · Schlusskurse vom …", "headline": "…", "lead": "…",
 "lage": [{"datum": "9.–10.12.", "titel": "…", "text": "belegter Fakt …"}],
 "aktien": [{
   "k": "NVDA", "name": "Nvidia", "kurs": "123,62 $", "kursZahl": 123.62, "ch": -3.1,
   "s": "Kurzinfo", "hoch": 243.37,
   "t": "neg|neu|pos", "tl": "Tendenz in einem Satz", "pkt": ["News …"], "why": "Begründung …",
   "chart": {"titel": "…", "punkte": [["Jan", 190.4], …], "ref": 83, "refLabel": "IPO 83 $"}
 }],
 "extra": [ /* Watchlist-Werte, gleiche Felder, aber "tk" statt "k" */ ],
 "changes": ["…"], "watch": ["…"], "markt": ["…"], "disc": "…",
 "quellen": [{"t": "Titel", "u": "https://…"}]
}
```

`lage`: 6–8 belegte Fakten der letzten Tage, neueste zuerst; erscheint als „Was gerade passiert“ oben im Tab Heute (leer = ausgeblendet). `tl` beginnt mit „Lage:“, `why` mit „Einschätzung:“.

`branchen` (Tab „Entdecken“): 3–6 Branchen außerhalb der Bestände mit frischem (≤ 14 Tage), belegtem, positivem Auslöser:
`{"name","datum","ausloeser","was","warum","risiko","staerke":"hoch|mittel|niedrig","beispiele":[{"tk","name"}],"quellen":[{"t","u"}]}`, dazu `branchenStand` (ein Satz). Leer = Hinweis „heute keine“.

`chart` ist optional. Der erste Eintrag in `aktien` mit `chart` erscheint groß auf der Startseite.

### Watchlist-Issues

Offene Issues mit Titel `Watchlist: +TICKER` → Ticker in `watchlist.json` aufnehmen; `Watchlist: -TICKER` → entfernen. Danach Issue mit kurzem Kommentar schließen. Nur Issues des Repo-Besitzers berücksichtigen.
