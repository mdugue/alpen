# So funktioniert die Karte

Bergauf ist eine Rennradkarte für die Urlaubsplanung in den Alpen und den
Gebirgen darüber hinaus: Sie zeigt, wo und wann sich Reiseziele, Pässe,
Rundtouren und Radorte lohnen – bewertet für einen Halbmonat, den du wählst.

## Welche Fragen die Karte beantwortet

Die App hilft, ein Ziel und eine Reisezeit zu finden und Ziele miteinander zu
vergleichen. Sie ist für Fragen wie diese gebaut:

- Welche Gegenden sind Anfang Oktober gut, wenn wir ein paar schöne Pässe
  fahren wollen?
- Wo sollten wir ein Hotel suchen, damit mehrere Pässe und eine Rundtour in
  Reichweite liegen?
- Welche Ziele lohnen sich für Tagestouren, welche für mehrere Tage?

Überblick geht dabei vor Genauigkeit: Ein Saisonstreifen für jede Straße sagt
bei der Planung mehr als ein metergenaues Profil für eine einzige.

Für die erste Frage ist der Reiter **Reiseziele** gedacht: Er reiht die
Radgebiete danach, wie viel dort im gewählten Halbmonat gut befahrbar ist.
Für die zweite nennt jedes Reiseziel seine Orte als Standort, und jeder Ort
zeigt, welche Pässe er in welcher Entfernung erreicht.

## Was auf der Karte liegt

Die Liste am Rand hat drei Reiter: **Straßen**, **Reiseziele** und
**Touren**. Einen eigenen Reiter für Orte gibt es nicht: Die Orte stehen in
der Liste der Reiseziele, jeweils unter dem Gebiet, zu dem sie gehören. Die
Karte zeigt dieselben Dinge, und ein Klick auf der Karte oder in der Liste
öffnet die Detailansicht.

Der Knopf **Mein Standort** rechts oben auf der Karte fragt den Browser nach
deiner Position, zeigt sie als blauen Punkt und zoomt so, dass du und die
fünf nächsten Straßen im Bild seid. Die Position wird nur auf Knopfdruck
abgefragt, nirgends gespeichert und nicht in den Link geschrieben.

### Straßen und ihre Auffahrten

Die meisten Einträge sind Pässe, aber nicht alle – deshalb heißt der Reiter
„Straßen“. Jede Straße hat genau eine **Art**: Pass (auf der einen Seite
hinauf, auf der anderen hinunter), Stichstraße (endet oben, zurück geht es
dieselbe Auffahrt), Steige (hinauf auf eine Hochfläche, oben geht es
weiter), Höhenstraße, Balkonstraße oder Talstraße. Dazu kommen
**Merkmale** wie „Panoramastraße“, „Autofrei“, „Maut“ oder „Kehrenbauwerk“.
Bei „Maut“ sagt die Notiz der Straße, ob auch Räder zahlen.

Außerdem hat jede Straße einen **Belag**: Asphalt, Schotter (ungeteert –
Militärstraße, Almweg, eher etwas für Gravel- oder Mountainbike) oder
gemischt (Asphalt mit einem Schotterstück, das kein Rennrad fährt; die Notiz
sagt, wo). Ungeteerte Straßen sind auf der Karte gestrichelt, und ihr Punkt
trägt einen dunklen Ring – so fallen sie auch auf, wenn du nicht nach dem
Belag filterst. Fast alle Straßen der Karte sind asphaltiert.

Zu jeder Straße gehören eine oder mehrere **Auffahrten**: die klassischen
Anstiege aus den Tälern, jeweils mit Startort, geroutetem Straßenverlauf und
Höhenprofil. Auf der Karte ist eine Auffahrt eine Linie in der Farbe ihres
Status.

Jede Straße trägt vier Bewertungen von 1 bis 5 – Bekanntheit, Schönheit,
Schwierigkeit und Verkehr. Sie sind redaktionelle Einschätzungen, keine
Messwerte; was sie bedeuten, steht unter [Skalen und
Status](scales-and-status.md).

### Reiseziele

Ein **Reiseziel** ist ein Radgebiet – ein Tal oder ein Massiv, etwa das
Oisans, das Engadin oder Alta Badia – mit den Orten, in denen man dort
übernachtet, und zwei Sätzen dazu, wie es sich dort fährt. Es beantwortet
die Frage „Sollen wir die Woche hier verbringen?“. Welche Straßen, Touren
und Orte zu einem Reiseziel gehören, legt ein von Hand gezogener Kreis um
die Gebietsmitte fest, mit Korrekturen für einzelne Straßen, die von einem
anderen Tal aus gefahren werden oder trotz größerer Entfernung dazugehören.
Gebiete dürfen sich überschneiden – der Galibier gehört zum Oisans und zur
Maurienne –, und eine Straße kann auch in gar keinem liegen.

