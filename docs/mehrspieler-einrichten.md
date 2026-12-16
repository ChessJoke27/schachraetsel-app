# Mehrspieler einrichten (Supabase, ca. 5 Minuten)

Die App speichert Bestenliste, Freunde und Tagesstatistik in einem eigenen, kostenlosen
Supabase-Projekt. Jedes Gerät meldet sich automatisch anonym an, niemand braucht ein Passwort.

1. **Konto und Projekt anlegen**
   - https://supabase.com öffnen, **Start your project**, mit GitHub anmelden
   - **New project**: Name `schachraetsel`, ein Datenbank-Passwort wählen (gut aufheben),
     Region **Central EU (Frankfurt)**, Plan **Free**. Dann ca. 2 Minuten warten.

2. **Datenbank anlegen**
   - Links **SQL Editor** → **New query**
   - Den kompletten Inhalt von `supabase-setup.sql` einfügen → **Run**
   - Es muss „Success. No rows returned“ erscheinen.

3. **Anonyme Anmeldung erlauben**
   - Links **Authentication** → **Sign In / Providers**
   - **Allow anonymous sign-ins** einschalten → **Save changes**

4. **Zugangsdaten an Claude schicken**
   - Oben auf **Connect** klicken (oder **Project Settings** → **API Keys**)
   - Kopieren: die **Project URL** (`https://xxxx.supabase.co`) und den **Publishable key**
     (beginnt mit `sb_publishable_…`, bei älteren Projekten heißt er **anon public**)
   - Beides im Chat schicken. Diese zwei Werte dürfen öffentlich sein.
   - **Niemals** den **Secret key** bzw. **service_role** Schlüssel oder das Datenbank-Passwort schicken.

Danach trägt Claude die Werte in `src/onlineConfig.ts` ein, und die Bestenliste ist aktiv.

## Freundin einladen

In der App: **Bestenliste und Freunde** → **Teilen**. Sie öffnet den Link in Safari, fügt die App
zum Home-Bildschirm hinzu, erstellt ihr Profil und gibt deinen Freundescode ein.

## Gut zu wissen

- Das Konto hängt am Gerät. Wird die App gelöscht, ist das Online-Profil weg (der Fortschritt
  auf dem Gerät auch). Eine Anmeldung per E-Mail zum Sichern kann später dazukommen.
- Im kostenlosen Plan pausiert Supabase ein Projekt nach 7 Tagen ganz ohne Nutzung.
  Im Dashboard lässt es sich mit einem Klick wieder starten.
