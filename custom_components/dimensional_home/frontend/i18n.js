const KEY = 'dimensional-home-language';
let sessionLanguage;
const DE = new Map(
  `Language|Sprache
Follow editor language|Sprache des Editors verwenden
Projects|Projekte
Saved projects|Gespeicherte Projekte
Project & floors|Projekt und Etagen
Project name|Projektname
Layers|Ebenen
Walls & openings|Wände und Öffnungen
Floor|Etage
Name|Name
Elevation (m)|Höhe (m)
+ Add floor|+ Etage hinzufügen
Area shape|Bereichsform
Rectangle|Rechteck
Polygon|Polygon
Wall type|Wandtyp
Solid|Massiv
Glass|Glas
View|Ansicht
Floor plan · m|Grundriss · m
3D · Floor|3D · Etage
Properties|Eigenschaften
Grid|Raster
Snap interval|Rasterabstand
Project history|Projektverlauf
Loading home…|Haus wird geladen…
Dashboard preview|Dashboard-Vorschau
Live states · Device controls are disabled in preview|Live-Status · Gerätebedienung in der Vorschau deaktiviert
Furniture catalog|Möbelkatalog
Category|Kategorie
All categories|Alle Kategorien
Fixture model|Leuchtenmodell
Choose an entity and click where to place it.|Wähle eine Entität und klicke auf die gewünschte Position.
Click the floor plan or the 3D view to place the model.|Klicke zum Platzieren in den Grundriss oder in die 3D-Ansicht.
Roof|Dach
Drag a corner to reshape this area. Drag the area to move it.|Ziehe eine Ecke, um den Bereich zu ändern. Ziehe den Bereich zum Verschieben.
Corner coordinates|Eckkoordinaten
Select|Auswählen
Pan|Verschieben
Wall|Wand
Room|Raum
Door|Tür
Window|Fenster
Sliding door|Schiebetür
Stairs|Treppe
Measure|Messen
Draw roof|Dach zeichnen
Furniture|Möbel
Device|Gerät
Weather forecast|Wettervorhersage
Rain contact|Regensensor
Wind speed|Windgeschwindigkeit
Wind direction|Windrichtung
Temperature|Temperatur
Humidity|Luftfeuchtigkeit
Light fixture|Leuchte
Weather station|Wetterstation
Indoor area|Innenbereich
Outdoor area|Außenbereich
Area|Bereich
Areas|Bereiche
Opening|Öffnung
Wood|Holz
Tile|Fliesen
Stone|Stein
Concrete|Beton
Matte|Matt
Fabric|Stoff
Metal|Metall
Built-in|Integriert
Pan mode.|Verschiebemodus.
Home Assistant menu|Home-Assistant-Menü
New project|Neues Projekt
Import|Importieren
Export|Exportieren
Undo|Rückgängig
Redo|Wiederholen
Preview|Vorschau
Save project|Projekt speichern
Editing tools|Bearbeitungswerkzeuge
View controls|Ansichtswerkzeuge
Finish polygon|Polygon abschließen
Outdoor editing|Außenbereich bearbeiten
Split|Geteilt
Fit|Einpassen
Reload saved project|Gespeichertes Projekt neu laden
Restore previous save|Vorherigen Stand wiederherstellen
Repair geometry…|Geometrie reparieren…
Close|Schließen
Search furniture|Möbel suchen
Furniture category|Möbelkategorie
Import project|Projekt importieren
Project JSON|Projekt-JSON
Repair JSON|Reparatur-JSON
Replace the open project|Geöffnetes Projekt ersetzen
Previous revision restored.|Vorheriger Stand wiederhergestellt.
Saved home loaded.|Gespeichertes Haus geladen.
Draw a room or import your home.|Zeichne einen Raum oder importiere dein Haus.
Click two points to measure the distance.|Klicke auf zwei Punkte, um den Abstand zu messen.
Select an object or drag an area outline.|Wähle ein Objekt oder ziehe den Umriss eines Bereichs.
Drag a room or area to move it in the floor plan.|Ziehe einen Raum oder Bereich, um ihn im Grundriss zu verschieben.
The room is outside the allowed coordinates.|Der Raum liegt außerhalb der zulässigen Koordinaten.
The room move would put the floor outside the allowed dimensions.|Durch das Verschieben würde das Geschoss die zulässigen Abmessungen überschreiten.
Drag the floor plan to pan.|Ziehe den Grundriss zum Verschieben.
Click the corners, then click the first corner or Finish polygon.|Klicke auf die Ecken und dann erneut auf die erste Ecke oder auf „Polygon abschließen“.
Pick two points on the floor plan.|Wähle zwei Punkte im Grundriss.
Choose an entity, then click where to place it.|Wähle eine Entität und klicke zum Platzieren.
Click a position on the floor plan or in 3D.|Klicke auf eine Position im Grundriss oder in 3D.
Polygon area created.|Polygonbereich erstellt.
Home Assistant area link removed from this plan.|Die Verknüpfung zum Home-Assistant-Bereich wurde entfernt.
Name the area before creating it in Home Assistant.|Gib dem Bereich einen Namen, bevor du ihn in Home Assistant anlegst.
Discard the unsaved draft?|Ungespeicherten Entwurf verwerfen?
Draft and entity links exported.|Entwurf und Entitätsverknüpfungen exportiert.
Furniture duplicated.|Möbelstück dupliziert.
Remove the openings on this wall first.|Entferne zuerst die Öffnungen in dieser Wand.
Repair current project|Aktuelles Projekt reparieren
Import a project or repair file|Projekt- oder Reparaturdatei importieren
Choose the repair JSON made for this house. Review the draft before applying.|Wähle die Reparaturdatei für dieses Haus. Prüfe den Entwurf vor dem Speichern.
Choose a valid JSON house export or geometry repair file.|Wähle einen gültigen JSON-Export oder eine Geometrie-Reparaturdatei.
The JSON file is larger than 2 MB.|Die JSON-Datei ist größer als 2 MB.
Invalid dimension.|Ungültiges Maß.
Invalid roof dimensions.|Ungültige Dachmaße.
Invalid roof size.|Ungültige Dachgröße.
Invalid room dimension.|Ungültiges Raummaß.
Stairs must be at least 0.5 m wide and deep.|Treppen müssen mindestens 0,5 m breit und tief sein.
Pick the second measurement point.|Wähle den zweiten Messpunkt.
Choose the end point.|Wähle den Endpunkt.
Pick the opposite corner of the roof.|Wähle die gegenüberliegende Dachecke.
Pick the second point.|Wähle den zweiten Punkt.
Area created.|Bereich erstellt.
Room created.|Raum erstellt.
Wall added.|Wand hinzugefügt.
The layer is hidden or locked.|Die Ebene ist ausgeblendet oder gesperrt.
Select a Home Assistant light.|Wähle eine Leuchte aus Home Assistant.
Add…|Hinzufügen…
Structure|Gebäude
Contents|Einrichtung
Exterior|Außenbereich
Unsaved project|Ungespeichertes Projekt
Unsaved changes|Ungespeicherte Änderungen
Search name or entity ID|Name oder Entitäts-ID suchen
Home Assistant entity|Home-Assistant-Entität
Clear link|Verknüpfung entfernen
No matching entities|Keine passenden Entitäten
Type|Typ
Flat|Flachdach
Shed|Pultdach
Gable|Satteldach
Width (m)|Breite (m)
Depth (m)|Tiefe (m)
Center X (m)|Mitte X (m)
Center Z (m)|Mitte Z (m)
Eave height (m)|Traufhöhe (m)
Base height (m)|Basishöhe (m)
Pitch (%)|Neigung (%)
Overhang (m)|Überstand (m)
Roof color|Dachfarbe
Redraw footprint|Umriss neu zeichnen
Draw footprint|Umriss zeichnen
Remove roof|Dach entfernen
Add roof|Dach hinzufügen
End X|Ende X
End Z|Ende Z
Height (m)|Höhe (m)
Level (m)|Niveau (m)
End level (m)|Endniveau (m)
Bottom (m)|Unterkante (m)
Top (m)|Oberkante (m)
End top (m)|Oberkante am Ende (m)
Collectors|Kollektoren
Panel length (m)|Modullänge (m)
Height offset (m)|Höhenversatz (m)
Length (m)|Länge (m)
Tilt (°)|Neigung (°)
Rotation (°)|Drehung (°)
Rotation °|Drehung °
Mount offset (m)|Montageversatz (m)
Mount|Montage
Surface|Oberfläche
Power or temperature sensor|Leistungs- oder Temperatursensor
Solar collector bank|Solarthermie-Kollektoren
Delete|Löschen
Home Assistant area|Home-Assistant-Bereich
Create HA area|HA-Bereich erstellen
Unlink HA area|HA-Bereich trennen
Start X|Start X
Start Z|Start Z
Cutaway height|Schnitthöhe
Thickness|Dicke
Wall color|Wandfarbe
Width|Breite
Depth|Tiefe
Flooring|Bodenbelag
Floor color|Bodenfarbe
Distance from wall start|Abstand vom Wandanfang
Height|Höhe
Sill height|Brüstungshöhe
Door or window contact|Tür- oder Fensterkontakt
Blind|Rollladen
Rise|Steighöhe
Color|Farbe
Finish|Oberfläche
Linked entity|Verknüpfte Entität
Station height (m)|Stationshöhe (m)
Mounting height|Montagehöhe
Height above floor (m)|Höhe über dem Boden (m)
Put on the furniture below|Auf das Möbel darunter stellen
Place it on top of the furniture under its position|Stellt es auf das Möbel unter seiner Position
There is no furniture below this object.|Unter diesem Objekt steht kein Möbel.
Placed on the furniture below.|Auf das Möbel darunter gestellt.
Enter a height between -10 m and 50 m.|Gib eine Höhe zwischen -10 m und 50 m ein.
Invalid height above the floor.|Ungültige Höhe über dem Boden.
Duplicate|Duplizieren
Tree|Baum
Shrub|Strauch
Fence|Zaun
Railing|Geländer
Retaining wall|Stützmauer
Solar thermal|Solarthermie
Photovoltaic panel|Photovoltaikmodul
Pendant lamp|Pendelleuchte
Ceiling light|Deckenleuchte
Floor lamp|Stehleuchte
Light source only|Nur Lichtquelle
At a glance|Im Blick
Find a device|Gerät suchen
House check|Hauscheck
Events|Ereignisse
Your interactive house view|Deine interaktive Hausansicht
Model & bindings|Modell und Verknüpfungen
Your home|Dein Haus
Your house|Dein Haus
Home|Haus
House|Haus
Drag to orbit · Scroll to zoom|Ziehen zum Drehen · Scrollen zum Zoomen
Loading house model…|Hausmodell wird geladen…
Reset view|Ansicht zurücksetzen
Top view|Draufsicht
Save as start view|Als Startansicht speichern
Use automatic view|Automatische Ansicht verwenden
Start view saved. Everyone who opens this house starts here.|Startansicht gespeichert. Alle, die dieses Haus öffnen, starten hier.
Automatic start view restored.|Automatische Startansicht wiederhergestellt.
The start view could not be saved.|Die Startansicht konnte nicht gespeichert werden.
Toggle room labels|Raumnamen ein- oder ausblenden
Room names|Raumnamen
Area navigation|Bereichsnavigation
Select a floor to look inside|Wähle eine Etage für die Detailansicht
Lights|Lichter
Contacts|Kontakte
Blinds|Rollläden
Covers|Abdeckungen
Cover position|Position der Abdeckung
Devices|Geräte
Open while heating|Offen während des Heizens
Recent events|Letzte Ereignisse
No rooms are heating with an open contact.|Kein Raum heizt bei offenem Fenster oder offener Tür.
No timestamped events yet.|Noch keine Ereignisse mit Zeitstempel.
All floors · Select a device to locate it|Alle Etagen · Wähle ein Gerät, um es zu finden
Open doors and windows|Offene Türen und Fenster
Lights on|Lichter an
Active heating|Aktive Heizung
Ventilation and heating|Lüften und Heizen
No matching linked devices.|Keine passenden verknüpften Geräte.
No open contacts reported.|Keine offenen Kontakte gemeldet.
No lights are on.|Alle Lichter sind aus.
No active heating reported.|Keine aktive Heizung gemeldet.
Search linked devices|Verknüpfte Geräte suchen
Name, room, or entity ID|Name, Raum oder Entitäts-ID
Demo · Sample data|Demo · Beispieldaten
Connected to Home Assistant|Mit Home Assistant verbunden
Disconnected|Getrennt
Heating state unknown|Heizstatus unbekannt
Heating idle|Heizung ruht
Alarm disarmed|Alarm unscharf
Alarm armed · Home|Alarm scharf · Anwesend
Alarm armed · Away|Alarm scharf · Abwesend
Alarm armed · Night|Alarm scharf · Nacht
Alarm armed · Vacation|Alarm scharf · Urlaub
Alarm armed|Alarm scharf
Alarm triggered|Alarm ausgelöst
Alarm pending|Alarm wartet
Arming alarm|Alarm wird scharfgeschaltet
Disarming alarm|Alarm wird unscharfgeschaltet
Alarm unavailable|Alarm nicht verfügbar
Alarm unknown|Alarmstatus unbekannt
Alarm system|Alarmanlage
Rain|Regen
Rain unknown|Regenstatus unbekannt
Dry|Trocken
Wind|Wind
Time|Uhrzeit
Daylight|Tageslicht
Day|Tag
Night|Nacht
Twilight|Dämmerung
Manual|Manuell
Selected time|Gewählte Uhrzeit
Sun position|Sonnenstand
Based on local time|Nach Ortszeit
Manually selected|Manuell gewählt
Based on selected time|Nach gewählter Uhrzeit
Based on sun position|Nach Sonnenstand
Effects paused|Effekte pausiert
Reduced effects|Reduzierte Effekte
Adjusted for smoother interaction|Für eine flüssigere Bedienung angepasst
Credits|Mitwirkende
Outside the house|Außerhalb des Hauses
Your house model|Dein Hausmodell
No linked devices.|Keine verknüpften Geräte.
No entities are linked to this room.|Dieser Raum hat keine verknüpften Entitäten.
Device controls are available on the dashboard after applying the draft.|Nach dem Speichern kannst du Geräte im Dashboard steuern.
Loading light controls…|Lichtsteuerung wird geladen…
Open in Home Assistant|In Home Assistant öffnen
Close details|Details schließen
Choose time|Uhrzeit wählen
Garage door|Garagentor
Linked controls|Verknüpfte Steuerungen
Windows and doors|Fenster und Türen
Heating|Heizung
Whole house|Gesamtes Haus
Turn off|Ausschalten
Turn on|Einschalten
Brightness|Helligkeit
Light color|Lichtfarbe
Open|Öffnen
Stop|Stopp
Unknown|Unbekannt
Blind position|Rollladenposition
Target temperature|Solltemperatur
Mode|Modus
Operating mode|Betriebsmodus
Cooling|Kühlen
Shades|Beschattung
In Home Assistant|In Home Assistant
Open details|Details öffnen
On|An
Off|Aus
Closed|Geschlossen
Unavailable|Nicht verfügbar
Show card details|Kartendetails anzeigen
Open Home Assistant details|Home-Assistant-Details öffnen
Do nothing|Nichts tun
Toggle on/off|Ein- oder ausschalten
Selected floor view|Ansicht der gewählten Etage
Inside|Innen
Outside|Außen
Weather|Wetter
Fog|Nebel
Windy|Windig
Hail|Hagel
Thunderstorms|Gewitter
Weather appearance|Wetterdarstellung
Weather entity|Wetter-Entität
Floor shortcut on the dashboard house view. Drag to place it.|Etagen-Kürzel in der Hausansicht des Dashboards. Zum Platzieren ziehen.
Floor shortcut placed.|Etagen-Kürzel platziert.
Drag the floor shortcut to place it on the dashboard house view.|Ziehe das Etagen-Kürzel, um es in der Hausansicht des Dashboards zu platzieren.
Name placed. The dashboard shows it here.|Name platziert. Das Dashboard zeigt ihn an dieser Stelle.
Delete this floor?|Diese Etage löschen?
You can undo this until you leave the editor.|Du kannst das rückgängig machen, solange der Editor geöffnet ist.
Floor deleted.|Etage gelöscht.
A house needs at least one floor.|Ein Haus braucht mindestens eine Etage.
This floor no longer exists.|Diese Etage gibt es nicht mehr.
Show name on the dashboard|Namen im Dashboard anzeigen
Reset name position|Namensposition zurücksetzen
Drag the yellow dot above the name on the plan to place the name on the dashboard. Double-click a room or area to rename it.|Ziehe den gelben Punkt über dem Namen im Grundriss, um den Namen im Dashboard zu platzieren. Doppelklicke auf einen Raum oder Bereich, um ihn umzubenennen.
Drag to place the name on the dashboard.|Ziehen, um den Namen im Dashboard zu platzieren.
Drag the room to move it. Drag a corner or side handle to resize it. Its walls follow.|Ziehe den Raum, um ihn zu verschieben. Ziehe an einer Ecke oder Seite, um seine Größe zu ändern. Die Wände passen sich an.
Floor shortcut|Etagen-Kürzel
Shown on the dashboard house view. Drag the round badge on the plan to place it.|Erscheint in der Hausansicht des Dashboards. Ziehe das runde Symbol im Grundriss, um es zu platzieren.
Reset shortcut position|Kürzel-Position zurücksetzen
Delete floor|Etage löschen
Invalid name position.|Ungültige Namensposition.
Invalid floor shortcut.|Ungültiges Etagen-Kürzel.
Invalid room outline.|Ungültiger Raumumriss.
Move the door or window at this room corner first.|Verschiebe zuerst die Tür oder das Fenster an dieser Raumecke.
A door or window would no longer fit in its wall.|Eine Tür oder ein Fenster würde nicht mehr in die Wand passen.
A door or window is in the way of this change.|Eine Tür oder ein Fenster steht dieser Änderung im Weg.
The wall is too short.|Die Wand ist zu kurz.
A room must be at least 0.5 m wide and deep.|Ein Raum muss mindestens 0,5 m breit und tief sein.
Exceptional weather|Außergewöhnliches Wetter
No weather entity found.|Keine Wetter-Entität gefunden.
Automatic|Automatisch
Clear|Klar
Cloudy|Bewölkt
Partly cloudy|Teilweise bewölkt
Snow|Schnee
Starting view|Startansicht
Single floor|Einzelne Etage
Starting floor|Startetage
Height (e.g. 760px or calc(100dvh - 56px))|Höhe (z. B. 760px oder calc(100dvh - 56px))
Animation quality|Animationsqualität
Low|Niedrig
High|Hoch
Area buttons above the model|Bereichsschaltflächen über dem Modell
Area names on the model|Bereichsnamen am Modell
Room names on the model|Raumnamen am Modell
Area button text size (px)|Schriftgröße der Bereichsschaltflächen (px)
Area and room label text size (px)|Schriftgröße der Bereichs- und Raumnamen (px)
3D floor button text size (px)|Schriftgröße der 3D-Etagenschaltflächen (px)
Status summary|Statusübersicht
Inside / outside buttons|Innen-/Außen-Schaltflächen
Light buttons · Tap|Lichter · Tippen
Light buttons · Hold|Lichter · Halten
Switch buttons · Tap|Schalter · Tippen
Switch buttons · Hold|Schalter · Halten
Other device buttons · Tap|Weitere Geräte · Tippen
Other device buttons · Hold|Weitere Geräte · Halten
Example house|Beispielhaus
House starting floor|Startetage des Hauses
Floor view|Etagenansicht
Demo House|Beispielhaus
Ground floor|Erdgeschoss
First floor|Obergeschoss
Living room|Wohnzimmer
Bedroom|Schlafzimmer
Terrace|Terrasse
Loading selected project…|Gewähltes Haus wird geladen…
This house is unavailable. Choose a saved house in card settings.|Dieses Haus ist nicht verfügbar. Wähle ein gespeichertes Haus in den Karteneinstellungen.
The example house could not be loaded.|Das Beispielhaus konnte nicht geladen werden.
The integration could not be loaded.|Die Integration konnte nicht geladen werden.
The home could not be loaded.|Das Haus konnte nicht geladen werden.
Discard the unsaved draft?|Ungespeicherten Entwurf verwerfen?
Operate the garage door now?|Garagentor jetzt betätigen?`
    .split('\n')
    .map((row) => row.split('|')),
);
for (const row of 'Publish|Veröffentlichen\nSet up from Home Assistant|Aus Home Assistant einrichten\nDraft|Entwurf\nDraft saved|Entwurf gespeichert\nSaving draft…|Entwurf wird gespeichert…\nDiscard draft|Entwurf verwerfen\nDraft save failed — export before closing|Entwurf nicht gespeichert — vor dem Schließen exportieren\nDraft recovered. Publish when ready.|Entwurf wiederhergestellt. Veröffentliche ihn, wenn er fertig ist.\nPublished home loaded.|Veröffentlichtes Haus geladen.\nDrafts save automatically in Home Assistant. Publish updates the dashboard. Reload restores your draft. Discard returns to the published house.|Entwürfe werden automatisch in Home Assistant gespeichert. Veröffentlichen aktualisiert das Dashboard. Neu laden öffnet den Entwurf. Verwerfen öffnet das veröffentlichte Haus.\nDiscard this draft and reopen the published house?|Diesen Entwurf verwerfen und das veröffentlichte Haus öffnen?\nRestore the previous published house and discard this draft?|Vorheriges veröffentlichtes Haus wiederherstellen und diesen Entwurf verwerfen?\nReload the saved draft and discard changes that could not be saved?|Gespeicherten Entwurf laden und Änderungen verwerfen, die nicht gespeichert werden konnten?\nRemove identical duplicate walls and openings|Identische doppelte Wände und Öffnungen entfernen\nNo identical duplicate walls or openings found.|Keine identischen doppelten Wände oder Öffnungen gefunden.\nOther geometry and entity links are included. Review the imported draft in Preview before publishing.|Weitere Geometrie und Entitätsverknüpfungen werden übernommen. Prüfe den importierten Entwurf vor dem Veröffentlichen in der Vorschau.\nReview the import, then open the draft.|Prüfe den Import und öffne dann den Entwurf.\nOpen imported draft|Importierten Entwurf öffnen\nImported draft saved. Preview it before publishing.|Importierter Entwurf gespeichert. Prüfe ihn vor dem Veröffentlichen in der Vorschau.\nLoading Home Assistant areas and devices…|Bereiche und Geräte aus Home Assistant werden geladen…\nChoose rooms and devices to add to this draft. New rooms use a starter layout that you can resize and move.|Wähle Räume und Geräte für diesen Entwurf. Neue Räume erhalten einen Grundriss, den du anpassen und verschieben kannst.\nDevices already linked in this house are omitted. Area assignments come from the entity first, then its device.|Bereits verknüpfte Geräte werden ausgelassen. Bereiche werden zuerst anhand der Entität und dann anhand des Geräts zugeordnet.\nLinked room|Verknüpfter Raum\nNew room|Neuer Raum\nUnassigned floor|Nicht zugeordnete Etage\nAdd selected to draft|Auswahl zum Entwurf hinzufügen\nNo Home Assistant areas found. Create an area in Home Assistant or draw a room manually.|Keine Home-Assistant-Bereiche gefunden. Erstelle dort einen Bereich oder zeichne einen Raum.\nRooms and devices added to the draft. Adjust their positions before publishing.|Räume und Geräte zum Entwurf hinzugefügt. Passe ihre Positionen vor dem Veröffentlichen an.\nOpening|Öffnung\nfloors|Etagen\nentity links|Entitätsverknüpfungen'.split(
  '\n',
)) {
  const [en, de] = row.split('|');
  DE.set(en, de);
}
for (const row of 'Room shape|Raumform\nFreeform|Freiform\nFreeform room created.|Freiformraum erstellt.\nAngle (°)|Winkel (°)\nWall elevation|Wandansicht\nFront view of wall|Wand von vorne\nClick a window or door to edit it, or click the wall to position an opening. Measurements use the start of the wall as zero.|Klicke auf ein Fenster oder eine Tür zum Bearbeiten oder auf die Wand zum Platzieren. Die Maße beginnen am Wandanfang.\nOpening type|Öffnungstyp\nGarage door|Garagentor\nCenter from wall start (m)|Mitte ab Wandanfang (m)\nHeight (m)|Höhe (m)\nSill height (m)|Brüstungshöhe (m)\nAdd opening|Öffnung hinzufügen\nSave opening|Öffnung speichern\nNew opening|Neue Öffnung\nOpen properties|Eigenschaften öffnen\nSplit distance from start (m)|Teilungsabstand ab Wandanfang (m)\nSplit wall|Wand teilen\nOpening saved.|Öffnung gespeichert.\nWall split. Doors, windows, and entity links were kept.|Wand geteilt. Türen, Fenster und Entitätsverknüpfungen wurden übernommen.\nChoose a split point outside doors and windows.|Wähle einen Teilungspunkt außerhalb von Türen und Fenstern.\nLeave at least 0.1 m of wall on both sides.|Lasse auf beiden Seiten mindestens 0,1 m Wand.\nThe opening is too tall at this position.|Die Öffnung ist an dieser Stelle zu hoch.\nThe opening must fit inside the wall.|Die Öffnung muss vollständig in die Wand passen.\nEnter valid opening dimensions.|Gib gültige Maße für die Öffnung ein.\nEnter a wall length between 0.1 and 200 m.|Gib eine Wandlänge zwischen 0,1 und 200 m ein.\nEnter an angle between −360° and 360°.|Gib einen Winkel zwischen −360° und 360° ein.\nInvalid wall coordinates.|Ungültige Wandkoordinaten.'.split(
  '\n',
)) {
  const [en, de] = row.split('|');
  DE.set(en, de);
}
for (const [en, de] of [
  ['Project & floors', 'Projekt und Etagen'],
  ['Sun path', 'Sonnenverlauf'],
  ['Set plan north', 'Norden im Grundriss festlegen'],
  ['Click the compass to set north', 'Klicke auf den Kompass, um Norden festzulegen'],
  ['Click the compass in 2D or enter where north is. 0° is the top of the plan.', 'Klicke in 2D auf den Kompass oder gib die Nordrichtung ein. 0° zeigt im Grundriss nach oben.'],
  ['North bearing (°)', 'Nordrichtung (°)'],
  ['North bearing set.', 'Nordrichtung festgelegt.'],
  ['Preview sun path', 'Sonnenverlauf vorschauen'],
  ['Preview time', 'Uhrzeit für die Vorschau'],
  ['Approximate daylight preview.', 'Die Vorschau zeigt einen ungefähren Sonnenverlauf.'],
  ['Enter a bearing from 0° to 360°.', 'Gib einen Winkel von 0° bis 360° ein.'],
  ['Floor name', 'Etagenname'],
  ['Resize 2D and 3D views', '2D- und 3D-Ansicht skalieren'],
  ['Floor plan image', 'Grundrissbild'],
  ['Reference images are saved with the project and included in exports.', 'Vorlagen werden im Projekt und in Exporten gespeichert.'],
  ['Upload image', 'Bild hochladen'],
  ['Replace image', 'Bild ersetzen'],
  ['Remove image', 'Bild entfernen'],
  ['X offset (m)', 'X-Versatz (m)'],
  ['Z offset (m)', 'Z-Versatz (m)'],
  ['Rotation (°)', 'Drehung (°)'],
  ['Opacity', 'Deckkraft'],
  ['Lock image', 'Bild sperren'],
  ['Unlock image', 'Bild entsperren'],
  ['Calibrate image', 'Bild kalibrieren'],
  ['Known distance (m)', 'Bekannte Strecke (m)'],
  ['Set scale', 'Maßstab festlegen'],
  ['Pick two points with a known distance on the image.', 'Wähle zwei Punkte mit bekanntem Abstand im Bild.'],
  ['Pick the second point on the image.', 'Wähle den zweiten Punkt im Bild.'],
  ['Enter the real distance between the two points.', 'Gib den tatsächlichen Abstand zwischen den Punkten ein.'],
  ['Image loaded. Calibrate it using a known distance.', 'Bild geladen. Kalibriere es anhand einer bekannten Strecke.'],
  ['Image calibrated. You can trace the walls to scale.', 'Bild kalibriert. Du kannst die Wände maßstabsgetreu nachzeichnen.'],
  ['Invalid floor plan reference image.', 'Ungültiges Grundrissbild.'],
  ['Choose a PNG, JPEG or WebP image under 25 MB.', 'Wähle ein PNG-, JPEG- oder WebP-Bild unter 25 MB.'],
  ['Choose two distinct points and enter a distance between 0.05 and 500 m.', 'Wähle zwei verschiedene Punkte und gib einen Abstand zwischen 0,05 und 500 m ein.'],
  ['This project is too large for another reference image.', 'Dieses Projekt ist zu groß für ein weiteres Grundrissbild.'],
]) DE.set(en, de);
for (const [en, de] of [
  ['Choose a starting point', 'Wie möchtest du starten?'],
  ['Open fictional demo', 'Beispielhaus öffnen'],
  ['Explore a furnished example house.', 'Sieh dir ein möbliertes Beispielhaus an.'],
  ['Start with a blank project', 'Mit einem leeren Projekt beginnen'],
  ['Draw your first room. Link a light if you want, then publish to the dashboard.', 'Zeichne deinen ersten Raum, verknüpfe bei Bedarf ein Licht und veröffentliche das Projekt im Dashboard.'],
  ['Use Home Assistant floors and areas', 'Etagen und Bereiche aus Home Assistant verwenden'],
  ['Create an editable layout from the rooms in your Home Assistant instance.', 'Erstelle einen bearbeitbaren Grundriss aus den Räumen deiner Home-Assistant-Instanz.'],
  ['Fictional demo opened as a draft. Explore the house or publish it to the dashboard.', 'Beispielhaus als Entwurf geöffnet. Sieh es dir an oder veröffentliche es im Dashboard.'],
  ['Pick two points on the floor plan to draw your first room. You can publish with or without linked devices.', 'Wähle zwei Punkte im Grundriss, um den ersten Raum zu zeichnen. Verknüpfte Geräte sind optional.'],
  ['Home Assistant layout added to the draft. Adjust it before publishing.', 'Grundriss aus Home Assistant hinzugefügt. Passe ihn vor dem Veröffentlichen an.'],
  ['Choose the Home Assistant floors and rooms to add. The starter layout can be moved and resized.', 'Wähle die Etagen und Räume aus Home Assistant aus. Du kannst den Grundriss verschieben und seine Größe ändern.'],
  ['Some Home Assistant registries could not be read.', 'Einige Register von Home Assistant konnten nicht gelesen werden.'],
  ['Some Home Assistant registries could not be read. Available rooms and devices are listed below.', 'Einige Register von Home Assistant konnten nicht gelesen werden. Verfügbare Räume und Geräte sind hier aufgeführt.'],
  ['No Home Assistant floors or areas are configured. You can draw a room in a blank project.', 'In Home Assistant sind keine Etagen oder Bereiche eingerichtet. Du kannst in einem leeren Projekt einen Raum zeichnen.'],
  ['Optional device links', 'Optionale Geräteverknüpfungen'],
  ['Include floor', 'Etage übernehmen'],
  ['No areas are assigned to this floor.', 'Dieser Etage sind keine Bereiche zugeordnet.'],
  ['Select a floor or room to continue.', 'Wähle eine Etage oder einen Raum, um fortzufahren.'],
  ['Models', 'Modelle'],
  ['Room sets', 'Möbelgruppen'],
  ['No matching room sets.', 'Keine passenden Möbelgruppen.'],
  ['Click the floor plan or the 3D view to place the set. You can move each piece afterward.', 'Platziere die Gruppe im Grundriss oder in 3D. Danach kannst du jedes Stück einzeln verschieben.'],
  ['Room set placed. Each piece can be edited.', 'Möbelgruppe platziert. Jedes Stück ist einzeln bearbeitbar.'],
  ['Some room set models could not be loaded.', 'Einige Modelle der Möbelgruppe konnten nicht geladen werden.'],
  ['Home office', 'Arbeitszimmer'],
  ['Dining room', 'Esszimmer'],
  ['Review devices', 'Geräte prüfen'],
  ['Linked', 'Verknüpft'],
  ['Unplaced', 'Nicht platziert'],
  ['Whole project', 'Gesamtes Projekt'],
  ['Outside rooms', 'Außerhalb der Räume'],
  ['No Home Assistant area', 'Kein Home-Assistant-Bereich'],
  ['Area without a drawn room', 'Bereich ohne gezeichneten Raum'],
  ['Place on plan', 'Im Grundriss platzieren'],
  ['No devices found here.', 'Hier wurden keine Geräte gefunden.'],
  ['No devices found in this project or Home Assistant.', 'In diesem Projekt und in Home Assistant wurden keine Geräte gefunden.'],
]) DE.set(en, de);
for (const [en, de] of [
  ['Add tool', 'Werkzeug hinzufügen'],
  ['Find a tool', 'Werkzeug suchen'],
  ['Find a tool…', 'Werkzeug suchen…'],
  ['No tools match your search.', 'Keine passenden Werkzeuge gefunden.'],
  ['Save', 'Speichern'],
  ['Save to dashboard', 'Im Dashboard speichern'],
  ['Drafts save automatically in Home Assistant. Save updates the dashboard. Reload restores your draft. Discard returns to the last saved house.', 'Entwürfe werden automatisch in Home Assistant gespeichert. Speichern aktualisiert das Dashboard. Neu laden öffnet den Entwurf. Verwerfen öffnet das zuletzt gespeicherte Haus.'],
  ['Draw your first room. Link a light if you want, then save to the dashboard.', 'Zeichne deinen ersten Raum, verknüpfe bei Bedarf ein Licht und speichere das Projekt im Dashboard.'],
  ['Draft recovered. Save when ready to update the dashboard.', 'Entwurf wiederhergestellt. Speichere ihn, um das Dashboard zu aktualisieren.'],
  ['Saved home loaded.', 'Gespeichertes Haus geladen.'],
  ['Dimensional Home was updated. Reload this page before editing.', 'Dimensional Home wurde aktualisiert. Lade diese Seite neu, bevor du weiterarbeitest.'],
  ['Dimensional Home was updated. Reload this page to use the new version.', 'Dimensional Home wurde aktualisiert. Lade diese Seite neu, um die neue Version zu verwenden.'],
  ['Reload page', 'Seite neu laden'],
  // Room and area names of the fictional demo house.
  ['Bathroom', 'Badezimmer'],
  ['Driveway', 'Einfahrt'],
  ['Garden', 'Garten'],
  ['Guest WC', 'Gäste-WC'],
  ['Hallway', 'Flur'],
  ['Kids room', 'Kinderzimmer'],
  ['Kitchen', 'Küche'],
  ['Landing', 'Galerie'],
  ['Utility room', 'Hauswirtschaftsraum'],
  ['Pick two points on the floor plan to draw your first room. You can save with or without linked devices.', 'Wähle zwei Punkte im Grundriss, um den ersten Raum zu zeichnen. Verknüpfte Geräte sind optional.'],
  ['Fictional demo opened as a draft. Explore the house or save it to the dashboard.', 'Beispielhaus als Entwurf geöffnet. Sieh es dir an oder speichere es im Dashboard.'],
  ['Home Assistant layout added. Drag rooms into position in 2D, then save to update the dashboard.', 'Grundriss aus Home Assistant hinzugefügt. Ziehe die Räume in der 2D-Ansicht an ihre Position und speichere, um das Dashboard zu aktualisieren.'],
  ['Restore the previous saved house and discard this draft?', 'Das zuvor gespeicherte Haus wiederherstellen und diesen Entwurf verwerfen?'],
  ['Discard this draft and reopen the last saved house?', 'Diesen Entwurf verwerfen und das zuletzt gespeicherte Haus öffnen?'],
  ['Imported draft saved. Preview it before saving to the dashboard.', 'Importierter Entwurf gespeichert. Prüfe ihn vor dem Speichern im Dashboard in der Vorschau.'],
  ['Other geometry and entity links are included. Review the imported draft in Preview before saving to the dashboard.', 'Weitere Geometrie und Entitätsverknüpfungen werden übernommen. Prüfe den Entwurf vor dem Speichern im Dashboard in der Vorschau.'],
]) DE.set(en, de);
// Dashboard card, device types and states.
for (const row of `Low battery|Akku schwach
Battery OK|Akku in Ordnung
Battery sensor|Akkusensor
Battery charging sensor|Ladesensor
Charging|Lädt
Not charging|Lädt nicht
Carbon monoxide sensor|Kohlenmonoxidmelder
Cold sensor|Kältesensor
Cold|Kalt
Normal|Normal
Connectivity sensor|Verbindungssensor
Connected|Verbunden
Door contact|Türkontakt
Garage door contact|Garagentorkontakt
Gas sensor|Gasmelder
Heat sensor|Hitzesensor
Hot|Heiß
Light sensor|Lichtsensor
Lock sensor|Schlosssensor
Unlocked|Entriegelt
Locked|Verriegelt
Moisture sensor|Wassermelder
Wet|Nass
Motion sensor|Bewegungsmelder
Motion detected|Bewegung erkannt
Movement sensor|Bewegungssensor
Moving|Bewegt sich
Stopped|Gestoppt
Occupancy sensor|Belegungssensor
Occupied|Belegt
Opening contact|Öffnungskontakt
Plug sensor|Steckersensor
Plugged in|Eingesteckt
Unplugged|Ausgesteckt
Power sensor|Stromsensor
Power detected|Strom erkannt
No power|Kein Strom
Presence sensor|Anwesenheitssensor
Problem sensor|Problemsensor
Problem detected|Problem erkannt
Running sensor|Betriebssensor
Running|Läuft
Safety sensor|Sicherheitssensor
Unsafe|Unsicher
Safe|Sicher
Smoke sensor|Rauchmelder
Smoke detected|Rauch erkannt
Sound sensor|Geräuschsensor
Tamper sensor|Sabotagesensor
Tampering detected|Sabotage erkannt
Update sensor|Update-Sensor
Update available|Update verfügbar
Up to date|Aktuell
Vibration sensor|Vibrationssensor
Window contact|Fensterkontakt
Awning|Markise
Curtain|Vorhang
Damper|Lüftungsklappe
Motorized door|Motorisierte Tür
Garage door opener|Garagentorantrieb
Gate|Tor
Shade|Beschattung
Shutter|Fensterladen
Motorized window|Motorisiertes Fenster
Alarm panel|Alarmanlage
Button|Taster
Camera|Kamera
Thermostat|Thermostat
Cover|Abdeckung
Device tracker|Geräte-Tracker
Fan|Ventilator
Humidifier|Luftbefeuchter
Toggle helper|Schalter-Helfer
Button helper|Taster-Helfer
Lawn mower|Rasenmäher
Light|Licht
Lock|Schloss
Media player|Mediaplayer
Person|Person
Remote control|Fernbedienung
Sensor|Sensor
Switch|Schalter
Update|Update
Vacuum|Staubsauger
Valve|Ventil
Water heater|Warmwasserbereiter
Binary sensor|Binärsensor
Smart plug|Zwischenstecker
Speaker|Lautsprecher
Television|Fernseher
Receiver|Receiver
Dehumidifier|Luftentfeuchter
Doorbell|Türklingel
Temperature sensor|Temperatursensor
Humidity sensor|Luftfeuchtigkeitssensor
Illuminance sensor|Helligkeitssensor
Energy sensor|Energiesensor
Pressure sensor|Drucksensor
Carbon dioxide sensor|CO₂-Sensor
Voltage sensor|Spannungssensor
Current sensor|Stromstärkesensor
Idle|Leerlauf
Drying|Trocknen
Fan on|Lüfter an
Preheating|Vorheizen
Defrosting|Abtauen
Disarmed|Unscharf
Armed · Home|Scharf · Anwesend
Armed · Away|Scharf · Abwesend
Armed · Night|Scharf · Nacht
Armed · Vacation|Scharf · Urlaub
Armed|Scharf
Triggered|Ausgelöst
Pending|Ausstehend
Arming|Wird scharf geschaltet
Disarming|Wird unscharf geschaltet
Armed at home|Scharf · Anwesend
Armed away|Scharf · Abwesend
Armed at night|Scharf · Nacht
Ready|Bereit
Playing|Wiedergabe
Paused|Pausiert
Invalid Home Assistant history|Ungültiger Home-Assistant-Verlauf
Sofa|Sofa
Bed|Bett
Cabinet|Schrank
Chair|Stuhl
Bar stool|Barhocker
Kitchen unit|Küchenzeile
Toilet|WC
Bathtub|Badewanne
Shower|Dusche
Sink|Waschbecken
Car|Auto
Desk|Schreibtisch
Washing machine|Waschmaschine
Invalid card type.|Ungültiger Kartentyp.
Invalid house file.|Ungültige Hausdatei.
Invalid north bearing.|Ungültige Nordrichtung.
Invalid or duplicate floor ID.|Ungültige oder doppelte Etagen-ID.
Invalid area geometry.|Ungültige Bereichsgeometrie.
Invalid solar panel geometry or entity.|Ungültige Geometrie oder Entität eines Solarmoduls.
Duplicate wall ID.|Doppelte Wand-ID.
Invalid wall.|Ungültige Wand.
Invalid opening or contact link.|Ungültige Öffnung oder Kontaktverknüpfung.
Duplicate or missing object ID.|Doppelte oder fehlende Objekt-ID.
Invalid object position.|Ungültige Objektposition.
Invalid device, light output, or mounting height.|Ungültiges Gerät, ungültige Lichtleistung oder Montagehöhe.
Invalid light fixture.|Ungültige Leuchte.
Invalid weather station entity.|Ungültige Entität der Wetterstation.
Invalid furniture object.|Ungültiges Möbelstück.
Timber decking|Holzterrasse
Lawn|Rasen
Garden soil|Gartenerde
Draw between 3 and 100 corners.|Zeichne zwischen 3 und 100 Ecken.
Area corners need at least 5 cm of separation.|Die Ecken eines Bereichs brauchen mindestens 5 cm Abstand.
Area edges must not cross or touch.|Die Kanten eines Bereichs dürfen sich nicht kreuzen oder berühren.
The area is too small.|Der Bereich ist zu klein.
New area|Neuer Bereich
An area must be at least 0.5 m wide and deep.|Ein Bereich muss mindestens 0,5 m breit und tief sein.
Use a length of at least 0.25 m.|Verwende eine Länge von mindestens 0,25 m.
Rotatable 3D house view|Drehbare 3D-Hausansicht
The browser stopped the 3D view. Reload the card.|Der Browser hat die 3D-Ansicht angehalten. Lade die Karte neu.
Your home in live 3D: rooms, lights, covers and devices from Home Assistant.|Dein Haus live in 3D: Räume, Lichter, Rollläden und Geräte aus Home Assistant.
Loading Home Assistant history…|Home-Assistant-Verlauf wird geladen…
Current state timestamps and changes since opening the card.|Aktuelle Zeitstempel und Änderungen seit dem Öffnen der Karte.
Device status across the house|Gerätestatus im ganzen Haus
Source not reported|Quelle nicht gemeldet
Open the light controls in Home Assistant.|Öffne die Lichtsteuerung in Home Assistant.
Timed out|Zeitüberschreitung
Time for daylight|Uhrzeit für das Tageslicht
Automatic mode follows the sun. This setting only changes the display.|Im Automatikmodus folgt das Licht der Sonne. Diese Einstellung ändert nur die Anzeige.
Select a floor or area to look closer. Doors and windows follow the state of their linked contacts.|Wähle eine Etage oder einen Bereich für die Nahansicht. Türen und Fenster zeigen den Zustand ihrer verknüpften Kontakte.
Daylight follows the sun and linked lights show their current colors.|Das Tageslicht folgt der Sonne, verknüpfte Lichter zeigen ihre aktuelle Farbe.
Operate garage door|Garagentor bedienen
Opening state reported by the linked contact|Öffnungszustand laut verknüpftem Kontakt
In Home Assistant|In Home Assistant
Open {}|{} öffnen
Heat and cool|Heizen und Kühlen
Fan only|Nur Lüfter
Locking|Wird verriegelt
Unlocking|Wird entriegelt
Jammed|Blockiert
Docked|Angedockt
Cleaning|Reinigt
Returning|Kehrt zurück
Error|Fehler
Clear night|Klare Nacht
Thunderstorms with rain|Gewitter mit Regen
Heavy rain|Starkregen
Sleet|Schneeregen
Sunny|Sonnig
Windy and cloudy|Windig und bewölkt
Focus {}|Auf {} zoomen
Bathroom|Badezimmer
Bedroom|Schlafzimmer
Chairs|Stühle
Decor|Deko
Kitchen|Küche
Laundry|Waschraum
Lighting|Beleuchtung
Office|Büro
Seating|Sitzmöbel
Storage|Stauraum
Tables|Tische
Built-in|Einbauten
Bathroom cabinet|Badschrank
Bathroom drawer cabinet|Bad-Schubladenschrank
Bathroom mirror|Badspiegel
Bathroom sink|Waschtisch
Square bathroom sink|Eckiger Waschtisch
Bear|Teddybär
Bunk bed|Etagenbett
Double bed|Doppelbett
Single bed|Einzelbett
Bench|Bank
Cushioned bench|Gepolsterte Bank
Low cushioned bench|Niedrige gepolsterte Bank
Closed bookcase|Geschlossenes Bücherregal
Bookcase with doors|Bücherregal mit Türen
Wide closed bookcase|Breites geschlossenes Bücherregal
Open bookcase|Offenes Bücherregal
Low open bookcase|Niedriges offenes Bücherregal
Books|Bücher
Nightstand|Nachttisch
Nightstand with drawer|Nachttisch mit Schublade
Nightstand with shelf|Nachttisch mit Ablage
TV cabinet|TV-Schrank
TV cabinet with doors|TV-Schrank mit Türen
Closed cardboard box|Geschlossener Karton
Open cardboard box|Offener Karton
Ceiling fan|Deckenventilator
Cushioned chair|Polsterstuhl
Desk chair|Bürostuhl
Modern cushioned chair|Moderner Polsterstuhl
Modern frame chair|Moderner Gestellstuhl
Rounded chair|Abgerundeter Stuhl
Coat rack|Garderobe
Standing coat rack|Garderobenständer
Computer keyboard|Tastatur
Computer mouse|Computermaus
Computer monitor|Monitor
Corner desk|Eckschreibtisch
Doorway|Türöffnung
Front doorway|Eingangstür
Open doorway|Offene Türöffnung
Dryer|Trockner
Floor corner|Bodenecke
Rounded floor corner|Abgerundete Bodenecke
Full floor tile|Bodenplatte
Half floor tile|Halbe Bodenplatte
Large range hood|Große Dunstabzugshaube
Modern range hood|Moderne Dunstabzugshaube
Breakfast bar|Frühstückstheke
Breakfast bar end|Theken-Endstück
Blender|Mixer
Kitchen cabinet|Küchenschrank
Inside corner cabinet|Innen-Eckschrank
Rounded corner cabinet|Abgerundeter Eckschrank
Kitchen drawer cabinet|Küchen-Schubladenschrank
Wall cabinet|Hängeschrank
Corner wall cabinet|Eck-Hängeschrank
Double wall cabinet|Doppelter Hängeschrank
Low wall cabinet|Niedriger Hängeschrank
Coffee machine|Kaffeemaschine
Refrigerator|Kühlschrank
Built-in refrigerator|Einbaukühlschrank
Large refrigerator|Großer Kühlschrank
Small refrigerator|Kleiner Kühlschrank
Microwave|Mikrowelle
Kitchen sink|Spüle
Stove|Herd
Electric range|Elektroherd
Round floor lamp|Runde Stehleuchte
Round table lamp|Runde Tischleuchte
Square ceiling light|Eckige Deckenleuchte
Square floor lamp|Eckige Stehleuchte
Square table lamp|Eckige Tischleuchte
Wall light|Wandleuchte
Laptop|Laptop
Lounge chair|Loungesessel
Reclining lounge chair|Liegesessel
Modern lounge chair|Moderner Loungesessel
Modern sofa|Modernes Sofa
Modern corner sofa|Modernes Ecksofa
Corner sofa|Ecksofa
Chaise sofa|Sofa mit Liegeteil
Ottoman|Hocker
Paneling|Wandverkleidung
Pillow|Kissen
Blue cushion|Blaues Kissen
Long blue cushion|Langes blaues Kissen
Long cushion|Langes Kissen
Small plant 1|Kleine Pflanze 1
Small plant 2|Kleine Pflanze 2
Small plant 3|Kleine Pflanze 3
Potted plant|Topfpflanze
Radio|Radio
Doormat|Fußmatte
Rectangular rug|Rechteckiger Teppich
Round rug|Runder Teppich
Rounded rectangle rug|Abgerundeter Teppich
Square rug|Quadratischer Teppich
Rounded shower|Runde Dusche
Side table|Beistelltisch
Side table with drawers|Beistelltisch mit Schubladen
Small speaker|Kleiner Lautsprecher
Corner stairs|Ecktreppe
Open stairs|Offene Treppe
Single open stair|Einzelne offene Stufe
Square bar stool|Eckiger Barhocker
Table|Tisch
Dining table with cloth|Esstisch mit Tischdecke
Coffee table|Couchtisch
Glass coffee table|Glas-Couchtisch
Square glass coffee table|Quadratischer Glas-Couchtisch
Square coffee table|Quadratischer Couchtisch
Cross-leg table|Tisch mit Kreuzbeinen
Cross-leg table with cloth|Tisch mit Kreuzbeinen und Tischdecke
Glass table|Glastisch
Round table|Runder Tisch
Antenna television|Fernseher mit Antenne
Flat-screen television|Flachbildfernseher
Vintage television|Retro-Fernseher
Toaster|Toaster
Square toilet|Eckiges WC
Waste bin|Mülleimer
Wall corner|Wandecke
Rounded wall corner|Abgerundete Wandecke
Wall with doorway|Wand mit Türöffnung
Wall with wide doorway|Wand mit breiter Türöffnung
Half-height wall|Halbhohe Wand
Wall with window|Wand mit Fenster
Wall with sliding window|Wand mit Schiebefenster
Washer|Waschmaschine
Stacked washer and dryer|Waschturm
— No Home Assistant area —|— Kein Home-Assistant-Bereich —
Project|Projekt
Default|Standard
LED strip|LED-Streifen
New home|Neues Haus`.split('\n')) {
  const [en, de] = row.split('|');
  DE.set(en, de);
}
// Editor guidance: tooltips, grouped properties, status messages and help.
for (const [en, de] of [
  ['Project', 'Projekt'],
  ['Click an object to edit it. Drag to move it.', 'Klicke auf ein Objekt, um es zu bearbeiten. Ziehe es, um es zu verschieben.'],
  ['Drag the plan to move the view. The mouse wheel zooms.', 'Ziehe den Grundriss, um die Ansicht zu verschieben. Mit dem Mausrad zoomst du.'],
  ['Click two points to measure the distance between them.', 'Klicke auf zwei Punkte, um ihren Abstand zu messen.'],
  ['Draw a room: click two opposite corners. Walls are added automatically.', 'Raum zeichnen: Klicke auf zwei gegenüberliegende Ecken. Die Wände entstehen automatisch.'],
  ['Draw a wall: click its start and end.', 'Wand zeichnen: Klicke auf ihren Anfang und ihr Ende.'],
  ['Click a wall to add a door.', 'Klicke auf eine Wand, um eine Tür einzufügen.'],
  ['Click a wall to add a window.', 'Klicke auf eine Wand, um ein Fenster einzufügen.'],
  ['Click a wall to add a sliding door.', 'Klicke auf eine Wand, um eine Schiebetür einzufügen.'],
  ['Click where the stairs should go.', 'Klicke auf die Stelle, an der die Treppe stehen soll.'],
  ['Add, draw or edit the roof of this floor.', 'Dach dieser Etage hinzufügen, zeichnen oder bearbeiten.'],
  ['Mark a named zone inside the house, such as a reading corner.', 'Markiere einen benannten Bereich im Haus, zum Beispiel eine Leseecke.'],
  ['Draw a terrace, lawn or driveway outside the house.', 'Zeichne eine Terrasse, einen Rasen oder eine Einfahrt rund ums Haus.'],
  ['Choose a model from the catalog, then click where it goes.', 'Wähle ein Modell aus dem Katalog und klicke dann auf die gewünschte Stelle.'],
  ['Choose a Home Assistant entity, then click where it is in the house.', 'Wähle eine Home Assistant-Entität und klicke dann auf ihre Position im Haus.'],
  ['Choose a Home Assistant light and a fixture, then click where it hangs.', 'Wähle ein Licht aus Home Assistant und eine Leuchte und klicke dann auf die Stelle, an der sie hängt.'],
  ['Place a weather station and link your weather sensors.', 'Platziere eine Wetterstation und verknüpfe deine Wettersensoren.'],
  ['Draw rooms and walls, or place doors, windows, furniture and devices', 'Räume und Wände zeichnen oder Türen, Fenster, Möbel und Geräte platzieren'],
  ['Start over with the demo house, a blank plan or your Home Assistant areas', 'Neu beginnen mit dem Beispielhaus, einem leeren Grundriss oder deinen Home Assistant-Bereichen'],
  ['Add rooms and devices from your Home Assistant floors and areas', 'Räume und Geräte aus deinen Etagen und Bereichen in Home Assistant hinzufügen'],
  ['See which Home Assistant devices are placed on the plan', 'Sieh nach, welche Geräte aus Home Assistant im Grundriss platziert sind'],
  ['Open a project file (JSON) or apply a geometry repair', 'Projektdatei (JSON) öffnen oder eine Geometrie-Reparatur anwenden'],
  ['Download this project as a JSON file', 'Dieses Projekt als JSON-Datei herunterladen'],
  ['Undo (Ctrl+Z)', 'Rückgängig (Strg+Z)'],
  ['Redo (Ctrl+Y or Ctrl+Shift+Z)', 'Wiederholen (Strg+Y oder Strg+Umschalt+Z)'],
  ['Preview the dashboard card with this draft', 'Dashboard-Karte mit diesem Entwurf in der Vorschau ansehen'],
  ['Close the shape. You can also click the first corner or press Enter.', 'Form schließen. Du kannst auch auf die erste Ecke klicken oder die Eingabetaste drücken.'],
  ['Show and edit the garden, terrace and other things around the house', 'Garten, Terrasse und alles rund ums Haus anzeigen und bearbeiten'],
  ['The floor you are editing', 'Die Etage, die du gerade bearbeitest'],
  ['Show only the floor plan', 'Nur den Grundriss anzeigen'],
  ['Show the floor plan and 3D side by side', 'Grundriss und 3D nebeneinander anzeigen'],
  ['Show only the 3D view', 'Nur die 3D-Ansicht anzeigen'],
  ['Fit the floor plan and 3D view to this floor', 'Grundriss und 3D-Ansicht an diese Etage anpassen'],
  ['Show or hide the project and floor panel', 'Projekt- und Etagenleiste ein- oder ausblenden'],
  ['Show or hide the properties panel', 'Eigenschaftenleiste ein- oder ausblenden'],
  ['Click an object to edit it, or drag it to move it.', 'Klicke auf ein Objekt, um es zu bearbeiten, oder ziehe es, um es zu verschieben.'],
  ['Pan mode: drag to move the view. Choose Select to edit objects.', 'Verschiebemodus: Ziehe, um die Ansicht zu bewegen. Wähle „Auswählen“, um Objekte zu bearbeiten.'],
  ['Click two opposite corners on the floor plan to draw a room.', 'Klicke im Grundriss auf zwei gegenüberliegende Ecken, um einen Raum zu zeichnen.'],
  ['Click where the wall starts and where it ends.', 'Klicke auf den Anfang und das Ende der Wand.'],
  ['Click two opposite corners of the roof on the floor plan.', 'Klicke im Grundriss auf zwei gegenüberliegende Ecken des Dachs.'],
  ['Click two opposite corners of the area on the floor plan.', 'Klicke im Grundriss auf zwei gegenüberliegende Ecken des Bereichs.'],
  ['Click a wall on the floor plan or in 3D to place it.', 'Klicke im Grundriss oder in 3D auf eine Wand, um die Öffnung zu platzieren.'],
  ['Now click where the wall ends.', 'Klicke jetzt auf das Ende der Wand.'],
  ['Now click the opposite corner.', 'Klicke jetzt auf die gegenüberliegende Ecke.'],
  ['Room created. Click two more corners for another room, or choose Select to adjust it.', 'Raum erstellt. Klicke auf zwei weitere Ecken für den nächsten Raum oder wähle „Auswählen“, um ihn anzupassen.'],
  ['Wall added. Click two more points for another wall, or choose Select to adjust it.', 'Wand hinzugefügt. Klicke auf zwei weitere Punkte für die nächste Wand oder wähle „Auswählen“, um sie anzupassen.'],
  ['Area created. Name it in Properties, or drag its corners to adjust it.', 'Bereich erstellt. Gib ihm unter Eigenschaften einen Namen oder ziehe an den Ecken, um ihn anzupassen.'],
  ['Freeform room created. Drag its corners to adjust it.', 'Freiformraum erstellt. Ziehe an den Ecken, um ihn anzupassen.'],
  ['Furniture placed. Drag it to move it, or press Ctrl+D to duplicate it.', 'Möbelstück platziert. Ziehe es zum Verschieben oder dupliziere es mit Strg+D.'],
  ['Device placed. Drag it to adjust its position.', 'Gerät platziert. Ziehe es, um die Position anzupassen.'],
  ['Opening placed. Drag it along the wall to adjust it.', 'Öffnung platziert. Ziehe sie entlang der Wand, um sie anzupassen.'],
  ['Stairs placed. Set their size and rotation in Properties.', 'Treppe platziert. Größe und Drehung stellst du unter Eigenschaften ein.'],
  ['Placed. Drag it to adjust its position.', 'Platziert. Ziehe das Objekt, um die Position anzupassen.'],
  ['Roof drawn. Drag it or its corners to adjust it.', 'Dach gezeichnet. Ziehe das Dach oder seine Ecken, um es anzupassen.'],
  ['Last corner removed.', 'Letzte Ecke entfernt.'],
  ['Nothing to undo.', 'Nichts rückgängig zu machen.'],
  ['Nothing to redo.', 'Nichts zu wiederholen.'],
  ['Undone. Press Ctrl+Y to redo.', 'Rückgängig gemacht. Mit Strg+Y wiederholst du den Schritt.'],
  ['Redone.', 'Wiederholt.'],
  ['Floor added. Name it in the Project panel, then draw its rooms.', 'Etage hinzugefügt. Gib ihr in der Projektleiste einen Namen und zeichne dann ihre Räume.'],
  ['Floor deleted. Press Ctrl+Z to bring it back.', 'Etage gelöscht. Mit Strg+Z holst du sie zurück.'],
  ['Floor shortcut moved back to its automatic position.', 'Etagen-Kürzel wieder an seine automatische Position gesetzt.'],
  ['Name moved back to its automatic position.', 'Name wieder an seine automatische Position gesetzt.'],
  ['Outdoor editing is on. Use Add tool to draw terraces and lawns or to place plants.', 'Außenbereich bearbeiten ist an. Mit „Werkzeug hinzufügen“ zeichnest du Terrassen und Rasen oder platzierst Pflanzen.'],
  ['Outdoor editing is off. Back to the house.', 'Außenbereich bearbeiten ist aus. Zurück zum Haus.'],
  ['Deleted. Press Ctrl+Z to undo.', 'Gelöscht. Mit Strg+Z machst du das rückgängig.'],
  ['Drag to resize.', 'Ziehen, um die Größe zu ändern.'],
  ['Drag to move this side.', 'Ziehen, um diese Seite zu verschieben.'],
  ['Drag to move this end of the wall.', 'Ziehen, um dieses Wandende zu verschieben.'],
  ['Selected floor', 'Ausgewählte Etage'],
  ['Height of the floor base in metres. The ground floor is usually 0.', 'Höhe des Etagenbodens in Metern. Das Erdgeschoss liegt meist bei 0.'],
  ['Short name on the dashboard', 'Kurzname im Dashboard'],
  ['Add an empty floor above the highest one', 'Eine leere Etage über der obersten hinzufügen'],
  ['Delete this floor and everything on it. You are asked first, and Ctrl+Z brings it back.', 'Diese Etage mit allem darauf löschen. Du wirst vorher gefragt, und Strg+Z holt sie zurück.'],
  ['This layer is locked or hidden. Change that under Layers in the Project panel to edit it.', 'Diese Ebene ist gesperrt oder ausgeblendet. Ändere das unter „Ebenen“ in der Projektleiste, um sie zu bearbeiten.'],
  ['Draw two corners, drag the roof to move it, or drag its corner handles. The 3D editor shows the roof while it is selected.', 'Zeichne zwei Ecken, ziehe das Dach zum Verschieben oder ziehe an seinen Eckpunkten. Der 3D-Editor zeigt das Dach, solange es ausgewählt ist.'],
  ['This floor has no roof yet. Add roof covers the whole floor. Draw footprint lets you click two corners.', 'Diese Etage hat noch kein Dach. „Dach hinzufügen“ deckt die ganze Etage ab. Mit „Umriss zeichnen“ klickst du zwei Ecken an.'],
  ['Shape', 'Form'],
  ['Look', 'Aussehen'],
  ['Position', 'Position'],
  ['Details', 'Details'],
  ['Size', 'Größe'],
  ['Placement', 'Platzierung'],
  ['Weather sensors', 'Wettersensoren'],
  ['On the dashboard', 'Im Dashboard'],
  ['Name & Home Assistant', 'Name und Home Assistant'],
  ['Size & position', 'Größe und Position'],
  ['Position & size', 'Position und Größe'],
  ['Doors & windows', 'Türen und Fenster'],
  ['Start X', 'Anfang X'],
  ['Start Z', 'Anfang Z'],
  ['Create a Home Assistant area with this name and link it', 'Einen Bereich mit diesem Namen in Home Assistant anlegen und verknüpfen'],
  ['Remove the link. The area stays in Home Assistant.', 'Verknüpfung entfernen. Der Bereich bleibt in Home Assistant erhalten.'],
  ['You can undo this with Ctrl+Z.', 'Mit Strg+Z kannst du das rückgängig machen.'],
  ['Duplicate this piece (Ctrl+D)', 'Dieses Möbelstück duplizieren (Strg+D)'],
  ['Select an object on the plan or in 3D to edit it here.', 'Wähle ein Objekt im Grundriss oder in 3D aus, um es hier zu bearbeiten.'],
  ['Drag an object to move it.', 'Ziehe ein Objekt, um es zu verschieben.'],
  ['Double-click a room or area to rename it.', 'Doppelklicke auf einen Raum oder Bereich, um ihn umzubenennen.'],
  ['Keyboard', 'Tastatur'],
  ['Ctrl+Z', 'Strg+Z'],
  ['Ctrl+Y', 'Strg+Y'],
  ['Ctrl+S', 'Strg+S'],
  ['Ctrl+D', 'Strg+D'],
  ['Enter', 'Eingabe'],
  ['Duplicate furniture', 'Möbelstück duplizieren'],
  ['— No Home Assistant area —', '— Kein HA-Bereich —'],
  ['Shown on the dashboard floor buttons and round badge. Drag the badge on the plan to move it.', 'Erscheint im Dashboard auf den Etagen-Schaltflächen und dem runden Symbol. Ziehe das Symbol im Grundriss, um es zu verschieben.'],
  ['Or drag it or its end point on the plan.', 'Oder ziehe es oder seinen Endpunkt im Grundriss.'],
  ['Or drag it on the plan.', 'Oder ziehe es im Grundriss.'],
  ['Or drag it on the plan or in 3D.', 'Oder ziehe es im Grundriss oder in 3D.'],
  ['Or drag it along the wall on the plan.', 'Oder ziehe die Öffnung im Grundriss entlang der Wand.'],
  ['Or drag the stairs on the plan.', 'Oder ziehe die Treppe im Grundriss.'],
  ['Or drag the wall ends on the plan.', 'Oder ziehe im Grundriss an den Wandenden.'],
  ['Or drag the corners and sides on the plan.', 'Oder ziehe im Grundriss an Ecken und Seiten.'],
  ['Drag the yellow dot on the plan to move the name.', 'Ziehe den gelben Punkt im Grundriss, um den Namen zu verschieben.'],
  ['Open a front view to add doors and windows or to split the wall', 'Vorderansicht öffnen, um Türen und Fenster einzufügen oder die Wand zu teilen'],
  ['The linked entity appears as a button on the dashboard.', 'Die verknüpfte Entität erscheint im Dashboard als Schaltfläche.'],
  ['Select a room, area or wall, then drag its round handles to resize it.', 'Wähle einen Raum, einen Bereich oder eine Wand aus und ziehe an den runden Punkten, um die Größe zu ändern.'],
  ['The yellow dot above a selected name places the name on the dashboard.', 'Der gelbe Punkt über einem ausgewählten Namen platziert den Namen im Dashboard.'],
  ['Mouse wheel: zoom. Middle mouse button or Pan: move the view.', 'Mausrad: zoomen. Mittlere Maustaste oder „Verschieben“: Ansicht bewegen.'],
  ['Deselect, Pan mode', 'Auswahl aufheben, Verschiebemodus'],
]) DE.set(en, de);
// Editor navigation.
for (const row of `File|Datei
Menus|Menüs
New project, import and export|Neues Projekt, Import und Export
Add rooms and devices from Home Assistant, or check which are placed|Räume und Geräte aus Home Assistant hinzufügen oder prüfen, welche platziert sind
More tools|Weitere Werkzeuge
Floors|Etagen
Add floor|Etage hinzufügen
Click an object to edit it. Drag to move it. Shortcut: V|Klicke auf ein Objekt, um es zu bearbeiten. Ziehe es, um es zu verschieben. Tastenkürzel: V
Drag the plan to move the view. The mouse wheel zooms. Shortcut: H|Ziehe den Grundriss, um die Ansicht zu verschieben. Mit dem Mausrad zoomst du. Tastenkürzel: H
Draw a room: click two opposite corners. Walls are added automatically. Shortcut: R|Raum zeichnen: Klicke auf zwei gegenüberliegende Ecken. Die Wände entstehen automatisch. Tastenkürzel: R
Draw a wall: click its start and end. Shortcut: W|Wand zeichnen: Klicke auf ihren Anfang und ihr Ende. Tastenkürzel: W
Click a wall to add a door. Shortcut: D|Klicke auf eine Wand, um eine Tür einzufügen. Tastenkürzel: D
Click a wall to add a window. Shortcut: N|Klicke auf eine Wand, um ein Fenster einzufügen. Tastenkürzel: N
Click two points to measure the distance between them. Shortcut: M|Klicke auf zwei Punkte, um ihren Abstand zu messen. Tastenkürzel: M
Select · Pan|Auswählen · Verschieben
Room · Wall|Raum · Wand
Door · Window|Tür · Fenster
Del|Entf
Delete the selection|Auswahl löschen
Outdoor editing is on. Use More tools to draw terraces and lawns or to place plants.|Außenbereich bearbeiten ist an. Mit „Weitere Werkzeuge“ zeichnest du Terrassen und Rasen oder platzierst Pflanzen.`.split('\n')) {
  const [en, de] = row.split('|');
  DE.set(en, de);
}
// Outdoor surfaces, slopes and corners.
for (const row of `Gravel|Kies
Asphalt|Asphalt
Garden bed|Beet
Paved area|Pflasterfläche
Concrete area|Betonfläche
Gravel path|Kiesweg
Road|Straße
Path|Weg
Path type|Wegart
Garden path|Gartenweg
Sidewalk|Gehweg
The kind of path to draw|Die Art des Wegs, den du zeichnest
The width of the new path|Die Breite des neuen Wegs
Finish path|Weg abschließen
Create the path. You can also double-click the last point or press Enter.|Weg erstellen. Du kannst auch auf den letzten Punkt doppelklicken oder die Eingabetaste drücken.
Choose a path, driveway or road, click points along its middle, then double-click the last point.|Wähle einen Weg, eine Einfahrt oder eine Straße, klicke Punkte entlang der Mitte und doppelklicke dann auf den letzten Punkt.
Click points along the middle of the path, then double-click the last point or press Enter.|Klicke Punkte entlang der Wegmitte und doppelklicke dann auf den letzten Punkt oder drücke die Eingabetaste.
Click at least two points for a path.|Klicke mindestens zwei Punkte für einen Weg.
Enter a path width.|Gib eine Wegbreite ein.
The path crosses itself. Draw it with gentler turns.|Der Weg kreuzt sich selbst. Zeichne ihn mit sanfteren Kurven.
Show and unlock Areas to edit outdoor objects.|Blende „Bereiche“ ein und entsperre sie, um Außenobjekte zu bearbeiten.
Finish the path before adding more points.|Schließe den Weg ab, bevor du weitere Punkte hinzufügst.
Choose a path width from 0.2 to 20 m.|Wähle eine Wegbreite von 0,2 bis 20 m.
Path created. Drag its corners to adjust it, or change its surface in Properties.|Weg erstellt. Ziehe an den Ecken, um ihn anzupassen, oder ändere den Belag unter Eigenschaften.
Outdoor|Außen
Choose a surface such as lawn, gravel or asphalt, then draw it outside the house.|Wähle einen Belag wie Rasen, Kies oder Asphalt und zeichne die Fläche rund ums Haus.
The surface of the new outdoor area|Belag der neuen Außenfläche
Outdoor editing is on. Use the outdoor tools in the tool bar to draw lawns, paths and roads or to place plants.|Außenbereich bearbeiten ist an. Mit den Außenwerkzeugen in der Werkzeugleiste zeichnest du Rasen, Wege und Straßen oder platzierst Pflanzen.
Rise (m)|Anstieg (m)
Rises toward|Steigt an nach
Right →|Rechts →
Bottom right ↘|Unten rechts ↘
Bottom ↓|Unten ↓
Bottom left ↙|Unten links ↙
Left ←|Links ←
Top left ↖|Oben links ↖
Top ↑|Oben ↑
Top right ↗|Oben rechts ↗
Elevation is the low side. Rise makes the surface a slope, for a driveway or the street.|Die Höhe gilt für die tiefe Seite. Mit dem Anstieg wird die Fläche zur Schräge, etwa für eine Einfahrt oder die Straße.
Add corner|Ecke hinzufügen
Round corners|Ecken abrunden
Add a corner in the middle of the longest side|Fügt in der Mitte der längsten Seite eine Ecke hinzu
Cut every corner into two. Click again for rounder curves.|Teilt jede Ecke in zwei. Klicke erneut für rundere Kurven.
Or drag the corners and sides on the plan. Middle-click or Alt+click a side to add a corner there, or a corner to remove it. Drag the white diamond beside a side to bend it into a curve.|Oder ziehe Ecken und Seiten im Grundriss. Ein Mittelklick oder Alt+Klick auf eine Seite fügt dort eine Ecke hinzu, auf eine Ecke entfernt er sie. Ziehe die weiße Raute neben einer Seite, um sie zu einer Kurve zu biegen.
The outline cannot be rounded further.|Die Form lässt sich nicht weiter abrunden.
Corners rounded. Click again for a rounder outline.|Ecken abgerundet. Klicke erneut für eine rundere Form.
Corner added in the middle of the longest side. Drag it to shape the outline.|Ecke in der Mitte der längsten Seite hinzugefügt. Ziehe sie, um die Form anzupassen.
Corner added. Drag it to shape the outline.|Ecke hinzugefügt. Ziehe sie, um die Form anzupassen.
Corner removed.|Ecke entfernt.
Only a room corner on a straight side can be removed. Drag it in line with its neighbours first.|Nur eine Raumecke auf einer geraden Seite lässt sich entfernen. Ziehe sie zuerst auf eine Linie mit den Nachbarecken.
Middle-click or Alt+click a side of a room or area to add a corner, or a corner to remove it.|Ein Mittelklick oder Alt+Klick auf eine Seite eines Raums oder Bereichs fügt eine Ecke hinzu, auf eine Ecke entfernt er sie.
A shape needs at least 3 corners.|Eine Form braucht mindestens 3 Ecken.
Choose a rise from 0 to 30 m.|Wähle einen Anstieg zwischen 0 und 30 m.
Invalid outdoor slope.|Ungültige Schräge einer Außenfläche.`.split('\n')) {
  const [en, de] = row.split('|');
  DE.set(en, de);
}
// Hills and curved sides.
for (const row of `Hills|Hügel
Add hill|Hügel hinzufügen
Add a hill in the middle of the area|Fügt in der Mitte der Fläche einen Hügel hinzu
A hill lifts the ground smoothly around its dot. A negative height makes a hollow. Drag the dot on the plan to move it.|Ein Hügel hebt den Boden sanft rund um seinen Punkt an. Eine negative Höhe ergibt eine Mulde. Ziehe den Punkt im Grundriss, um ihn zu verschieben.
Hill added. Drag its dot on the plan to move it, and set its height and size here.|Hügel hinzugefügt. Ziehe seinen Punkt im Grundriss, um ihn zu verschieben, und stelle hier Höhe und Größe ein.
Hill removed.|Hügel entfernt.
An area can have up to 12 hills.|Eine Fläche kann bis zu 12 Hügel haben.
This hill no longer exists.|Diesen Hügel gibt es nicht mehr.
Choose a hill size from 0.5 to 100 m.|Wähle eine Hügelgröße zwischen 0,5 und 100 m.
Choose a hill height from -10 to 10 m.|Wähle eine Hügelhöhe zwischen -10 und 10 m.
Invalid hill position.|Ungültige Position des Hügels.
Invalid outdoor hills.|Ungültige Hügel einer Außenfläche.
Drag to move this hill.|Ziehen, um diesen Hügel zu verschieben.
Drag to bend this side into a curve.|Ziehen, um diese Seite zu einer Kurve zu biegen.
Finish a polygon or path|Polygon oder Weg abschließen
This outline has too many corners to bend a side.|Diese Form hat zu viele Ecken, um eine Seite zu biegen.
Drag the white diamond beside a side to bend it into a curve.|Ziehe die weiße Raute neben einer Seite, um sie zu einer Kurve zu biegen.`.split('\n')) {
  const [en, de] = row.split('|');
  DE.set(en, de);
}