Die Liste der Reiseziele ist nach dem gewählten Halbmonat gereiht: oben
steht, wo gerade am meisten gut befahrbar ist, vor allem schöne Straßen.
Jede Zeile nennt, wie viele Straßen des Gebiets gut sind („9 von 10
Straßen gut“), und trägt einen Saisonstreifen. Die Filter für Straßen (Höhe,
Schwierigkeit usw.) wirken auf diese Liste nicht – ein Gebiet wird an all
seinen Straßen gemessen –, wohl aber die Suche, „Nur Gemerkte“, das
Gebirge und die Anreise.

**Anreise.** Im Filter „Anreise“ wählt man eine von 40 Städten als Start und
dann, wie viele Stunden die Fahrt mit dem Auto dauern darf. Er wirkt auf
Straßen, Touren, Orte und Reiseziele gleich. Die Zeit ist abgeleitet: einmal
auf dem Straßennetz von OpenRouteService berechnet, ohne Stau und Pausen,
Fähren mitgezählt – bis zum Fuß des nächsten Anstiegs, zum Start einer
Runde, zur Ortsmitte; ein Gebiet ist so nah wie sein nächster Standort.
Die zuletzt gewählte Stadt merkt sich das Gerät, und jedes Panel nennt dann
die Fahrzeit von dort.

Auf der Karte ist ein Reiseziel eine durchscheinende blaue Umrandung um
seine Mitte, seine Passhöhen und seine Orte, bei jeder Zoomstufe. Blau ist
es, weil ein Gebiet ein Ort zum Bleiben ist; Rot bis Grün bleibt dem Status
der Straßen vorbehalten. Der Schalter „Reiseziele auf der Karte“ blendet
Umrandungen und Orte gemeinsam aus.

Die Detailansicht eines Reiseziels beginnt mit dem Charakter des Gebiets und
seinem Status im gewählten Halbmonat. Darunter stehen die **Straßen im
Gebiet**, die **Rundtouren**, die **Orte als Standort** – die empfohlenen
zuerst, jeweils mit einer Kartensuche nach Unterkünften und Werkstätten –
und **Mehrtägig und Anreise**: wie viele Tage das Gebiet trägt und wie man
ohne Auto hinkommt.

**Vergleichen:** In der Liste lassen sich bis zu drei Reiseziele zum
Vergleich einschalten. „Vergleichen“ stellt sie nebeneinander – Status im
Halbmonat, Jahresverlauf, Zahl der Straßen, Runden und Orte, die
Standorte und was das Gebiet für mehrere Tage hergibt. Der Vergleich steht
im Link, du kannst ihn also an deine Mitfahrer schicken.

### Orte

Orte sind Standorte für die Hotelsuche: Radorte mit Werkstätten, Verleih
oder Bike-Hotels, oder Orte, an denen mehrere klassische Anstiege direkt
beginnen. Jeder Ort trägt ein bis vier Merkmale wie „Radsport-Mekka“, „Pässe
vor der Tür“ oder „Bahnanschluss“ – auch das sind redaktionelle Labels,
keine gezählten Werkstätten oder Hotels.

In der Liste steht ein Ort unter jedem Reiseziel, das ihn als Standort
nennt, sonst unter dem nächsten Reiseziel, in dem er liegt. Orte, die zu
keinem Reiseziel der Liste gehören, folgen am Ende unter „Weitere Orte“.

Die Detailansicht eines Orts nennt das Reiseziel, in dem er liegt, und zeigt
unter „Pässe von hier aus“, was er erreicht, nach Entfernung gruppiert und nach Zustand,
Schönheit und Nähe sortiert. Zeigst du auf der Karte auf einen Ort, erscheint
die Fläche, die er erreicht. Umgekehrt zeigt ein Pass unter „Orte als
Standort“, von welchen Orten aus er gut zu erreichen ist.

### Rundtouren

