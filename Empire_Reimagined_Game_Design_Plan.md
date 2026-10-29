# Empire Reimagined

**Game-Design- und Entwicklungsplan**  
**Version:** 0.4 – konsolidierter Arbeitsentwurf  
**Stand:** 29. Oktober 2026  
**Änderungen in 0.4 (nach Prototyp-Test):** Angriff möglich mit mindestens 1 Bewegungspunkt (statt Halbe-BP-Regel), Gegenwehr bei jedem überlebten direkten Angriff, Stärkefaktor auch in der Verteidigung, Befehlsverband in Phase 1 vorgezogen.  
**Genre:** Rundenbasiertes historisches 4X-Strategiespiel  
**Plattform:** Browser (Desktop zuerst)  
**Inspiration:** *Civilization III* (strategische Ebene) und *Historyline: 1914–1918* (Hexkarte, taktische Einheiten und Gefechte)

> **Kernvision:** Die historische Reichsentwicklung von Civ 3 mit taktisch interessanten Kämpfen auf einer gemeinsamen Hexfeldkarte verbinden. Strategische Entscheidungen sollen wichtig sein; vermeidbares Mikromanagement, schwer verständliche Boni und unvorhersehbare Systemeffekte sollen entfallen.
>
> **Wichtige aktuelle Entscheidung:** Die Belegung eines Hexfelds wird **vor allem über die sichtbare Größe der dort platzierten Einheiten** vermittelt. Jede Einheit besitzt eigenständige Trefferpunkte und beansprucht abhängig von ihrem Typ unterschiedlich viel Platz. **Klemmen und Blocken werden ausdrücklich nicht übernommen.**

---

## 1. Designziele

1. **Civ-3-Spielgefühl bewahren:** Erkundung, Stadtgründung, Bevölkerung, Produktion, Forschung, Kultur, Ressourcen, Diplomatie und mehrere Siegwege.
2. **Historyline-Elemente sinnvoll integrieren:** Hexfelder, spezialisierte Einheiten, getrennte Bewegung und Gefechte, Artillerie, Geländeeffekte, Reparatur und Nachschub.
3. **Taktik transparent machen:** Angriffs-, Verteidigungs- und Versorgungseffekte müssen für Spieler erkennbar und vor einer Aktion erklärbar sein.
4. **Routinetätigkeiten minimieren:** Automatische Infrastrukturaufträge, Stadtgouverneure, Sammelbefehle und aussagekräftige Warnungen.
5. **Eine Karte statt zweier Spiele:** Gefechte finden auf derselben Weltkarte statt wie Städtebau und Erkundung; keine getrennte taktische Schlachtansicht.
6. **Mit einem kleinen spielbaren Kern beginnen:** Erst ein funktionierender Prototyp, dann neue Systeme und mehr historische Epochen.

### 1.1 Bewusst ausgeschlossene Mechaniken

- **Kein Klemmen:** Keine automatischen Angriffsboni allein, weil mehrere eigene Einheiten einen Gegner aus bestimmten Richtungen umgeben.
- **Kein Blocken:** Keine automatischen Verteidigungsboni allein, weil andere eigene Einheiten benachbart sind.
- Keine sonstigen versteckten Nachbarschaftsmodifikatoren.
- Keine unbegrenzt großen, beliebig überladenen Einheitenstapel.
- Keine verpflichtende Trennung von Einheiten in starre Front-, Reserve- und Unterstützungs-*Slots*.
- Keine Pflicht zu getrennten taktischen Gefechtskarten.
- Keine endlosen manuellen Arbeiteraufträge oder individuellen Verschmutzungs-Reinigungsaktionen.

**Leitsatz:** Positionierung schafft strategische Möglichkeiten (Deckung, Engstellen, erreichbare Ziele, Nachschubrouten), nicht automatisch undurchsichtige Kampfboni.

---

## 2. Community-Kritik an Civilization III und vorgesehene Alternativen

Die folgenden Einschätzungen sind qualitative Design-Ausgangspunkte, **keine repräsentative Community-Abstimmung**. Einige Aspekte (z. B. große Stacks) werden von Spielern auch ausdrücklich geschätzt.

