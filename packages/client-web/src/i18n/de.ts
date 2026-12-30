import { parseDictionary } from "./translate";

/** German texts, one per line: English|German. */
export const DE = parseDictionary(String.raw`
# Names from the rule data
Infantry|Infanterie
Pioneers|Pioniere
Cavalry|Kavallerie
Artillery|Artillerie
Tank|Panzer
Heavy Tank|Schwerer Panzer
Settlers|Siedler
Grenadiers|Grenadiere
Hussars|Husaren
Rangers|Waldläufer
Guards|Garde
Lancers|Lanzenreiter
Yeomen|Landwehr
Anti-Tank Guns|Panzerabwehr
Mechanized Infantry|Panzergrenadiere
Destroyer|Zerstörer
Battleship|Schlachtschiff
Fighter|Jagdflugzeug
Bomber|Bomber
Harbor|Hafen
Airfield|Flugplatz
Aviation|Luftfahrt
Naval Gunnery|Schiffsartillerie
Strategic Bombing|Strategische Bomber
Sea|Meer
Random, lakes (30×18)|Zufall, Seen (30×18)
Random, islands (36×22)|Zufall, Inseln (36×22)
ships|Schiffe
naval|Schiffe
aircraft|Flugzeuge
air|Flugzeuge
at sea|auf See
sea|Meer
base for ships|Basis für Schiffe
base for aircraft|Basis für Flugzeuge
only at sea and in own harbors|nur auf See und in eigenen Häfen
strikes from own airfields, over any terrain|greift von eigenen Flugplätzen an, über jedes Gelände
fights off air raids within {0} hexes|wehrt Luftangriffe im Umkreis von {0} Feldern ab
Aircraft can only land in own cities with an airfield.|Flugzeuge können nur in eigenen Städten mit Flugplatz landen.
Ships can only enter own cities with a harbor.|Schiffe können nur in eigene Städte mit Hafen einlaufen.
The city lacks the building for this.|Der Stadt fehlt das Gebäude dafür.
The city does not lie on the sea.|Die Stadt liegt nicht am Meer.
Not possible on the water.|Auf dem Wasser nicht möglich.
Land units cannot fight while they are at sea.|Landeinheiten können auf See nicht kämpfen.
The target is at sea: only ships, artillery and aircraft reach it.|Das Ziel ist auf See: Nur Schiffe, Artillerie und Flugzeuge erreichen es.
The target is on land: only ships with long-range guns reach it.|Das Ziel ist an Land: Nur Schiffe mit weittragenden Geschützen erreichen es.
Ships and aircraft do not travel by rail.|Schiffe und Flugzeuge fahren nicht mit der Bahn.
2. {0} intercepts|2. {0} fängt ab
Sea and air|See und Luft
Granary|Kornspeicher
Library|Bibliothek
Barracks|Kaserne
City Walls|Stadtmauer
Market|Markt
Factory|Fabrik
Theater|Theater
Engineering|Ingenieurwesen
Horsemanship|Reitkunst
Elite Regiments|Eliteregimenter
Ballistics|Ballistik
Railway Engineering|Eisenbahnbau
Banking|Bankwesen
Logistics|Logistik
Motorization|Motorisierung
Heavy Armor|Schwere Panzerung
Industrialization|Industrialisierung
Public Administration|Verwaltung
Radio|Funk
Mass Media|Massenmedien
Combined Arms|Verbundene Waffen
Rocketry|Raketentechnik
Space Program|Raumfahrt
National Monument|Nationaldenkmal
Great Library|Große Bibliothek
Grand Central Station|Hauptbahnhof
National Bank|Nationalbank
War Academy|Kriegsakademie
Despotism|Despotie
Monarchy|Monarchie
Republic|Republik
Command Economy|Planwirtschaft
Ardenians|Ardenier
Industrious|Fleißig
Valerians|Valerier
Mercantile|Handelstüchtig
Tessarans|Tessaraner
Scholarly|Gelehrt
Norvalders|Norvalder
Hardy|Zäh
Kharuni|Kharuni
Nomadic|Nomadisch
Osterians|Osterier
Agrarian|Bäuerlich
Horses|Pferde
Iron|Eisen
Oil|Öl
Wine|Wein
Spices|Gewürze
Summer|Sommer
Autumn|Herbst
Winter|Winter
Spring|Frühling
Industrial Boom|Wirtschaftswunder
Factories run day and night.|Die Fabriken laufen Tag und Nacht.
Epidemic|Seuche
Disease spreads through the armies and towns.|Krankheiten breiten sich in Heeren und Städten aus.
Gold Rush|Goldrausch
New deposits fill the treasuries.|Neue Vorkommen füllen die Kassen.
Age of Enlightenment|Zeitalter der Aufklärung
Scholars exchange ideas across borders.|Gelehrte tauschen sich über Grenzen hinweg aus.
Easy|Leicht
The computer's cities produce and earn less.|Die Städte des Computers produzieren und verdienen weniger.
Normal|Normal
Both sides play by the same numbers.|Alle spielen mit denselben Werten.
Hard|Schwer
The computer's cities produce and earn more.|Die Städte des Computers produzieren und verdienen mehr.
Very hard|Sehr schwer
The computer's cities produce, earn and research a lot more.|Die Städte des Computers produzieren, verdienen und forschen deutlich mehr.
Plains|Ebene
Forest|Wald
Hills|Hügel
Mountains|Gebirge
Desert|Wüste
Swamp|Sumpf
City|Stadt
Unexplored|Unerforscht
Industrial Age|Industriezeitalter
Modern Age|Moderne
Red|Rot
Blue|Blau
Purple|Violett
Teal|Türkis
Black|Schwarz
Twin Rivers|Zwillingsflüsse
Twin Rivers (20×10)|Zwillingsflüsse (20×10)
Random, small (18×12)|Zufall, klein (18×12)
Random, medium (24×16)|Zufall, mittel (24×16)
Random, large (30×18)|Zufall, groß (30×18)
Random, huge (36×22)|Zufall, riesig (36×22)
Random map {0}|Zufallskarte {0}
# Single words
turn|Runde
turns|Runden
unit|Einheit
units|Einheiten
hex|Feld
hexes|Felder
point|Punkt
points|Punkte
citizen|Einwohner
citizens|Einwohner
segment|Abschnitt
segments|Abschnitte
side|Seite
sides|Seiten
save|Spielstand
saves|Spielstände
peace|Frieden
war|Krieg
content|zufrieden
unrest|Unruhe
protest|Protest
crisis|Krise
base|Grundwert
capital|Hauptstadt
fields|Felder
buildings|Gebäude
bonuses|Boni
stability|Stabilität
garrison|Garnison
distance to a center|Entfernung zu einem Verwaltungssitz
low loyalty|geringe Loyalität
treasury in debt|Schulden
culture|Kultur
luxuries|Luxusgüter
technology|Technologie
human|Mensch
none|keine
infantry|Infanterie
mounted|Reiterei
mounted units|Reiterei
artillery|Artillerie
armor|Panzer
civilian|Zivilisten
civilians|Zivilisten
antitank|Panzerabwehr
anti-tank guns|Panzerabwehr
recruit|Rekrut
regular|Regulär
veteran|Veteran
elite|Elite
full|voll
limited|eingeschränkt
strategic|strategisch
luxury|Luxus
nothing|nichts
Nothing|Nichts
forest|Wald
plains|Ebene
hills|Hügel
mountains|Gebirge
desert|Wüste
swamp|Sumpf
city|Stadt
city walls|Stadtmauer
holding position|hält Stellung
conquest|Eroberung
science|Wissenschaft
{0#} turn|{0#} Runde
{0#} turns|{0#} Runden
{0#} hex|{0#} Feld
{0#} hexes|{0#} Felder
{0#} base|{0#} Grundwert
{0#} capital|{0#} Hauptstadt
{0#} garrison|{0#} Garnison
{0#} distance to a center|{0#} Entfernung zum Verwaltungssitz
{0#} low loyalty|{0#} geringe Loyalität
{0#} treasury in debt|{0#} Schulden
{0#} luxuries|{0#} Luxusgüter
{0#} buildings|{0#} Gebäude
{0#} bonuses|{0#} Boni
{0#} fields|{0#} Felder
({0}%, {1} more {2} to the next level)|({0} %, noch {1} {2} bis zur nächsten Stufe)
{0} {1#}%|{0} {1} %
for comparison|zum Vergleich
unit has|Einheit
units have|Einheiten
{0}: {1}|{0}: {1}
# Frame and tabs
Selection|Auswahl
Empire|Reich
Game|Spiel
Close|Schließen
Change|Ändern
builds: {0}|baut: {0}
Attack forecast|Angriffsvorschau
What happened|Was geschah
Order rejected: {0}|Befehl nicht möglich: {0}
Cannot attack: {0}|Angriff nicht möglich: {0}
Autosave failed: {0}|Automatisches Speichern fehlgeschlagen: {0}
Rail transport|Bahntransport
Right-click to go by rail. Uses the unit's whole turn (no attack afterwards). Capacity left this turn: {1} of {2} space points.|Rechtsklick: mit der Bahn fahren. Kostet den ganzen Zug der Einheit (danach kein Angriff). Freie Kapazität in dieser Runde: {1} von {2} Platzpunkten.
Violet hexes are reachable by rail. Uses the unit's whole turn (no attack afterwards). Capacity left this turn: {1} of {2} space points.|Violette Felder sind mit der Bahn erreichbar. Kostet den ganzen Zug der Einheit (danach kein Angriff). Freie Kapazität in dieser Runde: {1} von {2} Platzpunkten.
Show supply network on the map|Versorgungsnetz auf der Karte zeigen
Available during your turn.|In deinem Zug verfügbar.
History|Verlauf
Nothing has happened yet.|Noch ist nichts geschehen.
Engine v{0} ·|Engine v{0} ·
Scenario editor|Szenario-Editor
Controls and rules (?)|Steuerung und Regeln (?)
Controls and rules|Steuerung und Regeln
# Fights
Battle report|Kampfbericht
{0} of {1} HP, loses {2}|{0} von {1} LP, verliert {2}
Attack|Angriff
Defense|Verteidigung
Share of attack and defense in the sum of both|Anteil von Angriff und Verteidigung an der Summe beider
{0} × {1}% attack share = {2}, about {3} damage; the dice change it by up to 1.|{0} × {1} % Angriffsanteil = {2}, etwa {3} Schaden; der Würfel ändert ihn um höchstens 1.
{0} × {1}% attack share = {2}, about {3} damage; the dice change it by up to 1. {4}|{0} × {1} % Angriffsanteil = {2}, etwa {3} Schaden; der Würfel ändert ihn um höchstens 1. {4}
{0} has only {1} HP left.|{0} hat nur noch {1} LP.
damage to {0}|Schaden an {0}
{0} rolled {1}{2}|{0} gewürfelt: {1}{2}
destroyed|zerstört
{0} attacks {1}|{0} greift {1} an
{0} bombards {1}|{0} beschießt {1}
2. {0} strikes back{1}|2. {0} schlägt zurück{1}
, with {0} HP left in the likeliest case|, im wahrscheinlichsten Fall mit noch {0} LP
, with {0} HP left|, mit noch {0} LP
2. No counterattack: {0}.|2. Keine Gegenwehr: {0}.
the target is destroyed|das Ziel ist zerstört
the target cannot reach the attacker|das Ziel erreicht den Angreifer nicht
Deals about {0}{1}. Right-click to {2}.|Richtet etwa {0} Schaden an{1}. Rechtsklick: {2}.
, takes about {0}|, erleidet etwa {0}
fire|feuern
attack|angreifen
{0} of {1}|{0} von {1}
Previous fight|Vorheriger Kampf
Next fight|Nächster Kampf
wounded ({0}/{1} HP{2})|verwundet ({0}/{1} LP{2})
, the most it can lose|, mehr kann sie nicht verlieren
recruit unit|Rekruten
regular unit|reguläre Einheit
veteran unit|Veteranen
elite unit|Eliteeinheit
fortification level {0}|Befestigung Stufe {0}
cut off from supply|von der Versorgung abgeschnitten
short of supply|knapp versorgt
against {0}|gegen {0}
Destroys the target for certain|Zerstört das Ziel sicher
Your unit could be destroyed|Deine Einheit könnte zerstört werden
Will probably destroy the target|Zerstört das Ziel wahrscheinlich
The target cannot strike back|Das Ziel kann nicht zurückschlagen
In your favor|Zu deinen Gunsten
An even exchange|Ausgeglichen
You lose more than you gain|Du verlierst mehr, als du gewinnst
{0} attacked {1} for {2} damage, {3}|{0} griff {1} an: {2} Schaden, {3}
{0} shelled {1} for {2} damage, {3}|{0} beschoss {1}: {2} Schaden, {3}
{0} attacked {1} for {2} damage.|{0} griff {1} an: {2} Schaden.
{0} shelled {1} for {2} damage.|{0} beschoss {1}: {2} Schaden.
target destroyed|Ziel zerstört
target destroyed, no counterattack.|Ziel zerstört, keine Gegenwehr.
no counterattack.|keine Gegenwehr.
no counterattack|keine Gegenwehr
took {0} in return|selbst {0} erlitten
took {0} in return.|selbst {0} erlitten.
took {0} in return, attacker destroyed.|selbst {0} erlitten, Angreifer zerstört.
attacker destroyed|Angreifer zerstört
{0} damage|{0} Schaden
Joint attack ({0} {1})|Gemeinsamer Angriff ({0} {1})
fires|feuert
attacks|greift an
· {0} damage as things stand|· {0} Schaden nach jetzigem Stand
Artillery fires first. Each unit strikes the weakest remaining enemy; the attack stops when the hex is empty. Right-click to attack; afterwards you see how every fight was calculated.|Artillerie feuert zuerst. Jede Einheit trifft den schwächsten verbliebenen Gegner; der Angriff endet, wenn das Feld leer ist. Rechtsklick: angreifen. Danach siehst du, wie jeder Kampf berechnet wurde.
Show how this fight was calculated|Zeigen, wie dieser Kampf berechnet wurde
How?|Wie?
# Cities
Production of {0}|Produktion von {0}
· size {0}|· Größe {0}
Buy {0}|{0} kaufen
Buy the wonder|Wunder kaufen
{0} gold|{0} Gold
Stop production|Produktion anhalten
Open city|Stadt öffnen
Terrain|Gelände
Research more ({0} not available yet)|Mehr erforschen ({0} noch nicht verfügbar)
Cities ({0})|Städte ({0})
Click: open the city. Right click: choose its production|Klick: Stadt öffnen. Rechtsklick: Produktion wählen
· governor|· Gouverneur
{0} · {1} · governor|{0} · {1} · Gouverneur
Research|Forschung
{0} production|{0} Produktion
· {0} production · {1} gold · culture {2}|· {0} Produktion · {1} Gold · Kultur {2}
Held by {0}|Gehört {0}
{0} of {1} citizens|{0} von {1} Einwohnern
Separatists: crisis for {0} of {1} turns. A garrison prevents the city from seceding.|Separatisten: Krise seit {0} von {1} Runden. Eine Garnison verhindert den Abfall der Stadt.
Buildings|Gebäude
Wonders|Wunder
Nothing in production|Keine Produktion
{0}/{1} · ready in {2} turns|{0}/{1} · fertig in {2} Runden
{0}/{1} · ready in {2} turn|{0}/{1} · fertig in {2} Runde
{0}/{1} · no production|{0}/{1} · keine Produktion
Choose below.|Wähle unten.
Choose below. {0} points are already collected.|Wähle unten. {0} Punkte sind schon gesammelt.
Buy for {0} gold|Für {0} Gold kaufen
Remove province seat|Provinzsitz aufheben
Make province seat|Zum Provinzsitz machen
Switch to|Wechseln zu
Build|Bauen
The {0} points collected so far carry over.|Die bisher gesammelten {0} Punkte bleiben erhalten.
Not available yet ({0})|Noch nicht verfügbar ({0})
Click to research what is missing.|Klicke, um das Fehlende zu erforschen.
Governor chooses production (you can still override)|Gouverneur wählt die Produktion (du kannst sie jederzeit ändern)
City details|Details zur Stadt
Stability|Stabilität
Loyalty|Loyalität
(founded by {0})|(gegründet von {0})
Culture|Kultur
(borders {0} {1} wide)|(Grenze {0} {1} weit)
(borders {0} {1} wide, wider at {2})|(Grenze {0} {1} weit, weiter ab {2})
Gold|Gold
{0}/turn|{0}/Runde
({0} income − {1} administration{2})|({0} Einnahmen − {1} Verwaltung{2})
, {0} hexes from a center|, {0} Felder bis zum Verwaltungssitz
− {0} seat upkeep|− {0} Provinzsitz
− {0} buildings|− {0} Gebäude
Fields|Felder
Food|Nahrung
({0} base + {1} fields and buildings − {2} eaten)|({0} Grundwert + {1} Felder und Gebäude − {2} gegessen)
({0} base + {1} fields and buildings − {2} eaten; store {3} of {4})|({0} Grundwert + {1} Felder und Gebäude − {2} gegessen; Vorrat {3} von {4})
Production|Produktion
Progress is kept when you switch units and lost when the city is captured.|Der Fortschritt bleibt beim Wechsel erhalten und geht verloren, wenn die Stadt erobert wird.
full size|volle Größe
besieged, does not grow|belagert, wächst nicht
no food to spare, does not grow|keine Nahrung übrig, wächst nicht
founds a city|gründet eine Stadt
founds a city, costs {0} citizen|gründet eine Stadt, kostet {0} Einwohner
{0} at range {1}|{0} auf {1} Felder
Attack {0} · Defense {1} · Moves {2}|Angriff {0} · Verteidigung {1} · Bewegung {2}
needs {0}|braucht {0}
a technology|eine Technologie
{0} and {1}|{0} und {1}
City name|Stadtname
Found a city|Stadt gründen
Found (B)|Gründen (B)
The settlers become a city on this hex.|Die Siedler werden auf diesem Feld zu einer Stadt.
Government: {0}|Regierung: {0}
no special effects|keine besonderen Wirkungen
Adopt ({0} gold)|Einführen ({0} Gold)
# Effects
{0} rail capacity|{0} Bahnkapazität
{0} supply range|{0} Versorgungsreichweite
{0} gold per city|{0} Gold pro Stadt
{0} production per city|{0} Produktion pro Stadt
{0} food per city|{0} Nahrung pro Stadt
{0} research per city|{0} Forschung pro Stadt
{0} stability in every city|{0} Stabilität in jeder Stadt
{0} hexes administration range|{0} Felder Verwaltungsreichweite
{0} sight for all units|{0} Sicht für alle Einheiten
{0} HP healing per round|{0} LP Heilung pro Runde
{0} food|{0} Nahrung
{0} research|{0} Forschung
{0} culture|{0} Kultur
{0} stability|{0} Stabilität
{0}% defense here|{0} % Verteidigung hier
new units start with {0} experience|neue Einheiten beginnen mit {0} Erfahrung
{0} per {1} citizens|{0} je {1} Einwohner
costs {0} gold per turn|kostet {0} Gold pro Runde
unlocks {0}|schaltet {0} frei
allows {0} ({1})|erlaubt {0} ({1})
leads to {0}|führt zu {0}
# Diplomacy
Diplomacy|Diplomatie
Diplomacy ({0} proposal)|Diplomatie ({0} Angebot)
Diplomacy ({0} proposals)|Diplomatie ({0} Angebote)
{0} offers {1}.|{0} bietet an: {1}.
research partnership|Forschungspartnerschaft
a research partnership|eine Forschungspartnerschaft
the research partnership|die Forschungspartnerschaft
Accept|Annehmen
Decline|Ablehnen
· research partners|· Forschungspartner
Army strength: you {0}, {1} {2}|Heeresstärke: du {0}, {1} {2}
Offer peace|Frieden anbieten
Declare war|Krieg erklären
Offer research partnership|Forschungspartnerschaft anbieten
Victory|Sieg
Conquest: take every enemy capital. Culture: {0} / {1}. Science: research {2}.|Eroberung: Nimm alle feindlichen Hauptstädte ein. Kultur: {0} / {1}. Wissenschaft: Erforsche {2}.
# First steps
Choose research|Forschung wählen
Give every city something to build|Gib jeder Stadt etwas zu bauen
Move your units|Bewege deine Einheiten
Press N for the next unit, then right-click a blue hex. A red hex is an enemy you can attack.|Drücke N für die nächste Einheit und klicke mit rechts auf ein blaues Feld. Ein rotes Feld ist ein Gegner, den du angreifen kannst.
End the turn|Beende die Runde
Press Enter. Cities produce and units heal at the start of your next turn.|Drücke Enter. Zu Beginn deiner nächsten Runde produzieren die Städte, und Einheiten heilen.
Step {0} of {1}: {2}|Schritt {0} von {1}: {2}
First steps|Erste Schritte
Skip introduction|Einführung überspringen
All controls|Alle Tasten
# Groups, orders
Command group ({0})|Gruppe ({0})
Moves together; the slowest unit ({0} MP left) limits the range.|Bewegt sich gemeinsam; die langsamste Einheit (noch {0} BP) begrenzt die Reichweite.
{0}/{1} MP|{0}/{1} BP
{0} / {1} MP|{0} / {1} BP
Remove from group|Aus der Gruppe nehmen
Shift-click units to add or remove them, double-click a hex to select all units on it.|Umschalt+Klick fügt Einheiten hinzu oder entfernt sie, Doppelklick wählt alle Einheiten eines Feldes.
{0}'s turn|{0} ist am Zug
Hand over the screen, then start your turn.|Übergib den Bildschirm und beginne dann deinen Zug.
Start turn|Zug beginnen
Orders|Befehle
{0} MP left. Right-click a blue hex to move. {1}|Noch {0} BP. Rechtsklick auf ein blaues Feld: bewegen. {1}
{0} MP left. Right-click a blue hex to move, a red hex to attack. {1}|Noch {0} BP. Rechtsklick auf ein blaues Feld: bewegen, auf ein rotes: angreifen. {1}
Right-click a blue hex to move. {0}|Rechtsklick auf ein blaues Feld: bewegen. {0}
Right-click a blue hex to move, a red hex to attack. {0}|Rechtsklick auf ein blaues Feld: bewegen, auf ein rotes: angreifen. {0}
Needs {0} free space on the hex.|Braucht {0} freien Platz auf dem Feld.
Together they need {0} free space on the hex.|Zusammen brauchen sie {0} freien Platz auf dem Feld.
Cost {0} MP, {1} left after the move.|Kostet {0} BP, danach bleiben {1}.
Cost: {0} MP.|Kosten: {0} BP.
{0} HP|{0} LP
{0}/{1} HP|{0}/{1} LP
{0} – {1}/{2} HP|{0} – {1}/{2} LP
Special orders|Besondere Befehle
Stop holding position|Stellung aufgeben
Hold position for good|Dauerhaft Stellung halten
Fortify (level {0} → {1})|Befestigen (Stufe {0} → {1})
Build supply depot|Versorgungsdepot bauen
Repair the railway here|Eisenbahn hier reparieren
Destroy your own railway here|Eigene Eisenbahn hier zerstören
Destroy the railway here|Eisenbahn hier zerstören
Shell hovered fortification (level {0})|Befestigung unter dem Zeiger beschießen (Stufe {0})
Holding gives +{0}% defense and lasts over all turns until you move the unit; after an attack it is back next turn. Fortifications help whoever defends the hex.|Stellung halten gibt +{0} % Verteidigung und gilt über alle Runden, bis du die Einheit bewegst; nach einem Angriff gilt es ab der nächsten Runde wieder. Befestigungen helfen jedem, der das Feld verteidigt.
Stay here|Hier bleiben
Defense bonus, every turn until they are moved (H)|Verteidigungsbonus in jeder Runde, bis sie bewegt werden (H)
All stop holding (H)|Alle geben die Stellung auf (H)
All hold position (H)|Alle halten Stellung (H)
Skip this turn (Space)|Diese Runde aussetzen (Leertaste)
No orders this turn, on to the next unit (Space)|Keine Befehle in dieser Runde, weiter zur nächsten Einheit (Leertaste)
Units that hold their position are never reported as forgotten, skipped ones not until next turn.|Einheiten, die Stellung halten, werden nie als vergessen gemeldet, ausgesetzte erst wieder in der nächsten Runde.
Hex detail|Feld im Detail
({0} of {1} used)|({0} von {1} belegt)
Full|Voll
{0} space free|{0} Platz frei
Select all units on this hex|Alle Einheiten auf diesem Feld auswählen
# Help
Help|Hilfe
How to play|So wird gespielt
Win the game|Das Spiel gewinnen
Controls|Steuerung
Left click|Linksklick
Select a unit, city or hex|Einheit, Stadt oder Feld auswählen
Shift + click|Umschalt + Klick
Add a unit to the group or remove it|Einheit zur Gruppe hinzufügen oder entfernen
Double click|Doppelklick
Select all your units on a hex|Alle eigenen Einheiten eines Feldes auswählen
Right click|Rechtsklick
Move the selection there, or attack; on your city: choose its production|Auswahl dorthin bewegen oder angreifen; auf eigene Stadt: Produktion wählen
Right click elsewhere|Rechtsklick sonst
Properties of the terrain, when no selected unit can go there|Eigenschaften des Geländes, wenn keine ausgewählte Einheit dorthin kann
Shift + right click|Umschalt + Rechtsklick
City menu or terrain, also with units selected|Stadtmenü oder Gelände, auch mit ausgewählten Einheiten
Wheel / drag|Mausrad / Ziehen
Zoom and pan the map|Karte zoomen und verschieben
Touch screen|Touchscreen
Tap to select; tap a marked hex twice to move or attack; hold for the right click; two fingers zoom|Tippen wählt aus; zweimal auf ein markiertes Feld tippen bewegt oder greift an; Halten entspricht dem Rechtsklick; zwei Finger zoomen
Next unit waiting for orders|Nächste Einheit, die auf Befehle wartet
Space bar|Leertaste
Space|Platz
Skip the selected units this turn and go to the next one|Ausgewählte Einheiten diese Runde aussetzen und zur nächsten gehen
Technology tree|Technologiebaum
Clear the selection|Auswahl aufheben
Hold position for good (defense bonus, no reminder); again to stop|Dauerhaft Stellung halten (Verteidigungsbonus, keine Erinnerung); noch einmal: aufgeben
Settlers: found a city|Siedler: Stadt gründen
Pioneers: fortify / build a supply depot / repair track|Pioniere: befestigen / Versorgungsdepot bauen / Gleis reparieren
Fighting unit on a railway: destroy the track|Kampfeinheit auf einer Eisenbahn: Gleis zerstören
Artillery: shell the fortification under the pointer|Artillerie: Befestigung unter dem Zeiger beschießen
Show or hide this help|Diese Hilfe ein- oder ausblenden
Cities|Städte
Buildings stand once per city and help only there. Library, market and factory pay per citizen, so build them where the city is large; walls protect a city at the front and fall with it.|Gebäude gibt es einmal pro Stadt, und sie helfen nur dort. Bibliothek, Markt und Fabrik lohnen sich je Einwohner, also in großen Städten; Mauern schützen eine Stadt an der Front und fallen mit ihr.
Every city claims the land around it, and its borders widen as it collects culture. Resources on your land are yours, you see everything on it, and others cannot found cities there. Land nobody owns can be used wherever your supply reaches.|Jede Stadt beansprucht das Land um sich herum, und ihre Grenzen wachsen mit ihrer Kultur. Rohstoffe auf deinem Land gehören dir, du siehst dort alles, und andere können dort keine Städte gründen. Herrenloses Land nutzt du, soweit deine Versorgung reicht.
Fights|Kämpfe
Attack and defense start from the unit's values; wounds, terrain, fortifications, supply, experience and the kind of enemy add or take away percentages. The larger the attacker's share of both together, the more damage: at most {0}, plus or minus 1 by the dice. A surviving target strikes back the same way. Point at an enemy with a unit selected to see the calculation, or click "How?" beside a message afterwards.|Angriff und Verteidigung gehen von den Werten der Einheit aus; Verwundung, Gelände, Befestigung, Versorgung, Erfahrung und die Art des Gegners erhöhen oder senken sie prozentual. Je größer der Anteil des Angreifers an der Summe beider, desto mehr Schaden: höchstens {0}, durch den Würfel plus oder minus 1. Ein überlebendes Ziel schlägt genauso zurück. Zeige mit ausgewählter Einheit auf einen Gegner, um die Rechnung zu sehen, oder klicke danach neben der Meldung auf „Wie?“.
Railways|Eisenbahnen
Railways need Railway Engineering. Track belongs to whoever holds the cities on it. Your units ride any distance along it, it carries supply over its whole length, and every city joined to your capital brings {0} extra supply. Enemies can tear it up, so guard it. New lines lead to cities or supply depots (Empire, Infrastructure).|Eisenbahnen brauchen Eisenbahnbau. Gleise gehören dem, der die Städte daran hält. Deine Einheiten fahren darauf beliebig weit, die Strecke trägt Versorgung über ihre ganze Länge, und jede mit der Hauptstadt verbundene Stadt bringt {0} zusätzliche Versorgung. Feinde können sie zerstören, also bewache sie. Neue Strecken führen zu Städten oder Versorgungsdepots (Reich, Infrastruktur).
On the map|Auf der Karte
Blue dot on a unit: full movement. Ring: partly used. None: done for this turn. Shield: holds its position.|Blauer Punkt an einer Einheit: volle Bewegung. Ring: teilweise verbraucht. Nichts: fertig für diese Runde. Schild: hält Stellung.
Ring on an occupied hex: every bright segment is one space point in use. Orange means no unit fits any more.|Ring auf einem belegten Feld: Jedes helle Segment ist ein belegter Platzpunkt. Orange heißt: Keine Einheit passt mehr hinein.
Number before a city's name: its citizens. Dots around the selected city: food (yellow) and production (orange) of the hexes they work.|Zahl vor dem Stadtnamen: ihre Einwohner. Punkte um die ausgewählte Stadt: Nahrung (gelb) und Produktion (orange) der bearbeiteten Felder.
Below your cities: what they build and the turns left. An orange ! means the city builds nothing.|Unter deinen Städten: was sie bauen und wie viele Runden es noch dauert. Ein oranges ! heißt, die Stadt baut nichts.
Gold pips: experience, up to three for elite units.|Goldene Punkte: Erfahrung, bis zu drei bei Eliteeinheiten.
Corner mark: supply is limited (amber) or cut off (red); the unit fights worse and does not heal.|Eckmarke: Versorgung ist knapp (gelb) oder abgeschnitten (rot); die Einheit kämpft schlechter und heilt nicht.
Diamonds: resources, with their first letter. Colored lines: borders.|Rauten: Rohstoffe mit ihrem englischen Anfangsbuchstaben. Farbige Linien: Grenzen.
Black hexes are unexplored: send units there to find land, resources and the enemy.|Schwarze Felder sind unerforscht: Schicke Einheiten hin, um Land, Rohstoffe und den Gegner zu finden.
Dark hexes are out of sight. Units that march into hidden enemies stop and lose their movement.|Dunkle Felder sind außer Sicht. Einheiten, die auf verborgene Feinde stoßen, halten an und verlieren ihre Bewegung.
# Game panel
New game|Neues Spiel
Now playing: {0}|Aktuelles Spiel: {0}
Map|Karte
Players|Spieler
You|Du
Player {0}|Spieler {0}
Color of {0}|Farbe von {0}
Who plays {0}|Wer spielt {0}
Computer|Computer
Human|Mensch
Humans take turns at this screen, or you invite them under "Play online" after the start.|Menschen spielen abwechselnd an diesem Bildschirm, oder du lädst sie nach dem Start unter „Online spielen“ ein.
Play online|Online spielen
The browsers connect directly, without a game server. For that you exchange two texts with your friend, for example in a chat.|Die Browser verbinden sich direkt, ohne Spielserver. Dafür tauschst du mit deinem Mitspieler zwei Texte aus, zum Beispiel in einem Chat.
Over the internet|Über das Internet
A public server of Google (STUN) tells your browser its internet address; your friend learns that address, too.|Ein öffentlicher Server von Google (STUN) teilt deinem Browser seine Internetadresse mit; auch dein Mitspieler erfährt sie.
Works only when both are in the same network.|Klappt nur, wenn beide im selben Netzwerk sind.
Connected with the host.|Mit dem Gastgeber verbunden.
Not connected. Ask the host for a new invitation.|Nicht verbunden. Bitte den Gastgeber um eine neue Einladung.
Leave the online game|Online-Spiel verlassen
End the online game|Online-Spiel beenden
Invite into this game|In dieses Spiel einladen
Invite|Einladen
connected|verbunden
1. Send this link to your friend:|1. Schick diesen Link deinem Mitspieler:
2. Enter the reply you get back:|2. Trage die Antwort ein, die du zurückbekommst:
Connect|Verbinden
Copy|Kopieren
Copied|Kopiert
Join a game|Einem Spiel beitreten
Send this reply back to the host:|Schick diese Antwort an den Gastgeber zurück:
Keep this page open. The game appears as soon as the host has entered your reply.|Lass diese Seite offen. Das Spiel erscheint, sobald der Gastgeber deine Antwort eingetragen hat.
Invitation:|Einladung:
Answer the invitation|Einladung beantworten
Joining replaces the game you are playing here; save it first if you need it.|Beitreten ersetzt dein laufendes Spiel hier; speichere es vorher, wenn du es noch brauchst.
This code cannot be read. Copy it completely, without anything else.|Dieser Code ist nicht lesbar. Kopiere ihn vollständig und ohne anderen Text.
No connection: the networks do not let the two browsers reach each other, or the code is no longer valid.|Keine Verbindung: Die Netzwerke lassen die beiden Browser nicht zueinander, oder der Code gilt nicht mehr.
The connection was lost. The host can invite again; the game goes on where it was.|Die Verbindung ist abgebrochen. Der Gastgeber kann neu einladen; das Spiel geht dort weiter, wo es war.
The other player uses a different version of the game. Reload the page on both sides.|Der andere Spieler benutzt eine andere Version des Spiels. Ladet die Seite auf beiden Seiten neu.
{0} is playing…|{0} ist am Zug …
People of {0}|Volk von {0}
Random people|Zufälliges Volk
{0}; own unit: {1}|{0}; eigene Einheit: {1}
Difficulty|Schwierigkeit
Seed|Startzahl
random|zufällig
The same number gives the same map and the same dice|Dieselbe Zahl ergibt dieselbe Karte und dieselben Würfe
Start on an unexplored map|Mit unerforschter Karte beginnen
Discard the running game?|Laufendes Spiel verwerfen?
Start new game|Neues Spiel starten
Save and load ({0} {1})|Speichern und laden ({0} {1})
Cannot read saves: {0}|Spielstände sind nicht lesbar: {0}
Saved "{0}".|„{0}“ gespeichert.
Saving failed: {0}|Speichern fehlgeschlagen: {0}
Loaded "{0}".|„{0}“ geladen.
This browser blocks IndexedDB: saves are lost when the page reloads.|Dieser Browser blockiert IndexedDB: Spielstände gehen beim Neuladen verloren.
Save name|Name des Spielstands
Save|Speichern
Autosave – {0}|Automatisch – {0}
Turn {0} · {1} · {2}|Runde {0} · {1} · {2}
Turn {0} – {1}|Runde {0} – {1}
Load|Laden
Delete save|Spielstand löschen
Delete?|Löschen?
{0} is played by the AI|{0} wird vom Computer gespielt
Play by file|Spiel per Datei
Export the game after your turn and send the file to the other player; they import it and play their turn. Each side sees only its own view.|Exportiere das Spiel nach deinem Zug und schicke die Datei dem anderen Spieler; er importiert sie und macht seinen Zug. Jeder sieht nur seine eigene Sicht.
Export save file|Spielstand exportieren
Exported {0}.|{0} exportiert.
Import save file|Spielstand importieren
Imported {0}.|{0} importiert.
This save no longer exists.|Diesen Spielstand gibt es nicht mehr.
The save is damaged and cannot be loaded.|Der Spielstand ist beschädigt und kann nicht geladen werden.
The save was made with a newer version of the game (format {0}).|Der Spielstand stammt aus einer neueren Version des Spiels (Format {0}).
The save format {0} is no longer supported.|Das Speicherformat {0} wird nicht mehr unterstützt.
Settings|Einstellungen
Language|Sprache
Sound|Ton
Animations|Animationen
Ask before ending the turn while units have not moved|Vor dem Rundenende nachfragen, wenn Einheiten nicht bewegt wurden
Show first steps|Erste Schritte zeigen
Mods|Mods
The file is not valid JSON.|Die Datei ist kein gültiges JSON.
Active: {0}. A mod is a JSON file that adds or replaces rule data (see packages/data/mods).|Aktiv: {0}. Eine Mod ist eine JSON-Datei, die Regeldaten ergänzt oder ersetzt (siehe packages/data/mods).
Mod file|Mod-Datei
New game with {0}|Neues Spiel mit {0}
New game without mods|Neues Spiel ohne Mods
# Infrastructure and research
Depot ({0}, {1})|Depot ({0}, {1})
Infrastructure ({0} running)|Infrastruktur ({0} im Bau)
Railway {0} – {1}|Eisenbahn {0} – {1}
Cancel project|Projekt abbrechen
{0} Your railway carries supply along its whole length ({1} hexes).|{0} Deine Eisenbahn trägt Versorgung über ihre ganze Länge ({1} Felder).
{0} Your railway carries supply along its whole length ({1} hexes). Torn-up track is red on the map: pioneers repair it for free (R), a new project for gold.|{0} Deine Eisenbahn trägt Versorgung über ihre ganze Länge ({1} Felder). Zerstörtes Gleis ist auf der Karte rot: Pioniere reparieren es kostenlos (R), ein neues Projekt für Gold.
Joined to the capital: {0} (+{1} supply).|Mit der Hauptstadt verbunden: {0} (+{1} Versorgung).
No city is joined to the capital by rail.|Keine Stadt ist per Bahn mit der Hauptstadt verbunden.
From city|Von Stadt
To city or depot|Zu Stadt oder Depot
{0} new segments, {1} gold, about {2} {3}. Gold is paid as the track is laid; the project waits when the treasury is empty.|{0} neue Abschnitte, {1} Gold, etwa {2} {3}. Bezahlt wird, während das Gleis verlegt wird; ist die Kasse leer, wartet das Projekt.
Build railway|Eisenbahn bauen
Railways lead from a city to another of your cities or to a supply depot.|Eisenbahnen führen von einer Stadt zu einer anderen eigenen Stadt oder zu einem Versorgungsdepot.
{0} · {1} points per turn|{0} · {1} Punkte pro Runde
Nothing chosen. {0} points are waiting.|Nichts gewählt. {0} Punkte warten.
Goal: {0}|Ziel: {0}
Open the technology tree (T)|Technologiebaum öffnen (T)
{0} points per turn · {1} collected. Click a technology to research it; a later one becomes your goal.|{0} Punkte pro Runde · {1} gesammelt. Klicke eine Technologie an, um sie zu erforschen; eine spätere wird dein Ziel.
known|bekannt
in progress|in Arbeit
can be started|kann beginnen
needs others first|braucht erst andere
Wins the game|Gewinnt das Spiel
Point at a technology to see the properties of its units.|Zeige auf eine Technologie, um die Eigenschaften ihrer Einheiten zu sehen.
unlocks no units: {0}.|schaltet keine Einheiten frei: {0}.
unlocks no units: .|schaltet keine Einheiten frei.
# Statistics and victory
Citizens|Einwohner
Army strength|Heeresstärke
Technologies|Technologien
Statistics|Statistik
How the game went|So verlief das Spiel
There are no records for this game: it was too short or began in an older version.|Für dieses Spiel gibt es keine Aufzeichnungen: Es war zu kurz oder begann in einer älteren Version.
What to show|Was gezeigt wird
Show as chart|Als Diagramm zeigen
Show as table|Als Tabelle zeigen
Turn|Runde
{0} of every player by turn; arrow keys read out single turns|{0} aller Spieler nach Runden; die Pfeiltasten lesen einzelne Runden vor
Turn {0}|Runde {0}
Scientific victory: the space program succeeded after {0} turns.|Sieg der Wissenschaft: Das Raumfahrtprogramm war nach {0} Runden erfolgreich.
Cultural victory: the empire's culture outshines all others after {0} turns.|Sieg der Kultur: Nach {0} Runden überstrahlt die Kultur des Reiches alle anderen.
{0} wins!|{0} gewinnt!
{0} wins|{0} gewinnt
View map|Karte ansehen
# Terrain
Hover a tile to see details.|Zeige auf ein Feld, um Details zu sehen.
Nobody of yours has been here. A march into the unknown may end early where the terrain is hard.|Hier war noch keiner von euch. Ein Marsch ins Unbekannte kann früher enden, wo das Gelände schwierig ist.
{0} ★ capital|{0} ★ Hauptstadt
Size|Größe
Land of|Land von
Movement cost|Bewegungskosten
Defense bonus|Verteidigungsbonus
Cannot enter|Kein Zutritt für
(too few movement points)|(zu wenig Bewegungspunkte)
Sight|Sicht
+{0} for units standing here|+{0} für Einheiten auf diesem Feld
+{0} for units standing here; blocks the view and artillery fire behind it|+{0} für Einheiten auf diesem Feld; verdeckt Sicht und Artilleriefeuer dahinter
normal|normal
City beside it|Stadt daneben
(per turn, when a citizen works here)|(pro Runde, wenn ein Einwohner hier arbeitet)
Resource|Rohstoff
needed for {0}|nötig für {0}
+{0} stability in all cities|+{0} Stabilität in allen Städten
Fortification|Befestigung
level {0} (+{1}%)|Stufe {0} (+{1} %)
River|Fluss
{0} {1} (+{2} to cross)|{0} {1} (+{2} zum Überqueren)
Railway|Eisenbahn
torn up|zerstört
run by {0}|betrieben von {0}
not connected to a city|mit keiner Stadt verbunden
Column, row|Spalte, Reihe
Units|Einheiten
Space used: {0} / {1}|Belegter Platz: {0} / {1}
# Turn bar
Game over in turn {0}|Spielende in Runde {0}
You are defeated|Du bist besiegt
Game over after turn {0}|Spielende nach Runde {0}
{0} (AI) is playing…|{0} (Computer) ist am Zug …
Treasury and income per turn|Kasse und Einnahmen pro Runde
Supply|Versorgung
Supply your units need / your cities provide ({0} of it from cities joined to the capital by rail)|Versorgung, die deine Einheiten brauchen / deine Städte liefern (davon {0} aus Städten mit Bahnanschluss an die Hauptstadt)
Change the research (T)|Forschung ändern (T)
Research: {0}|Forschung: {0}
Resources: {0}|Rohstoffe: {0}
{0} builds nothing|{0} baut nichts
{0} is unstable|{0} ist instabil
{0} {1} not moved yet (marked on the map). End the turn anyway?|{0} {1} noch nicht bewegt (auf der Karte markiert). Runde trotzdem beenden?
{0} {1} not moved yet (marked on the map). Some decisions are still open. End the turn anyway?|{0} {1} noch nicht bewegt (auf der Karte markiert). Außerdem sind Entscheidungen offen. Runde trotzdem beenden?
Some decisions are still open. End the turn anyway?|Es sind noch Entscheidungen offen. Runde trotzdem beenden?
Select the next unit waiting for orders (N)|Nächste Einheit auswählen, die auf Befehle wartet (N)
Show unit|Einheit zeigen
Next unit ({0})|Nächste Einheit ({0})
End turn (Enter)|Runde beenden (Enter)
End anyway|Trotzdem beenden
End turn|Runde beenden
# Units
HP|LP
Order|Befehl
Holding position until moved or released|Hält Stellung, bis sie bewegt oder entlassen wird
Holding position until moved or released (bonus from next turn)|Hält Stellung, bis sie bewegt oder entlassen wird (Bonus ab nächster Runde)
· next round {0} ({1}/{2})|· nächste Runde {0} ({1}/{2})
· next round {0} ({1}/{2}, cut off)|· nächste Runde {0} ({1}/{2}, abgeschnitten)
· next round {0} ({1}/{2}, {3} from network)|· nächste Runde {0} ({1}/{2}, {3} vom Netz entfernt)
Class|Klasse
Ranged attack|Fernangriff
Range|Reichweite
Movement|Bewegung
Supply / turn|Versorgung / Runde
Experience|Erfahrung
, {0} more {1} to the next level|, noch {0} {1} bis zur nächsten Stufe
Unit|Einheit
Moves|Bewegung
Cost|Kosten
Particulars|Besonderheiten
strong against {0}|stark gegen {0}
weak against {0}|schwach gegen {0}
fires over {0} hexes|feuert über {0} Felder
costs the city {0} {1}|kostet die Stadt {0} {1}
builds fortifications|baut Befestigungen
builds supply depots|baut Versorgungsdepots
# Messages
{0} ran into hidden enemy units and stopped.|{0}: auf verborgene Feinde gestoßen und angehalten.
A unit|Eine Einheit
{0} did not get as far as planned: the unexplored land was harder to cross.|{0}: nicht so weit gekommen wie geplant, das unerforschte Land war schwieriger.
{0} promoted to {1}.|{0} befördert: {1}.
{0} founded {1}.|{0} hat {1} gegründet.
{0} built {1}.|{0} hat gebaut: {1}.
{0} finished {1}, but they wait until it has {2} citizens.|{0}: {1} fertig, aber sie warten, bis die Stadt {2} Einwohner hat.
{0} finished {1} but has no room (needs {2}, {3} free).|{0}: {1} fertig, aber kein Platz (braucht {2}, {3} frei).
{0} finished {1} but lacks {2}.|{0}: {1} fertig, aber es fehlt: {2}.
{0} completed {1}. Choose what it builds next.|{0} hat {1} fertiggestellt. Wähle, was als Nächstes gebaut wird.
{0} grew to size {1}.|{0} ist auf Größe {1} gewachsen.
Pioneers raised the fortification to level {0}.|Pioniere haben die Befestigung auf Stufe {0} ausgebaut.
Artillery shelled a fortification down to level {0}.|Artillerie hat eine Befestigung auf Stufe {0} zerschossen.
{0} built a supply depot.|{0} hat ein Versorgungsdepot gebaut.
A supply depot of {0} was destroyed.|Ein Versorgungsdepot von {0} wurde zerstört.
Track laid: {0} {1} for {2} gold.|Gleis verlegt: {0} {1} für {2} Gold.
{0} destroyed track near {1}.|{0} hat Gleise bei {1} zerstört.
{0} repaired track near {1}.|{0} hat Gleise bei {1} repariert.
A railway project waits for gold.|Ein Bahnprojekt wartet auf Gold.
A railway project is blocked by enemy units.|Ein Bahnprojekt wird von feindlichen Einheiten blockiert.
A railway project is complete.|Ein Bahnprojekt ist fertig.
A railway project was dropped: one of its ends is lost.|Ein Bahnprojekt wurde aufgegeben: Eines seiner Enden ist verloren.
{0} threatens to secede (crisis {1} of {2}); a garrison would prevent it.|{0} droht abzufallen (Krise {1} von {2}); eine Garnison würde es verhindern.
{0} seceded from {1} to {2}.|{0} ist von {1} zu {2} übergelaufen.
{0} completed the wonder {1}.|{0} hat das Wunder {1} vollendet.
{0} stops building {1}: it was completed elsewhere.|{0} stellt den Bau von {1} ein: Es wurde anderswo vollendet.
Historical event: {0}. {1} (until turn {2})|Historisches Ereignis: {0}. {1} (bis Runde {2})
{0} researched {1}.|{0} hat {1} erforscht.
{0} wins the game by {1}!|{0} gewinnt das Spiel durch {1}!
{0} offers {1} peace.|{0} bietet {1} Frieden an.
{0} offers {1} a research partnership.|{0} bietet {1} eine Forschungspartnerschaft an.
{0} accepts peace.|{0} nimmt den Frieden an.
{0} accepts the research partnership.|{0} nimmt die Forschungspartnerschaft an.
{0} declines peace.|{0} lehnt den Frieden ab.
{0} declines the research partnership.|{0} lehnt die Forschungspartnerschaft ab.
{0} declares war on {1}!|{0} erklärt {1} den Krieg!
{0} captured {1}, the capital of {2}.|{0} hat {1} erobert, die Hauptstadt von {2}.
{0} captured {1}.|{0} hat {1} erobert.
# Why an order is impossible
Unit no longer exists.|Die Einheit gibt es nicht mehr.
The game is over.|Das Spiel ist zu Ende.
This unit belongs to another player.|Diese Einheit gehört einem anderen Spieler.
Outside the map.|Außerhalb der Karte.
The unit is already here.|Die Einheit ist schon hier.
No path: enemy units block every route.|Kein Weg: Feindliche Einheiten versperren jede Route.
Too far: needs {0} MP, {1} left.|Zu weit: braucht {0} BP, {1} übrig.
Enemy units hold this hex.|Feindliche Einheiten halten dieses Feld.
Not enough space: needs {0}, {1} free.|Zu wenig Platz: braucht {0}, {1} frei.
Cannot attack your own units.|Eigene Einheiten kannst du nicht angreifen.
Target is not adjacent.|Das Ziel ist nicht benachbart.
This unit cannot attack.|Diese Einheit kann nicht angreifen.
No movement points left to attack.|Keine Bewegungspunkte mehr für einen Angriff.
No units selected.|Keine Einheiten ausgewählt.
Units of different players cannot move together.|Einheiten verschiedener Spieler können nicht gemeinsam ziehen.
City no longer exists.|Die Stadt gibt es nicht mehr.
This city belongs to another player.|Diese Stadt gehört einem anderen Spieler.
Unknown unit type "{0}".|Unbekannter Einheitentyp „{0}“.
Only settlers can found cities.|Nur Siedler können Städte gründen.
The city needs a name.|Die Stadt braucht einen Namen.
There is already a city here.|Hier steht schon eine Stadt.
Too close to another city: keep at least {0} hexes apart.|Zu nah an einer anderen Stadt: Halte mindestens {0} Felder Abstand.
Needs the technology {0}.|Braucht die Technologie {0}.
Unknown technology "{0}".|Unbekannte Technologie „{0}“.
This technology is already known.|Diese Technologie ist schon bekannt.
Research {0} first.|Erforsche zuerst {0}.
This unit has no ranged attack.|Diese Einheit hat keinen Fernangriff.
Out of range: {0} hexes, range {1}.|Außer Reichweite: {0} Felder, Reichweite {1}.
Only possible before the unit moves this turn.|Nur möglich, bevor sich die Einheit in dieser Runde bewegt.
No unit or city of yours sees the target.|Keine deiner Einheiten oder Städte sieht das Ziel.
No line of sight: mountains block the shot.|Keine Sichtlinie: Berge versperren den Schuss.
Only pioneers can build fortifications.|Nur Pioniere können Befestigungen bauen.
This hex is fully fortified.|Dieses Feld ist voll befestigt.
The unit is not holding its position.|Die Einheit hält keine Stellung.
The unit is already holding position.|Die Einheit hält schon Stellung.
There is no fortification to shell.|Hier gibt es keine Befestigung zu beschießen.
No enemy units on this hex.|Keine feindlichen Einheiten auf diesem Feld.
None of the selected units can strike this hex.|Keine der ausgewählten Einheiten kann dieses Feld angreifen.
Only pioneers can build supply depots.|Nur Pioniere können Versorgungsdepots bauen.
There is already a depot here.|Hier steht schon ein Depot.
The unit is not on a railway.|Die Einheit steht nicht an einer Eisenbahn.
This track is not connected to any of your cities.|Dieses Gleis ist mit keiner deiner Städte verbunden.
Only fighting units can destroy track.|Nur Kampfeinheiten können Gleise zerstören.
Only pioneers can repair track.|Nur Pioniere können Gleise reparieren.
There is no track here.|Hier liegt kein Gleis.
Track inside a city cannot be destroyed.|Gleise in einer Stadt können nicht zerstört werden.
The track here is intact.|Das Gleis hier ist unbeschädigt.
No connected track leads there.|Kein verbundenes Gleis führt dorthin.
Rail capacity exhausted: needs {0}, {1} left this turn.|Bahnkapazität erschöpft: braucht {0}, in dieser Runde sind {1} übrig.
The city is not building anything that could be bought.|Die Stadt baut nichts, was man kaufen könnte.
This land belongs to another player. Found cities on free land or inside your own borders.|Dieses Land gehört einem anderen Spieler. Gründe Städte auf freiem Land oder innerhalb deiner Grenzen.
The city needs {0} citizens for this: one leaves with the settlers.|Die Stadt braucht dafür {0} Einwohner: Einer zieht mit den Siedlern fort.
This city is already a province seat.|Diese Stadt ist schon ein Provinzsitz.
The capital is always an administrative center.|Die Hauptstadt ist immer ein Verwaltungssitz.
Not enough gold: costs {0}, you have {1}.|Zu wenig Gold: kostet {0}, du hast {1}.
Choose two different cities.|Wähle zwei verschiedene Städte.
No route: enemy units block every way.|Keine Strecke: Feindliche Einheiten versperren jeden Weg.
These cities are already connected by rail.|Diese Städte sind schon per Bahn verbunden.
At most {0} projects can run at the same time.|Höchstens {0} Projekte können gleichzeitig laufen.
This project no longer exists.|Dieses Projekt gibt es nicht mehr.
Missing resources: {0}.|Fehlende Rohstoffe: {0}.
Unknown government.|Unbekannte Regierung.
This government is already in place.|Diese Regierung ist schon eingeführt.
This wonder has already been built.|Dieses Wunder wurde schon gebaut.
This building already stands in the city.|Dieses Gebäude steht schon in der Stadt.
You are at peace with this player.|Mit diesem Spieler hast du Frieden.
This player is no longer in the game.|Dieser Spieler ist nicht mehr im Spiel.
That is you.|Das bist du selbst.
You are already at peace.|Ihr habt schon Frieden.
You are already at war.|Ihr seid schon im Krieg.
Only possible in peacetime.|Nur im Frieden möglich.
You are already research partners.|Ihr seid schon Forschungspartner.
There is no such proposal.|Dieses Angebot gibt es nicht.
This proposal is still waiting for an answer.|Dieses Angebot wartet noch auf eine Antwort.
The peace is too recent: wait {0} more {1}.|Der Frieden ist zu frisch: Warte noch {0} {1}.
This offer was turned down recently: wait {0} more {1}.|Dieses Angebot wurde kürzlich abgelehnt: Warte noch {0} {1}.
Not enough space for the group: needs {0}, {1} free.|Zu wenig Platz für die Gruppe: braucht {0}, {1} frei.
# Editor
Back to the game|Zurück zum Spiel
Tool|Werkzeug
terrain|Gelände
resource|Rohstoff
Owner|Besitzer
Unit type|Einheitentyp
Left click applies the tool (cities toggle; the first city of a side is its capital). Right click removes the last unit placed on a hex.|Linksklick wendet das Werkzeug an (Städte setzen oder entfernen; die erste Stadt einer Seite ist ihre Hauptstadt). Rechtsklick entfernt die letzte Einheit auf einem Feld.
Check|Prüfung
The scenario is valid.|Das Szenario ist gültig.
Play against the AI|Gegen den Computer spielen
Hide JSON|JSON ausblenden
Export JSON|JSON exportieren
New map|Neue Karte
Width|Breite
Height|Höhe
Blank map|Leere Karte
Found your capital|Gründe deine Hauptstadt
Your people start with one group of settlers (covered wagon). Select it and press B to found a city where it stands. Forest and plains around it let a city grow.|Dein Volk beginnt mit einem Siedlertrupp (Planwagen). Wähle ihn aus und drücke B, um dort, wo er steht, eine Stadt zu gründen. Wald und Ebenen ringsum lassen eine Stadt wachsen.
size {0#} in {1#} {2}|Größe {0} in {1} {2}
needs size {0#}, but the city does not grow|braucht Größe {0}, aber die Stadt wächst nicht
needs size {0#}, reached in {1#} {2}|braucht Größe {0}, erreicht in {1} {2}
needs size {0#}|braucht Größe {0}
waits|wartet
Each citizen works one hex near the city ({0}) and eats {1} food|Jeder Einwohner bearbeitet ein Feld bei der Stadt ({0}) und isst {1} Nahrung
From size {0#} on, citizens also work fields {1#} hexes away.|Ab Größe {0} bearbeiten die Einwohner auch Felder, die {1} Felder entfernt sind.
A new city has one citizen and grows to {0}. Every citizen works one hex beside the city, from size {1} on also those behind them, the best first: forest gives production and food, hills and mountains only production, plains the most food. Citizens eat, and what is left over brings the next one. Settlers take a citizen with them. A city does not grow while enemies stand beside it, and it loses a citizen when it is captured. Select a city to see the hexes it works.|Eine neue Stadt hat einen Einwohner und wächst bis Größe {0}. Jeder Einwohner bearbeitet ein Nachbarfeld, ab Größe {1} auch eines dahinter, das beste zuerst: Wald gibt Produktion und Nahrung, Hügel und Gebirge nur Produktion, Ebene die meiste Nahrung. Einwohner essen, und der Überschuss bringt den nächsten. Siedler nehmen einen Einwohner mit. Eine Stadt wächst nicht, solange Feinde neben ihr stehen, und verliert bei einer Eroberung einen Einwohner. Wähle eine Stadt aus, um ihre bearbeiteten Felder zu sehen.
Green bar below your cities: food collected for the next citizen, with the turns until the city grows. Settlers need a city of size 2.|Grüner Balken unter deinen Städten: gesammelte Nahrung für den nächsten Einwohner und die Runden, bis die Stadt wächst. Siedler brauchen eine Stadt der Größe 2.
Agriculture|Ackerbau
Archery|Bogenschießen
Mysticism|Mystik
Masonry|Mauerwerk
Pottery|Töpferei
Bronze Working|Bronzeverarbeitung
Writing|Schrift
Sailing|Segelschifffahrt
Iron Working|Eisenverarbeitung
Currency|Währung
Mathematics|Mathematik
Philosophy|Philosophie
Feudalism|Feudalismus
Chivalry|Rittertum
Machinery|Mechanik
Guilds|Zünfte
Theology|Theologie
Education|Bildung
Gunpowder|Schießpulver
Printing Press|Buchdruck
Navigation|Navigation
Metallurgy|Metallurgie
Rifling|Gewehrläufe
Cavalry Tactics|Kavallerietaktik
Medicine|Medizin
Electricity|Elektrizität
Steel Ships|Stahlschiffe
Computers|Computer
Nuclear Power|Kernkraft
Warriors|Krieger
Archers|Bogenschützen
Spearmen|Speerkämpfer
Swordsmen|Schwertkämpfer
Horsemen|Reiter
Catapult|Katapult
Galley|Galeere
Pikemen|Pikeniere
Crossbowmen|Armbrustschützen
Knights|Ritter
Musketeers|Musketiere
Cannon|Kanone
Frigate|Fregatte
Temple|Tempel
Aqueduct|Aquädukt
Workshop|Werkstatt
University|Universität
Bank|Bank
Hospital|Krankenhaus
Power Plant|Kraftwerk
Laboratory|Forschungslabor
Stone Circle|Steinkreis
Great Pyramids|Große Pyramiden
Great Cathedral|Große Kathedrale
Observatory|Sternwarte
Stone Age|Steinzeit
Antiquity|Antike
Middle Ages|Mittelalter
Renaissance|Renaissance
Space Age|Raumfahrtzeitalter
A new age begins|Ein neues Zeitalter beginnt
{0} enters a new age|{0} betritt ein neues Zeitalter
{0} enters a new age: {1}.|{0} betritt ein neues Zeitalter: {1}.
What this age can bring|Was dieses Zeitalter bringen kann
Continue|Weiter
Your people settle down and light the first fires.|Dein Volk wird sesshaft und entzündet die ersten Feuer.
Bronze and writing turn villages into cities. Trade, walls and disciplined troops follow.|Bronze und Schrift machen aus Dörfern Städte. Handel, Mauern und geordnete Truppen folgen.
Castles and knights rule the land, guilds and monasteries keep its knowledge.|Burgen und Ritter beherrschen das Land, Zünfte und Klöster hüten sein Wissen.
Gunpowder ends the time of the knights. Printed books carry new ideas from city to city.|Das Schießpulver beendet die Zeit der Ritter. Gedruckte Bücher tragen neue Ideen von Stadt zu Stadt.
Steam and steel: factories smoke, and railways join your cities.|Dampf und Stahl: Fabriken rauchen, und Eisenbahnen verbinden deine Städte.
Engines and electric light. Tanks roll, aircraft take off, and radio waves cross the front.|Motoren und elektrisches Licht. Panzer rollen, Flugzeuge steigen auf, und Funkwellen überqueren die Front.
Computers and nuclear power open the way to the stars.|Computer und Kernkraft öffnen den Weg zu den Sternen.
{0} became {1} for {2#} gold.|{0} wurde für {2} Gold zu {1}.
{0} governs from {1} now, the new capital.|{0} regiert jetzt von {1} aus, der neuen Hauptstadt.
{0} has no city left and is defeated.|{0} hat keine Stadt mehr und ist besiegt.
Upgrade to {0} ({1#} gold)|Aufrüsten zu {0} ({1} Gold)
Upgrade an outdated unit in one of your cities|Veraltete Einheit in einer deiner Städte aufrüsten
Outdated: your cities build its successor instead.|Veraltet: Deine Städte bauen stattdessen den Nachfolger.
There is no better unit you could turn it into yet.|Es gibt noch keine bessere Einheit, zu der du sie aufrüsten könntest.
Units are upgraded in your own cities.|Einheiten werden in deinen eigenen Städten aufgerüstet.
New railways need the technology {0}.|Neue Eisenbahnen brauchen die Technologie {0}.
allows the wonder {0}|erlaubt das Wunder {0}
allows the government {0}|erlaubt die Regierungsform {0}
allows railways between your cities|erlaubt Eisenbahnen zwischen deinen Städten
railways|Eisenbahnen
spears and pikes|Speere und Piken
archers|Schützen
Held by {0} (capital)|Gehört {0} (Hauptstadt)
Press T for the technology tree and pick one. You begin in the Stone Age; research leads your people through the ages up to space travel.|Öffne mit T den Technologiebaum und wähle eine Technologie. Du beginnst in der Steinzeit; die Forschung führt dein Volk durch die Zeitalter bis zur Raumfahrt.
Right-click a city and choose. At first only warriors and settlers are available; research unlocks the rest.|Klicke mit rechts auf eine Stadt und wähle. Anfangs gibt es nur Krieger und Siedler; den Rest schaltet Forschung frei.
That is all you need. Take all enemy cities to win, or be the first to reach space.|Mehr brauchst du nicht. Erobere alle feindlichen Städte oder erreiche als Erster den Weltraum, um zu gewinnen.
Take every enemy city, be the first to research the Space Program, or collect {0} culture. A city is captured when a unit ends its move in it. Whoever loses the capital (★) governs from the largest city left, which becomes less loyal.|Erobere alle feindlichen Städte, erforsche als Erster die Raumfahrt oder sammle {0} Kultur. Eine Stadt ist erobert, wenn eine Einheit ihren Zug darin beendet. Wer die Hauptstadt (★) verliert, regiert von der größten verbliebenen Stadt aus, die dabei an Treue verliert.
The ages|Die Zeitalter
Your people begin in the Stone Age. The first technology of a new age opens it: cities change their looks, and new units, buildings and wonders come within reach. Once a better unit is available, cities build it instead of the old one, and your old units can be upgraded for gold in a city (U).|Dein Volk beginnt in der Steinzeit. Die erste Technologie eines neuen Zeitalters öffnet es: Städte verändern ihr Aussehen, und neue Einheiten, Gebäude und Wunder rücken in Reichweite. Sobald es eine bessere Einheit gibt, bauen Städte sie statt der alten, und deine alten Einheiten kannst du in einer Stadt für Gold aufrüsten (U).
Victory by conquest: no enemy city is left after {0} turns.|Sieg durch Eroberung: Nach {0} Runden ist keine feindliche Stadt mehr übrig.
Your last city fell in turn {0}. The others fight on without you.|Deine letzte Stadt fiel in Runde {0}. Die anderen kämpfen ohne dich weiter.
Research:|Forschung:
besieged|belagert
does not grow|wächst nicht
no food to spare|keine Nahrung übrig
allows {0}|erlaubt {0}
· no special effects|· keine besonderen Wirkungen
(for ships; land units need one to cross)|(für Schiffe; Landeinheiten brauchen eines zum Übersetzen)
Land units cross water aboard ships, which come with Sailing. Move a unit from the shore onto the ship's hex, or let it board in a harbor (E); going aboard costs {0} movement points. Then move the ship: its passengers travel along, safe until the ship is sunk. Beside the coast, select the passengers and move them ashore. In your harbors they leave the ship by themselves. Larger ships carry more.|Landeinheiten überqueren Wasser an Bord von Schiffen, die es mit der Segelschifffahrt gibt. Bewege eine Einheit vom Ufer auf das Feld des Schiffs oder lass sie im Hafen einsteigen (E); das kostet {0} Bewegungspunkte. Bewege dann das Schiff: Die Passagiere fahren mit und sind sicher, bis das Schiff versenkt wird. Wähle sie neben der Küste aus und bewege sie an Land. In deinen Häfen steigen sie von selbst aus. Größere Schiffe tragen mehr.
Harbors in cities on the coast build ships; artillery and aircraft reach ships as well. Aircraft start from airfields, strike without moving and fly over everything; only enemy fighters near the target can hit them. Ships and aircraft cannot take cities.|Häfen in Küstenstädten bauen Schiffe; auch Artillerie und Flugzeuge erreichen Schiffe. Flugzeuge starten von Flugplätzen, greifen an, ohne sich zu bewegen, und fliegen über alles hinweg; nur feindliche Jagdflugzeuge nahe dem Ziel können sie treffen. Schiffe und Flugzeuge können keine Städte einnehmen.
Go aboard a ship in the harbor, or leave it|Im Hafen auf ein Schiff steigen oder es verlassen
Go aboard the ship|An Bord gehen
Leave the ship|Von Bord gehen
Take aboard: {0}|An Bord nehmen: {0}
Aboard|An Bord
Cargo|Ladung
{0#} of {1#} space|{0} von {1} Platz
carries land units ({0#} space)|trägt Landeinheiten ({0} Platz)
Land units need a ship with room to cross water.|Landeinheiten brauchen ein Schiff mit freiem Platz, um Wasser zu überqueren.
No room aboard: needs {0#}, {1#} free.|Kein Platz an Bord: braucht {0}, {1} frei.
Only land units travel aboard ships.|Nur Landeinheiten reisen auf Schiffen.
This unit is aboard already.|Diese Einheit ist schon an Bord.
This unit is not aboard a ship in a harbor.|Diese Einheit ist nicht an Bord eines Schiffs im Hafen.
The target is aboard a ship: attack the ship.|Das Ziel ist an Bord eines Schiffs: Greife das Schiff an.
{0} of {1} went down with their ship.|{0} von {1} ist mit dem Schiff untergegangen.
`);