Eine Rundtour verbindet mehrere Pässe zu einer Runde, etwa die Sellaronda
oder die Strecken bekannter Radmarathons. Länge und Höhenmeter einer Tour
sind von Hand gepflegt. Auf der Karte umschließt eine Tour ihre Auffahrten
wie eine Röhre: ein Rand um ein helles Inneres, in dem die Straße verläuft.
In Ruhe tragen alle Touren denselben ruhigen Ton, damit ihre Farbe nie wie
ein Status aussieht; zeigst du auf eine oder wählst sie, bekommt sie ihre
eigene Farbe. Teilen sich zwei Touren eine
Straße, verschmelzen ihre Röhren. Die gewählte Tour zeigt mit Pfeilen, in
welche Richtung sie gefahren wird. Eine Tour ist
nur so gut befahrbar wie ihr schwächster Pass: Ihr Status in einem Halbmonat
ist der des Passes, der sie am meisten einschränkt, und die Detailansicht
nennt diesen Pass. Manche Touren haben zusätzlich eine eigene typische
Saison, etwa weil ein Pass der Runde das Fenster vorgibt; sie kann die Zeit
der Pässe nur enger fassen, nie erweitern.

Jede Tour sagt außerdem, wie man sie fährt. Eine **Rundtour** fährt man,
wann man will. Eine **Veranstaltung** ist die Strecke eines Radmarathons:
An einem Tag im Jahr gibt es Startnummern und gesperrte Straßen, an allen
anderen ist sie frei. Eine **Dauerstrecke** hat eine Stempelkarte oder
Wertung und ist beschildert oder wird nach dem Track des Veranstalters
gefahren, etwa die Stoneman-Straßenrunden in den Dolomiten und im
Erzgebirge oder der Raid Pyrénéen. Eine
**Etappenroute** führt über mehrere Tage von A nach B, etwa die Route des
Grandes Alpes. Eine **Jahresausgabe** ist die Strecke eines Radmarathons, der
jedes Jahr anders fährt, etwa die Stelvio Santini: jedes Jahr ein eigener
Eintrag mit der Jahreszahl im Namen. Der Filter „Art der Tour“ filtert nach
dieser Art.

Veranstaltungen und Jahresausgaben tragen ihren Termin als Halbmonat. Der
Filter „Termin im Zeitraum“ zeigt nur, was im gewählten Halbmonat stattfindet. Von einer
Jahresausgabe zeigt die Liste zunächst nur das neueste Jahr, die Zeile nennt
die ausgeblendeten Vorjahre; der Chip „Frühere Jahre“ holt sie zurück, gleich
unter dem neuesten Jahr. Im Reiseziel stehen die Touren nach Art geordnet.

### Kartensymbole

| Symbol                 | Bedeutung                                                                 |
| ---------------------- | ------------------------------------------------------------------------- |
| Kreis                  | Pass; die Farbe zeigt den Status, ein hohler Kreis „oft gesperrt“         |
| Kreisgröße             | groß für einen Klassiker, klein für alle anderen – in jedem Status        |
| Kreis mit dunklem Ring | ungeteerte Straße (Belag Schotter oder gemischt)                          |
| Stern                  | gemerkt                                                                   |
| Linie                  | Auffahrt, in der Statusfarbe mit hellem Saum                              |
| umrandete Röhre        | Rundtour, in Ruhe in einem gemeinsamen Ton; Pfeile zeigen die Richtung    |
| gestrichelte Linie     | Auffahrt auf einer ungeteerten Straße, darunter weiter in der Statusfarbe |
| blauer Punkt mit Ring  | Ort                                                                       |
| blaue, helle Umrandung | Reiseziel: das Gebiet um seine Mitte, seine Passhöhen und seine Orte      |
| kleiner grauer Punkt   | Straße außerhalb der Filter; antippen öffnet sie                          |
| dünne graue Linie      | ihre Auffahrt, ab mittlerem Zoom                                          |

Welche Straßen und Touren die Karte zeigt, entscheiden allein die Filter,
nicht der Zoom: Was in der Liste steht, steht bei jeder Zoomstufe auch auf der
Karte, und was die Filter auslassen, bleibt als grauer Punkt. Der Zoom
entscheidet nur, wie groß die Punkte sind und ab wann ihre Namen dazukommen –
die Klassiker zuerst, Stich-, Tal-, Balkon- und Höhenstraßen eine Stufe
später, Straßen mit Schönheit 5 eine Stufe früher. In der Übersicht stehen die
Namen kurz („Galibier“ statt „Col du Galibier“). Weiter draußen trägt keine
Straße einen Namen, solange du nicht auf sie zeigst – auch kein Klassiker –,
und ganz herausgezoomt auch kein Reiseziel; alle Punkte und Flächen bleiben
gezeichnet. Auf dem Telefon, wo es kein Zeigen gibt, tragen die Klassiker
ihren Namen schon weit draußen, kurz nach den Reisezielen, die übrigen Straßen ab der
Ebene einer Gegend.

