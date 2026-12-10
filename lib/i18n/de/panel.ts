/**
 * The words of the detail panel: the kicker over the name, the control row,
 * the block titles with their source notes, the labels inside the blocks and
 * the sentences the panel composes itself. Nested by block; what a block
 * shows comes from the model (`lib/detail-model.ts`), what it *says around*
 * the model is here.
 */
export const panel = {
  /** The line over each ascent's profile, and what the profile block says. */
  ascents: {
    average: "Ø {pct} %",
    /** The editorial judgement beside a side's name (`bestAs`). */
    bestAs: {
      both: "in beide Richtungen",
      down: "besser bergab",
      up: "besser bergauf",
    },
    branch:
      "Abstecher: Die Stichstraße zweigt von einer anderen Straße ab, das Profil beginnt am Abzweig. Hinunter geht es zurück auf die Hauptstraße.",
    /** Over the detours a road offers, under its own ascents. */
    branches: "Abstecher",
    climb:
      "Steige: Oben geht die Straße auf der Hochfläche weiter – das Profil endet an der Kante, nicht an einem Sattel.",
    /** Above the sides, where one is better up and another better down. */
    crossing: "Für eine Überquerung: rauf ab {up}, runter nach {down}.",
    /** Joins two sides in the crossing sentence. */
    crossingOr: " oder ",
    /** Height given back on the way up (`dip`). */
    dip: "{m} m Gegengefälle",
    /** The side of the mountain the climb is on, from start to top. */
    facing: {
      e: "Ostseite",
      n: "Nordseite",
      ne: "Nordostseite",
      nw: "Nordwestseite",
      s: "Südseite",
      se: "Südostseite",
      sw: "Südwestseite",
      w: "Westseite",
    },
    hairpins: "{n} Kehren",
    hairpinsOne: "1 Kehre",
    hazard: {
      gravel: "Rollsplitt oder Schotter",
      grids: "Viehgitter",
      narrow: "schmale Fahrbahn",
      rough: "rauen Belag",
      steep: "steile Geraden",
      "tight-hairpins": "enge Kehren",
      traffic: "viel Verkehr",
      tunnels: "Tunnel (Licht mitnehmen)",
    },
    /** Before the hazards of a side's descent. */
    hazards: "Bergab achten auf",
    /** Before a side's highlight. */
    highlights: "Unterwegs",
    info: "Geroutete Straße, 100 Höhenpunkte aus einem Geländemodell – zum Vergleichen gut, nicht metergenau. Kehren, Rhythmus und Seite sind aus der Linie abgeleitet. Ob eine Seite besser bergauf oder bergab passt, die Beschreibung und die Hinweise zur Abfahrt sind eine redaktionelle Einschätzung.",
    infoTraverse:
      "Geroutete Straße, 100 Höhenpunkte aus einem Geländemodell – zum Vergleichen gut, nicht metergenau. Höhenmeter und steilster Kilometer stehen hier nicht: auf einer fast flachen Straße in einer Schlucht misst das Modell mehr Auf und Ab als die Straße hat. Die Beschreibung ist eine redaktionelle Einschätzung.",
    noProfile: "Kein Höhenprofil vorhanden.",
    none: "Keine Auffahrt hinterlegt",
    /** How the gradient is spread over a climb (`rhythmOf`), a derived class. */
    rhythm: {
      easing: "wird flacher",
      irregular: "wechselhaft",
      steady: "gleichmäßig",
      steepening: "wird steiler",
      stepped: "mit Flachstücken",
    },
    spur: "Stichstraße: Die Straße endet oben, hinunter geht es dieselbe Auffahrt zurück.",
    steepestKm: "steilster km {pct} %",
    title: "Auffahrten",
    titleTraverse: "Strecke",
    /** Over the link to the road a detour branches off. */
    trunk: "Zweigt ab von",
  },
  /** The control row on the hero: back, share, save, close. */
  bar: {
    backToList: "Zurück zur Liste",
    close: "Details schließen",
    linkCopied: "Link kopiert",
    list: "Liste",
    share: "{name} teilen",
  },
  /** A town judged as a base, and the inverse: the bases of one road. */
  base: {
    /** "VOR DER HAUSTÜR · 5 Pässe bis 18 km" – the count after the band's name. */
    bandCount: "{n} {noun} · bis {maxKm}",
    basesInfo:
      "Orte, von denen aus diese Straße erreichbar ist – nach Nähe und danach sortiert, wie viele Pässe der Ort im gewählten Halbmonat sonst noch bietet. Jenseits von {km} km endet die Liste.",
    basesNone: "Kein Rad-Ort im Umkreis von {km} km.",
    basesTitle: "Orte als Standort",
    /** What the strip under the badge is derived from; the peak clause follows it. */
    derived:
      "Abgeleitet aus den {total} Pässen im Umkreis – der Ort selbst hat keine eigene Klimareihe. Der Streifen zeigt den Jahresverlauf im Verhältnis zur besten Zeit dieses Orts",
    derivedPeak: " (dann sind {peak} Pässe gut befahrbar)",
    passes: "Pässe",
    passesInfo:
      "Nach Zustand im gewählten Halbmonat, Schönheit und Nähe sortiert. Nähe zählt gleitend: ein Pass wird nicht bei einem runden Kilometerwert wertlos, sondern verliert mit der Entfernung an Gewicht. Jenseits von {km} km endet die Liste.",
    passesTitle: "Pässe von hier aus",
    townLine: "{rideable} von {total} Pässen gut",
    townNone: "kein Pass im Umkreis",
    towns: "Orte",
  },
  /** The year chart of a pass's climate. */
  chart: {
    frost: "Frost",
    loading: "Klimadiagramm wird geladen",
    snow: "Schneefall",
    tmax: "Ø Tag",
    tmin: "Ø Nacht",
  },
  /** The climate block: three tiles and the chart under them. */
  climate: {
    dayNight: "Ø Tag / Nacht",
    frost: "Frost · {days} von 15 Tagen",
    info: "Open-Meteo-Archiv 2015–2024 (ERA5, ERA5-Land, ab 2017 ECMWF IFS), ein Modellraster von 9 bis 25 km – auf Passhöhe eher zu mild.",
    noneText: "Für diesen Pass liegen noch keine Klimadaten vor.",
    noneTitle: "Keine Klimareihe",
    snow: "Schnee · {days} von 15 Tagen",
    title: "Jahresklima",
  },
  /**
   * The live line over the forecast: what the canton reported today, in its
   * own words, with the time and the source (`lib/closures.ts`).
   */
  closure: {
    closed: "Jetzt gesperrt",
    open: "Jetzt offen",
    /** The canton's own words, quoted. */
    quote: "„{label}“",
    since: "seit {when} Schweizer Zeit",
    source: "alpen-paesse.ch",
    sourceLabel: "Aktueller Stand bei alpen-paesse.ch",
  },
  /** The area panel: what it holds and how one gets there. */
  destination: {
    baseMark: "Standort",
    derived:
      "Abgeleitet aus den {total} Straßen im Gebiet – ein Reiseziel hat keine eigene Klimareihe. Der Streifen zeigt den Jahresverlauf im Verhältnis zur besten Zeit dieses Gebiets",
    derivedPeak: " (dann sind {peak} Straßen gut befahrbar)",
    lodging: "Unterkunft suchen",
    /** The map search behind "Unterkunft suchen". */
    lodgingQuery: "Hotels {town}",
    roadsInfo:
      "Alle Straßen im Umkreis von {km} km um die Gebietsmitte, plus die redaktionell dazugezählten, minus die ausgenommenen. Sortiert nach Zustand im gewählten Halbmonat, dann Schönheit.",
    roadsNone: "Keine Straße im Gebiet.",
    roadsTitle: "Straßen im Gebiet",
    toursNone: "Keine Tour beginnt in diesem Gebiet.",
    toursTitle: "Touren",
    townsInfo:
      "Die als Standort empfohlenen Orte zuerst, dann die übrigen im Gebiet. „Unterkunft suchen“ öffnet eine Kartensuche nach Hotels im Ort – ohne Buchungsanbieter, ohne Provision; „Werkstätten“ die OSM-Suche nach Fahrradwerkstätten.",
    townsNone: "Kein Rad-Ort im Gebiet.",
    townsTitle: "Orte als Standort",
    travelTitle: "Mehrtägig und Anreise",
  },
  /**
   * The drive from the origin the visitor chose (plan 36): measured on the
   * car graph without traffic, and the line says so.
   */
  drive: {
    hours: "{h} h {m} min",
    hoursOnly: "{h} h",
    line: "Ab {origin} etwa {time} mit dem Auto (abgeleitet, ohne Stau)",
    minutes: "{m} min",
    noRoad: "Ab {origin} nicht mit dem Auto erreichbar",
  },
  /** The outbound link buttons. */
  external: {
    newTab: " (öffnet in neuem Tab)",
  },
  kicker: {
    destination: "Reiseziel · {country}",
    town: "Rad-Ort · {country}",
  },
  /** What else is around here, nearest first. */
  nearby: {
    passes: "Pässe",
    title: "Im Umkreis von {km} km",
    tours: "Touren",
    towns: "Orte",
  },
  /** The hero carousel and its credits. */
  photos: {
    label: "Bilder",
    loading: "Bilder werden geladen",
    next: "Nächstes Bild",
    notLoaded: "Keine Fotos geladen – die Bilddatei ist nicht angekommen.",
    previous: "Vorheriges Bild",
    unknownArtist: "unbekannt",
    viewOnCommons: "{title} – auf Wikimedia Commons ansehen",
  },
  /** The scrubbable elevation profile: its summary and its readout. */
  profile: {
    keyHint: "{summary}. Mit den Pfeiltasten am Profil entlang.",
    loading: "Höhenprofil wird geladen",
    readout: "km {km} · {elevation} m · {gradient} %",
    summary:
      "Höhenprofil: {km} km von {start} auf {top} m, im Mittel {average} %",
  },
  /** The editorial 1–5 scales of a road. */
  rating: {
    beauty: "Schönheit",
    difficulty: "Schwierigkeit",
    fame: "Bekanntheit",
    info: "Redaktionelle Einschätzung auf einer Skala von 1 bis 5, keine gemessenen Werte. Daneben steht, wo es Daten gibt, was sie sagen: bei der Schwierigkeit eine aus dem Höhenprofil der schwersten Seite abgeleitete Stufe (Fiets-Index), beim Verkehr, welche Art Straße OpenStreetMap darin sieht. Beides kann aus gutem Grund von der Einschätzung abweichen.",
    /** The derived value beside an editorial one (plan 37). */
    measured: {
      difficulty: "abgeleitet {level} · Fiets-Index {fiets}",
      /** The kind of road it mostly runs on, by `RoadWord` (lib/measured.ts). */
      road: {
        minor: "kleine Straße",
        primary: "Hauptstraße",
        secondary: "Landstraße",
        tertiary: "Nebenstraße",
        trunk: "Fernstraße",
      },
      traffic: "laut OSM meist {road}",
    },
    title: "Bewertung",
    traffic: "Verkehr",
    /** The word beside the traffic dots, by value 1–5; index 0 is unused. */
    trafficLevel: [
      "",
      "fast autofrei",
      "ruhig",
      "normal",
      "viel",
      "Durchgangsstraße",
    ],
  },
  /** The block heading's source note. */
  section: {
    sourceHint: "{title}: Hinweis zur Quelle",
  },
  /** The loop panel. */
  tour: {
    /** The series' other years under an edition. */
    editionsTitle: "Andere Jahre",
    passCount: "{n} Pässe",
    passesTitle: "Pässe der Strecke",
  },
  /** The town panel. */
  town: {
    bikeShops: "Radläden (Google)",
    /** The map search behind "Radläden". */
    bikeShopsQuery: "bike shop {town}",
    destinationLead: "Reiseziel:",
    workshops: "Werkstätten (OSM)",
    /** The OSM search behind "Werkstätten". */
    workshopsQuery: "Fahrradwerkstatt {town}",
  },
  /** The forecast block: two rows, the whole week behind a fold. */
  weather: {
    allDays: "Alle 7 Tage",
    /** The WMO weather code, as a word. */
    code: {
      cloudy: "bewölkt, trocken",
      drizzle: "Nieselregen",
      fog: "Nebel",
      overcast: "bedeckt",
      partlyCloudy: "leicht bewölkt",
      rain: "Regen",
      showers: "Regenschauer",
      snow: "Schneefall",
      snowShowers: "Schneeschauer",
      sunny: "sonnig",
      thunderstorm: "Gewitter",
    },
    columns: {
      day: "Tag",
      rain: "Regen",
      snow: "Schnee",
      tmax: "Tmax",
      tmin: "Tmin",
      weather: "Wetter",
      wind: "Wind",
    },
    info: "Vorhersage von Open-Meteo für die Passhöhe und den Start jeder Anfahrt, sieben Tage. Die Höhe eines Starts ist die des Geländemodells von Open-Meteo.",
    infoTown:
      "Vorhersage von Open-Meteo für den Ort, sieben Tage, in der Höhe des Geländemodells von Open-Meteo.",
    loading: "Wetter wird geladen",
    /** A place's height from Open-Meteo's terrain model rather than the data: approximate, and it says so. */
    modelHeight: "≈ {metres} m",
    /** The link out to meteoblue, at the same point (the summit at its curated height). */
    more: "Ausführlich bei meteoblue",
    /** The label of the switch that picks whose week the table shows. */
    places: "Ort der Wochenvorhersage",
    /** The word after the centimetres in a dense row. */
    snow: "Schnee",
    /** A pass's top in the ladder of places. */
    summit: "Passhöhe",
    title: "Aktuelles Wetter",
    today: "heute",
    tomorrow: "morgen",
    unavailableText: "Open-Meteo antwortet gerade nicht.",
    unavailableTitle: "Wetter nicht verfügbar",
  },
} as const;