// Floor view: which rooms and areas a storey's inside view shows (editor and card).
for (const row of `Rooms|Räume
What the inside view of this floor shows. Your choice is kept on this device.|Was die Innenansicht dieser Etage zeigt. Deine Auswahl bleibt auf diesem Gerät gespeichert.
Shown in the floor view|In der Etagenansicht gezeigt
Reset to the saved setting|Auf die gespeicherte Einstellung zurücksetzen
Ticked items show in the dashboard's inside view of this floor. The whole house view always shows everything.|Angehakte Einträge erscheinen im Dashboard in der Innenansicht dieser Etage. Die Ansicht des ganzen Hauses zeigt immer alles.
Show in the floor view|In der Etagenansicht zeigen
Show all|Alle zeigen
Show all items on this floor in the floor view|Alle Einträge dieser Etage in der Etagenansicht zeigen
All items show in the floor view again.|Alle Einträge erscheinen wieder in der Etagenansicht.
Objects|Objekte
Objects shown in the floor view|In der Etagenansicht gezeigte Objekte
Hidden objects|Ausgeblendete Objekte
Invalid floor view setting.|Ungültige Einstellung für die Etagenansicht.`.split('\n')) {
  const [en, de] = row.split('|');
  DE.set(en, de);
}

// Tool search for furniture, and the shared layout of the Properties panel.
for (const row of `Find a tool or furniture…|Werkzeug oder Möbel suchen…
Show all in the catalog|Alle im Katalog anzeigen
Open the furniture catalog with this search|Möbelkatalog mit dieser Suche öffnen
Room set|Möbelgruppe
Roof shape|Dachform
Height & slope|Höhe und Neigung
Start X (m)|Anfang X (m)
Start Z (m)|Anfang Z (m)
End X (m)|Ende X (m)
End Z (m)|Ende Z (m)
Thickness (m)|Dicke (m)
Cutaway height (m)|Schnitthöhe (m)
Distance from wall start (m)|Abstand vom Wandanfang (m)
Mounting height (m)|Montagehöhe (m)`.split('\n')) {
  const [en, de] = row.split('|');
  DE.set(en, de);
}
// Several roofs per floor, shed roofs measured at their north edge, and wall heights.
for (const row of `Additional roof|Weiteres Dach
Add another roof|Weiteres Dach hinzufügen
That roof no longer exists.|Dieses Dach gibt es nicht mehr.
Draw a separate roof, for example over a shed beside the house|Ein eigenes Dach zeichnen, zum Beispiel über einem Schuppen neben dem Haus
Click two opposite corners of the new roof on the floor plan.|Klicke im Grundriss zwei gegenüberliegende Ecken des neuen Dachs an.
The other roofs of this floor are outlined on the plan. Click one to edit it.|Die anderen Dächer dieser Etage sind im Grundriss umrandet. Klicke eines an, um es zu bearbeiten.
Height at the north edge (m)|Höhe an der Nordkante (m)
A floor can have up to 12 more roofs.|Eine Etage kann bis zu 12 weitere Dächer haben.
Invalid roof list.|Ungültige Dachliste.
Invalid or duplicate roof ID.|Ungültige oder doppelte Dach-ID.
Invalid roof geometry.|Ungültige Dachgeometrie.
Wall height (m)|Wandhöhe (m)
Auto|Automatisch
Or drag the wall ends on the plan. An empty wall height follows the storey or the roof.|Oder ziehe im Grundriss an den Wandenden. Ohne Wandhöhe folgt die Wand dem Geschoss oder dem Dach.
Choose a wall height from 0.2 to 12 m.|Wähle eine Wandhöhe von 0,2 bis 12 m.
Wall base elevation (m)|Wandunterkante (m)
Invalid wall elevation.|Ungültige Höhe der Wandunterkante.
Invalid wall height.|Ungültige Wandhöhe.`.split('\n')) {
  const [en, de] = row.split('|');
  DE.set(en, de);
}