| Civ-3-Mechanik | Wiederkehrendes Problem | Mögliche Alternative | Empfehlung für Empire Reimagined |
|---|---|---|---|
| Korruption/Verschwendung | Entfernte Städte verlieren übermäßig viel Nutzen | Stadtunterhalt; Provinzverwaltung; Infrastruktur | **Verwaltungskosten + Provinzen + Verkehrsnetz**, ohne pauschale Vernichtung lokaler Produktion |
| Arbeiter-Mikromanagement | Wiederholte Einzelbefehle für Straßen, Minen usw. | Auto-Arbeiter; Infrastrukturprojekte | **Kartenbasierte Bauprojekte** statt vieler ziviler Arbeiter |
| Umweltverschmutzung | Wiederholtes manuelles Aufräumen | Stadtweiter Umweltwert; Umweltpolitik | **Umwelt- und Gesundheitswerte** statt Verschmutzungsmarker mit Aufräumpflicht |
| Stadtunruhen | Plötzlicher Produktionsstillstand, hohe Kontrolllast | Produktivitätsverluste; Protest-Eskalation | **Sichtbarer Stabilitätswert und Warnstufen** |
| Kulturwechsel | Teilweise abrupt und schwer vorherzusehen | Transparente Loyalität | **Stufenweises Loyalitäts- und Separatismussystem** |
| Große Einheitenstapel | Unübersichtliche Einzelgefechte | 1 Einheit/Hex; Armeeverbände; Kapazitätsmodell | **Mehrere individuell sichtbare Einheiten pro Hex mit Größen-/Platzbedarf** |
| Kampfwürfel | Extreme Ergebnisse schwer einzuordnen | Schadenssystem; genaue Vorschau | **HP-basierter Kampf mit kleinen Zufallsschwankungen** |
| Eisenbahnbewegung | Unbegrenzte strategische Verlegung | Begrenzte Transportkapazität | **Eisenbahntransporte mit Kapazitätskosten** |
| Technologiehandel | Schnelle Angleichung aller Forschungsstände | Lizenzen; Forschungsabkommen | **Wissenstransfer und Forschungskooperationen** |
| Ressourcenblockaden | Ohne einzelne Ressource kann ein gesamter Militärpfad ausfallen | Handel; Ersatzmaterialien; schwächere Alternativen | **Strategische Knappheit mit echten Ausweichwegen** |
| KI/Diplomatie | Nicht immer nachvollziehbare Entscheidungen | Ziele, Beziehungen, transparente Gründe | **Zielorientierte KI und nachvollziehbare Diplomatie** |
| Lange Endgame-Runden | Viele Routineaktionen | Sammelbefehle, Verwaltungshilfen | **UI-Automatisierung und effiziente Engine** |

**Recherche-/Referenzansätze:** CivFanatics, C3X-Community-Patch, Rückblicke von Soren Johnson und das OpenCiv3-Projekt. Einzelne Designvorschläge in diesem Dokument sind Eigenentwicklungen und müssen getestet werden.

---

## 3. Karte und Hexfeldsystem

### 3.1 Grundaufbau

- Die gesamte Welt besteht aus **Hexfeldern**.
- Für die Engine werden **axiale Koordinaten `(q, r)`** empfohlen.
- Hexfelder enthalten Gelände, Höhe, Straßen/Eisenbahn, Flusskanten, Besitz, Infrastruktur, Sichtbarkeit und die darauf befindlichen Einheiten.
- Hexdistanz, Wege, Nachschub und Reichweiten basieren auf derselben Hexgeometrie.
- Die Weltkarte ist die **einzige strategische und taktische Karte**.

### 3.2 Gelände (vorläufige Balancewerte)

| Geländetyp | Bewegungskosten | Verteidigungsbonus |
|---|---:|---:|
| Ebene/Grasland | 1 | 0 % |
| Wald | 2 | +25 % |
| Hügel | 2 | +25 % |
| Gebirge | 3 | +50 % |
| Wüste | 2 | 0 % |
| Sumpf | 3 | +15 % |
| Stadt | 1 | +20 % |

Ein Flussübergang kostet ohne Brücke zusätzlich 1 Bewegungspunkt. Straßen und Brücken verkürzen Reisezeiten. Die genauen Boni sind **Prototypwerte**, nicht final.

### 3.3 Kapazität eines Hexfelds

**Zentrale neue Mechanik:** Auf einem Hexfeld dürfen **mehrere eigenständige Einheiten** stehen, solange ihr gesamter Platzbedarf zur Kapazität des Hexfelds passt.

- Jedes betretbare Land-Hex besitzt eine interne **Platzkapazität**.
- Jeder Einheitentyp besitzt einen internen **Platzbedarf**.
- Im normalen Spiel wird der Platzbedarf **nicht primär als Zahl oder Zähler**, sondern als **sichtbare, unterschiedlich große Einheit** dargestellt.
- Größere Einheiten nehmen mehr Fläche des Hexfelds ein; kleine Einheiten können zu mehreren nebeneinander stehen.
- Der Platzbedarf bleibt unabhängig von den Trefferpunkten konstant: Eine beschädigte Einheit **schrumpft nicht**.
- Bei nicht ausreichendem Platz kann die Einheit ihre Bewegung nicht auf diesem Feld beenden.
- Keine starren Platzierungs-Slots; die sichtbaren Einheiten werden dynamisch innerhalb des Hexfelds angeordnet.

**Vorläufiger prototypischer Rechenrahmen:** 12 interne Platzpunkte pro normalem Land-Hex, zunächst unabhängig vom Gelände. Das dient allein der Engine und dem Balancing. Eine geländeabhängige Kapazität kann später getestet werden.

| Einheitentyp | Interner Platzbedarf | Beispiel-HP |
|---|---:|---:|
| Infanterie | 2 | 10 |
| Pioniere | 2 | 8 |
| Kavallerie | 3 | 10 |
| Artillerie | 4 | 10 |
| Panzer | 4 | 12 |
| Schwerer Panzer | 6 | 14 |

