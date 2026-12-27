# Sauvegarde automatique de la base (locale)

Le script `tools/backup_db.php` exporte la base **locale** MySQL, la compresse,
garde un historique (rotation) et en copie une partie hors site (OneDrive).

**La base de production n'est jamais touchée.** Le script lit directement la
base locale WAMP (`localhost`, `webchaab_chaabi_music_trilingue_s`) et refuse
toute autre base.

## Ce que fait le script

1. Export complet de la base avec `mysqldump`, puis compression `.sql.gz`.
2. Vérification du fichier : tables présentes et fin du dump correcte.
3. Rotation locale : garde les **7 dernières sauvegardes** puis **1 par semaine
   pendant 4 semaines**. Les plus anciennes sont supprimées.
4. Copie hors site dans `C:\Users\mzbox\OneDrive\Sauvegardes\RadioChaabi`
   (synchronisée vers le nuage), avec la même rotation.
5. En cas d'échec : message, code de sortie 1 et email d'alerte à l'admin
   (si `config/mail.local.php` est configuré).

Les fichiers locaux sont dans `F:\wamp64\www\projet_radiochaabi\backups_radiochaabi`,
à côté du site : ils ne sont donc pas accessibles depuis le web.

## Essai à la main

Ouvrir une invite de commandes (ou Git Bash) et lancer :

```
F:\wamp64\bin\php\php8.2.0\php.exe F:\wamp64\www\projet_radiochaabi\reel\tools\backup_db.php
```

Autres commandes utiles :

| Commande | Effet |
|---|---|
| `... backup_db.php --list` | liste les sauvegardes locales et hors site |
| `... backup_db.php --dry-run` | montre ce qui serait fait, sans exporter ni supprimer |
| `... backup_db.php --no-offsite` | essai sans copie OneDrive |
| `... backup_db.php --dir=DOSSIER --offsite=DOSSIER` | change les dossiers pour un essai |

MySQL (WAMP) doit être démarré pour que l'export fonctionne.

## Planifier chaque nuit (Windows)

Une tâche est déjà créée : **RadioChaabi-Backup**, chaque jour à 03 h 00.
Pour vérifier :

```
schtasks /Query /TN "RadioChaabi-Backup"
```

Pour lancer la tâche tout de suite et vérifier qu'elle marche :

```
schtasks /Run /TN "RadioChaabi-Backup"
```

Pour la recréer ou la modifier (heure, chemin) :

```
schtasks /Create /TN "RadioChaabi-Backup" /SC DAILY /ST 03:00 /TR "\"F:\wamp64\bin\php\php8.2.0\php.exe\" \"F:\wamp64\www\projet_radiochaabi\reel\tools\backup_db.php\"" /F
```

Alternative par l'interface : ouvrir « Planificateur de tâches » → « Créer une
tâche de base » → nom `RadioChaabi-Backup` → onglet « Déclencheurs » : tous les
jours à 3 h 00 → onglet « Actions » : démarrer un programme
`F:\wamp64\bin\php\php8.2.0\php.exe` avec pour argument
`F:\wamp64\www\projet_radiochaabi\reel\tools\backup_db.php`.

Pour supprimer la tâche : `schtasks /Delete /TN "RadioChaabi-Backup" /F`.

## Réglages (facultatif)

Copier `config/backup.local.php.example` en `config/backup.local.php` (ignoré
par Git) pour changer le dossier local, le dossier hors site, le nombre de
sauvegardes gardées, le chemin de `mysqldump` ou ajouter une copie `rclone`.

## Restaurer une sauvegarde

1. Décompresser le fichier choisi : `gzip -d radiochaabi_....sql.gz` (ou ouvrir
   avec 7-Zip), ce qui donne un fichier `.sql`.
2. Importer dans la base locale, par exemple :
   `F:\wamp64\bin\mysql\mysql8.0.31\bin\mysql.exe -u root -proot webchaab_chaabi_music_trilingue_s < fichier.sql`
   (ou via phpMyAdmin, onglet « Importer »).
