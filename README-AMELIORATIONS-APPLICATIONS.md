# Mise à jour des applications BAKTUS ÉLECT

Cette archive conserve le site V22 et ses fichiers. Les changements portent sur les deux applications indépendantes : `/app/` et `/admin-app/`.

### Icônes
- CLIENT : fond bleu marine, cercle crème et contour doré.
- ADMIN : fond vert profond, cercle crème et contour doré.
- Le visuel du logo fourni dans le dépôt est utilisé sans retouche du dessin.

### À faire après le dépôt GitHub
Exécuter `BAKTUS-APPLICATIONS-MIGRATION-2026.sql` dans Supabase et promouvoir le compte directeur général de l'application comme indiqué dans `README-DEPLOIEMENT-APPLICATIONS.md`. Sans cette migration, les photos de profil et le contrôle d'accès Admin amélioré ne seront pas activés.