**Beispiel:** Zwei Infanterieeinheiten (2 + 2), eine Kavallerie (3) und eine Artillerie (4) belegen insgesamt 11 von 12 internen Platzpunkten. Auf der Karte sieht man **zwei kleine Infanteriefiguren, eine mittelgroße Kavalleriedarstellung und ein großes Geschütz** – nicht primär die Zahl „11/12“.

#### Visuelle Umsetzung

1. Die sichtbare **Fläche** einer Einheit ist näherungsweise proportional zu ihrem internen Platzbedarf. Bei doppeltem Bedarf sollte die **Fläche**, nicht zwangsläufig die Breite oder Höhe, ungefähr doppelt so groß sein.
2. Die Engine nutzt eine automatische, stabile Platzierung innerhalb des Hexfelds, mit möglichst wenig Überdeckung.
3. Jedes sichtbare Modell ist anklickbar, besitzt eine eigene Kennung und kann einzeln ausgewählt werden.
4. Kleine HP-Balken, Schadensspuren oder Statussymbole zeigen den Zustand einer Einheit, ohne ihre Größe zu verändern.
5. Beim Hineinzoomen werden die Modelle größer; bei Überfüllung der Darstellung hilft eine vergrößerte **Hexfeld-Detailansicht**.
6. Die grafische Position einer Einheit innerhalb ihres Hexfelds begründet **keine** zusätzlichen Angriffsrichtungen, Reichweiten oder Deckungsboni. Taktisch maßgeblich ist zunächst das **Hexfeld**, nicht die Pixelposition des Modells.
7. Eine optionale Zahlendarstellung (z. B. im Tooltip oder Detailfenster) kann die interne Kapazitätsberechnung erklären; sie ist **nicht** die primäre Visualisierung.

**Offene UX-Frage:** Sollte bei sehr vielen kleinen Einheiten die Darstellung strikt maßstäblich bleiben oder zugunsten der Anklickbarkeit leicht skaliert werden? Das muss in einem visuellen Prototyp getestet werden.

### 3.4 Bewegung durch belegte Felder

Als Ausgangsregel dürfen Einheiten **freundlich besetzte Hexfelder durchqueren**, auch wenn dort keine zusätzliche Kapazität frei ist; die **Endposition** muss zulässig sein. Feindlich besetzte Hexfelder können nicht einfach durchquert werden.

Diese Regel reduziert Staus; Sonderfälle für enge Geländewege oder gleichzeitige Bewegungen sind im weiteren Prototyp zu testen.

---

## 4. Einheiten, Trefferpunkte und Gruppenbefehle

### 4.1 Individuelle Einheiten

Jede militärische Einheit besitzt unabhängig von allen anderen Einheiten:

- `id` und `ownerId`
- `unitType` und historische/technologische Stufe
- `hexPosition`
- `maxHp` und `currentHp`
- `spaceCost` (Platzbedarf)
- `attack`, `defense`, ggf. `rangedAttack`
- `movementPoints`, `range`
- `experienceLevel`
- `supplyCost`, `supplyState`
- `statusEffects` und aktuellen Befehl

Eine Einheit verliert HP durch Treffer. Bei 0 HP wird sie zerstört. Ihr Platz wird erst dann wieder frei.

### 4.2 Keine verpflichtenden Armee-Slots

Die bisher diskutierte starre Struktur „3 Front / 2 Unterstützung / Reserve“ wird **verworfen**.

- Die **Einheiten auf einem Hexfeld** sind die grundlegende taktische Gruppierung.
- Jede Einheit kann separat handeln, soweit ihre Aktionsregeln es erlauben.
- Der Spieler kann mehrere Einheiten zu einem **Befehlsverband** zusammenfassen, um sie gemeinsam zu bewegen und anzugreifen.
- Ein Befehlsverband ist eine **Komfortfunktion**, kein Objekt mit gemeinsamen HP oder festen Einsatzplätzen.
- Bei gemeinsamer Bewegung gilt grundsätzlich die Geschwindigkeit der langsamsten beteiligten Einheit.
- Ein Verband kann geteilt und später wieder zusammengeführt werden, sofern die Feldkapazitäten es zulassen.

### 4.3 Historische Einheitentypen

- Antike: Infanterie, Reiterei, Bogenschützen, Belagerungsgeräte.
- Mittelalter: verschiedene Infanterie- und Reitereinheiten, Belagerungsgeräte.
- Frühe Neuzeit: Musketiere, Kavallerie, Kanonen.
- Industrie: Infanterie, schwere Artillerie, Eisenbahnlogistik.
- Moderne: motorisierte Infanterie, Panzer, schwere Panzer, Luftwaffe, Marine.

Einheitentypen unterscheiden sich nicht nur in HP und Angriff, sondern auch in **Platzbedarf, Geschwindigkeit, Versorgung und geeigneten Zielen**.

---

## 5. Bewegung, Befehle und Runden

### 5.1 Bewegungsregeln