Wo sich etwas überlagert, gewinnt, was befahrbar ist: Grüne Punkte und
Auffahrten liegen über orangen, orange über roten. Mit der Maus trägt eine oft
gesperrte Straße ihren Namen erst, wenn du auf sie zeigst; auf dem Telefon
behält jede Straße ihren Namen. Zeigst du einen Moment auf ein Reiseziel oder
auf eine Straße, einen Ort oder eine Tour darin, leuchtet sein Umriss auf und
alle Straßen, Orte und Touren des Gebiets stehen mit Namen an seinem Rand,
jede mit einer dünnen Linie zu ihrem Zeichen; der Eintrag unter dem Zeiger
nennt dazu, was sonst das Schild sagt – bei einer Straße die Höhe, bei einem
Ort seine Merkmale, bei einer Tour Länge und Höhenmeter –, und ein Klick auf
einen Namen öffnet ihn. Zoomst du so weit hinein, dass das Reiseziel einen
guten Teil der Karte füllt, tritt der Fächer zurück, und jedes Zeichen hat
wieder sein eigenes Schild. Liegt eine Straße in mehreren
Reisezielen, öffnet sich das, dessen Mitte ihr am nächsten liegt; eine lange
Tour durch viele Gebiete öffnet keins. Auf dem Telefon öffnet ein Antippen
die Straße direkt. Wie
viele Straßen ein Reiseziel hat, sagen die Liste und das Schild beim
Zeigen.

## Der Halbmonat

Die App rechnet in **Halbmonaten**: Anfang (1. bis 15.) und Ende (16. bis
Monatsende) jedes Monats, 24 im Jahr. Alles, was sie bewertet, gilt für den
gewählten Halbmonat.

Gewählt wird er im **Saisonband** am unteren Rand. Es ist Zeitregler und
Jahresübersicht zugleich und zeigt für die Pässe der aktuellen Auswahl drei
Dinge je Halbmonat:

- die **Balkenhöhe**: das durchschnittliche Tagesmaximum der gezeigten Pässe,
- das **Band**: die Befahrbarkeit, in der die meisten von ihnen sind,
- den **Hängebalken**: den Anteil der Tage mit Schneefall.

Das sind Mittelwerte über Gipfel unterschiedlicher Höhe – eine Eigenschaft
der aktuellen Auswahl, keine Aussage über „die Alpen“. Die Zeile in der
Kopfleiste fasst den gewählten Halbmonat in einem Satz zusammen: wie viele
Pässe der Auswahl in bester Zeit, gut, eingeschränkt oder oft gesperrt sind.

Beim ersten Besuch ist der aktuelle Halbmonat gewählt. Danach merkt sich der
Browser deine letzte Wahl. Öffnest du einen geteilten Link, gilt der
Halbmonat aus dem Link, ohne deine eigene Wahl zu überschreiben.

## Der Saisonstreifen

Jede Straße und jede Tour hat einen **Saisonstreifen** aus 24 Zellen: das
ganze Jahr auf einen Blick, der gewählte Halbmonat ist umrandet. Jede Zelle
steht in einer von vier Stufen – beste Zeit, gut, eingeschränkt, oft
gesperrt –, und in der Detailansicht erklärt sie sich beim Überfahren oder
Antippen in einem Satz. Reiseziele und Orte tragen ebenfalls einen Streifen;
er ist aus ihren Straßen **abgeleitet**. Wie die Stufen zustande kommen,
steht unter [Skalen und Status](scales-and-status.md).

## Liste, Suche und Filter

Die Suche findet Namen auch ohne Akzente und Sonderzeichen („Vrsic“ findet
Vršič) und kennt andere gebräuchliche Namen, etwa „Stilfser Joch“ oder bei
Orten Tal- und Gebietsnamen wie „Gröden“. Sie sucht in allen drei Listen,
auch nach Reisezielen.