// Raised and sunken room floors, and the floor height of a storey.
for (const row of `Floor height (m)|Bodenhöhe (m)
Raise or lower this room's floor for a step or a sunken area.|Hebe oder senke den Boden dieses Raums für eine Stufe oder einen abgesenkten Bereich.
Floor height above ground (m)|Höhe der Etage über dem Gelände (m)
Choose a floor height from -1.5 to 3 m.|Wähle eine Bodenhöhe zwischen -1,5 und 3 m.
Invalid room floor height.|Ungültige Bodenhöhe eines Raums.
Invalid built-in height.|Ungültige Höhe eines Einbaus.`.split('\n')) {
  const [en, de] = row.split('|');
  DE.set(en, de);
}
const rules = [
  [/^Saved to dashboard · revision /, 'Im Dashboard gespeichert · Revision '],
  [/^Saved (.+) to dashboard · revision (\d+) · (.+)$/, '$1 im Dashboard gespeichert · Revision $2 · $3'],
  [/^Published · revision /, 'Veröffentlicht · Revision '],
  [/^Published (.+) · revision (\d+) · (.+)$/, '$1 veröffentlicht · Revision $2 · $3'],
  [/^(\d+) open$/, '$1 offen'],
  [/^(\d+) hidden$/, '$1 ausgeblendet'],
  [/^(\d+) contacts?\b/, (all, n) => n + (n === '1' ? ' Kontakt' : ' Kontakte')],
  [/^(\d+) lights? on$/, (all, n) => n + (n === '1' ? ' Licht an' : ' Lichter an')],
  [/^(\d+) lights?\b/, (all, n) => n + (n === '1' ? ' Licht' : ' Lichter')],
  [/^(\d+) (?:Blind|Blinds) closed$/, '$1 Rollläden geschlossen'],
  [/^(\d+) (?:Blind|Blinds)\b/, '$1 Rollläden'],
  [/^(\d+) [Cc]overs? closed$/, '$1 Abdeckungen geschlossen'],
  [/^(\d+) [Cc]overs?\b/, (all, n) => n + (n === '1' ? ' Abdeckung' : ' Abdeckungen')],
  [/^(\d+) heating zones? active$/, (all, n) => n + (n === '1' ? ' Heizbereich aktiv' : ' Heizbereiche aktiv')],
  [/^(\d+) [Hh]eating zones?/, (all, n) => n + (n === '1' ? ' Heizbereich' : ' Heizbereiche')],
  [/\bwithout activity feedback\b/, 'ohne Statusmeldung'],
  [/^Outside (.+)$/, 'Außen $1'],
  [/^Wind (.+)$/, 'Wind $1'],
  [/ · Dry$/, ' · Trocken'],
  [/ · Rain$/, ' · Regen'],
  [/ · Snow$/, ' · Schnee'],
  [/ · Cloudy$/, ' · Bewölkt'],
  [/ · Partly cloudy$/, ' · Teilweise bewölkt'],
  [/ · Clear$/, ' · Klar'],
  [/ · Fog$/, ' · Nebel'],
  [/ · Hail$/, ' · Hagel'],
  [/ · Windy$/, ' · Windig'],
  [/ · Thunderstorms$/, ' · Gewitter'],
  [/ · Exceptional weather$/, ' · Außergewöhnliches Wetter'],
  [/ · Rain unknown$/, ' · Regenstatus unbekannt'],
  [/\b(\d+) unknown\b/, '$1 unbekannt'],
  [/^(\d+) rooms, (\d+) devices and (\d+) furniture items$/, '$1 Räume, $2 Geräte und $3 Möbelstücke'],
  [/^Saved · revision /, 'Gespeichert · Revision '],
  [/^Distance · /, 'Abstand · '],
  [/^Linked to Home Assistant area (.+)\.$/, 'Mit dem Home Assistant-Bereich $1 verknüpft.'],
  [
    /^(\d+) floors · (\d+) entity links imported\..*$/,
    '$1 Etagen · $2 Entitätsverknüpfungen importiert. Speichere das Projekt.',
  ],
  [/^Search (.+)$/, (all, label) => 'Suchen: ' + (DE.get(label) || label)],
  [/^(\d+) of (\d+) models$/, '$1 von $2 Modellen'],
  [/^Type to narrow (\d+) results\.$/, 'Tippe, um $1 Ergebnisse einzugrenzen.'],
  [/^Open details for (.+)$/, 'Details zu $1 öffnen'],
  [/^House check · (\d+)$/, 'Hauscheck · $1'],
  [/^Ventilation and heating: (\d+) affected rooms$/, 'Lüften und Heizen: $1 betroffene Räume'],
  [/^Heating · (.+) open$/, 'Heizung · $1 offen'],
  [/^Alarm source: (.+)$/, 'Alarmquelle: $1'],
  [/^Source: (.+)$/, 'Quelle: $1'],
  [/^Action failed: (.+)$/, (all, message) => 'Aktion fehlgeschlagen: ' + (DE.get(message) || message)],
  [/^(.+) locate in the house$/, '$1 im Haus zeigen'],
  [/^Opening has no wall: (.+)$/, 'Öffnung ohne Wand: $1'],
  [/^Opening is outside its wall: (.+)$/, 'Öffnung liegt außerhalb ihrer Wand: $1'],
  [/^Invalid opening height or sill: (.+)$/, 'Ungültige Öffnungs- oder Brüstungshöhe: $1'],
  [/^Openings overlap on wall (.+)\.$/, 'Öffnungen überlappen sich auf Wand $1.'],
  [/^Duplicate opening: (.+)$/, 'Doppelte Öffnung: $1'],
  [/^Invalid cover: (.+)$/, 'Ungültiger Rollladen: $1'],
  [/^Point (\d+) ([XZ])( \(m\))?$/, 'Punkt $1 $2$3'],
  [/^Remove point (\d+)$/, 'Punkt $1 entfernen'],
  [/^Hill (\d+) height \(m\)$/, 'Hügel $1: Höhe (m)'],
  [/^Hill (\d+) size \(m\)$/, 'Hügel $1: Größe (m)'],
  [/^Hill (\d+) ([XZ]) \(m\)$/, 'Hügel $1: $2 (m)'],
  [/^Remove hill (\d+)$/, 'Hügel $1 entfernen'],
  [/^New outdoor areas get this surface: (.+)\.$/, (all, name) => 'Neue Außenflächen bekommen diesen Belag: ' + (DE.get(name) || name) + '.'],
  [/^(.+) show or hide$/, (all, name) => (DE.get(name) || name) + ' ein- oder ausblenden'],
  [/^(.+) lock or unlock$/, (all, name) => (DE.get(name) || name) + ' sperren oder entsperren'],
  [/^(.+) results$/, (all, name) => 'Ergebnisse: ' + (DE.get(name) || name)],
  [/^(.+) sensor$/, (all, kind) => 'Sensor (' + (DE.get(kind) || kind) + ')'],
  [/^([A-Z][^·]*) · ([a-z_]+\.[a-z0-9_]+)$/, (all, kind, id) => (DE.get(kind) || kind) + ' · ' + id],
];
// Covers: looks, stages, slat angle and the summary.
for (const row of `Cover look|Aussehen der Abdeckung
Automatic (from Home Assistant)|Automatisch (aus Home Assistant)
Roller shutter|Rollladen
Venetian blind|Jalousie
Roller shade|Rollo
Curtains|Vorhänge
Automatic follows the device class in Home Assistant.|Automatisch richtet sich nach der Geräteklasse in Home Assistant.
Choose a cover look.|Wähle ein Aussehen für die Abdeckung.
Invalid cover look.|Ungültiges Aussehen der Abdeckung.
Slat angle|Lamellenwinkel
Open slats|Lamellen öffnen
Close slats|Lamellen schließen
Stop slats|Lamellen anhalten
Stages|Stufen
All covers open|Alle Abdeckungen offen
Cover state unknown|Zustand der Abdeckungen unbekannt`.split('\n')) {
  const [en, de] = row.split('|');
  DE.set(en, de);
}
// Card popups: the slat controls of a venetian blind.
DE.set('Slats', 'Lamellen');
const COVER_COUNTS = { moving: 'in Bewegung', closed: 'geschlossen', 'partly open': 'teilweise offen', open: 'offen' };
rules.unshift(
  [
    /^\d+ (?:moving|closed|partly open|open)(?: · \d+ (?:moving|closed|partly open|open))*$/,
    (all) =>
      all
        .split(' · ')
        .map((part) => part.replace(/^(\d+) (.+)$/, (whole, count, word) => count + ' ' + COVER_COUNTS[word]))
        .join(' · '),
  ],
  [/^Set to (\d+) %$/, 'Auf $1 % stellen'],
  [/^Slat angle (\d+) %$/, 'Lamellenwinkel $1 %'],
  [/^Invalid cover look: (.+)$/, 'Ungültiges Aussehen der Abdeckung: $1'],
);
// Device states whose English word means something else as a button or label.
const STATES = new Map([
  ['Open', 'Offen'],
  ['Opening', 'Öffnet'],
  ['Closing', 'Schließt'],
  ['Clear', 'Frei'],
  ['Home', 'Anwesend'],
  ['Away', 'Abwesend'],
  ['Detected', 'Erkannt'],
  ['Disabled', 'Unscharf'],
]);
const texts = new WeakMap(),
  attributes = new WeakMap();