- Gelände verbraucht Bewegungspunkte.
- Geteilte Hexfelder enthalten individuelle Einheiten mit eigener Bewegungsweite.
- Gemeinsame Gruppenbewegung verwendet die Bewegung der langsamsten Einheit.
- Feindlich besetzte Felder blockieren normalen Durchmarsch.
- **Bloße Nachbarschaft** zu Feinden verändert weder Bewegung noch Kampfwerte: keine versteckten Kontrollzonen im Grundsystem.
- Straßen, Brücken und Eisenbahnen ermöglichen schnellere Verlegung.

**Prototypische Bewegungspunkte:** Infanterie 3, Kavallerie 5, Belagerungsgerät 2, Artillerie 2, motorisierte Truppen 6.

### 5.2 Grundbefehle

| Befehl | Wirkung |
|---|---|
| **Marsch** | Bewegt die Einheit bis zur zulässigen Reichweite |
| **Angriff** | Direkter Angriff auf ein benachbartes Feld, auch nach vorheriger Bewegung, solange mindestens 1 Bewegungspunkt übrig ist; beendet den Zug der Einheit |
| **Stellung halten** | Keine Bewegung; offener Defensivbonus und ggf. Artilleriefeuer |
| **Fernbeschuss** | Schießt auf ein aufgeklärtes Ziel innerhalb der Reichweite, abhängig vom Einheitentyp |
| **Rückzug** | Bewegt die Einheit auf einen erreichbaren freien/zulässig belegbaren Hex |
| **Reparatur/Verstärkung** | Stellt HP gegen Zeit und Ressourcen an geeigneter Einrichtung wieder her |

Der bisher diskutierte Zahlenansatz lautet: „Stellung halten“ gibt +20 % Verteidigung (noch zu testen). Ein „Angriff“ ist möglich, solange die Einheit mindestens 1 Bewegungspunkt übrig hat. Die frühere Regel „Angriff nur nach höchstens der Hälfte der Bewegungspunkte“ wurde im Prototyp als zu wenig transparent verworfen (v0.4).

### 5.3 Rundensystem

**Startversion:** Klassische abwechselnde Züge, intern sauber gegliedert in Befehle, Bewegung, Fernkampf, Nahkampf und Rundenabschluss.

**Spätere Option:** **WEGO** („We Go“): Alle Spieler planen ihre Befehle, anschließend werden die Befehle gemeinsam aufgelöst. Dafür sind zusätzliche Regeln für Bewegungs-Kollisionen, Prioritäten und gleichzeitig eintreffende Armeen erforderlich.

WEGO ist ein **möglicher Ausbau**, keine Voraussetzung für den MVP.

### 5.4 Eisenbahn

Eisenbahnen sollen Truppen sehr schnell verlegen können, aber nicht unbegrenzt:

- Nur entlang einer verbundenen Strecke.
- Transportknoten oder Strecken besitzen eine **Kapazität je Runde**.
- Eine transportierte Einheit beansprucht abhängig vom Einheitentyp Kapazität.
- Eisenbahntransport und aktiver Angriff sind in derselben Runde zunächst nicht kombinierbar.

---

## 6. Kampfsystem

### 6.1 Grundregeln

- Kampf findet zwischen Einheiten auf der Hexweltkarte statt.
- Jede Einheit besitzt eigene HP; kein gemeinsamer Stapel-Lebensbalken.
- Angriff und Verteidigung werden aus **sichtbaren, erklärbaren Faktoren** berechnet.
- Gelände, Befestigung, Erfahrung, Zustand und Versorgung wirken, aber **nicht** die bloße Anzahl angrenzender Verbündeter.
- Gezielt angreifbare gegnerische Einheiten werden in der Hexfeld-Detailansicht ausgewählt.
- Fernkampf und später Flächenschaden sind eigene, sichtbar bezeichnete Angriffsarten.

### 6.2 Transparente Faktoren

**Angriff (Entwurf):**

```text
Effektiver Angriff = Grundangriff × Stärkefaktor × Erfahrung × Versorgung
```

**Verteidigung (Entwurf):**

```text
Effektive Verteidigung = Grundverteidigung × Stärkefaktor × Gelände × Befestigung/Stellung × Erfahrung × Versorgung
```

**Stärkefaktor (früher Prototypansatz, gilt für Angriff und Verteidigung):**

```text
max(0,5; aktuelle HP / maximale HP)
```

**Erfahrung (vorläufig):** Rekrut +0 %, Regulär +5 %, Veteran +10 %, Elite +15 %.

### 6.3 Schaden (erster Vorschlag)

```text
Grundschaden = runden(6 × effektiver Angriff / (effektiver Angriff + effektive Verteidigung))
```

Zufall im Prototyp:

- 20 %: −1 HP gegenüber Grundschaden
- 60 %: keine Abweichung
- 20 %: +1 HP gegenüber Grundschaden

Schaden wird auf zulässige Werte begrenzt. Der endgültige Bereich hängt von Einheitentyp und Waffenklasse ab; spätere Balance-Tests müssen sicherstellen, dass große historische Technologievorsprünge glaubwürdig wirken.