Alle Filter stehen in einer Leiste oben links auf der Karte, auch auf dem
Handy. Jeder gesetzte Filter ist dort ein kleines Feld, das nur seinen Wert
nennt, etwa „Klassiker“ oder „ab 2.000 m“. Ein Tipp darauf öffnet die Auswahl
dieses Filters; jede Wahl trägt eine Zahl, die sagt, wie viele Straßen (bei
den Tourfiltern: Touren) übrig blieben. Das × daneben nimmt den Filter
heraus. Das **+** listet alle übrigen Filter, geordnet nach Wo, Straße, Im
Zeitraum und Touren: Gebirge, Nur Gemerkte, Bekanntheit, Schwierigkeit, Höhe,
Art der Straße, Belag, Merkmale, Verkehr, Schönheit, Zustand, Wärme im Tal
(abgeleitet), Regentage, Art der Tour, Termin im Zeitraum und Frühere Jahre.

Die App öffnet mit den **Klassikern**: Straßen ab Bekanntheit 4 und die
Touren, die mindestens eine davon fahren. Was ein Filter ausblendet, bleibt
als kleiner grauer Punkt auf der Karte stehen; die Suche findet jede Straße,
auch wenn „Klassiker“ gesetzt ist. Weichen die Filter davon ab, erscheint am
Ende der Leiste **Standard**, das zu den Klassikern zurückführt.

Dazu kommt der Filter **Gebirge**, der als einziger auch die Karte bewegt: Er rückt den
Ausschnitt auf das, was er übrig lässt, und wirkt als einziger Straßenfilter
auch auf die Liste der Reiseziele. Ein Gebirge bekommt seinen Chip, sobald
die Karte eine Straße darin enthält. Sind es viele, stehen sie in zwei
Reihen: die Gebirge für eine Urlaubswoche und die für ein Wochenende.

Die Filter gelten für Straßen und Touren. Auf die Reiseziele und ihre Orte
wirken nur die Suche, „Nur Gemerkte“ und das Gebirge.

## Die Detailansicht

Die Detailansicht eines Passes beginnt mit Fotos und dem Status im gewählten
Halbmonat, mit dem Grund in einem Satz. Danach sagen zwei, drei Sätze, wofür
die Straße bekannt ist. Darunter folgen, jeweils einklappbar:

- **Bewertung**: die vier Skalen.
- **Auffahrten**: je Auffahrt Länge, Höhenmeter, durchschnittliche Steigung
  und steilster Kilometer, dazu ein Höhenprofil. Das Profil beruht auf 100
  Punkten aus einem Geländemodell – gut zum Vergleichen, nicht metergenau.
  Der steilste Kilometer ist eine Schätzung. Bei Höhen-, Balkon- und
  Talstraßen heißt der Block „Strecke“ und nennt weder Höhenmeter noch
  steilsten Kilometer: Auf fast flachen Straßen misst das Geländemodell mehr
  Auf und Ab, als die Straße hat.
  Unter jedem Namen stehen die Kehren, der Rhythmus (gleichmäßig, wird
  steiler, mit Flachstücken …) und die Seite des Bergs – aus der gerouteten
  Linie abgeleitet, nicht vor Ort gezählt. Dazu kommt eine redaktionelle
  Beschreibung der Seite: wie sie sich fährt, was unterwegs lohnt und worauf
  man bergab achten sollte. Wo ein Pass die Wahl lässt, sagt ein Abzeichen, ob
  die Seite besser bergauf oder bergab passt, und über den Auffahrten steht
  die Empfehlung für eine Überquerung.
- **Aktuelles Wetter**: die Vorhersage für heute und morgen, untereinander
  für die Passhöhe und den Start jeder Auffahrt – oben kann es frieren,
  während es im Tal 20 Grad hat. Darunter die ganze Woche für einen dieser
  Punkte und je ein Link zu meteoblue für dieselbe Stelle, mit Meteogramm
  und Modellvergleich. Die Passhöhe steht in ihrer gepflegten Höhe; die Höhe
  eines Starts oder Orts kommt aus dem Geländemodell und trägt ein „≈“.
- **Jahresklima**: die Klimareihe des Passes über die 24 Halbmonate.
- **Orte als Standort** und **Im Umkreis von 75 km**: was in der Nähe liegt.
- Am Ende Links zu quaeldich.de, Komoot, Google Maps und OpenStreetMap.