export const LANGUAGE_EVENT = 'dimensional-home-language-change';
let homeAssistantLanguage = /^de\b/i.test(globalThis.document?.documentElement?.lang || '')
  ? 'de'
  : 'en';
// Without a choice in the editor, follow the Home Assistant user's language.
export function noteHomeAssistantLanguage(hass) {
  const code = hass?.locale?.language || hass?.language;
  if (typeof code === 'string') homeAssistantLanguage = /^de\b/i.test(code) ? 'de' : 'en';
}
export function language(override) {
  if (override === 'de' || override === 'en') return override;
  if (sessionLanguage) return sessionLanguage;
  try {
    const stored = localStorage.getItem(KEY);
    if (stored === 'de' || stored === 'en') return stored;
  } catch {}
  return homeAssistantLanguage;
}
export function numberLocale(locale) {
  return locale === 'de' ? 'de-DE' : 'en-GB';
}
// A device state such as "Open" (Offen), not the action "Open" (Öffnen).
export function stateText(locale, value) {
  if (locale !== 'de' || typeof value !== 'string') return value;
  return value
    .split(' · ')
    .map((part) => STATES.get(part) ?? t(locale, part))
    .join(' · ');
}
// A sentence with one name in it, e.g. fill('de', 'Open {}', 'Kitchen').
export function fill(locale, template, value) {
  return t(locale, template).replace('{}', () => value);
}
export function setLanguage(value) {
  sessionLanguage = value === 'de' ? 'de' : 'en';
  try {
    localStorage.setItem(KEY, sessionLanguage);
  } catch {}
  window.dispatchEvent(new Event(LANGUAGE_EVENT));
}
export function t(locale, value) {
  if (locale !== 'de' || typeof value !== 'string') return value;
  const clean = value.trim();
  let result = DE.get(clean);
  if (result === undefined) {
    result = clean;
    for (const [pattern, substitute] of rules) result = result.replace(pattern, substitute);
  }
  return result === clean ? value : value.replace(clean, () => result);
}
export function localizeUI(root, locale) {
  if (!root) return;
  const preserve =
    '[data-user-text],style,script,.plan,.entity-row strong,.project-title,.room-label,.area-bar button,.floor-select option,.floor-buttons [data-floor]:not([data-floor=house]),.project-select option[value]:not([value=""])';
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (!node.nodeValue.trim() || node.parentElement?.closest(preserve)) continue;
    const old = texts.get(node),
      source = old?.shown === node.nodeValue ? old.source : node.nodeValue,
      shown = t(locale, source);
    if (node.nodeValue !== shown) node.nodeValue = shown;
    if (shown !== source || old) texts.set(node, { source, shown });
  }
  for (const el of root.querySelectorAll('[aria-label],[title],[placeholder]')) {
    if (el.closest(preserve)) continue;
    const previous = attributes.get(el) || {};
    for (const name of ['aria-label', 'title', 'placeholder']) {
      const value = el.getAttribute(name);
      if (value === null) continue;
      const old = previous[name],
        source = old?.shown === value ? old.source : value,
        shown = t(locale, source);
      if (value !== shown) el.setAttribute(name, shown);
      if (shown !== source || old) previous[name] = { source, shown };
    }
    if (Object.keys(previous).length) attributes.set(el, previous);
  }
}