**Wichtig:** Diese Formel ist **ein erster Testkandidat**, nicht bereits verbindliches Endbalancing.

### 6.4 Zielwahl im mehrfach belegten Hexfeld

- Das angegriffene Hexfeld kann mehrere Ziele enthalten.
- Der Spieler oder eine offen angezeigte Auto-Zielwahl bestimmt die betroffene Einheit.
- Artillerie darf – je nach Waffenklasse – einzelne Ziele oder einen sichtbaren Wirkungsbereich angreifen.
- Bei Flächenschaden werden die betroffenen Einheiten vorher markiert.
- Mehr Einheiten im selben Hex können eine Konzentration von Kampfkraft darstellen, aber auch ein lohnenderes Ziel für Flächenwaffen sein.
- Es gibt **keine** pauschalen Kampfboni durch die Zahl der mitstationierten Einheiten.

### 6.5 Gegenwehr, Rückzug und Vernichtung

- Ein Verteidiger schlägt nach jedem direkten Angriff zurück, sofern er überlebt und angreifen kann; dabei zählen seine verbleibenden HP. Gegen Fernbeschuss außerhalb seiner Reichweite gibt es keine Gegenwehr.
- Einheiten werden bei 0 HP zerstört.
- Rückzüge benötigen ein tatsächlich erreichbares, zulässiges Hexfeld.
- Die Eroberung eines Felds wird als Bewegung/Positionsänderung behandelt und nicht als versteckter Bonus.

**Offen:** Wie genau sich mehrere gleichzeitige Angriffe gegen ein voll belegtes Hexfeld auflösen und wann Einheiten nachrücken dürfen. Dies wird vor der Programmierung als eigener Zustandsautomat festgelegt.

---

## 7. Artillerie, Reichweiten und Sicht

### 7.1 Artillerie

- Artillerie besitzt eigene HP, Größe und Platzbedarf wie jede andere Einheit.
- Artillerie greift über Hexdistanzen an und kann z. B. Befestigungen reduzieren oder Truppen beschädigen.
- Nicht-mobile Artillerie kann im Grundmodell nach einer Bewegung nicht mehr in derselben Runde feuern.
- Geschütze brauchen Nachschub und ein gültiges, aufgeklärtes Ziel.
- Schusslinien werden anhand sichtbarer Regeln berechnet. Gebirge können direkte Schusslinien blockieren.

**Mögliche Prototyp-Reichweiten:** Antike Belagerungswaffen 1 Hex, Industrieartillerie 1–2 Hex, moderne schwere Artillerie 2–3 Hex. Das ist eine Spielabstraktion und kein historischer exakter Kilometermaßstab.

### 7.2 Zwei Schussarten

1. **Bombardierung:** Verursacht Schaden an benannten Einheiten.
2. **Befestigungsbeschuss:** Reduziert Infrastruktur oder Befestigungsstufen.

### 7.3 Unterdrückung (optionale erste Ausbaustufe)

Ein Artillerietreffer kann eine Einheit für die folgende Runde „unterdrücken“ (z. B. −20 % Angriff). Der Effekt ist als eigenes Statussymbol sichtbar, nicht versteckt kumulierbar.

---

## 8. Versorgung und Logistik

### 8.1 Ziel

Große militärische Kräfte sollen nicht durch willkürliche Stapel-Bestrafungen geschwächt werden. Stattdessen zählen **Verbindung zu Städten, Straßen, Depots und Häfen**.

### 8.2 Versorgungspunkte

Einheiten verbrauchen abstrakte **Versorgungspunkte pro Runde** (nicht einzelne Munitionstypen als Inventar).

**Vorläufige Verbrauchswerte:**

| Einheit | Versorgungspunkte/Runde |
|---|---:|
| Infanterie | 1 |
| Aufklärung | 1 |
| Kavallerie | 2 |
| Artillerie | 2 |
| Motorisierte Einheit | 3 |

Ein Artilleriefeuerbefehl kann einen zusätzlichen Punkt verbrauchen.

### 8.3 Quellen und Verbindungen

- Städte erzeugen Versorgung.
- Depots verlängern und verteilen angeschlossene Versorgung, erzeugen aber nicht ohne Quelle unbegrenzt Nachschub.
- Straßen, Brücken, Eisenbahnen und Häfen bestimmen die erreichbaren Versorgungslinien.
- Ein tatsächlich **feindlich besetzter** Abschnitt oder ein zerstörter Verkehrsabschnitt kann einen Versorgungsweg unterbrechen.
- Reine Nachbarschaft zu einer feindlichen Einheit unterbricht ihn **nicht**.

### 8.4 Versorgungsstatus (Balancing-Entwurf)

| Erhaltene Versorgung | Status | Angriff | Verteidigung |
|---|---|---:|---:|
| 100 % | Voll versorgt | 100 % | 100 % |
| 50 bis <100 % | Eingeschränkt | 80 % | 90 % |
| <50 % | Nicht versorgt | 60 % | 75 % |