Die Detailansicht eines Orts zeigt stattdessen, welche Pässe er erreicht,
einen aus diesen Pässen **abgeleiteten** Saisonstreifen und das aktuelle
Wetter im Ort. Die eines
Reiseziels zeigt einen aus seinen Straßen abgeleiteten Streifen und, was zum
Gebiet gehört (siehe [Reiseziele](#reiseziele)). Die einer Tour zeigt die
Pässe der Runde.

## Was „in Reichweite“ heißt

Reichweite wird in drei Stufen gelesen:

| Stufe           | bis   | was es auf dem Rad heißt       |
| --------------- | ----- | ------------------------------ |
| vor der Haustür | 18 km | ohne Auto direkt vom Hotel los |
| Tagesrunde      | 45 km | als Tagesrunde von hier aus    |
| Ausflug         | 75 km | lohnt die Anfahrt              |

Jenseits von 75 km endet die Liste. Gemessen wird die Luftlinie vom Ort zum
Passpunkt, nicht die Strecke auf der Straße; bei einer Tour zählt der
nächste Punkt ihrer Strecke. Innerhalb der 75 km zählt Nähe gleitend: Ein
Pass verliert mit der Entfernung an Gewicht, statt an einer runden Grenze
plötzlich wegzufallen. Deshalb kann ein schöner Pass etwas weiter weg vor
einem unscheinbaren vor der Haustür stehen. Die Grenzwerte stammen aus
`REACH_BANDS` in [lib/geo.ts](../../../lib/geo.ts); mehr dazu unter [Skalen
und Status](scales-and-status.md).

Für ein Reiseziel gelten diese Stufen nicht: Was zu einem Gebiet gehört,
entscheidet sein von Hand gezogener Kreis, und alles darin zählt gleich.

## Merken und teilen

Mit dem Stern merkst du dir eine Straße, ein Reiseziel, eine Tour oder einen
Ort. Ein gemerkter Pass steht auf der Karte bei jeder Zoomstufe als Stern,
und der Filter „Nur Gemerkte“ lässt nur das Gemerkte übrig. Die Auswahl wird
nur im Speicher deines Browsers abgelegt; es gibt keine Konten, und nichts
davon geht an einen Server.

Jeder Pass, jede Tour, jeder Ort und jedes Reiseziel hat eine eigene
Adresse: `/pass/…`, `/tour/…`, `/ort/…` und `/ziel/…`, etwa
`/pass/col-du-galibier`. Der Rest der Ansicht – Filter, Kartenausschnitt,
Halbmonat und die Reiseziele im Vergleich – steht im Teil hinter dem „#“. Ein
Link führt also genau dorthin, wo du gerade bist, und die Zurück-Taste des
Browsers schließt die Detailansicht wieder. Ältere Links, die die Auswahl
noch hinter dem „#“ tragen, funktionieren weiter. Der Teilen-Knopf in der
Detailansicht gibt den Link weiter – auf dem Telefon über das Teilen-Menü,
sonst über die Zwischenablage.

## Sprache

Die Karte gibt es auf Deutsch und unter `/en` auf Englisch. Umschalten lässt
sich die Sprache im Menü „Ansicht“ der Karte, in der letzten Gruppe. Die
Startseite merkt sich die Wahl; ohne sie richtet sie sich nach der
Spracheinstellung deines Browsers. Namen von Pässen und Orten werden nicht
übersetzt, und diesen Leitfaden sowie Impressum und Datenschutz gibt es nur
auf Deutsch.

## Was die App bewusst nicht tut

- **Keine Routenplanung, kein GPX-Export, keine Navigation.** Dafür verlinkt
  die Detailansicht auf Komoot, quaeldich.de, Google Maps und OpenStreetMap,
  bei Orten und Reisezielen auf eine Kartensuche nach Werkstätten, Radläden
  und Unterkünften – ohne Buchungsanbieter und ohne Provision. Von diesen
  Seiten wird nichts abgerufen; sie sind nur Ziele für einen Klick.
- **Kein amtlicher Straßenzustand.** Der Status ist eine Heuristik aus
  typischem Öffnungsfenster, Klimamitteln und Tageslicht; bei 18 Schweizer
  Pässen aus den Öffnungs- und Sperrtagen der letzten zehn Jahre. Ob eine
  Straße heute gesperrt ist, sagt er nicht. Nur für die Schweizer Pässe, die
  alpen-paesse.ch verfolgt, steht über der Wettervorhersage, was der Kanton
  heute meldet – mit Uhrzeit und Link.
- **Keine gemessenen Bewertungen.** Die 1–5-Skalen und alle Labels sind
  redaktionelle Einschätzungen, keine Nutzerbewertungen und keine Messwerte.

Die Oberfläche folgt dem Hell- oder Dunkelmodus deines Betriebssystems.