Weitergehende Bewegungs- und Regenerationseffekte werden im Prototyp getestet. Die Bedienoberfläche zeigt die Ursache eines Mangels und möglichst den betroffenen Versorgungspfad.

### 8.5 Zeitpunkt der Berechnung

Die Versorgung wird **beim Abschluss einer gemeinsamen Runde** neu berechnet und gilt für die nächste Runde. Dadurch entstehen keine unvorhersehbaren Nachschubänderungen mitten in einem Gefecht.

---

## 9. Befestigungen, Pioniere und Infrastruktur

- Pioniere sind eigenständige Einheiten mit HP und Platzbedarf.
- Sie können Brücken und Straßen reparieren, Befestigungen bauen und später Depots anlegen.
- Geländefestungen besitzen sichtbare Stufen; z. B. +15 %, +30 %, +45 % Verteidigung als vorläufige Werte.
- Artillerie kann Befestigungen gezielt beschädigen.
- Militärische und zivile Infrastruktur bleiben verknüpft: Eine beschädigte Brücke kann sowohl Handel als auch Nachschub beeinflussen.

---

## 10. Strategische Reichsentwicklung

Das Spiel soll nicht zu einem reinen Historyline-Kriegsspiel werden. Die folgenden Civ-ähnlichen Systeme bleiben tragende Säulen.

### 10.1 Städte und Wirtschaft

- Städte produzieren Nahrung, Güter/Produktion, Handel und Forschung.
- Keine pauschale Civ-3-Korruptionsvernichtung entfernter Produktion.
- Expansion erzeugt Verwaltungs- und Infrastrukturkosten.
- Provinzzentren und Verkehrsnetze erleichtern die Verwaltung großer Reiche.
- Städte können als Agrar-, Industrie-, Forschungs-, Handels-, Kultur- oder Militärzentren entwickelt werden.
- Stadtgouverneure automatisieren Bauprioritäten, bleiben aber überschreibbar.

### 10.2 Infrastrukturprojekte

- Anstelle vieler einzelner Zivilarbeiter gibt der Spieler z. B. einen Straßenbauauftrag zwischen zwei Städten.
- Das Spiel ermittelt Route, Kosten und Bauzeit; der Spieler kann die Route anpassen.
- Projekte beanspruchen zivile Kapazität und ggf. Ressourcen.

### 10.3 Ressourcen

- Strategische und Luxusressourcen bleiben wichtig.
- Ressourcennutzung hängt von Handels- und Infrastrukturnetzen ab.
- Ressourcenmangel kann durch Import, alternative Einheitentypen oder Ersatztechnologien überbrückt werden.

### 10.4 Kultur und Loyalität

- Kultur prägt Grenzen, diplomatischen Einfluss und die Bindung von Städten.
- Sichtbare **Loyalität** ersetzt überraschende, kaum erklärbare Kulturwechsel.
- Separatistische Entwicklungen werden über mehrere Runden angekündigt.

### 10.5 Stabilität statt plötzlicher Unruhen

- Städte besitzen einen transparenten Stabilitätswert.
- Probleme entwickeln sich über Warnstufen (Unzufriedenheit → Protest → Krise).
- Effekte sind schrittweise und durch politische/wirtschaftliche Maßnahmen beeinflussbar.

### 10.6 Forschung, Regierung und Diplomatie

- Forschung besitzt alternative Entwicklungspfade und historische Epochen.
- Technologiehandel soll durch Lizenzen, Wissenstransfer und Kooperation ersetzt oder begrenzt werden.
- Regierungsformen schaffen verschiedene Spielstrategien statt nur ein dominantes Endmodell.
- Die KI verfolgt sichtbare wirtschaftliche, territoriale und diplomatische Interessen.

### 10.7 Umwelt

- Industrielle Gebäude erzeugen lokale Umweltbelastung und ggf. Gesundheitsfolgen.
- Gegenmaßnahmen sind Infrastruktur, Technologie und politische Entscheidungen.
- Keine Pflicht, jede Runde einzelne Verschmutzungsfelder manuell zu reinigen.

### 10.8 Siegbedingungen

- Militärischer Sieg
- Wissenschaftlicher Sieg
- Kultureller Sieg
- Diplomatischer Sieg

Im ersten Prototyp genügt ein vereinfachtes Siegziel, etwa die Eroberung einer gegnerischen Hauptstadt.

---

## 11. Benutzeroberfläche

### 11.1 Das Hexfeld als visuelle Bühne

- **Jede Einheit auf einem Hexfeld wird als separates, unterschiedlich großes Objekt gezeigt.**
- Ein großer Panzer belegt sichtbar mehr Hexfläche als eine Infanteriefigur.
- Einheitensymbole und Animationen bleiben auch bei Zoom sinnvoll erkennbar.
- HP werden durch kleine Balken oder Schadensindikatoren sichtbar gemacht.
- Einzelwahl per Klick; Mehrfachwahl per Auswahlmodus; Detailansicht bei dichter Belegung.
- In der Detailansicht sind Statuswerte, effektive Kampfwerte, Nachschub und interne Platzkapazität optional abrufbar.

### 11.2 Vorab-Prognosen

Vor einer Aktion soll der Spieler sehen:

- Wohin Einheiten ziehen können und warum bestimmte Hexfelder blockiert sind.
- Welche Einheiten auf dem Zielfeld Platz haben.
- Welche gegnerischen Einheiten angreifbar sind.
- Angriffs- und Verteidigungswerte samt **vollständiger Aufschlüsselung**.
- Erwartete HP-Verluste und Zufallsspanne.
- Mögliche Folgen für Versorgung, Infrastruktur und Rückzugswege.

### 11.3 Ebenen und Warnungen

Kartenebenen für Gelände, Reichweite, Kultur, Straßen, Nachschub, Ressourcen und Befestigungen. Warnungen sollen vor absehbaren Problemen erscheinen, etwa bei sinkender Stabilität oder drohendem Nachschubausfall.

---

## 12. Technische Architektur

| Baustein | Empfehlung |
|---|---|
| Sprache | TypeScript |
| Oberfläche | React |
| Hexkarten-Rendering | PixiJS (alternativ Phaser prüfen) |
| Spiellogik | Eigenständige, UI-unabhängige TypeScript-Engine |
| Spielregeln | Datengetriebene Definitionen, z. B. JSON plus validierte Berechnungsfunktionen |
| Speicherung | IndexedDB für lokale Spielstände |
| Späterer Mehrspieler | Node.js + WebSockets |
| Tests | Vitest; automatisierte, kopflose Simulationsläufe |

### 12.1 Architekturprinzipien

- Die Engine kennt **Spielzustand + Aktion → neuer Spielzustand**, keine UI-Elemente.
- Jeder Einheitentyp definiert **separat** `spaceCost`, `maxHp`, Angriff, Verteidigung, Bewegung und Versorgung.
- Die Anzeigegröße wird aus einem Datenfeld bzw. einer visuellen Zuordnung des Platzbedarfs berechnet, nicht aus HP.
- Hexbelegungsprüfung, Wegfindung, Sichtlinie, Versorgung und Kampf sind unabhängig testbare Module.
- Deterministische Zufallsquelle mit gespeichertem Seed für reproduzierbare Partien.
- KI und Spieler unterliegen derselben Regel-Engine.
- Versionierte Spielstände und migrationsfähige Datenmodelle einplanen.

### 12.2 Beispiel für ein Einheitendatenmodell (Pseudotyp)

```ts
type Unit = {
  id: string;
  ownerId: string;
  typeId: string;
  hex: { q: number; r: number };
  currentHp: number;
  maxHp: number;
  spaceCost: number;           // intern, nicht primär im UI angezeigt
  visualFootprintScale: number; // für gut lesbare Größe auf dem Hex
  attack: number;
  defense: number;
  rangedAttack?: number;
  range: number;
  movementPoints: number;
  supplyCost: number;
  experience: "recruit" | "regular" | "veteran" | "elite";
};
```

**Achtung:** Der optische Fußabdruck ist eine Visualisierungsregel. Er darf die logische Hexfeldbelegung nicht unabsichtlich verändern. Die Spielmechanik prüft den internen Platzbedarf, die Oberfläche vermittelt diesen durch Größe.

---

## 13. Roadmap

### Phase 1 – Spielbarer Kern (MVP)

- Kleine Hexkarte mit wenigen Geländetypen.
- Mehrere individuell sichtbare Einheiten auf demselben Hex.
- Unterschiedliche, gut erkennbare Modellgrößen und interne Platzkosten.
- Einzelne HP, Auswahl, Bewegung und einfache Angriffe.
- Befehlsverband: mehrere Einheiten (ganzes Feld, einzeln, auch aus mehreren Feldern) gemeinsam bewegen.
- Einfache Stadtgründung, Produktion und zwei bis drei Technologien.
- Einfacher KI-Gegner.
- Lokales Speichern und Laden.
- Ein vereinfachtes militärisches Siegziel.

**Abnahmekriterium:** Ein kurzer Durchlauf mit Stadtgründung, Einheitenproduktion, Hexbelegung und Kampf ist spielbar, ohne dass Einheiten verschwinden, überbelegt enden oder die UI falsche HP anzeigt.

### Phase 2 – Taktische Vertiefung

- Artillerie und Sichtlinien.
- Verschiedene Zielklassen und Zielwahl im besetzten Hex.
- Befestigungen und Pioniere.
- Erweiterte Gruppenbefehle (z. B. gemeinsamer Angriff) und optimierte Einheitenplatzierung.
- Versorgung, Depots und Nachschubnetz.
- Eisenbahntransporte.

### Phase 3 – Reichsverwaltung

- Provinzen und Verwaltungskosten.
- Infrastrukturprojekte und Stadtgouverneure.
- Stadtstabilität, Kultur und Loyalität.
- Ausgebautes Ressourcen- und Wirtschaftssystem.

### Phase 4 – Langzeitstrategie

- Vollständiger Technologiebaum und historische Epochen.
- Regierungsformen, Wunder und einzigartige Zivilisationen.
- Diplomatie, Forschungspartnerschaften und weitere Siegbedingungen.
- Verbesserte strategische KI und Balancing.

### Phase 5 – Erweiterung

- Mehrspieler und optional WEGO.
- Szenario- und Karteneditor.
- Mod-Unterstützung.
- Zusätzliche Einheiten, Klimasystem und historische Ereignisse.

---

## 14. Tests und offene Entscheidungen

### 14.1 Technische und spielmechanische Tests

1. Eine Infanterie und ein schwerer Panzer besitzen verschieden große sichtbare Fußabdrücke.
2. Zwei beschädigte Einheiten behalten trotz unterschiedlicher HP unveränderten Platzbedarf.
3. Eine Einheitenbewegung kann nicht zu einer unzulässigen Endbelegung führen.
4. Die automatische Einheitenanordnung vermeidet unlesbare Überdeckung, soweit geometrisch möglich.
5. Auch bei dichter Belegung kann jede Einheit über die Detailansicht gezielt ausgewählt werden.
6. Zusätzliche benachbarte Verbündete verändern ohne ausdrückliche Aktion weder Angriff noch Verteidigung.
7. Artillerie kann nicht außerhalb der festgelegten Reichweite schießen.
8. Gleicher Zustand + gleiche Befehle + gleicher Zufalls-Seed ergibt dasselbe Ergebnis.
9. Die UI zeigt dieselben Kampfwerte, die die Engine tatsächlich verwendet.
10. Ein unterbrochener Versorgungspfad wird als Ursache für Versorgungsmangel angezeigt.

### 14.2 Noch nicht verbindlich entschieden

- Bleibt die Feldkapazität bei allen begehbaren Landfeldern gleich oder wird sie später durch Gelände beeinflusst?
- Wie viele kleinste Einheiten sollen auf einem Hex **praktisch gut erkennbar** sein?
- Wie werden Luft- und Marineeinheiten dargestellt und wie teilen sie die Belegung mit Landtruppen?
- Welche Einheiten dürfen Gegner innerhalb eines gemischten Hexes direkt auswählen und welche Angriffe treffen Flächen?
- Welche Regeln gelten für erzwungene Rückzüge und gleichzeitig eintreffende Einheiten (insbesondere bei WEGO)?
- Welche Schadens- und Verteidigungsformel fühlt sich im Spiel richtig an?
- Wie verlässlich sind Versorgungswege bei feindlicher Kontrolle von Straßen, Brücken und Häfen?
- Wie werden Bildschirmmaßstab und Zoomstufen auf sehr großen Karten umgesetzt?

---

## 15. Designstatus und nächste Umsetzung

### Beschlossene Ausrichtung

- **Civ 3 Reimagined**, nicht nur ein 1:1-Remake.
- **Hexagonale Weltkarte** mit strategischer und taktischer Funktion.
- **Mehrere individuell sichtbare Einheiten auf einem Hexfeld.**
- **Unterschiedliche sichtbare Einheitsgrößen spiegeln unterschiedliche Platzbedarfe wider.**
- **Jede Einheit hat eigene HP und Eigenschaften.**
- **Keine Mechaniken Klemmen und Blocken.**
- **Keine festen Front-/Reserve-Slots oder zwingenden Armee-Container.**
- **Artillerie, Gelände, Befestigungen und Versorgung** sollen wichtig sein.
- Die **einfachere abwechselnde Zugfolge** ist der Ausgangspunkt; WEGO bleibt eine Option.

### Empfohlener nächster konkreter Schritt

Zuerst einen **interaktiven Hexfeld-Prototyp** bauen, der 5–6 Einheitentypen mit verschiedenen Größen und HP korrekt auf einem Feld anordnet, auswählbar macht und bei Bewegung Kapazitäten prüft. Anschließend einen Testkampf zwischen zwei benachbarten, unterschiedlich besetzten Hexfeldern ergänzen. Das validiert die zentrale neue Idee früh, bevor die vollständige Zivilisationssimulation entwickelt wird.

---

## 16. Weiterführende Inspirationsquellen

- **Civilization III** – Vorbild für langfristige Reichsentwicklung.
- **Historyline: 1914–1918** – Vorbild für Hexfeldgefechte, sichtbare Einheiten, Spezialisierung, Artillerie, Reparatur und taktische Infrastruktur.
- **C3X:** https://github.com/maxpetul/C3X – Community-Verbesserungen am klassischen Civ-3-Spiel.
- **OpenCiv3:** https://github.com/C7-Game/OpenCiv3 – Unabhängige Neuimplementierung als technische Referenz.
- **CivFanatics:** https://www.civfanatics.com/ – Langjährige Community-Diskussionen zu Civ-Spielen.

> **Rechtlicher Hinweis:** Für ein eigenes öffentliches Spiel werden ein eigenständiger Name, eigene Grafiken, eigener Text und eigenständige Musik empfohlen. Inspiration durch Spielmechaniken ist von der Übernahme geschützter Assets zu unterscheiden.
